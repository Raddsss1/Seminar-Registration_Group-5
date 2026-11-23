import { useEffect, useId, useState } from "react";
import { listAdminEvents } from "../lib/admin";
import { formatSeminarDate } from "../lib/seminar-format";
import AdminPagination from "./AdminPagination";
import ModalDialog from "./ModalDialog";

export default function AdminEvents() {
  const uid = useId();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(timer); }, []);
  const key = JSON.stringify([search,filter,page,version]);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      listAdminEvents({ search, filter, page }).then(data => { if (active) setResult({ key, data }); })
        .catch(error => { if (active) setResult({ key, error: error.message }); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [key,search,filter,page]);
  const loading = result?.key !== key;
  const data = !loading ? result?.data : null;
  const state = event => event.status === "cancelled" ? "Cancelled" : new Date(event.starts_at).getTime() <= now ? "Past / in progress" : "Published";
  return <section aria-labelledby={`${uid}-heading`}>
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4"><div><p className="mb-3 text-sm uppercase tracking-[0.18em] text-indigo-400">Across all organizers</p><h1 id={`${uid}-heading`} className="text-3xl font-bold sm:text-4xl">List of events</h1><p className="mt-4 text-slate-400">Review event details, organizers, capacity, and registration counts.</p></div><button onClick={() => setVersion(value => value + 1)} disabled={loading} className="min-h-11 rounded-lg border border-slate-700 px-4 text-sm disabled:opacity-40">Refresh events</button></div>
    <div className="mb-6 grid gap-3 sm:grid-cols-[1fr_14rem]"><label htmlFor={`${uid}-search`} className="sr-only">Search all events</label><input id={`${uid}-search`} value={search} maxLength={100} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Search by event, organizer, or location" className="min-h-11 min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-3 text-base focus:border-indigo-400 focus:outline-none" /><label htmlFor={`${uid}-filter`} className="sr-only">Filter all events</label><select id={`${uid}-filter`} value={filter} onChange={event => { setFilter(event.target.value); setPage(1); }} className="min-h-11 rounded-lg border border-slate-700 bg-slate-900 px-3"><option value="all">All events</option><option value="upcoming">Upcoming</option><option value="past">Past / in progress</option><option value="cancelled">Cancelled</option></select></div>
    {loading ? <p role="status" className="py-14 text-center text-slate-400">Loading events…</p> : result?.error ? <p role="alert" className="rounded-xl border border-rose-500/30 p-5 text-rose-300">{result.error}</p> : data && <>
      {!data.rows.length ? <div className="rounded-2xl border border-dashed border-slate-700 p-10 text-center text-slate-400">No events match these filters.</div> : <div className="grid gap-5 xl:grid-cols-2">{data.rows.map(event => <article key={event.id} className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/50 p-5 sm:p-6"><div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs"><span className="rounded-full bg-indigo-500/10 px-3 py-1 text-indigo-300">{event.category}</span><span className={event.status === "cancelled" ? "text-rose-300" : "text-slate-400"}>{state(event)}</span></div><h2 className="break-words text-xl font-semibold">{event.title}</h2><p className="mt-3 break-words text-sm text-slate-300">{event.organizer_name}</p><p className="mt-1 break-all text-xs text-slate-500">{event.organizer_email}</p>{!event.organizer_active && <p className="mt-2 text-xs text-amber-300">Organizer app access is suspended</p>}<dl className="my-5 space-y-3 text-sm text-slate-300"><div><dt className="text-xs text-slate-500">Starts (Philippine time)</dt><dd className="mt-1">{formatSeminarDate(event.starts_at)}</dd></div><div><dt className="text-xs text-slate-500">Venue / platform</dt><dd className="mt-1 break-words">{event.location}</dd></div><div><dt className="text-xs text-slate-500">Registrations</dt><dd className="mt-1">{event.registered_count} / {event.capacity}</dd></div></dl><button onClick={() => setSelected(event)} className="min-h-11 rounded-lg border border-slate-700 px-4 text-sm text-indigo-300 hover:border-indigo-400">View event details</button></article>)}</div>}
      <AdminPagination page={page} total={data.total} onPage={setPage} />
    </>}
    {selected && <ModalDialog title={selected.title} onClose={() => setSelected(null)}><p className="mb-5 text-sm text-indigo-300">{selected.category} · {state(selected)}</p><dl className="space-y-4 text-sm">{[["Organizer",selected.organizer_name],["Organizer email",selected.organizer_email],["Starts (UTC+8)",formatSeminarDate(selected.starts_at)],["Ends (UTC+8)",formatSeminarDate(selected.ends_at)],["Venue / platform",selected.location],["Registrations",`${selected.registered_count} / ${selected.capacity}`]].map(([label,value]) => <div key={label}><dt className="text-slate-500">{label}</dt><dd className="mt-1 break-words text-slate-200">{value}</dd></div>)}</dl><p className="mt-7 whitespace-pre-wrap break-words leading-7 text-slate-300">{selected.description}</p></ModalDialog>}
  </section>;
}
