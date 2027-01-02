/**
 * Standalone CITN Notification Worker (Part 3.5, Part 4.3-4.8, Part 8, Part 9, Part 16, Part 20)
 *
 * Run independently of Next.js / Express via:
 *   node backend/src/worker/notificationWorker.js
 *
 * Key Guarantees:
 *   1. Verifies SQL Server health BEFORE touching queues; enters exponential backoff on DB outage,
 *      and performs full lock/campaign recovery automatically upon DB reconnection.
 *   2. Independent WhatsApp (OpenWA) and SMS (TextBee) dispatch state machines with separate
 *      batch counters, inter-message delays, batch breaks, operational windows, and circuit breakers.
 *   3. Atomic job claiming (`WITH (UPDLOCK, READPAST, ROWLOCK)`) prevents duplicate processing across workers.
 *   4. Re-verifies live opt-out consent AND live fee balance before sending fee reminders!
 *   5. Evaluates automatic fallback when primary gateway is down/fails.
 *   6. Handles RATE_LIMITED / AUTH_ERROR by pausing affected campaign & opening circuit breaker.
 *   7. Handles post-transmit timeouts as AMBIGUOUS (never blindly re-sending duplicate messages).
 *   8. Supports clean programmatic `processTick()` for deterministic automated testing AND
 *      graceful `SIGINT`/`SIGTERM` shutdown in production.
 */

const os = require("os");
const { connectDB } = require("../config/db");
const {
  CHANNELS,
  PROVIDERS,
  COMPONENT_IDS,
  CONNECTION_STATES,
  JOB_STATUSES,
  PURPOSE_CATEGORIES,
} = require("../services/communication/constants");
const { getProviderAdapter } = require("../services/communication/providers");
const {
  checkSqlServerHealth,
  checkOpenWaHealth,
  checkTextBeeHealth,
  recordComponentOutcome,
  recordWorkerHeartbeat,
  canDispatchToComponent,
} = require("../services/communication/connectionHealthManager");
const { getSystemSettings, recordAuditLog } = require("../services/communication/settingsService");
const {
  verifyStudentStillOwesFee,
  checkConsentForChannel,
} = require("../services/communication/recipientEligibilityEngine");
const {
  tryTriggerFallbackForJob,
  reconcileCampaignStatuses,
  recoverExpiredLocksAndScheduledCampaigns,
} = require("../services/communication/notificationEngine");

class NotificationWorker {
  constructor(options = {}) {
    this.workerId = options.workerId || `citn-worker-${os.hostname()}-${process.pid}`;
    this.enforcePacing = options.enforcePacing !== false; // true in prod, configurable in fast unit tests
    this.enforceOperationalWindow = options.enforceOperationalWindow !== false;
    this.running = false;
    this.shuttingDown = false;
    this.inFlightCount = 0;
    // Registration confirmations are OFF unless REGISTRATION_AUTO_SEND=true. This stops old
    // queued registration jobs from being sent to every student when a session connects.
    this.allowRegistrationSend = process.env.REGISTRATION_AUTO_SEND === "true";

    // SQL reconnection state
    this.wasDbDisconnected = false;
    this.currentDbBackoffMs = 2000;

    // Independent per-channel pacing trackers
    this.channelTrackers = {
      [CHANNELS.WHATSAPP]: {
        sentInCurrentBatch: 0,
        nextAllowedSendAt: 0,
      },
      [CHANNELS.SMS]: {
        sentInCurrentBatch: 0,
        nextAllowedSendAt: 0,
      },
    };
  }

