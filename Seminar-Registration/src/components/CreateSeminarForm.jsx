import { useId, useState } from "react";
import { CATEGORIES, seminarInputDate, seminarPayload } from "../lib/seminar-format";
import { createSeminar } from "../lib/seminars";
import SeminarDialog from "./SeminarDialog";
import { updateOrganizerEvent } from "../lib/organizer";

const inputStyle = "mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 [color-scheme:dark]";

export default function CreateSeminarForm({ onClose, onCreated, seminar = null, inline = false }) {
  const uid = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const values = Object.fromEntries(new FormData(event.currentTarget));
      const payload = seminarPayload(values);
      const saved = seminar ? await updateOrganizerEvent(seminar.id, payload) : await createSeminar(payload);
      onCreated(saved);
    } catch (err) {
      setError(err.message || "Could not publish this seminar. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const content = <>
      <p className="mb-5 text-sm leading-6 text-slate-400">{seminar ? "Changes are visible to everyone registered for this event. No notification emails are sent." : "Publish a free event for attendees to discover."} All dates and times are in Philippine time (UTC+8).</p>
      <form onSubmit={submit} className="space-y-5">
        <fieldset disabled={busy} className="space-y-5 disabled:opacity-70">
          <label htmlFor={`${uid}-title`} className="block text-sm text-slate-300">Seminar title
            <input id={`${uid}-title`} name="title" defaultValue={seminar?.title || ""} required minLength={3} maxLength={120} className={inputStyle} placeholder="e.g. Introduction to Web Development" />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label htmlFor={`${uid}-host`} className="block text-sm text-slate-300">Organizer / organization
              <input id={`${uid}-host`} name="organizer_name" defaultValue={seminar?.organizer_name || ""} required minLength={2} maxLength={100} className={inputStyle} placeholder="Your organization" />
            </label>
            <label htmlFor={`${uid}-category`} className="block text-sm text-slate-300">Category
              <select id={`${uid}-category`} name="category" defaultValue={seminar?.category || CATEGORIES[0]} className={inputStyle}>{CATEGORIES.map(category => <option key={category}>{category}</option>)}</select>
            </label>
          </div>
          <label htmlFor={`${uid}-description`} className="block text-sm text-slate-300">About this seminar
            <textarea id={`${uid}-description`} name="description" defaultValue={seminar?.description || ""} required minLength={20} maxLength={5000} rows={4} className={inputStyle} placeholder="What will attendees learn? Who is this seminar for?" />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label htmlFor={`${uid}-start`} className="block text-sm text-slate-300">Starts (Philippine time)
              <input id={`${uid}-start`} name="starts_at" type="datetime-local" defaultValue={seminarInputDate(seminar?.starts_at)} required className={inputStyle} />
            </label>
            <label htmlFor={`${uid}-end`} className="block text-sm text-slate-300">Ends (Philippine time)
              <input id={`${uid}-end`} name="ends_at" type="datetime-local" defaultValue={seminarInputDate(seminar?.ends_at)} required className={inputStyle} />
            </label>
          </div>
          <label htmlFor={`${uid}-location`} className="block text-sm text-slate-300">Venue or online platform
            <input id={`${uid}-location`} name="location" defaultValue={seminar?.location || ""} required minLength={2} maxLength={200} className={inputStyle} placeholder="e.g. Main Auditorium, Manila" />
          </label>
          <label htmlFor={`${uid}-capacity`} className="block text-sm text-slate-300">Number of seats
            <input id={`${uid}-capacity`} name="capacity" type="number" required min={Math.max(1, seminar?.registered_count || 0)} max={100000} step={1} defaultValue={seminar?.capacity || 30} className={inputStyle} />
          </label>
        </fieldset>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <div className="flex justify-end gap-3 border-t border-slate-800 pt-5">
          <button type="button" onClick={onClose} disabled={busy} className="rounded-lg border border-slate-700 px-4 py-2 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 font-medium hover:bg-indigo-500 disabled:opacity-50">{busy ? "Saving…" : seminar ? "Save changes" : "Publish event"}</button>
        </div>
      </form>
    </>;
  return inline ? <section className="mx-auto max-w-4xl" aria-labelledby={`${uid}-heading`}><h1 id={`${uid}-heading`} className="mb-6 text-3xl font-bold">{seminar ? "Edit event" : "Create event"}</h1><div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-8">{content}</div></section> : <SeminarDialog title={seminar ? "Edit event" : "Publish a seminar"} onClose={onClose} busy={busy}>{content}</SeminarDialog>;
}
