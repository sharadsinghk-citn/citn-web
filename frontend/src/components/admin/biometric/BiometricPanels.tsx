"use client";

import { useEffect, useState, useCallback } from "react";
import { bioFetch, BiometricApiError, studentName, todayISO } from "./biometricApi";

type Msg = { kind: "ok" | "err"; text: string } | null;

const card = "rounded-xl border bg-white p-4 shadow-sm";
const btn = "rounded-lg bg-slate-900 px-3 py-2 text-sm text-white disabled:opacity-50";
const btnGhost = "rounded-lg border px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50";
const input = "rounded-lg border px-3 py-2 text-sm";
const th = "px-3 py-2 text-left text-xs font-semibold uppercase text-slate-500";
const td = "px-3 py-2 text-sm";

function Notice({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <div className={`rounded-lg px-3 py-2 text-sm ${msg.kind === "ok" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
      {msg.text}
    </div>
  );
}

function errText(e: unknown) {
  if (e instanceof BiometricApiError) return e.status === 409 ? e.message : `${e.message} (${e.status})`;
  return (e as Error)?.message || "Something went wrong";
}

/* ---------------------------------------------------------------------------
 * 1. Device and sync
 * ------------------------------------------------------------------------- */
export function DeviceSyncPanel() {
  const [status, setStatus] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [lastSync, setLastSync] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const [s, h] = await Promise.all([bioFetch("status"), bioFetch<{ runs: any[] }>("sync/history")]);
      setStatus(s);
      setHistory(h.runs);
    } catch (e) {
      setMsg({ kind: "err", text: errText(e) });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ kind: "err", text: errText(e) });
    } finally {
      setBusy(null);
      load();
    }
  }

  const connected = status?.connection?.ok;

  return (
    <div className="space-y-4">
      <Notice msg={msg} />
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">Device</p>
            <p className="font-medium">
              eSSL X2008 at {status?.ip || "…"}{" "}
              <span className={connected ? "text-green-700" : "text-red-700"}>
                {status ? (connected ? "● connected" : "● not reachable") : ""}
              </span>
            </p>
            {status && !connected && <p className="text-xs text-red-700">{status.connection?.message}</p>}
            {status && (
              <p className="text-xs text-slate-500">
                Auto-sync: {status.autoSync?.enabled ? `on, every ${status.autoSync.intervalSeconds}s` : "off (manual only)"} · Recent days rebuilt on each sync: {status.recomputeWindowDays}
              </p>
            )}
            {status?.connection?.ok && (
              <p className="text-xs text-slate-500">
                Users on device: {status.connection.userCount ?? "—"} · Punches on device: {status.connection.logCount ?? "—"}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={btnGhost} disabled={!!busy} onClick={() => run("test", async () => {
              const r = await bioFetch("devices/test", { method: "POST" });
              setMsg({ kind: "ok", text: `Connected. Users: ${r.userCount ?? "—"}, punches: ${r.logCount ?? "—"}` });
            })}>
              {busy === "test" ? "Testing…" : "Test connection"}
            </button>
            <button className={btnGhost} disabled={!!busy} onClick={() => run("users", async () => {
              const r = await bioFetch("devices/users/refresh", { method: "POST" });
              setMsg({ kind: "ok", text: `Device users: ${r.deviceUsers}. New added to CITN: ${r.added}. Map them in Users & Mapping.` });
            })}>
              {busy === "users" ? "Reading…" : "Refresh device users"}
            </button>
            <button className={btn} disabled={!!busy || status?.syncRunning} onClick={() => run("sync", async () => {
              const r = await bioFetch("sync", { method: "POST" });
              setLastSync(r);
              setMsg({
                kind: r.status === "FAILED" ? "err" : "ok",
                text: `Sync ${r.status}. Fetched ${r.fetched}, new ${r.inserted}, skipped ${r.skipped}, days written ${r.daysWritten}, unmapped ${r.unmapped}.`,
              });
            })}>
              {busy === "sync" || status?.syncRunning ? "Syncing…" : "Sync now"}
            </button>
          </div>
        </div>
        {lastSync?.status === "PARTIAL" && (
          <p className="mt-3 text-sm text-amber-700">
            Some punches belong to device users that are not mapped to a student yet. They were stored but not counted. Map them in Users & Mapping, then sync again.
          </p>
        )}
      </div>

      <div className={card}>
        <p className="mb-2 font-medium">Recent syncs</p>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead><tr>
              <th className={th}>Started</th><th className={th}>Status</th><th className={th}>Fetched</th>
              <th className={th}>New</th><th className={th}>Skipped</th><th className={th}>Error</th>
            </tr></thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.Id} className="border-t">
                  <td className={td}>{h.SyncStartedAt ? new Date(h.SyncStartedAt).toLocaleString() : "—"}</td>
                  <td className={td}>{h.SyncStatus}</td>
                  <td className={td}>{h.RecordsFetched}</td>
                  <td className={td}>{h.RecordsInserted}</td>
                  <td className={td}>{h.RecordsSkipped}</td>
                  <td className={`${td} max-w-xs truncate text-red-700`} title={h.ErrorMessage || ""}>{h.ErrorMessage || ""}</td>
                </tr>
              ))}
              {history.length === 0 && <tr><td className={td} colSpan={6}>No syncs yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * 2. Users and mapping
 * ------------------------------------------------------------------------- */
export function UsersMappingPanel() {
  const [filter, setFilter] = useState<"all" | "unmapped" | "mapped">("unmapped");
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState<any[]>([]);
  const [conflicts, setConflicts] = useState<any>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [picking, setPicking] = useState<any>(null); // biometric user row being mapped
  const [studentQ, setStudentQ] = useState("");
  const [students, setStudents] = useState<any[]>([]);

  const load = useCallback(async () => {
    try {
      const q = new URLSearchParams({ filter, search });
      const [u, c] = await Promise.all([bioFetch<{ users: any[] }>(`users?${q}`), bioFetch("users/conflicts")]);
      setUsers(u.users);
      setConflicts(c);
    } catch (e) {
      setMsg({ kind: "err", text: errText(e) });
    }
  }, [filter, search]);

  useEffect(() => {
    load();
  }, [load]);

  async function searchStudents(q: string) {
    setStudentQ(q);
    if (q.trim().length < 2) return setStudents([]);
    try {
      const r = await bioFetch<{ students: any[] }>(`students/search?q=${encodeURIComponent(q.trim())}`);
      setStudents(r.students);
    } catch (e) {
      setMsg({ kind: "err", text: errText(e) });
    }
  }

  // target is passed explicitly (not read from state), so buttons can call this directly.
  async function assign(target: any, student: any | null) {
    setMsg(null);
    try {
      if (student === null) {
        await bioFetch(`users/${target.Id}/map`, { method: "PUT", body: JSON.stringify({ studentId: null }) });
        setMsg({ kind: "ok", text: `Device user ${target.DeviceUserId} unmapped.` });
      } else if (target.Id) {
        await bioFetch(`users/${target.Id}/map`, { method: "PUT", body: JSON.stringify({ studentId: student.StudentId }) });
        setMsg({ kind: "ok", text: `Device user ${target.DeviceUserId} mapped to ${student.RegistrationNumber}.` });
      } else {
        await bioFetch("users/map", { method: "POST", body: JSON.stringify({ deviceUserId: target.DeviceUserId, studentId: student.StudentId }) });
        setMsg({ kind: "ok", text: `Device user ${target.DeviceUserId} mapped to ${student.RegistrationNumber}.` });
      }
      setPicking(null);
      setStudents([]);
      setStudentQ("");
      load();
    } catch (e) {
      setMsg({ kind: "err", text: errText(e) });
    }
  }

  const conflictCount = (conflicts?.studentsWithMultipleDeviceUsers?.length || 0) + (conflicts?.duplicateDeviceUsers?.length || 0);

  return (
    <div className="space-y-4">
      <Notice msg={msg} />
      {conflictCount > 0 && (
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {conflictCount} mapping conflict(s) need review. A student is linked to more than one device user.
        </div>
      )}

      <div className={`${card} flex flex-wrap items-end gap-3`}>
        <label className="text-sm">
          <span className="mb-1 block text-slate-500">Show</span>
          <select className={input} value={filter} onChange={(e) => setFilter(e.target.value as any)}>
            <option value="unmapped">Unmapped</option>
            <option value="mapped">Mapped</option>
            <option value="all">All</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-slate-500">Search</span>
          <input className={input} placeholder="Device ID, reg. no., name" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      <div className={card}>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead><tr>
              <th className={th}>Device user ID</th><th className={th}>Mapped student</th><th className={th}>Reg. no.</th><th className={th}></th>
            </tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={`${u.Id ?? "x"}-${u.DeviceUserId}`} className="border-t">
                  <td className={td}>{u.DeviceUserId}</td>
                  <td className={td}>{u.StudentId ? studentName(u) : <span className="text-slate-400">not mapped</span>}</td>
                  <td className={td}>{u.RegistrationNumber || "—"}</td>
                  <td className={`${td} text-right`}>
                    <button className={btnGhost} onClick={() => { setPicking(u); setStudents([]); setStudentQ(""); }}>
                      {u.StudentId ? "Change" : "Map"}
                    </button>
                    {u.StudentId ? (
                      <button className={`${btnGhost} ml-2`} onClick={() => assign(u, null)}>Unmap</button>
                    ) : null}
                  </td>
                </tr>
              ))}
              {users.length === 0 && <tr><td className={td} colSpan={4}>No device users here. Use Refresh device users on the Device tab.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {picking && (
        <div className={`${card} space-y-3`}>
          <p className="font-medium">Map device user {picking.DeviceUserId} to a student</p>
          <p className="text-xs text-slate-500">Search by registration number or name. Pick the student yourself. Names are never matched automatically.</p>
          <div className="flex gap-2">
            <input className={`${input} flex-1`} placeholder="Type at least 2 characters" value={studentQ} onChange={(e) => searchStudents(e.target.value)} />
            <button className={btnGhost} onClick={() => { setPicking(null); setStudents([]); }}>Cancel</button>
          </div>
          <ul className="divide-y">
            {students.map((s) => (
              <li key={s.StudentId} className="flex items-center justify-between py-2">
                <span className="text-sm">{studentName(s)} <span className="text-slate-500">· {s.RegistrationNumber}</span></span>
                <button className={btn} onClick={() => assign(picking, s)}>Select</button>
              </li>
            ))}
            {studentQ.trim().length >= 2 && students.length === 0 && <li className="py-2 text-sm text-slate-500">No active student found.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * 3. Attendance and report
 * ------------------------------------------------------------------------- */
export function AttendancePanel() {
  const [date, setDate] = useState(todayISO());
  const [from, setFrom] = useState(todayISO());
  const [to, setTo] = useState(todayISO());
  const [daily, setDaily] = useState<any[]>([]);
  const [report, setReport] = useState<any>(null);
  const [msg, setMsg] = useState<Msg>(null);

  async function loadDaily() {
    setMsg(null);
    try {
      const r = await bioFetch<{ rows: any[] }>(`attendance?date=${date}`);
      setDaily(r.rows);
    } catch (e) {
      setMsg({ kind: "err", text: errText(e) });
    }
  }

  async function loadReport() {
    setMsg(null);
    try {
      setReport(await bioFetch(`attendance/report?from=${from}&to=${to}`));
    } catch (e) {
      setMsg({ kind: "err", text: errText(e) });
    }
  }

  useEffect(() => { loadDaily(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  return (
    <div className="space-y-4">
      <Notice msg={msg} />
      <div className={card}>
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <label className="text-sm"><span className="mb-1 block text-slate-500">Day</span>
            <input type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <button className={btnGhost} onClick={loadDaily}>Show day</button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead><tr><th className={th}>Student</th><th className={th}>Reg. no.</th><th className={th}>In</th><th className={th}>Out</th></tr></thead>
            <tbody>
              {daily.map((r) => (
                <tr key={r.Id} className="border-t">
                  <td className={td}>{studentName(r)}</td>
                  <td className={td}>{r.RegistrationNumber || "—"}</td>
                  <td className={td}>{r.CheckInTime || "—"}</td>
                  <td className={td}>{r.CheckOutTime || "—"}</td>
                </tr>
              ))}
              {daily.length === 0 && <tr><td className={td} colSpan={4}>No biometric attendance for this day.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className={card}>
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <label className="text-sm"><span className="mb-1 block text-slate-500">From</span>
            <input type="date" className={input} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="text-sm"><span className="mb-1 block text-slate-500">To</span>
            <input type="date" className={input} value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <button className={btn} onClick={loadReport}>Build report</button>
        </div>
        {report && (
          <>
            <p className="mb-2 text-xs text-slate-500">
              {report.from} to {report.to}. Punches from unmapped device users: {report.unmappedPunches}.
            </p>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead><tr>
                  <th className={th}>Day</th><th className={th}>Reg. no.</th><th className={th}>In</th>
                  <th className={th}>Out</th><th className={th}>Working min</th><th className={th}>Late min</th>
                </tr></thead>
                <tbody>
                  {report.rows.map((r: any, i: number) => (
                    <tr key={`${r.studentId}-${r.day}-${i}`} className="border-t">
                      <td className={td}>{r.day}</td>
                      <td className={td}>{r.registrationNumber || r.studentId}</td>
                      <td className={td}>{r.checkIn}</td>
                      <td className={td}>{r.checkOut || "—"}</td>
                      <td className={td}>{r.workingMinutes}</td>
                      <td className={`${td} ${r.lateMinutes > 0 ? "font-medium text-red-700" : ""}`}>{r.lateMinutes}</td>
                    </tr>
                  ))}
                  {report.rows.length === 0 && <tr><td className={td} colSpan={6}>No mapped punches in this range.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * 4. Raw punches and mapping history (audit)
 * ------------------------------------------------------------------------- */
export function LogsHistoryPanel() {
  const [from, setFrom] = useState(todayISO());
  const [to, setTo] = useState(todayISO());
  const [logs, setLogs] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [msg, setMsg] = useState<Msg>(null);

  async function loadLogs() {
    setMsg(null);
    try {
      const r = await bioFetch<{ logs: any[] }>(`logs?from=${from}&to=${to}`);
      setLogs(r.logs);
    } catch (e) {
      setMsg({ kind: "err", text: errText(e) });
    }
  }

  useEffect(() => {
    bioFetch<{ history: any[] }>("users/history").then((r) => setHistory(r.history)).catch(() => setHistory([]));
    loadLogs(); /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  return (
    <div className="space-y-4">
      <Notice msg={msg} />
      <div className={card}>
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <label className="text-sm"><span className="mb-1 block text-slate-500">From</span>
            <input type="date" className={input} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="text-sm"><span className="mb-1 block text-slate-500">To</span>
            <input type="date" className={input} value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <button className={btnGhost} onClick={loadLogs}>Load punches</button>
        </div>
        <p className="mb-2 text-xs text-slate-500">Raw punches as received from the device (up to 1000, newest first).</p>
        <div className="max-h-96 overflow-auto">
          <table className="min-w-full">
            <thead><tr><th className={th}>Device user</th><th className={th}>Time</th><th className={th}>Verify</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.Id} className="border-t">
                  <td className={td}>{l.DeviceUserId}</td>
                  <td className={td}>{new Date(l.PunchDateTime).toLocaleString()}</td>
                  <td className={td}>{l.VerificationType ?? "—"}</td>
                </tr>
              ))}
              {logs.length === 0 && <tr><td className={td} colSpan={3}>No punches in this range.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className={card}>
        <p className="mb-2 font-medium">Mapping changes (audit)</p>
        <div className="max-h-72 overflow-auto">
          <table className="min-w-full">
            <thead><tr><th className={th}>When</th><th className={th}>Device user</th><th className={th}>From student</th><th className={th}>To student</th><th className={th}>By admin</th></tr></thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.Id} className="border-t">
                  <td className={td}>{new Date(h.ChangedOn).toLocaleString()}</td>
                  <td className={td}>{h.DeviceUserId}</td>
                  <td className={td}>{h.OldStudentId ?? "—"}</td>
                  <td className={td}>{h.NewStudentId ?? "—"}</td>
                  <td className={td}>{h.ChangedBy ?? "—"}</td>
                </tr>
              ))}
              {history.length === 0 && <tr><td className={td} colSpan={5}>No mapping changes yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
