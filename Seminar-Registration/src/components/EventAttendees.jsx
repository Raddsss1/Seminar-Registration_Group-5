import { useEffect, useRef, useState } from "react";
import { getEventAttendanceReport, markEventAttendance } from "../lib/organizer";
import { formatSeminarDate } from "../lib/seminar-format";
import { attendanceLabels as labels, attendeeWorkbook, cancellationWorkbook, downloadAttendanceWorkbook } from "../lib/attendance-export";
import AttendanceScanner from "./AttendanceScanner";

const action = "min-h-11 rounded-lg border border-slate-600 px-3 py-2 text-sm hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-40";

export default function EventAttendees({ event }) {
  const [result, setResult] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [scanning, setScanning] = useState(false);
  const [exporting, setExporting] = useState(false);
  const exportInProgress = useRef(false);
  const submitting = useRef(false);
  useEffect(() => {
    let active = true;
    getEventAttendanceReport(event.id).then(data => { if (active) setResult({ data, version }); })
      .catch(reason => { if (active) setResult({ error: reason.message, version }); });
    return () => { active = false; };
  }, [event.id, version]);
  useEffect(() => {
    const timer = window.setInterval(() => { if (!submitting.current) setVersion(value => value + 1); }, 30000);
    return () => window.clearInterval(timer);
  }, []);
  const loading = !result || result.version !== version;
  const data = result?.data;
  const rows = (data?.rows || []).filter(row => (filter === "all" || row.attendance_status === filter) && `${row.first_name || ""} ${row.last_name || ""} ${row.email || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  const canMark = ["in_progress", "done"].includes(data?.event_state);
  const canScan = ["upcoming", "in_progress"].includes(data?.event_state);
  async function exportExcel(history = false) {
    if (exportInProgress.current) return;
    exportInProgress.current = true;
    setExporting(true);
    setError("");
    try {
      const content = await (history ? cancellationWorkbook(event, data.cancellation_history) : attendeeWorkbook(event, rows));
      downloadAttendanceWorkbook(event, content, history ? "cancellations" : "attendees");
    } catch { setError("The Excel file could not be downloaded. Please try again."); }
    finally { exportInProgress.current = false; setExporting(false); }
  }
  async function mark(row, attended) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(row.user_id); setError(""); setNotice("");
    try {
      await markEventAttendance(event.id, row.user_id, attended);
      setNotice(attended ? "Attendance saved." : data.event_state === "done" ? "Marked as didn't come." : "Attendance cleared. This registration stays unmarked until the event ends.");
      setVersion(value => value + 1);
    } catch (reason) { setError(reason.message); }
    finally { submitting.current = false; setBusy(""); }
  }
  return (
    <section aria-label="Event attendee list" className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-semibold">{event.title}</h2><p className="mt-2 text-sm text-slate-400">Attendance and registration history. Times are in Philippine time.</p></div><button disabled={loading || Boolean(busy)} onClick={() => setVersion(value => value + 1)} className={action}>Refresh attendees</button></div>
      {notice && <p role="status" className="mb-4 text-sm text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="mb-4 text-sm text-rose-300">{error}</p>}
      <button onClick={() => setScanning(value => !value)} disabled={!canScan} className={`${action} mb-4`}>{scanning ? "Close QR scanner" : "Scan attendance QR"}</button>
      {scanning && canScan && <AttendanceScanner eventId={event.id} onCheckedIn={() => setVersion(value => value + 1)} />}
      {loading ? <p role="status" className="py-8 text-center text-slate-400">Loading attendees…</p> : result.error ? <p role="alert" className="text-sm text-rose-300">{result.error}</p> : <>
        <dl className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{[["Registered", "registered"], ["Attended", "attended"], ["Cancelled", "cancelled"], ["Didn't come", "no_show"]].map(([label, key]) => <div key={key} className="rounded-xl bg-slate-950 p-4"><dt className="text-sm text-slate-400">{label}</dt><dd className="mt-2 text-2xl font-semibold">{data.counts[key]}</dd></div>)}</dl>
        <p className="mb-4 text-sm leading-6 text-slate-400">Registered includes attended and unmarked bookings; cancelled bookings are separate. No-shows are counted only after the event ends. You can correct attendance during or after the event. Rebooking restores a person to the current registration list.</p>
        {data.counts.not_recorded > 0 && <p className="mb-4 text-sm text-amber-300">{data.counts.not_recorded} attendance records need review: this event ended before attendance tracking was enabled.</p>}
        {data.event_state === "upcoming" && <p className="mb-4 text-sm text-indigo-300">Early QR check-in is open. Scan an attendee’s personal QR when they arrive. Manual attendance marking opens when the event starts.</p>}
        {data.event_state === "cancelled" && <p className="mb-4 text-sm text-rose-300">This event was cancelled. Attendance and no-show marking are disabled.</p>}
        <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm text-slate-300">Search attendees<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Name or email" className="mt-2 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-base focus:border-indigo-400 focus:outline-none" /></label><label className="block text-sm text-slate-300">Attendance status<select aria-label="Attendance status" value={filter} onChange={e => setFilter(e.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-base"><option value="all">All statuses</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
        <div className="my-4 flex flex-wrap items-center justify-between gap-3"><div><p role="status" className="text-sm text-slate-400">{rows.length} {rows.length === 1 ? "person" : "people"} shown</p><p className="mt-1 text-xs text-slate-400">Export includes the people shown, using your search and status filter. Downloads an Excel workbook (.xlsx).</p></div><button onClick={() => exportExcel()} disabled={exporting || Boolean(busy) || !rows.length} className={action}>{exporting ? "Preparing Excel file…" : "Export attendees (Excel)"}</button></div>
        {rows.length ? <div className="overflow-x-auto rounded-xl border border-slate-800" tabIndex={0} role="region" aria-label="Scrollable attendees table"><table className="min-w-[880px] w-full text-left text-sm"><caption className="sr-only">Attendance for {event.title}</caption><thead className="bg-slate-800/60 text-slate-300"><tr>{["Attendee", "Email", "Employment status", "Status", "Registration / cancellation (UTC+8)", "Marked attended (UTC+8)", "Actions"].map(label => <th key={label} scope="col" className="px-4 py-4 font-medium">{label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.user_id} className="border-t border-slate-800 text-slate-300"><td className="px-4 py-4">{[row.first_name, row.last_name].filter(Boolean).join(" ") || "Name not provided"}</td><td className="break-all px-4 py-4">{row.email || "Not provided"}</td><td className="px-4 py-4">{row.employment_status || "Not provided"}</td><td className="px-4 py-4">{labels[row.attendance_status]}</td><td className="px-4 py-4">{formatSeminarDate(row.registered_at)}{row.cancelled_at && <span className="mt-1 block text-rose-300">Cancelled {formatSeminarDate(row.cancelled_at)}</span>}</td><td className="px-4 py-4">{row.attended_at ? formatSeminarDate(row.attended_at) : "—"}</td><td className="px-4 py-4">{canMark && row.attendance_status !== "cancelled" ? <div className="flex flex-wrap gap-2"><button disabled={Boolean(busy) || row.attendance_status === "attended"} onClick={() => mark(row, true)} className={action} aria-label={`Mark ${row.first_name || row.email} attended`}>Mark attended</button>{(data.event_state === "done" || row.attendance_status === "attended") && <button disabled={Boolean(busy) || row.attendance_status === "no_show"} onClick={() => mark(row, false)} className={action} aria-label={`${data.event_state === "done" ? "Mark no-show for" : "Undo attendance for"} ${row.first_name || row.email}`}>{data.event_state === "done" ? "Didn't come" : "Undo attendance"}</button>}</div> : "—"}</td></tr>)}</tbody></table></div> : <p className="py-8 text-center text-slate-400">{query || filter !== "all" ? "No attendees match these filters." : "No registrations or cancellations recorded yet."}</p>}
        <details className="mt-5 rounded-lg border border-slate-700 p-4"><summary className="cursor-pointer text-sm font-medium">Cancellation history ({data.cancellation_history.length})</summary><p className="mt-3 text-sm text-slate-400">Includes previous cancellations even if the person booked again. The Cancelled count above includes only people who have not rebooked.</p><button onClick={() => exportExcel(true)} disabled={exporting || Boolean(busy) || !data.cancellation_history.length} className={`${action} mt-3`}>Export cancellation history (Excel)</button>{data.cancellation_history.length ? <ul className="mt-3 space-y-3">{data.cancellation_history.map(record => <li key={record.id} className="break-words border-t border-slate-700 pt-3 text-sm"><p>{[record.first_name, record.last_name].filter(Boolean).join(" ") || record.email}</p><p className="mt-1 break-all text-slate-400">{record.email}</p><p className="mt-1 text-slate-400">Cancelled {formatSeminarDate(record.cancelled_at)} (UTC+8){record.rebooked ? " · Booked again" : ""}</p></li>)}</ul> : <p className="mt-3 text-sm text-slate-400">No cancellation history recorded.</p>}</details>
        <p className="mt-4 text-xs leading-5 text-slate-500">Cancellation history starts when this feature is enabled. Previously deleted cancellations cannot be recovered. Counts refresh every 30 seconds or when you select Refresh attendees.</p>
      </>}
    </section>
  );
}
