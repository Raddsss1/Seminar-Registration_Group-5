import { startTransition, useCallback, useEffect, useId, useRef, useState } from "react";
import { CalendarDays, MapPin, Search, Users, ArrowUpRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { listSeminars, listMyRegistrations, registerForSeminar, cancelRegistration } from "../lib/seminars";
import { eventState, eventStateLabel } from "../lib/event-status";
import { CATEGORIES, formatSeminarDate } from "../lib/seminar-format";
import LogInModal from "./LogInModal";
import SeminarDialog from "./SeminarDialog";
import EventQrDialog from "./EventQrDialog";
import AttendanceTicketDialog from "./AttendanceTicketDialog";
import { openAttendee } from "../lib/attendee-routing";

const button = "rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50";

function SeminarMeta({ seminar }) {
  return (
    <div className="space-y-3 text-sm text-slate-300">
      <p className="flex items-start gap-2"><CalendarDays size={17} className="mt-0.5 shrink-0 text-indigo-400" /><span>{formatSeminarDate(seminar.starts_at)}<span className="block text-xs text-slate-500">Philippine time · UTC+8</span></span></p>
      <p className="flex items-start gap-2"><MapPin size={17} className="shrink-0 text-indigo-400" /><span className="break-words">{seminar.location}</span></p>
      <p className="flex items-center gap-2"><Users size={17} className="shrink-0 text-indigo-400" />{Math.max(0, seminar.capacity - seminar.registered_count)} of {seminar.capacity} seats available</p>
    </div>
  );
}

export default function SeminarHub({ dashboard = false, view = "events", eventId = "" }) {
  const uid = useId();
  const { user, ready, profile, profileError } = useAuth();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [snapshot, setSnapshot] = useState({ seminars: [], registrations: [], userId: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedId, setSelectedId] = useState(eventId || null);
  const [qrSeminar, setQrSeminar] = useState(null);
  const [ticketEvent, setTicketEvent] = useState(null);
  const [cancelId, setCancelId] = useState(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  const request = useRef(0);
  const mounted = useRef(true);
  const identity = useRef(user?.id);
  useEffect(() => { identity.current = user?.id; }, [user?.id]);
  const userId = user?.id;
  const attendee = profile?.role === "attendee";

  const refresh = useCallback(async () => {
    const version = ++request.current;
    setLoading(true);
    setError("");
    try {
      const [seminars, registrations] = await Promise.all([
        listSeminars(), userId ? listMyRegistrations(userId) : Promise.resolve([]),
      ]);
      if (mounted.current && version === request.current) setSnapshot({ seminars, registrations, userId });
    } catch (err) {
      if (mounted.current && version === request.current) setError(err.message || "Could not load seminars. Please try again.");
    } finally {
      if (mounted.current && version === request.current) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    mounted.current = true;
    if (ready) startTransition(() => { void refresh(); });
    return () => { mounted.current = false; request.current += 1; };
  }, [ready, refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Never show one account's saved registrations to another account.
  const registrations = snapshot.userId === userId ? snapshot.registrations : [];
  const registered = new Set(registrations.map(row => row.seminar_id));
  const currentTab = dashboard ? (view === "registrations" ? "mine" : "browse") : "browse";
  const seminars = snapshot.seminars;
  const selected = seminars.find(seminar => seminar.id === selectedId);
  useEffect(() => { startTransition(() => setSelectedId(eventId || null)); }, [eventId]);
  const cancelSeminar = seminars.find(seminar => seminar.id === cancelId);
  const normalizedQuery = query.trim().toLowerCase();
  const visible = seminars.filter(seminar => {
    if (currentTab === "mine") return Boolean(user) && registered.has(seminar.id);
    return seminar.status !== "cancelled" && new Date(seminar.starts_at).getTime() > now &&
      (!category || seminar.category === category) &&
      `${seminar.title} ${seminar.description} ${seminar.location} ${seminar.organizer_name}`.toLowerCase().includes(normalizedQuery);
  });

  const mutate = async (seminarId, cancel = false) => {
    if (busy) return;
    const actor = userId;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await (cancel ? cancelRegistration(seminarId) : registerForSeminar(seminarId));
      if (identity.current !== actor) return;
      setNotice(cancel ? "Your registration has been cancelled. Your seat is now available to others." : ["sent", "already_sent"].includes(result?.confirmation?.status) ? "You’re registered! A confirmation email with your personal attendance QR has been sent. Your QR is also in My registrations." : result?.confirmation?.status === "pending" ? "You’re registered! Your confirmation email is being processed. Your attendance QR is available in My registrations." : "You’re registered! Email delivery isn’t confirmed yet. Open Attendance QR in My registrations to show your ticket or retry the email.");
      setSelectedId(null);
      setCancelId(null);
      await refresh();
    } catch (err) {
      if (identity.current === actor) setError(err.message || "Could not complete the request. Please try again.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const registrationButton = (seminar) => {
    const started = new Date(seminar.starts_at).getTime() <= now;
    const full = seminar.registered_count >= seminar.capacity;
    if (seminar.status === "cancelled") return <span className="text-sm font-medium text-rose-300">Event cancelled</span>;
    if (registered.has(seminar.id)) return <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-sm text-emerald-300">Registered</span>;
    if (started) return <span className="text-sm text-slate-400">Registration closed</span>;
    if (full) return <span className="text-sm text-amber-300">Fully booked</span>;
    if (!user) return <button className={button} onClick={() => { setSelectedId(null); setLoginOpen(true); }}>Log in to register</button>;
    if (!profile) return <span className="text-sm text-slate-400">{profileError ? "Account unavailable" : "Loading account…"}</span>;
    if (!attendee) return <span className="text-sm text-slate-400">Attendee accounts can register</span>;
    return <button className={button} disabled={busy || loading} onClick={() => mutate(seminar.id)}>{busy ? "Registering…" : "Reserve my seat"}</button>;
  };

  return (
    <section id="seminars" className={dashboard ? "" : "scroll-mt-28 px-4 py-20 sm:px-8"}>
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-indigo-400">{dashboard ? "Your next opportunity" : "Discover your next opportunity"}</p>
            <h1 className="text-3xl font-bold sm:text-4xl">{dashboard ? currentTab === "mine" ? "My registrations" : "Available events" : "Learn something new."}</h1>
            <p className="mt-4 max-w-xl text-slate-400">{dashboard && currentTab === "mine" ? "Your saved places, upcoming sessions, and past events." : "Explore free seminars, save your seat, and keep your upcoming sessions in one place."}</p>
          </div>
        </div>

        <div className="mb-7 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          {!dashboard && <p className="text-sm text-slate-400">Browse upcoming seminars</p>}
          {dashboard && <p className="text-sm text-slate-500">Schedules are in Philippine time · UTC+8</p>}
          <button type="button" onClick={refresh} disabled={loading || busy || !ready} className="text-sm text-indigo-300 hover:text-indigo-200 disabled:opacity-40">{loading ? "Loading…" : "Refresh"}</button>
        </div>

        {currentTab === "browse" && <div className="mb-7 grid gap-3 sm:grid-cols-[1fr_15rem]">
          <div className="relative">
            <label htmlFor={`${uid}-search`} className="sr-only">Search seminars</label>
            <Search size={18} className="absolute left-4 top-3.5 text-slate-500" />
            <input id={`${uid}-search`} value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by topic, organizer, or location" className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-3 pl-11 pr-4 text-sm outline-none focus:border-indigo-400" />
          </div>
          <label htmlFor={`${uid}-category`} className="sr-only">Filter by category</label>
          <select id={`${uid}-category`} value={category} onChange={event => setCategory(event.target.value)} className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm outline-none focus:border-indigo-400">
            <option value="">All categories</option>{CATEGORIES.map(item => <option key={item}>{item}</option>)}
          </select>
        </div>}

        {notice && <p role="status" className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">{notice}</p>}
        {!loading && !error && eventId && !seminars.some(seminar => seminar.id === eventId) && <p role="alert" className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">This event could not be found. Check the QR code or browse the events below.</p>}
        {profileError && user && <p role="alert" className="mb-6 text-sm text-amber-300">{profileError}</p>}
        {error && <p role="alert" className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">{error} Use Refresh to try again.</p>}

        {!ready || loading ? <p role="status" className="py-16 text-center text-slate-400">Loading seminars…</p> :
          currentTab === "mine" && !user ? <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-10 text-center"><h2 className="text-xl font-semibold">Your next seminar starts here</h2><p className="my-4 text-slate-400">Log in to view and manage your registrations.</p><button className={button} onClick={() => setLoginOpen(true)}>Log in</button></div> :
          !error && visible.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-700 px-6 py-16 text-center">
            <h2 className="text-xl font-semibold">{currentTab === "mine" ? "No registrations yet" : query || category ? "No matching seminars" : "New seminars are on the way"}</h2>
            <p className="mt-3 text-slate-400">{currentTab === "mine" ? "Browse upcoming seminars and reserve a seat." : query || category ? "Try another search or category." : "Check back soon, or log in as an organizer to publish one."}</p>
            {currentTab === "mine" && <button onClick={() => openAttendee()} className={`${button} mt-6`}>Browse seminars</button>}
          </div> : !error && <>
            <p className="mb-4 text-sm text-slate-500">{visible.length} {visible.length === 1 ? "seminar" : "seminars"}{currentTab === "mine" ? " saved to your account" : ""}</p>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {visible.map(seminar => {
                const started = new Date(seminar.starts_at).getTime() <= now;
                return <article key={seminar.id} className="flex min-w-0 flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition hover:border-indigo-500/50">
                  <div className="mb-5 flex items-center justify-between gap-2 text-xs"><span className="rounded-full bg-indigo-500/10 px-3 py-1 text-indigo-300">{seminar.category}</span><span className="text-slate-400">{eventState(seminar, now) === "upcoming" ? "Free admission" : eventStateLabel[eventState(seminar, now)]}</span></div>
                  <h2 className="break-words text-xl font-semibold">{seminar.title}</h2>
                  <p className="mt-2 text-sm text-slate-400">By {seminar.organizer_name}</p>
                  <p className="mb-6 mt-4 line-clamp-2 break-words text-sm leading-relaxed text-slate-400">{seminar.description}</p>
                  <SeminarMeta seminar={seminar} />
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">
                    <button onClick={() => setSelectedId(seminar.id)} className="inline-flex items-center gap-1 text-sm font-medium text-indigo-300 hover:text-indigo-200">View details <ArrowUpRight size={16} /></button>
                    {registered.has(seminar.id) && <span className="text-xs text-emerald-300">Registered</span>}
                  </div>
                  {currentTab === "mine" && !started && <button type="button" disabled={busy} className="mt-4 text-left text-xs text-rose-300 hover:text-rose-200 disabled:opacity-50" onClick={() => setCancelId(seminar.id)}>Cancel registration</button>}
                  {attendee && registered.has(seminar.id) && <button type="button" onClick={() => setTicketEvent(seminar.id)} className="mt-4 min-h-11 rounded-lg border border-indigo-500 px-4 text-sm text-indigo-200 hover:bg-indigo-500/10">Attendance QR / confirmation</button>}
                </article>;
              })}
            </div>
          </>}

        {!supabase && <p className="mt-5 text-center text-sm text-slate-500">Seminar services will be available once the site is connected.</p>}
      </div>

      {ticketEvent && attendee && user && <AttendanceTicketDialog key={`${user.id}-${ticketEvent}`} eventId={ticketEvent} onClose={() => setTicketEvent(null)} />}
      {selected && <SeminarDialog title={selected.title} onClose={() => setSelectedId(null)} busy={busy}>
        <p className="mb-5 text-sm text-indigo-300">{selected.category} · Free admission · By {selected.organizer_name}</p>
        <SeminarMeta seminar={selected} />
        <p className="mt-3 text-sm text-slate-400">Ends {formatSeminarDate(selected.ends_at)} (Philippine time)</p>
        <p className="my-7 whitespace-pre-wrap break-words leading-relaxed text-slate-300">{selected.description}</p>
        {error && <p role="alert" className="mb-4 text-sm text-rose-300">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-5">
          {registrationButton(selected)}
          <button type="button" disabled={busy} onClick={() => setQrSeminar(selected)} className="min-h-11 rounded-lg border border-slate-700 px-3 py-2 text-sm text-indigo-300 hover:border-indigo-400 disabled:opacity-50">Show event QR</button>
          {registered.has(selected.id) && new Date(selected.starts_at).getTime() > now && <button disabled={busy} onClick={() => { setSelectedId(null); setCancelId(selected.id); }} className="text-sm text-rose-300">Cancel registration</button>}
        </div>
      </SeminarDialog>}
      {cancelSeminar && user && <SeminarDialog title="Cancel your registration?" onClose={() => setCancelId(null)} busy={busy}>
        <p className="text-slate-300">This releases your seat for <strong>{cancelSeminar.title}</strong>. You can register again if seats are still available.</p>
        {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
        <div className="mt-7 flex flex-wrap justify-end gap-3"><button onClick={() => setCancelId(null)} disabled={busy} className="rounded-lg border border-slate-700 px-4 py-2">Keep my seat</button><button onClick={() => mutate(cancelSeminar.id, true)} disabled={busy} className="rounded-lg bg-rose-600 px-4 py-2 hover:bg-rose-500 disabled:opacity-50">{busy ? "Cancelling…" : "Cancel registration"}</button></div>
      </SeminarDialog>}
      {loginOpen && <LogInModal onClose={() => setLoginOpen(false)} />}
      {qrSeminar && <EventQrDialog seminar={qrSeminar} onClose={() => setQrSeminar(null)} />}
    </section>
  );
}