  isWithinOperationalWindow(rateCfg, timezone = "Asia/Kolkata", now = new Date()) {
    if (!this.enforceOperationalWindow || !rateCfg?.operationalWindowEnabled) {
      return true;
    }
    try {
      const hourStr = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hour12: false,
        timeZone: timezone,
      }).format(now);
      const hour = Number(hourStr) % 24;
      const start = Number(rateCfg.operationalStartHour ?? 8);
      const end = Number(rateCfg.operationalEndHour ?? 21);
      if (start <= end) {
        return hour >= start && hour < end;
      }
      return hour >= start || hour < end;
    } catch {
      return true;
    }
  }

  /**
   * SQL condition for registration jobs. A fixed string (no user input), so it is safe to inline.
   * With REGISTRATION_AUTO_SEND off, registration jobs are never claimed or fallback-triggered.
   */
  registrationSendSql(alias) {
    return this.allowRegistrationSend ? "1 = 1" : `${alias}.PurposeCategory <> 'REGISTRATION'`;
  }

  /**
   * Atomically claims up to `limit` eligible jobs for a specific channel using
   * SQL Server row-level locking (`UPDLOCK, READPAST, ROWLOCK`).
   * Skips jobs belonging to PAUSED or CANCELLED campaigns!
   */
  async claimJobsForChannel(pool, channel, limit = 1, lockTimeoutSec = 180) {
    const req = pool.request();
    req
      .input("channel", channel)
      .input("limit", Math.max(1, Number(limit) || 1))
      .input("workerId", this.workerId)
      .input("lockSec", Number(lockTimeoutSec) || 180);

    const res = await req.query(`
      ;WITH Candidate AS (
        SELECT TOP (@limit) q.*
        FROM dbo.NotificationQueue q WITH (UPDLOCK, READPAST, ROWLOCK)
        LEFT JOIN dbo.Campaigns c ON c.Id = q.CampaignId
        WHERE q.Channel = @channel
          AND q.Status IN ('PENDING', 'RETRYING')
          AND (q.NextRetryAt IS NULL OR q.NextRetryAt <= SYSUTCDATETIME())
          AND (q.ScheduledAt IS NULL OR q.ScheduledAt <= SYSUTCDATETIME())
          AND (q.CampaignId IS NULL OR c.Status IN ('QUEUED', 'RUNNING', 'DEGRADED'))
          AND ${this.registrationSendSql("q")}
        ORDER BY q.Priority DESC, q.Id ASC
      )
      UPDATE Candidate
      SET
        Status = 'PROCESSING',
        LockedAt = SYSUTCDATETIME(),
        LockedBy = @workerId,
        LockExpiresAt = DATEADD(SECOND, @lockSec, SYSUTCDATETIME()),
        UpdatedAt = SYSUTCDATETIME()
      OUTPUT INSERTED.*;
    `);

    const claimed = res.recordset || [];

    // Mark parent campaign(s) as RUNNING with StartedAt set
    const campaignIds = [...new Set(claimed.map((j) => j.CampaignId).filter(Boolean))];
    for (const cid of campaignIds) {
      await pool
        .request()
        .input("cid", cid)
        .query(`
          UPDATE dbo.Campaigns
          SET Status = CASE WHEN Status = 'QUEUED' THEN 'RUNNING' ELSE Status END,
              StartedAt = COALESCE(StartedAt, SYSUTCDATETIME()),
              UpdatedAt = SYSUTCDATETIME()
          WHERE Id = @cid
        `);
    }

    return claimed;
  }

  /**
   * If a primary gateway is offline BEFORE claiming/sending, checks eligible pending jobs
   * on that channel that have `FallbackAllowed = 1` and activates their fallback jobs
   * without repeatedly calling the disconnected gateway (Part 4.4 & Part 4.5).
   */
  async evaluateOfflineGatewayFallbacks(pool, offlineChannel, failureReason, settings) {
    const altChannel = offlineChannel === CHANNELS.WHATSAPP ? CHANNELS.SMS : CHANNELS.WHATSAPP;
    const pendingWithFb = await pool
      .request()
      .input("chan", offlineChannel)
      .query(`
        SELECT TOP 25 q.*
        FROM dbo.NotificationQueue q
        LEFT JOIN dbo.Campaigns c ON c.Id = q.CampaignId
        WHERE q.Channel = @chan
          AND q.Status IN ('PENDING', 'RETRYING')
          AND q.FallbackAllowed = 1
          AND q.IsFallback = 0
          AND (q.CampaignId IS NULL OR c.Status IN ('QUEUED', 'RUNNING', 'DEGRADED'))
          AND ${this.registrationSendSql("q")}
        ORDER BY q.Priority DESC, q.Id ASC
      `);

    let triggeredCount = 0;
    for (const job of pendingWithFb.recordset || []) {
      const fbRes = await tryTriggerFallbackForJob(pool, job, failureReason, settings);
      if (fbRes.triggered) {
        triggeredCount++;
      }
    }

    return { triggeredCount, fallbackChannel: altChannel };
  }

  /**
   * Executes pre-dispatch safety checks, calls provider adapter, logs attempt in NotificationLogs,
   * updates NotificationQueue, updates circuit breaker, and triggers fallback/retry if appropriate.
   */
  async processSingleJob(pool, job, settings) {
    this.inFlightCount++;
    try {
      // 1. Re-verify campaign was not paused or cancelled right before processing
      if (job.CampaignId) {
        const cRes = await pool
          .request()
          .input("cid", job.CampaignId)
          .query("SELECT Status FROM dbo.Campaigns WHERE Id = @cid");
        const cStatus = cRes.recordset?.[0]?.Status;
        if (cStatus === "CANCELLED") {
          await pool
            .request()
            .input("id", job.Id)
            .query(`
              UPDATE dbo.NotificationQueue
              SET Status = 'CANCELLED', LockedAt = NULL, LockedBy = NULL, LockExpiresAt = NULL,
                  LastErrorMessage = 'Campaign cancelled before dispatch', UpdatedAt = SYSUTCDATETIME()
              WHERE Id = @id
            `);
          return { jobId: job.Id, outcome: "CANCELLED" };
        }
        if (cStatus === "PAUSED") {
          await pool
            .request()
            .input("id", job.Id)
            .query(`
              UPDATE dbo.NotificationQueue
              SET Status = 'PENDING', LockedAt = NULL, LockedBy = NULL, LockExpiresAt = NULL,
                  UpdatedAt = SYSUTCDATETIME()
              WHERE Id = @id
            `);
          return { jobId: job.Id, outcome: "RELEASED_PAUSED" };
        }
      }

      // 2. Re-verify recipient consent / opt-out status right before dispatch (Part 20)
      const prefRes = await pool
        .request()
        .input("phone", job.RecipientPhone)
        .input("rtype", job.RecipientType)
        .query(`
          SELECT TOP 1 *
          FROM dbo.CommunicationPreferences
          WHERE PhoneNumber = @phone AND RecipientType = @rtype
        `);
      const prefRow = prefRes.recordset?.[0] || null;
      const consent = checkConsentForChannel({
        prefRow,
        channel: job.Channel,
        purposeCategory: job.PurposeCategory,
      });

      if (!consent.allowed) {
        await pool
          .request()
          .input("id", job.Id)
          .input("msg", `Blocked pre-dispatch: ${consent.reason}`)
          .query(`
            UPDATE dbo.NotificationQueue
            SET Status = 'CANCELLED', LockedAt = NULL, LockedBy = NULL, LockExpiresAt = NULL,
                LastErrorCode = 'CONSENT_REVOKED', LastErrorMessage = @msg, UpdatedAt = SYSUTCDATETIME()
            WHERE Id = @id
          `);
        return { jobId: job.Id, outcome: "CANCELLED_OPT_OUT" };
      }

      // 3. Live Fee Reconciliation check for FEE_REMINDER jobs (Part 12.7 & Part 20):
      // If student paid or withdrew after reminder was queued, cancel/skip without sending!
      if (
        job.PurposeCategory === PURPOSE_CATEGORIES.FEE_REMINDER &&
        settings.feeAutomation?.reconcileBeforeDispatch !== false &&
        job.StudentId
      ) {
        const feeCheck = await verifyStudentStillOwesFee(pool, job.StudentId);
        if (!feeCheck.stillEligible) {
          await pool
            .request()
            .input("id", job.Id)
            .input("msg", feeCheck.reason || "Fee reconciled prior to dispatch")
            .query(`
              UPDATE dbo.NotificationQueue
              SET Status = 'SKIPPED_RECONCILED', LockedAt = NULL, LockedBy = NULL, LockExpiresAt = NULL,
                  LastErrorCode = 'FEE_RECONCILED', LastErrorMessage = @msg, UpdatedAt = SYSUTCDATETIME()
              WHERE Id = @id
            `);
          return { jobId: job.Id, outcome: "SKIPPED_RECONCILED" };
        }
      }

      // 4. Dispatch via Provider Adapter
      const adapter = getProviderAdapter(job.Channel);
      const attemptNumber = (Number(job.RetryCount) || 0) + 1;
      const reqTimestamp = new Date();

      const sendResult = await adapter.sendMessage({
        phone: job.RecipientPhone,
        message: job.MessageBody,
        idempotencyKey: job.IdempotencyKey,
      });

      const resTimestamp = new Date();

      // 5. Write immutable NotificationLogs entry
      await pool
        .request()
        .input("nid", job.Id)
        .input("cid", job.CampaignId || null)
        .input("prov", job.Provider)
        .input("chan", job.Channel)
        .input("attempt", attemptNumber)
        .input("reqTs", reqTimestamp)
        .input("resTs", resTimestamp)
        .input("lat", sendResult.latencyMs ?? null)
        .input("http", sendResult.httpStatus ?? null)
        .input("outcome", sendResult.outcome || (sendResult.success ? "ACCEPTED" : "FAILED"))
        .input("rawRes", sendResult.providerResponse || null)
        .input("pmid", sendResult.providerMessageId || null)
        .input("succ", sendResult.success ? 1 : 0)
        .input("errCode", sendResult.errorCode || null)
        .input("errMsg", sendResult.errorMessage ? String(sendResult.errorMessage).slice(0, 480) : null)
        .query(`
          INSERT INTO dbo.NotificationLogs (
            NotificationId, CampaignId, Provider, Channel, AttemptNumber,
            RequestTimestamp, ResponseTimestamp, LatencyMs, HttpStatus,
            Outcome, ProviderResponse, ProviderMessageId, Success, ErrorCode, ErrorMessage
          )
          VALUES (
            @nid, @cid, @prov, @chan, @attempt,
            @reqTs, @resTs, @lat, @http,
            @outcome, @rawRes, @pmid, @succ, @errCode, @errMsg
          )
        `);

      const componentId =
        job.Channel === CHANNELS.WHATSAPP ? COMPONENT_IDS.OPENWA : COMPONENT_IDS.TEXTBEE;

      // 6A. Success (ACCEPTED or DELIVERED)
      if (sendResult.success) {
        const finalStatus =
          sendResult.outcome === "DELIVERED" ? JOB_STATUSES.DELIVERED : JOB_STATUSES.ACCEPTED;

        await pool
          .request()
          .input("id", job.Id)
          .input("status", finalStatus)
          .input("pmid", sendResult.providerMessageId || null)
          .query(`
            UPDATE dbo.NotificationQueue
            SET Status = @status,
                ProviderMessageId = @pmid,
                SentAt = SYSUTCDATETIME(),
                DeliveredAt = CASE WHEN @status = 'DELIVERED' THEN SYSUTCDATETIME() ELSE NULL END,
                LockedAt = NULL,
                LockedBy = NULL,
                LockExpiresAt = NULL,
                LastErrorCode = NULL,
                LastErrorMessage = NULL,
                UpdatedAt = SYSUTCDATETIME()
            WHERE Id = @id
          `);

        await recordComponentOutcome(
          componentId,
          {
            status: CONNECTION_STATES.CONNECTED,
            success: true,
            latencyMs: sendResult.latencyMs || 1,
          },
          settings.circuitBreaker
        );

        this.updateChannelPacingAfterSend(job.Channel, settings);
        return { jobId: job.Id, outcome: finalStatus };
      }

      // 6B. Ambiguous post-transmit timeout -> NEVER auto-retry or trigger duplicate fallback!
      if (sendResult.outcome === "AMBIGUOUS") {
        await pool
          .request()
          .input("id", job.Id)
          .input("errCode", sendResult.errorCode || "TIMEOUT_AMBIGUOUS")
          .input("errMsg", sendResult.errorMessage)
          .query(`
            UPDATE dbo.NotificationQueue
            SET Status = 'AMBIGUOUS',
                LockedAt = NULL,
                LockedBy = NULL,
                LockExpiresAt = NULL,
                LastErrorCode = @errCode,
                LastErrorMessage = @errMsg,
                UpdatedAt = SYSUTCDATETIME()
            WHERE Id = @id
          `);

        await recordComponentOutcome(
          componentId,
          {
            status: CONNECTION_STATES.DEGRADED,
            success: false,
            latencyMs: sendResult.latencyMs,
            errorCode: sendResult.errorCode,
            errorMessage: sendResult.errorMessage,
          },
          settings.circuitBreaker
        );

        return { jobId: job.Id, outcome: JOB_STATUSES.AMBIGUOUS };
      }

      // 6C. Rate Limit or Auth Error -> Open circuit breaker & pause affected campaign (Part 8.2 & Part 20)
      if (sendResult.outcome === "RATE_LIMITED" || sendResult.outcome === "AUTH_ERROR") {
        const mappedState =
          sendResult.outcome === "RATE_LIMITED"
            ? CONNECTION_STATES.RATE_LIMITED
            : CONNECTION_STATES.AUTHENTICATION_ERROR;

        await recordComponentOutcome(
          componentId,
          {
            status: mappedState,
            success: false,
            latencyMs: sendResult.latencyMs,
            errorCode: sendResult.errorCode,
            errorMessage: sendResult.errorMessage,
          },
          settings.circuitBreaker
        );

        // Return current job to PENDING (not lost!) and pause campaign so admin can intervene
        await pool
          .request()
          .input("id", job.Id)
          .input("errCode", sendResult.errorCode)
          .input("errMsg", sendResult.errorMessage)
          .query(`
            UPDATE dbo.NotificationQueue
            SET Status = 'PENDING',
                LockedAt = NULL,
                LockedBy = NULL,
                LockExpiresAt = NULL,
                LastErrorCode = @errCode,
                LastErrorMessage = @errMsg,
                UpdatedAt = SYSUTCDATETIME()
            WHERE Id = @id
          `);

        if (job.CampaignId) {
          await pool
            .request()
            .input("cid", job.CampaignId)
            .query(`
              UPDATE dbo.Campaigns
              SET Status = 'PAUSED', PausedAt = SYSUTCDATETIME(), UpdatedAt = SYSUTCDATETIME()
              WHERE Id = @cid AND Status IN ('RUNNING', 'QUEUED', 'DEGRADED')
            `);
          await recordAuditLog({
            actionType: "AUTO_PAUSE_CAMPAIGN_PROVIDER_ALERT",
            entityType: "Campaign",
            entityId: job.CampaignId,
            summary: `Auto-paused campaign #${job.CampaignId} due to ${sendResult.outcome}: ${sendResult.errorMessage}`,
          });
        }

        return { jobId: job.Id, outcome: sendResult.outcome };
      }

      // 6D. Standard failure -> Record component failure, check fallback or retry
      if (sendResult.providerStateImpact) {
        await recordComponentOutcome(
          componentId,
          {
            status: sendResult.providerStateImpact,
            success: false,
            latencyMs: sendResult.latencyMs,
            errorCode: sendResult.errorCode,
            errorMessage: sendResult.errorMessage,
          },
          settings.circuitBreaker
        );
      }

      const nextRetryCount = (Number(job.RetryCount) || 0) + 1;
      const canRetry = Boolean(sendResult.retryable) && nextRetryCount <= (Number(job.MaxRetries) || 3);

      // If primary gateway is unreachable or retries exhausted, check fallback policy first
      if (!canRetry || sendResult.providerStateImpact === CONNECTION_STATES.DISCONNECTED) {
        const fbRes = await tryTriggerFallbackForJob(
          pool,
          job,
          sendResult.errorMessage || sendResult.errorCode,
          settings
        );
        if (fbRes.triggered) {
          return {
            jobId: job.Id,
            outcome: JOB_STATUSES.FALLBACK_TRIGGERED,
            fallbackJobId: fbRes.fallbackJobId,
          };
        }
      }

      if (canRetry) {
        const baseDelaySec =
          job.Channel === CHANNELS.WHATSAPP
            ? Number(settings.whatsappRateLimit?.retryDelaySec) || 60
            : Number(settings.smsRateLimit?.retryDelaySec) || 60;
        const backoffSec = baseDelaySec * Math.pow(2, nextRetryCount - 1);
        const nextRetryAt = new Date(Date.now() + backoffSec * 1000);

        await pool
          .request()
          .input("id", job.Id)
          .input("rc", nextRetryCount)
          .input("nextAt", nextRetryAt)
          .input("errCode", sendResult.errorCode || "SEND_FAILED")
          .input("errMsg", sendResult.errorMessage || "Delivery attempt failed")
          .query(`
            UPDATE dbo.NotificationQueue
            SET Status = 'RETRYING',
                RetryCount = @rc,
                NextRetryAt = @nextAt,
                LockedAt = NULL,
                LockedBy = NULL,
                LockExpiresAt = NULL,
                LastErrorCode = @errCode,
                LastErrorMessage = @errMsg,
                UpdatedAt = SYSUTCDATETIME()
            WHERE Id = @id
          `);

        return { jobId: job.Id, outcome: JOB_STATUSES.RETRYING };
      }

      // Permanent failure after retries exhausted
      await pool
        .request()
        .input("id", job.Id)
        .input("rc", nextRetryCount)
        .input("errCode", sendResult.errorCode || "SEND_FAILED")
        .input("errMsg", sendResult.errorMessage || "Delivery failed permanently")
        .query(`
          UPDATE dbo.NotificationQueue
          SET Status = 'FAILED',
              RetryCount = @rc,
              LockedAt = NULL,
              LockedBy = NULL,
              LockExpiresAt = NULL,
              LastErrorCode = @errCode,
              LastErrorMessage = @errMsg,
              UpdatedAt = SYSUTCDATETIME()
          WHERE Id = @id
        `);

      return { jobId: job.Id, outcome: JOB_STATUSES.FAILED };
    } finally {
      this.inFlightCount--;
    }
  }

  updateChannelPacingAfterSend(channel, settings) {
    if (!this.enforcePacing) return;

    const rateCfg =
      channel === CHANNELS.WHATSAPP ? settings.whatsappRateLimit : settings.smsRateLimit;
    const tracker = this.channelTrackers[channel];
    tracker.sentInCurrentBatch += 1;

    const batchSize = Math.max(1, Number(rateCfg?.batchSize) || 5);
    const interDelayMs = Math.max(0, Number(rateCfg?.interMessageDelaySec) ?? 15) * 1000;
    const breakMs = Math.max(0, Number(rateCfg?.batchBreakSec) ?? 60) * 1000;

    if (tracker.sentInCurrentBatch >= batchSize) {
      tracker.sentInCurrentBatch = 0;
      tracker.nextAllowedSendAt = Date.now() + breakMs;
    } else {
      tracker.nextAllowedSendAt = Date.now() + interDelayMs;
    }
  }

  /**
   * Executes one complete, deterministic worker cycle:
   *  1. Verify SQL Server health (handle outage & recovery reconciliation)
   *  2. Record worker heartbeat
   *  3. Recover expired locks & promote due scheduled campaigns
   *  4. Independently check & process WhatsApp and SMS queues
   *  5. Reconcile completed campaign states
   */
  async processTick() {
    const settings = await getSystemSettings();

    // 1. Check SQL Server connectivity FIRST (Part 4.3)
    const sqlHealth = await checkSqlServerHealth(settings.circuitBreaker);
    if (sqlHealth.status !== CONNECTION_STATES.CONNECTED) {
      this.wasDbDisconnected = true;
      const maxBackoff = Number(settings.worker?.dbBackoffMaxMs) || 60000;
      this.currentDbBackoffMs = Math.min(maxBackoff, this.currentDbBackoffMs * 2);
      return {
        status: "DB_OFFLINE",
        backoffMs: this.currentDbBackoffMs,
        error: sqlHealth.errorMessage,
      };
    }

    const pool = await connectDB();

    // If SQL Server just reconnected after an outage, run full recovery sequence (Part 4.3)
    let reconnectedRecovery = null;
    if (this.wasDbDisconnected) {
      this.wasDbDisconnected = false;
      this.currentDbBackoffMs = Number(settings.worker?.dbBackoffInitialMs) || 2000;
      reconnectedRecovery = await recoverExpiredLocksAndScheduledCampaigns(pool);
      await recordAuditLog({
        actionType: "SQL_RECONNECTED_RECOVERY",
        entityType: "Worker",
        entityId: this.workerId,
        summary: `SQL Server reconnected; recovered ${reconnectedRecovery.recoveredLocks} expired lock(s)`,
        details: reconnectedRecovery,
      });
    } else {
      await recoverExpiredLocksAndScheduledCampaigns(pool);
    }

    await recordWorkerHeartbeat({ workerId: this.workerId });

    const results = {
      status: "OK",
      reconnectedRecovery,
      whatsapp: [],
      sms: [],
      fallbacksTriggered: 0,
    };

    const tz = settings.general?.defaultTimezone || "Asia/Kolkata";

    // 2. Independent WhatsApp Dispatch Pipeline
    if (this.isWithinOperationalWindow(settings.whatsappRateLimit, tz)) {
      const nowMs = Date.now();
      const waTracker = this.channelTrackers[CHANNELS.WHATSAPP];

      if (!this.enforcePacing || nowMs >= waTracker.nextAllowedSendAt) {
        const cbCheck = canDispatchToComponent(COMPONENT_IDS.OPENWA, settings.circuitBreaker);
        if (cbCheck.allowed) {
          const waHealth = await checkOpenWaHealth(settings.circuitBreaker);
          if (waHealth.status === CONNECTION_STATES.CONNECTED) {
            const concurrency = Math.max(1, Number(settings.whatsappRateLimit?.maxConcurrent) || 1);
            const claimed = await this.claimJobsForChannel(
              pool,
              CHANNELS.WHATSAPP,
              concurrency,
              settings.worker?.lockTimeoutSec
            );
            for (const job of claimed) {
              const r = await this.processSingleJob(pool, job, settings);
              results.whatsapp.push(r);
            }
          } else {
            // OpenWA is disconnected: evaluate configured SMS fallback for eligible pending WhatsApp jobs!
            const fb = await this.evaluateOfflineGatewayFallbacks(
              pool,
              CHANNELS.WHATSAPP,
              waHealth.errorMessage || `OpenWA ${waHealth.status}`,
              settings
            );
            results.fallbacksTriggered += fb.triggeredCount;
          }
        } else {
          const fb = await this.evaluateOfflineGatewayFallbacks(
            pool,
            CHANNELS.WHATSAPP,
            cbCheck.reason,
            settings
          );
          results.fallbacksTriggered += fb.triggeredCount;
        }
      }
    }

    // 3. Independent SMS Dispatch Pipeline
    if (this.isWithinOperationalWindow(settings.smsRateLimit, tz)) {
      const nowMs = Date.now();
      const smsTracker = this.channelTrackers[CHANNELS.SMS];

      if (!this.enforcePacing || nowMs >= smsTracker.nextAllowedSendAt) {
        const cbCheck = canDispatchToComponent(COMPONENT_IDS.TEXTBEE, settings.circuitBreaker);
        if (cbCheck.allowed) {
          const smsHealth = await checkTextBeeHealth(settings.circuitBreaker);
          if (smsHealth.status === CONNECTION_STATES.CONNECTED) {
            const concurrency = Math.max(1, Number(settings.smsRateLimit?.maxConcurrent) || 1);
            const claimed = await this.claimJobsForChannel(
              pool,
              CHANNELS.SMS,
              concurrency,
              settings.worker?.lockTimeoutSec
            );
            for (const job of claimed) {
              const r = await this.processSingleJob(pool, job, settings);
              results.sms.push(r);
            }
          } else {
            // TextBee is disconnected: evaluate configured WhatsApp fallback for eligible pending SMS jobs!
            const fb = await this.evaluateOfflineGatewayFallbacks(
              pool,
              CHANNELS.SMS,
              smsHealth.errorMessage || `TextBee ${smsHealth.status}`,
              settings
            );
            results.fallbacksTriggered += fb.triggeredCount;
          }
        } else {
          const fb = await this.evaluateOfflineGatewayFallbacks(
            pool,
            CHANNELS.SMS,
            cbCheck.reason,
            settings
          );
          results.fallbacksTriggered += fb.triggeredCount;
        }
      }
    }

    // 4. Reconcile campaign completion states
    await reconcileCampaignStatuses(pool);

    return results;
  }

  async startLoop() {
    if (this.running) return;
    this.running = true;
    this.shuttingDown = false;
    console.log(`🚀 CITN Notification Worker started (${this.workerId})`);

    while (this.running && !this.shuttingDown) {
      let sleepMs = 5000;
      try {
        const settings = await getSystemSettings();
        if (settings.worker?.enabled === false) {
          sleepMs = 10000;
        } else {
          const tickResult = await this.processTick();
          if (tickResult.status === "DB_OFFLINE") {
            sleepMs = tickResult.backoffMs || 5000;
            console.warn(
              `⚠️ [Worker] SQL Server unreachable (${tickResult.error}). Retrying in ${sleepMs}ms...`
            );
          } else {
            sleepMs = Number(settings.worker?.pollIntervalMs) || 3000;
          }
        }
      } catch (err) {
        console.error("❌ [Worker] Cycle error:", err.message);
        sleepMs = 5000;
      }

      if (!this.shuttingDown) {
        await new Promise((resolve) => setTimeout(resolve, sleepMs));
      }
    }
  }

  async stopGracefully() {
    console.log(`🛑 Stopping CITN Notification Worker (${this.workerId})...`);
    this.shuttingDown = true;
    this.running = false;

    const deadline = Date.now() + 15000;
    while (this.inFlightCount > 0 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 200));
    }

    try {
      await recordComponentOutcome(COMPONENT_IDS.WORKER, {
        status: CONNECTION_STATES.DISCONNECTED,
        success: false,
        errorCode: "WORKER_STOPPED",
        errorMessage: "Worker stopped gracefully",
        workerPid: process.pid,
      });
    } catch {
      // ignore if DB unreachable during shutdown
    }
    console.log("✅ CITN Notification Worker stopped cleanly.");
  }
}

// Run as standalone process when invoked directly (`node src/worker/notificationWorker.js`)
if (require.main === module) {
  require("dotenv").config();
  const { ensureCommunicationSchema } = require("../scripts/ensureCommunicationSchema");

  const worker = new NotificationWorker();

  const handleSignal = async () => {
    await worker.stopGracefully();
    process.exit(0);
  };

  process.on("SIGINT", handleSignal);
  process.on("SIGTERM", handleSignal);

  (async () => {
    try {
      await ensureCommunicationSchema();
    } catch (err) {
      console.warn("⚠️ Startup schema verify deferred until DB reconnects:", err.message);
    }
    await worker.startLoop();
  })();
}

module.exports = { NotificationWorker };
