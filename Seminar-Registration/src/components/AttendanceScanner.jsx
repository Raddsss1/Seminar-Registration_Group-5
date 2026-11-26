import { useEffect, useRef, useState } from "react";
import { scanAttendance } from "../lib/attendance-ticket";

export default function AttendanceScanner({ eventId, onCheckedIn }) {
  const video = useRef(null);
  const scanner = useRef(null);
  const generation = useRef(0);
  const inFlight = useRef(false);
  const [camera, setCamera] = useState("off");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [code, setCode] = useState("");
  useEffect(() => {
    const element = video.current;
    return () => {
      generation.current += 1; scanner.current?.destroy();
      element?.srcObject?.getTracks().forEach(track => track.stop());
      if (element) element.srcObject = null;
    };
  }, []);
  function stop() {
    generation.current += 1; scanner.current?.destroy(); scanner.current = null;
    video.current?.srcObject?.getTracks().forEach(track => track.stop());
    if (video.current) video.current.srcObject = null;
    setCamera("off");
  }
  async function found(value) {
    if (inFlight.current) return;
    inFlight.current = true; stop(); setBusy(true); setError(""); setSuccess("");
    const revision = generation.current;
    try {
      const result = await scanAttendance(eventId, value);
      if (revision !== generation.current) return;
      setSuccess(`${result.name || "Attendee"}: ${result.already_checked_in ? "already checked in; no duplicate recorded." : "attendance recorded."}`);
      setCode(""); onCheckedIn?.();
    } catch (reason) { if (revision === generation.current) setError(reason.message); }
    finally { inFlight.current = false; setBusy(false); }
  }
  async function start() {
    stop(); setError(""); setSuccess("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { setError("Camera scanning needs HTTPS or localhost. Upload a QR image instead."); return; }
    const revision = generation.current; setCamera("starting");
    try {
      const { default: QrScanner } = await import("qr-scanner");
      if (revision !== generation.current) return;
      const reader = new QrScanner(video.current, result => { void found(result.data); }, { preferredCamera: "environment", returnDetailedScanResult: true, maxScansPerSecond: 5 });
      scanner.current = reader; await reader.start();
      if (revision !== generation.current) { reader.destroy(); return; }
      setCamera("on");
    } catch { if (revision === generation.current) { stop(); setError("The camera could not be opened. Check permission or upload a QR image."); } }
  }
  async function upload(event) {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file || inFlight.current) return;
    stop(); setError(""); setSuccess("");
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) { setError("Choose a QR image smaller than 10 MB."); return; }
    const revision = generation.current; setBusy(true);
    try {
      const { default: QrScanner } = await import("qr-scanner");
      const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true, alsoTryWithoutScanRegion: true });
      if (revision === generation.current) await found(result.data);
    } catch { if (revision === generation.current) setError("No readable QR was found. Upload the attendee’s personal QR image."); }
    finally { setBusy(false); }
  }
  return <section className="my-5 rounded-xl border border-indigo-500/40 bg-slate-950 p-4" aria-label="Attendance QR scanner">
    <h3 className="font-semibold">Scan an attendee’s QR</h3>
    <p className="my-3 text-sm leading-6 text-slate-400">Scanning records attendance immediately. Check the attendee’s name against the person presenting the code. Public event QR codes cannot be used for check-in.</p>
    <video ref={video} hidden={camera === "off"} muted playsInline aria-label="Attendance QR camera" className="max-h-80 w-full rounded-lg object-contain" />
    <div className="my-3 flex flex-wrap gap-3">
      {camera === "off" ? <button onClick={start} disabled={busy} className="min-h-11 rounded-lg bg-indigo-600 px-4 text-sm disabled:opacity-50">Start check-in camera</button> : <button onClick={stop} className="min-h-11 rounded-lg border border-slate-600 px-4 text-sm">Stop camera</button>}
      <label className="relative inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-slate-600 px-4 text-sm focus-within:outline-2 focus-within:outline-indigo-300">Upload attendance QR<input aria-label="Upload attendance QR" type="file" accept="image/*" disabled={busy} onChange={upload} className="absolute inset-0 cursor-pointer opacity-0" /></label>
    </div>
    <form onSubmit={event => { event.preventDefault(); void found(code); }}>
      <label className="block text-sm text-slate-300">Or paste the personal ticket code<input value={code} onChange={event => setCode(event.target.value)} required maxLength={160} className="my-2 min-h-11 w-full rounded-lg border border-slate-600 bg-slate-900 px-3" /></label>
      <button disabled={busy} className="min-h-11 rounded-lg border border-indigo-500 px-4 text-sm disabled:opacity-50">{busy ? "Checking ticket…" : "Check in attendee"}</button>
    </form>
    {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
    {success && <p role="status" className="mt-3 text-sm text-emerald-300">{success}</p>}
  </section>;
}
