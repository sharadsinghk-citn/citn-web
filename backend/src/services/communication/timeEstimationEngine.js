/**
 * Sending Time Estimation Engine (Part 10.1 - 10.3)
 *
 * Models independent parallel WhatsApp & SMS worker pipelines accurately:
 *   - Does NOT naively sum WhatsApp + SMS durations when channels operate concurrently!
 *   - Accounts for batch sizes, inter-message intervals, batch break intervals,
 *     provider response overhead, and retry buffer.
 *   - Supports dynamic live recalculation during active/paused campaigns.
 */

const { DEFAULT_SYSTEM_SETTINGS, CONNECTION_STATES } = require("./constants");

function computeSingleChannelSeconds(jobCount, rateConfig, avgLatencyMsOverride = null) {
  const count = Math.max(0, Number(jobCount) || 0);
  if (count === 0) {
    return {
      jobCount: 0,
      batches: 0,
      messageIntervalTotalSec: 0,
      batchBreaksTotalSec: 0,
      providerOverheadSec: 0,
      retryBufferSec: 0,
      totalSeconds: 0,
    };
  }

  const batchSize = Math.max(1, Number(rateConfig?.batchSize) || 5);
  const interMessageDelaySec = Math.max(0, Number(rateConfig?.interMessageDelaySec) ?? 15);
  const batchBreakSec = Math.max(0, Number(rateConfig?.batchBreakSec) ?? 60);
  const concurrency = Math.max(1, Number(rateConfig?.maxConcurrent) || 1);
  const avgOverheadSec =
    (avgLatencyMsOverride !== null && avgLatencyMsOverride !== undefined
      ? Number(avgLatencyMsOverride)
      : Number(rateConfig?.avgProviderOverheadMs) || 1000) / 1000;

  const batches = Math.ceil(count / batchSize);
  const numBatchBreaks = Math.max(0, batches - 1);

  // Within a batch of N items, (count - 1) inter-message waits occur across the run,
  // minus breaks that replace the inter-message delay between batches.
  const interMessageTransitions = Math.max(0, count - 1 - numBatchBreaks);

  const messageIntervalTotalSec = (interMessageTransitions * interMessageDelaySec) / concurrency;
  const batchBreaksTotalSec = numBatchBreaks * batchBreakSec;
  const providerOverheadSec = (count * avgOverheadSec) / concurrency;

  // Conservative 8% expected retry/jitter buffer
  const baseSec = messageIntervalTotalSec + batchBreaksTotalSec + providerOverheadSec;
  const retryBufferSec = Math.ceil(baseSec * 0.08);
  const totalSeconds = Math.ceil(baseSec + retryBufferSec);

  return {
    jobCount: count,
    batches,
    messageIntervalTotalSec: Math.round(messageIntervalTotalSec),
    batchBreaksTotalSec: Math.round(batchBreaksTotalSec),
    providerOverheadSec: Math.round(providerOverheadSec),
    retryBufferSec,
    totalSeconds,
  };
}

function formatDurationHuman(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s === 0) return "0s";
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const parts = [];
  if (hrs > 0) parts.push(`${hrs}h`);
  if (mins > 0) parts.push(`${mins}m`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);
  return parts.join(" ");
}

/**
 * Static pre-send campaign estimation (Part 10.1 & 10.2).
 */
function estimateCampaignDuration({
  totalRecipients = 0,
  whatsappJobs = 0,
  smsJobs = 0,
  excludedCount = 0,
  whatsappRateLimit = DEFAULT_SYSTEM_SETTINGS.whatsappRateLimit,
  smsRateLimit = DEFAULT_SYSTEM_SETTINGS.smsRateLimit,
  parallelChannels = true,
  now = new Date(),
}) {
  const waEst = computeSingleChannelSeconds(whatsappJobs, whatsappRateLimit);
  const smsEst = computeSingleChannelSeconds(smsJobs, smsRateLimit);

  // Independent parallel channel dispatchers complete in max(WA, SMS), not WA + SMS!
  const estimatedCompletionSeconds = parallelChannels
    ? Math.max(waEst.totalSeconds, smsEst.totalSeconds)
    : waEst.totalSeconds + smsEst.totalSeconds;

  const retryBufferSeconds = parallelChannels
    ? Math.max(waEst.retryBufferSec, smsEst.retryBufferSec)
    : waEst.retryBufferSec + smsEst.retryBufferSec;

  const estimatedCompletionAt = new Date(
    now.getTime() + estimatedCompletionSeconds * 1000
  ).toISOString();

  return {
    isApproximate: true,
    disclaimer:
      "Approximate completion estimate based on configured pacing; not a guaranteed delivery time.",
    totalRecipients,
    totalWhatsappJobs: whatsappJobs,
    totalSmsJobs: smsJobs,
    totalMessageJobs: whatsappJobs + smsJobs,
    estimatedEligibleMessages: whatsappJobs + smsJobs,
    estimatedExcludedMessages: excludedCount,
    estimatedRetryBufferSeconds: retryBufferSeconds,
    estimatedCompletionSeconds,
    estimatedCompletionFormatted: formatDurationHuman(estimatedCompletionSeconds),
    formattedDuration: formatDurationHuman(estimatedCompletionSeconds),
    estimatedCompletionAt,
    channels: {
      whatsapp: {
        ...waEst,
        formatted: formatDurationHuman(waEst.totalSeconds),
        formattedDuration: formatDurationHuman(waEst.totalSeconds),
      },
      sms: {
        ...smsEst,
        formatted: formatDurationHuman(smsEst.totalSeconds),
        formattedDuration: formatDurationHuman(smsEst.totalSeconds),
      },
    },
  };
}

