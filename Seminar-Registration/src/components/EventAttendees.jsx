import { useEffect, useState } from "react";
import { getEventAttendees } from "../lib/organizer";
import { formatSeminarDate } from "../lib/seminar-format";

export default function EventAttendees({ event }) {
  const [result, setResult] = useState(null);
  const [query, setQuery] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    getEventAttendees(event.id).then(rows => { if (active) setResult({ rows, version }); })
      .catch(error => { if (active) setResult({ error: error.message, rows: [], version }); });
    return () => { active = false; };
  }, [event.id, version]);
  const loading = !result || result.version !== version;
  const rows = (result?.rows || []).filter(row => `${row.first_name || ""} ${row.last_name || ""} ${row.email || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section aria-label="Event attendee list" className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-semibold">{event.title}</h2><p className="mt-2 text-sm text-slate-400">Current registrations for this event. Times are in Philippine time.</p></div><button disabled={loading} onClick={() => setVersion(value => value + 1)} className="min-h-11 rounded-lg px-3 text-sm text-indigo-300 disabled:opacity-50">Refresh attendees</button></div>
      {loading ? <p role="status" className="py-8 text-center text-slate-400">Loading attendees…</p> : result.error ? <p role="alert" className="text-sm text-rose-300">{result.error}</p> : <>
        <label className="block text-sm text-slate-300">Search attendees<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Name or email" className="mt-2 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-base focus:border-indigo-400 focus:outline-none" /></label>
        <p role="status" className="my-4 text-sm text-slate-500">{rows.length} {rows.length === 1 ? "attendee" : "attendees"}{query ? " matching your search" : " registered"}</p>
        {rows.length ? <div className="overflow-x-auto rounded-xl border border-slate-800" tabIndex={0} role="region" aria-label="Scrollable attendees table"><table className="min-w-[640px] w-full text-left text-sm"><caption className="sr-only">Registered attendees for {event.title}</caption><thead className="bg-slate-800/60 text-slate-300"><tr>{["Attendee", "Email", "Employment status", "Registered (UTC+8)"].map(label => <th key={label} scope="col" className="px-4 py-4 font-medium">{label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.user_id} className="border-t border-slate-800 text-slate-300"><td className="px-4 py-4">{[row.first_name, row.last_name].filter(Boolean).join(" ") || "Name not provided"}</td><td className="break-all px-4 py-4">{row.email || "Not provided"}</td><td className="px-4 py-4">{row.status || "Not provided"}</td><td className="px-4 py-4">{formatSeminarDate(row.registered_at)}</td></tr>)}</tbody></table></div> : <p className="py-8 text-center text-slate-400">{query ? "No attendees match this search." : "No one has registered for this event yet."}</p>}
      </>}
    </section>
  );
}
