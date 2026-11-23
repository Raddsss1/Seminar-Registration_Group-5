import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, QrCode } from "lucide-react";
import { parseEventQr } from "../lib/event-qr";
import { openAttendee } from "../lib/attendee-routing";

export default function JoinViaQr() {
  const video = useRef(null);
  const scanner = useRef(null);
  const generation = useRef(0);
  const [camera, setCamera] = useState("off");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => {
    const element = video.current;
    return () => {
      generation.current += 1;
      scanner.current?.destroy();
      element?.srcObject?.getTracks().forEach(track => track.stop());
      if (element) element.srcObject = null;
    };
  }, []);

  const stop = () => {
    generation.current += 1;
    scanner.current?.destroy();
    video.current?.srcObject?.getTracks().forEach(track => track.stop());
    if (video.current) video.current.srcObject = null;
    scanner.current = null;
    setCamera("off");
  };
  const found = value => {
    stop();
    setBusy(false);
    try { openAttendee("events", parseEventQr(value, window.location.href)); }
    catch (err) { setError(err.message); }
  };
  const start = async () => {
    stop();
    setError("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError("Camera scanning needs HTTPS or localhost. You can upload a QR image or paste its event link instead.");
      return;
    }
    const version = generation.current;
    setCamera("starting");
    try {
      const { default: QrScanner } = await import("qr-scanner");
      if (version !== generation.current) return;
      const reader = new QrScanner(video.current, result => found(result.data), { preferredCamera: "environment", returnDetailedScanResult: true, maxScansPerSecond: 5 });
      scanner.current = reader;
      await reader.start();
      if (version !== generation.current) { reader.destroy(); return; }
      setCamera("on");
    } catch {
      if (version === generation.current) { stop(); setError("The camera could not be opened. Check permission, try again, or upload a QR image."); }
    }
  };
  const upload = async event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    stop();
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) { setError("Choose a QR image smaller than 10 MB."); return; }
    const version = generation.current;
    setBusy(true);
    setError("");
    try {
      const { default: QrScanner } = await import("qr-scanner");
      const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true, alsoTryWithoutScanRegion: true });
      if (version === generation.current) found(result.data);
    } catch { if (version === generation.current) setError("No readable QR code was found. Try a clearer image or paste the event link."); }
    finally { if (version === generation.current) setBusy(false); }
  };

  return (
    <section aria-labelledby="scan-title" className="mx-auto max-w-3xl">
      <p className="text-sm text-indigo-300">A quicker way to find your event</p>
      <h1 id="scan-title" className="mt-3 text-3xl font-bold sm:text-4xl">Join via QR</h1>
      <p className="mb-8 mt-4 leading-7 text-slate-400">Scan an Event-O event code or choose an image from your device. You’ll review the details before confirming your place.</p>
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 sm:p-8">
        <div className="flex min-h-44 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-700 bg-slate-950">
          <video ref={video} hidden={camera === "off"} muted playsInline aria-label="QR camera preview" className="max-h-80 w-full object-contain" />
          {camera === "off" && <div className="p-8 text-center text-slate-400"><QrCode size={48} className="mx-auto mb-3 text-indigo-400" aria-hidden="true" /><p className="text-sm">Your camera opens only when you start scanning.</p></div>}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          {camera === "off" ? <button disabled={busy} onClick={start} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm hover:bg-indigo-500 disabled:opacity-50"><Camera size={18} aria-hidden="true" />Start camera</button> : <button onClick={stop} className="min-h-11 rounded-lg border border-slate-600 px-4 py-2 text-sm">{camera === "starting" ? "Cancel camera" : "Stop camera"}</button>}
          <label className={`relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm focus-within:outline-2 focus-within:outline-indigo-300 ${busy ? "opacity-50" : "hover:border-indigo-400"}`}><ImagePlus size={18} aria-hidden="true" />{busy ? "Reading image…" : "Upload QR image"}<input type="file" accept="image/*" aria-label="Upload QR image" disabled={busy} onChange={upload} className="absolute inset-0 w-full cursor-pointer opacity-0" /></label>
        </div>
        <form onSubmit={event => { event.preventDefault(); setError(""); found(code); }} className="mt-7 border-t border-slate-800 pt-6">
          <label htmlFor="event-code" className="text-sm text-slate-300">Or paste an event link / event ID</label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row"><input id="event-code" value={code} onChange={event => setCode(event.target.value)} required maxLength={2048} className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 text-base focus:border-indigo-400 focus:outline-none" /><button disabled={busy} className="min-h-11 rounded-lg bg-slate-800 px-5 py-2 text-sm hover:bg-slate-700 disabled:opacity-50">Open event</button></div>
        </form>
        {error && <p role="alert" className="mt-5 text-sm leading-6 text-rose-300">{error}</p>}
      </div>
    </section>
  );
}
