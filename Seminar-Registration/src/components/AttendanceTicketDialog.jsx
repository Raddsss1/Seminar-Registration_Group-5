import { useEffect, useState } from "react";
import ModalDialog from "./ModalDialog";
import { attendanceQr, getMyAttendanceTicket, sendRegistrationEmail } from "../lib/attendance-ticket";
import { formatSeminarDate } from "../lib/seminar-format";

export default function AttendanceTicketDialog({ eventId, onClose }) {
  const [result, setResult] = useState(null);
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let active = true;
    getMyAttendanceTicket(eventId).then(async data => {
      if (!active) return;
      setResult(data);
      if (data.event_status === "cancelled") return;
      const { default: QRCode } = await import("qrcode");
      const png = await QRCode.toDataURL(attendanceQr(data.event_id, data.ticket_token), { width: 360, margin: 4, errorCorrectionLevel: "M" });
      if (active) setImage(png);
    }).catch(reason => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, [eventId]);
  async function email() {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await sendRegistrationEmail(eventId);
      setNotice(response.status === "pending" ? "Your confirmation email is being processed. You can use the QR here now." : "Your confirmation has been sent to your registered email. Check your inbox and spam folder.");
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }
  return <ModalDialog title="Your attendance QR" onClose={onClose} busy={busy} narrow>
    {result ? <>
      <h2 className="text-xl font-semibold">{result.title}</h2>
      <p className="my-3 text-sm text-slate-300">{formatSeminarDate(result.starts_at)} (UTC+8)<br />{result.location}</p>
      {result.event_status === "cancelled" ? <p className="my-5 text-rose-300">This event is cancelled. Check-in is closed.</p> : <>
        <p className="mb-4 text-sm leading-6 text-slate-400">Show this personal code to the organizer when you arrive. Keep it private. Cancelling your booking invalidates this ticket.</p>
        {image ? <img src={image} alt={`Personal attendance QR for ${result.title}`} width={360} height={360} className="mx-auto h-auto max-w-full rounded-xl bg-white" /> : !error && <p role="status">Preparing your QR…</p>}
        {result.attended_at && <p role="status" className="mt-4 text-emerald-300">Attendance recorded {formatSeminarDate(result.attended_at)} (UTC+8)</p>}
        <details className="mt-4 text-sm text-slate-300"><summary className="cursor-pointer">Can’t scan the image? Show ticket code</summary><p className="mt-2 text-slate-400">Give this only to the event organizer for manual code entry.</p><input aria-label="Personal attendance ticket code" readOnly value={attendanceQr(result.event_id, result.ticket_token)} onFocus={event => event.target.select()} className="mt-2 min-h-11 w-full rounded-lg border border-slate-600 bg-slate-900 px-3 text-sm" /></details>
        <div className="mt-5 flex flex-wrap gap-3">
          {image && <a href={image} download={`attendance-${eventId}.png`} className="inline-flex min-h-11 items-center rounded-lg bg-indigo-600 px-4 text-sm hover:bg-indigo-500">Download QR</a>}
          {new Date(result.ends_at).getTime() > now && <button disabled={busy} onClick={email} className="min-h-11 rounded-lg border border-slate-600 px-4 text-sm disabled:opacity-60">{busy ? "Sending…" : "Email confirmation"}</button>}
        </div>
        {result.email_sent_at && <p className="mt-3 text-xs text-slate-400">Confirmation email sent {formatSeminarDate(result.email_sent_at)} (UTC+8).</p>}
      </>}
    </> : !error && <p role="status">Loading your registered ticket…</p>}
    {notice && <p role="status" className="mt-4 text-sm text-emerald-300">{notice}</p>}
    {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
  </ModalDialog>;
}