/**
 * Dynamic live campaign estimation (Part 10.3).
 */
function estimateLiveCampaignProgress({
  campaign,
  pendingWhatsappJobs = 0,
  pendingSmsJobs = 0,
  retryingJobs = 0,
  avgWhatsappLatencyMs = null,
  avgSmsLatencyMs = null,
  whatsappGatewayStatus = CONNECTION_STATES.CONNECTED,
  smsGatewayStatus = CONNECTION_STATES.CONNECTED,
  whatsappRateLimit = DEFAULT_SYSTEM_SETTINGS.whatsappRateLimit,
  smsRateLimit = DEFAULT_SYSTEM_SETTINGS.smsRateLimit,
  now = new Date(),
}) {
  const startedAt = campaign?.StartedAt ? new Date(campaign.StartedAt) : null;
  const pausedSec = Number(campaign?.AccumulatedPausedSeconds) || 0;
  const activePauseExtraSec =
    campaign?.Status === "PAUSED" && campaign?.PausedAt
      ? Math.max(0, Math.round((now.getTime() - new Date(campaign.PausedAt).getTime()) / 1000))
      : 0;

  const wallElapsedSec = startedAt
    ? Math.max(0, Math.round((now.getTime() - startedAt.getTime()) / 1000))
    : 0;
  const activeElapsedSeconds = Math.max(0, wallElapsedSec - pausedSec - activePauseExtraSec);

  const waRem = computeSingleChannelSeconds(
    pendingWhatsappJobs,
    whatsappRateLimit,
    avgWhatsappLatencyMs
  );
  const smsRem = computeSingleChannelSeconds(
    pendingSmsJobs,
    smsRateLimit,
    avgSmsLatencyMs
  );

  // Add retry delay overhead for currently retrying jobs
  const retryExtraSec =
    retryingJobs > 0
      ? Math.min(retryingJobs, 5) * (Number(whatsappRateLimit?.retryDelaySec) || 60)
      : 0;

  const remainingSeconds = Math.max(waRem.totalSeconds, smsRem.totalSeconds) + retryExtraSec;
  const currentTotalEstimateSec = activeElapsedSeconds + remainingSeconds;

  const gatewayBlocked =
    (pendingWhatsappJobs > 0 && whatsappGatewayStatus !== CONNECTION_STATES.CONNECTED) ||
    (pendingSmsJobs > 0 && smsGatewayStatus !== CONNECTION_STATES.CONNECTED);

  return {
    isApproximate: true,
    initialEstimateSeconds: campaign?.InitialEstimatedSeconds ?? null,
    initialEstimateFormatted:
      campaign?.InitialEstimatedSeconds != null
        ? formatDurationHuman(campaign.InitialEstimatedSeconds)
        : null,
    currentEstimateSeconds: currentTotalEstimateSec,
    currentEstimateFormatted: formatDurationHuman(currentTotalEstimateSec),
    actualElapsedSeconds: wallElapsedSec,
    actualElapsedFormatted: formatDurationHuman(wallElapsedSec),
    activeProcessingSeconds: activeElapsedSeconds,
    pausedSeconds: pausedSec + activePauseExtraSec,
    remainingSeconds,
    remainingFormatted: gatewayBlocked
      ? `${formatDurationHuman(remainingSeconds)} (awaiting gateway)`
      : formatDurationHuman(remainingSeconds),
    formattedRemainingDuration: gatewayBlocked
      ? `${formatDurationHuman(remainingSeconds)} (awaiting gateway)`
      : formatDurationHuman(remainingSeconds),
    estimatedCompletionAt:
      remainingSeconds > 0 && campaign?.Status !== "PAUSED" && !gatewayBlocked
        ? new Date(now.getTime() + remainingSeconds * 1000).toISOString()
        : null,
    gatewayBlocked,
  };
}

module.exports = {
  computeSingleChannelSeconds,
  estimateCampaignDuration,
  estimateLiveCampaignProgress,
  formatDurationHuman,
};
