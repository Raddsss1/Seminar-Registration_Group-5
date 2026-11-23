import { useEffect, useState } from "react";
import ModalDialog from "./ModalDialog";
import { eventJoinLink } from "../lib/event-qr";

export default function EventQrDialog({ seminar, onClose }) {
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const link = eventJoinLink(seminar.id, window.location.href);
  useEffect(() => {
    let active = true;
    import("qrcode").then(module => module.default.toDataURL(link, { width: 360, margin: 4, errorCorrectionLevel: "M" }))
      .then(value => { if (active) setImage(value); })
      .catch(() => { if (active) setError("Could not generate the QR code. You can still use the event link below."); });
    return () => { active = false; };
  }, [link]);
  return (
    <ModalDialog title="Event QR code" onClose={onClose} narrow>
      <p className="text-sm text-slate-300">{seminar.title}</p>
      <p className="mb-5 mt-2 text-sm leading-6 text-slate-400">Scan this code to open the event in an attendee account. Registration still needs confirmation and an available seat.</p>
      {image ? <img src={image} width={360} height={360} alt={`QR code to join ${seminar.title}`} className="mx-auto h-auto max-w-full rounded-xl bg-white" /> : <p role="status">{error || "Generating QR code…"}</p>}
      <label className="mt-5 block text-sm text-slate-300">Event link<input readOnly value={link} onFocus={event => event.target.select()} className="mt-2 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm" /></label>
      {image && <a download={`event-o-${seminar.id}.png`} href={image} className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500">Download QR code</a>}
    </ModalDialog>
  );
}
