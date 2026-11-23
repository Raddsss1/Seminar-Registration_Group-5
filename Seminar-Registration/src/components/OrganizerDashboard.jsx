import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { CalendarDays, CalendarPlus, Users, QrCode, MapPin, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { openOrganizer } from "../lib/organizer-routing";
import { listOrganizerEvents, cancelOrganizerEvent } from "../lib/organizer";
import { formatSeminarDate } from "../lib/seminar-format";
import AuthControls from "./AuthControls";
import LogInModal from "./LogInModal";
import CreateSeminarForm from "./CreateSeminarForm";
import EventAttendees from "./EventAttendees";
import EventQrDialog from "./EventQrDialog";
import ModalDialog from "./ModalDialog";
import DashboardGreeting from "./DashboardGreeting";
import AccountSettings from "./AccountSettings";

const menu = [["events", "My events", CalendarDays], ["create", "Create event", CalendarPlus], ["attendees", "Registered attendees", Users], ["qr", "Event QR codes", QrCode], ["account", "My account", UserRound]];
const button = "inline-flex min-h-11 items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500 disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-40";

function Workspace({ route }) {
  const { user, profile } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [qrEvent, setQrEvent] = useState(null);
  const [cancelEvent, setCancelEvent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [now, setNow] = useState(Date.now);
  const sequence = useRef(0);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const rows = await listOrganizerEvents(user.id);
      if (mounted.current && request === sequence.current) setEvents(rows);
    } catch (err) {
      if (mounted.current && request === sequence.current) setError(err.message || "Could not load your events.");
    } finally { if (mounted.current && request === sequence.current) setLoading(false); }
  }, [user.id]);
  useEffect(() => {
    mounted.current = true;
    startTransition(() => { void refresh(); });
    return () => { mounted.current = false; sequence.current += 1; };
  }, [refresh]);
  useEffect(() => { document.getElementById("organizer-main")?.focus({ preventScroll: true }); }, [route.view, route.eventId]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(timer); }, []);

  const upcoming = event => event.status !== "cancelled" && new Date(event.starts_at).getTime() > now;
  const ownEvents = events.filter(event => event.organizer_id === user.id);
  const selected = route.eventId ? ownEvents.find(event => event.id === route.eventId) : ownEvents[0];
  const visible = ownEvents.filter(event => {
    const matches = `${event.title} ${event.location}`.toLowerCase().includes(query.trim().toLowerCase());
    return matches && (filter === "all" || (filter === "upcoming" && upcoming(event)) || (filter === "cancelled" && event.status === "cancelled") || (filter === "past" && event.status !== "cancelled" && new Date(event.starts_at).getTime() <= now));
  });
  const saved = () => { setNotice(route.view === "edit" ? "Your event changes have been saved." : "Your event is published and open for registration."); void refresh(); openOrganizer(); };
  const cancel = async () => {
    if (busy) return;
    setBusy(true); setActionError("");
    try {
      await cancelOrganizerEvent(cancelEvent.id);
      if (!mounted.current) return;
      setCancelEvent(null);
      setNotice("Event cancelled. Registrations are retained and new bookings are closed.");
      await refresh();
    } catch (err) { if (mounted.current) setActionError(err.message || "Could not cancel this event."); }
    finally { if (mounted.current) setBusy(false); }
  };
  const links = (mobile = false) => menu.map(([view, label, Icon]) => <a key={view} href={`#/organizer/${view}`} aria-current={(route.view === view || (view === "events" && route.view === "edit")) ? "page" : undefined} className={`${mobile && view === "account" ? "col-span-2 sm:col-span-1 " : ""}flex min-h-11 min-w-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${route.view === view || (view === "events" && route.view === "edit") ? "bg-indigo-500/15 text-indigo-200 ring-1 ring-indigo-400/20" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}><Icon aria-hidden="true" size={18} className="shrink-0" /><span>{label}</span></a>);
  const selector = <label className="block text-sm text-slate-300">Choose your event<select value={selected?.id || ""} onChange={event => openOrganizer(route.view, event.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-base"><option value="" disabled>Select an event</option>{ownEvents.map(event => <option key={event.id} value={event.id}>{event.title}{event.status === "cancelled" ? " (cancelled)" : ""}</option>)}</select></label>;

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-800 bg-slate-950 px-5 py-7 lg:flex">
        <a href="#/organizer/events" className="rounded text-2xl font-semibold">Event-O<span className="text-indigo-400">.</span></a><p className="mb-9 mt-2 text-xs uppercase tracking-[0.18em] text-slate-500">Organizer workspace</p>
        <nav aria-label="Organizer navigation" className="space-y-2">{links()}</nav>
        <p className="mt-auto border-t border-slate-800 pt-5 text-sm leading-6 text-slate-500">Your events and registrations, in one workspace.</p>
      </aside>
      <div className="min-w-0 lg:pl-64">
        <header className="sticky top-0 z-30 flex min-w-0 items-center justify-between gap-4 border-b border-slate-800 bg-slate-950/95 px-4 py-4 backdrop-blur-sm sm:px-8"><div className="min-w-0"><p className="text-sm text-slate-400">Organizer dashboard</p><DashboardGreeting profile={profile} /></div><AuthControls onSignedOut={() => { window.location.hash = "/home"; }} /></header>
        <nav aria-label="Organizer mobile navigation" className="grid grid-cols-2 gap-2 border-b border-slate-800 p-3 sm:grid-cols-5 lg:hidden">{links(true)}</nav>
        <main id="organizer-main" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-8 outline-none sm:px-8 sm:py-10">
          {notice && <p role="status" className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">{notice}</p>}
          {route.view === "account" ? <AccountSettings /> : route.view === "create" ? <CreateSeminarForm key="create" inline onClose={() => openOrganizer()} onCreated={saved} /> : <>
            <div className="mb-7 flex flex-wrap items-start justify-between gap-4"><div><p className="mb-3 text-sm uppercase tracking-[0.18em] text-indigo-400">Your sessions, your community</p><h1 className="text-3xl font-bold sm:text-4xl">{route.view === "events" ? "My events" : route.view === "attendees" ? "Registered attendees" : route.view === "qr" ? "Event QR codes" : "Manage event"}</h1><p className="mt-4 max-w-xl text-slate-400">{route.view === "events" ? "Create, update, and manage the sessions you organize." : route.view === "attendees" ? "Choose an event to view its current registrations." : route.view === "qr" ? "Generate and download a code that opens your event for attendee registration." : "Update the details for your upcoming event."}</p></div><div className="flex gap-3">{route.view === "events" && <a href="#/organizer/create" className={button}>+ Create event</a>}<button disabled={loading || busy} onClick={refresh} className={secondary}>{loading ? "Loading…" : "Refresh events"}</button></div></div>
            {error && <p role="alert" className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">{error}</p>}
            {loading ? <p role="status" className="py-12 text-center text-slate-400">Loading your events…</p> : !error && (route.view === "events" ? <>
              <dl className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-3">{[["Events created", ownEvents.length], ["Upcoming events", ownEvents.filter(upcoming).length], ["Registrations", ownEvents.reduce((total, event) => total + event.registered_count, 0)]].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5"><dt className="text-sm text-slate-400">{label}</dt><dd className="mt-2 text-3xl font-semibold">{value}</dd></div>)}</dl>
              <div className="mb-6 grid gap-3 sm:grid-cols-[1fr_14rem]"><label className="sr-only" htmlFor="organizer-search">Search my events</label><input id="organizer-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search your events by title or location" className="min-h-11 min-w-0 rounded-lg border border-slate-800 bg-slate-900 px-4 text-base focus:border-indigo-400 focus:outline-none" /><label className="sr-only" htmlFor="organizer-filter">Filter my events</label><select id="organizer-filter" value={filter} onChange={event => setFilter(event.target.value)} className="min-h-11 rounded-lg border border-slate-800 bg-slate-900 px-3 text-base"><option value="all">All events</option><option value="upcoming">Upcoming</option><option value="past">Past / in progress</option><option value="cancelled">Cancelled</option></select></div>
              {!visible.length ? <div className="rounded-2xl border border-dashed border-slate-700 p-10 text-center"><h2 className="text-xl font-semibold">{ownEvents.length ? "No matching events" : "Create your first event"}</h2><p className="mt-3 text-slate-400">{ownEvents.length ? "Try another search or filter." : "Publish a session and invite attendees with its event QR code."}</p></div> : <div className="grid gap-5 xl:grid-cols-2">{visible.map(event => <article key={event.id} className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/50 p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs"><span className="rounded-full bg-indigo-500/10 px-3 py-1 text-indigo-300">{event.category}</span><span className={event.status === "cancelled" ? "text-rose-300" : upcoming(event) ? "text-emerald-300" : "text-slate-400"}>{event.status === "cancelled" ? "Cancelled" : upcoming(event) ? "Published" : "Past / in progress"}</span></div>
                <h2 className="break-words text-xl font-semibold">{event.title}</h2><p className="mt-3 line-clamp-2 break-words text-sm leading-6 text-slate-400">{event.description}</p>
                <div className="my-5 space-y-3 text-sm text-slate-300"><p className="flex items-start gap-2"><CalendarDays aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-indigo-400" />{formatSeminarDate(event.starts_at)} · UTC+8</p><p className="flex items-start gap-2"><MapPin aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-indigo-400" /><span className="min-w-0 break-words">{event.location}</span></p><p className="flex items-center gap-2"><Users aria-hidden="true" size={17} className="shrink-0 text-indigo-400" />{event.registered_count} / {event.capacity} registered</p></div>
                <div className="flex flex-wrap gap-2 border-t border-slate-800 pt-4"><a href={`#/organizer/attendees?event=${event.id}`} className={secondary}>View attendees</a><a href={`#/organizer/qr?event=${event.id}`} className={secondary}>Event QR</a><button onClick={() => openOrganizer("edit", event.id)} disabled={!upcoming(event)} className={secondary}>Edit event</button><button onClick={() => { setActionError(""); setCancelEvent(event); }} disabled={!upcoming(event)} className="min-h-11 rounded-lg px-3 py-2 text-sm text-rose-300 hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-40">Cancel event</button></div>
              </article>)}</div>}
            </> : route.view === "edit" ? selected && upcoming(selected) ? <CreateSeminarForm key={selected.id} inline seminar={selected} onClose={() => openOrganizer()} onCreated={saved} /> : <p role="alert" className="text-amber-300">This event is not available to edit. Only your upcoming published events can be changed.</p> : !ownEvents.length ? <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center"><p className="text-slate-400">Create an event to start managing registrations and QR codes.</p><a href="#/organizer/create" className={`${button} mt-5`}>Create event</a></div> : <>
              {selector}
              {!selected ? <p role="alert" className="mt-5 text-amber-300">This event was not found in your account. Choose one of your events above.</p> : route.view === "attendees" ? <EventAttendees key={selected.id} event={selected} /> : <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-6"><h2 className="text-xl font-semibold">{selected.title}</h2><p className="mt-3 text-sm leading-7 text-slate-400">{selected.status === "cancelled" ? "This event is cancelled. Existing QR links show its updated status and cannot be used to register." : "Share the downloaded image on your poster or event page. Attendees will log in, review the details, and confirm their booking."}</p><button onClick={() => setQrEvent(selected)} className={`${button} mt-5`}>Generate QR code</button></div>}
            </>)}
          </>}
        </main>
      </div>
      {qrEvent && <EventQrDialog seminar={qrEvent} onClose={() => setQrEvent(null)} />}
      {cancelEvent && <ModalDialog title="Cancel this event?" onClose={() => setCancelEvent(null)} busy={busy} narrow><p className="leading-7 text-slate-300">Cancel <strong>{cancelEvent.title}</strong>? New registrations will stop. Existing bookings will remain visible with a cancelled status. This cannot be undone in the dashboard.</p><p className="mt-4 text-sm text-slate-400">No notification emails are sent. Please inform your registered attendees about the change.</p>{actionError && <p role="alert" className="mt-4 text-sm text-rose-300">{actionError}</p>}<div className="mt-7 flex flex-wrap justify-end gap-3"><button onClick={() => setCancelEvent(null)} disabled={busy} className={secondary}>Keep event</button><button onClick={cancel} disabled={busy} className="min-h-11 rounded-lg bg-rose-600 px-4 py-2 text-sm hover:bg-rose-500 disabled:opacity-50">{busy ? "Cancelling…" : "Confirm cancellation"}</button></div></ModalDialog>}
    </div>
  );
}

export default function OrganizerDashboard({ route }) {
  const { user, ready, profile, profileError } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  if (!ready || (user && !profile && !profileError)) return <div role="status" className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-slate-300">Loading your organizer dashboard…</div>;
  if (!user || profileError || !["organizer", "admin"].includes(profile?.role)) return <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white"><div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/50 p-8"><a href="#/home" className="text-xl font-semibold">Event-O</a><h1 className="mt-7 text-2xl font-bold">{!user ? "Your organizer dashboard awaits" : "Organizer access required"}</h1><p className="mt-4 leading-7 text-slate-400">{profileError || (!user ? "Sign in with your organizer account to create events, view registrations, and generate event QR codes." : "This workspace is for organizer accounts. Attendees can browse and book events from their own dashboard.")}</p><div className="mt-6 flex flex-wrap gap-3">{!user && <button onClick={() => setLoginOpen(true)} className={button}>Log in as organizer</button>}{profile?.role === "attendee" && <a href="#/attendee/events" className={button}>Open attendee dashboard</a>}<a href="#/home" className={secondary}>Back to website</a></div></div>{loginOpen && <LogInModal initialRole="organizer" onClose={() => setLoginOpen(false)} />}</main>;
  return <Workspace key={user.id} route={route} />;
}
