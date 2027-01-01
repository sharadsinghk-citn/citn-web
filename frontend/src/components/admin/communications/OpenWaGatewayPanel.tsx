"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ExternalLink,
  LogOut,
  MessageCircle,
  Play,
  QrCode,
  RefreshCw,
  Square,
} from "lucide-react";
import { commFetch, formatDateTime } from "./api";

type GatewayState =
  | "NOT_CONFIGURED"
  | "UNREACHABLE"
  | "AUTH_ERROR"
  | "SESSION_MISSING"
  | "STOPPED"
  | "STARTING"
  | "QR_PENDING"
  | "CONNECTED"
  | "NEEDS_ATTENTION";

interface OpenWaStatus {
  configured: boolean;
  state: GatewayState;
  sessionName: string | null;
  dashboardUrl: string | null;
  checkedAt: string;
  message: string | null;
  session: {
    id: string | null;
    name: string | null;
    status: string | null;
    phone: string | null;
    pushName: string | null;
    connectedAt: string | null;
    lastActive: string | null;
    lastError: string | null;
  } | null;
}

const STATE_META: Record<GatewayState, { label: string; badge: string }> = {
  CONNECTED: { label: "Connected", badge: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  QR_PENDING: { label: "Waiting for QR scan", badge: "bg-amber-100 text-amber-800 border-amber-200" },
  STARTING: { label: "Starting…", badge: "bg-sky-100 text-sky-800 border-sky-200" },
  STOPPED: { label: "Stopped", badge: "bg-stone-100 text-stone-700 border-stone-200" },
  NEEDS_ATTENTION: { label: "Needs attention", badge: "bg-orange-100 text-orange-800 border-orange-200" },
  UNREACHABLE: { label: "OpenWA unreachable", badge: "bg-red-100 text-red-800 border-red-200" },
  AUTH_ERROR: { label: "API key rejected", badge: "bg-red-100 text-red-800 border-red-200" },
  SESSION_MISSING: { label: "Session not found", badge: "bg-red-100 text-red-800 border-red-200" },
  NOT_CONFIGURED: { label: "Not configured", badge: "bg-stone-100 text-stone-600 border-stone-200" },
};

const STATUS_POLL_MS = 10000;
const QR_POLL_MS = 4000;

export default function OpenWaGatewayPanel() {
  const [status, setStatus] = useState<OpenWaStatus | null>(null);
  const [qrImage, setQrImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  const loadStatus = useCallback(async () => {
    try {
      const next = await commFetch<OpenWaStatus>("openwa/status");
      if (!mounted.current) return;
      setStatus(next);
      setError(null);
    } catch (err: any) {
      if (mounted.current) setError(err?.message || "Could not load OpenWA status");
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    loadStatus();
    const timer = setInterval(loadStatus, STATUS_POLL_MS);
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, [loadStatus]);

  // QR is only fetched while the admin is actually pairing a phone.
  const pairing = status?.state === "QR_PENDING";
  useEffect(() => {
    if (!pairing) {
      setQrImage(null);
      return;
    }
    let cancelled = false;
    const fetchQr = async () => {
      try {
        const qr = await commFetch<{ ready: boolean; qrImage: string | null }>("openwa/qr");
        if (!cancelled) setQrImage(qr.ready ? qr.qrImage : null);
      } catch {
        if (!cancelled) setQrImage(null);
      }
    };
    fetchQr();
    const timer = setInterval(fetchQr, QR_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [pairing]);

  const runAction = async (action: "start" | "stop" | "logout") => {
    if (action === "stop" && !window.confirm("Stop the WhatsApp session? Queued messages will wait until it is started again.")) return;
    if (action === "logout" && !window.confirm("Log out and unlink this WhatsApp account? A new QR scan will be needed to reconnect.")) return;
    setBusy(action);
    setError(null);
    try {
      const next = await commFetch<OpenWaStatus>(`openwa/session/${action}`, { method: "POST" });
      setStatus(next);
    } catch (err: any) {
      setError(err?.message || `Could not ${action} the session`);
    } finally {
      setBusy(null);
    }
  };

  const meta = status ? STATE_META[status.state] || STATE_META.NEEDS_ATTENTION : null;
  const state = status?.state;
  const canStart = state !== undefined && ["STOPPED", "NEEDS_ATTENTION", "UNREACHABLE"].includes(state);
  const canStop = state === "CONNECTED" || state === "STARTING" || state === "QR_PENDING";
  const canLogout = state === "CONNECTED" || state === "QR_PENDING";

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col justify-between gap-3 border-b border-stone-100 pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900">
            <MessageCircle size={18} className="text-emerald-700" />
            OpenWA WhatsApp Gateway
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Self-hosted gateway (no Docker). Start, stop and pair the WhatsApp session used for notifications from here.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status?.dashboardUrl && (
            <a
              href={status.dashboardUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <ExternalLink size={14} />
              Open full OpenWA dashboard
            </a>
          )}
          <button
            onClick={loadStatus}
            disabled={loading || busy !== null}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>
      )}

      {status && meta && (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${meta.badge}`}>{meta.label}</span>
              <span className="text-xs text-stone-500">Session: {status.sessionName || "—"}</span>
              <span className="text-xs text-stone-400">Checked {formatDateTime(status.checkedAt)}</span>
            </div>

            {status.message && <p className="text-sm text-stone-700">{status.message}</p>}

            {status.session && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-stone-500">Linked number</dt>
                  <dd className="font-medium text-stone-900">{status.session.phone || "Not linked"}</dd>
                </div>
                <div>
                  <dt className="text-stone-500">Account name</dt>
                  <dd className="font-medium text-stone-900">{status.session.pushName || "—"}</dd>
                </div>
                <div>
                  <dt className="text-stone-500">Last active</dt>
                  <dd className="font-medium text-stone-900">{formatDateTime(status.session.lastActive)}</dd>
                </div>
                {status.session.lastError && (
                  <div className="col-span-2 sm:col-span-3">
                    <dt className="text-stone-500">Last error</dt>
                    <dd className="break-words text-red-700">{status.session.lastError}</dd>
                  </div>
                )}
              </dl>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {canStart && (
                <button
                  onClick={() => runAction("start")}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Play size={14} />
                  {busy === "start" ? "Starting…" : "Start session"}
                </button>
              )}
              {canStop && (
                <button
                  onClick={() => runAction("stop")}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                >
                  <Square size={14} />
                  {busy === "stop" ? "Stopping…" : "Stop session"}
                </button>
              )}
              {canLogout && (
                <button
                  onClick={() => runAction("logout")}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  <LogOut size={14} />
                  {busy === "logout" ? "Logging out…" : "Log out & unlink"}
                </button>
              )}
            </div>
          </div>

          <div className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-stone-200 bg-stone-50/60 p-4">
            {pairing && qrImage ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrImage} alt="WhatsApp pairing QR code" className="h-56 w-56 rounded-lg bg-white p-2" />
                <p className="mt-2 text-center text-xs text-stone-600">
                  WhatsApp → Linked devices → Link a device, then scan. The code refreshes automatically.
                </p>
              </>
            ) : pairing ? (
              <p className="flex items-center gap-2 text-xs text-stone-500">
                <QrCode size={14} /> Waiting for QR code…
              </p>
            ) : (
              <p className="text-center text-xs text-stone-500">
                {state === "CONNECTED"
                  ? "Session is linked and ready to send."
                  : "QR pairing appears here when the session is started and needs a scan."}
              </p>
            )}
          </div>
        </div>
      )}

      {!status && loading && <p className="mt-4 text-xs text-stone-500">Checking OpenWA…</p>}
    </section>
  );
}
