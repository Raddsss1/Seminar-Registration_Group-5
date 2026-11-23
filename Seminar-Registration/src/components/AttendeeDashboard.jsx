import { useEffect, useState } from "react";
import { CalendarDays, Ticket, QrCode, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import SeminarHub from "./SeminarHub";
import AuthControls from "./AuthControls";
import LogInModal from "./LogInModal";
import AttendeeAccount from "./AttendeeAccount";
import JoinViaQr from "./JoinViaQr";
import DashboardGreeting from "./DashboardGreeting";

const navigation = [
  ["events", "Available events", CalendarDays], ["registrations", "My registrations", Ticket],
  ["scan", "Join via QR", QrCode], ["account", "My account", UserRound],
];

function Workspace({ route }) {
  const { profile } = useAuth();
  useEffect(() => { document.getElementById("attendee-main")?.focus({ preventScroll: true }); }, [route.view]);
  const links = mobile => navigation.map(([view, label, Icon]) => (
    <a key={view} href={`#/attendee/${view}`} aria-current={view === route.view ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${mobile ? "flex-1 justify-center" : ""} ${view === route.view ? "bg-indigo-500/15 text-indigo-200 ring-1 ring-indigo-400/20" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}>
      <Icon aria-hidden="true" size={18} className="shrink-0" /><span>{label}</span>
    </a>
  ));
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-800 bg-slate-950 px-5 py-7 lg:flex">
        <a href="#/attendee/events" className="rounded text-2xl font-semibold">Event-O<span className="ml-1 text-indigo-400">.</span></a>
        <p className="mb-9 mt-2 text-xs uppercase tracking-[0.18em] text-slate-500">Attendee workspace</p>
        <nav aria-label="Attendee navigation" className="space-y-2">{links(false)}</nav>
        <p className="mt-auto border-t border-slate-800 pt-5 text-sm text-slate-500">Make room for your next big idea.</p>
      </aside>
      <div className="min-w-0 lg:pl-64">
        <header className="sticky top-0 z-30 flex min-w-0 items-center justify-between gap-4 border-b border-slate-800 bg-slate-950/95 px-4 py-4 backdrop-blur-sm sm:px-8">
          <div className="min-w-0"><p className="text-sm text-slate-400">Attendee dashboard</p><DashboardGreeting profile={profile} /></div>
          <AuthControls onSignedOut={() => { window.location.hash = "/home"; }} />
        </header>
        <nav aria-label="Attendee mobile navigation" className="grid grid-cols-2 gap-2 border-b border-slate-800 p-3 sm:grid-cols-4 lg:hidden">{links(true)}</nav>
        <main id="attendee-main" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-8 outline-none sm:px-8 sm:py-10">
          {route.view === "scan" ? <JoinViaQr /> : route.view === "account" ? <AttendeeAccount /> : <>
            {route.view === "events" && <div className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-500/20 bg-gradient-to-r from-indigo-950/60 to-slate-900/40 p-5 sm:p-6"><div><p className="font-semibold">Have an event QR code?</p><p className="mt-1 text-sm text-slate-400">Scan it, review the details, and save your seat.</p></div><a href="#/attendee/scan" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500"><QrCode aria-hidden="true" size={18} />Join via QR</a></div>}
            <SeminarHub key={route.view} dashboard view={route.view} eventId={route.eventId} />
          </>}
        </main>
      </div>
    </div>
  );
}

export default function AttendeeDashboard({ route }) {
  const { user, ready, profile, profileError } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  if (!ready || (user && !profile && !profileError)) return <div role="status" className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-slate-300">Loading your attendee dashboard…</div>;
  if (!user || profileError || profile?.role !== "attendee") return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/50 p-8">
        <a href="#/home" className="text-xl font-semibold">Event-O</a>
        <h1 className="mt-7 text-2xl font-bold">{!user ? "Your attendee dashboard awaits" : "Attendee access required"}</h1>
        <p className="mt-4 leading-7 text-slate-400">{profileError || (!user ? "Sign in with an attendee account to browse events, manage your bookings, and join using an event QR code." : "This workspace is for attendee accounts. Use your organizer dashboard to manage your events.")}</p>
        {["organizer", "admin"].includes(profile?.role) && <a href="#/organizer/events" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-indigo-600 px-4 py-2">Open organizer dashboard</a>}
        <div className="mt-6 flex flex-wrap gap-3">{!user && <button onClick={() => setLoginOpen(true)} className="min-h-11 rounded-lg bg-indigo-600 px-5 py-2 hover:bg-indigo-500">Log in as attendee</button>}<a href="#/home" className="inline-flex min-h-11 items-center rounded-lg border border-slate-700 px-4 py-2">Back to website</a></div>
      </div>
      {loginOpen && <LogInModal onClose={() => setLoginOpen(false)} />}
    </main>
  );
  return <Workspace key={user.id} route={route} />;
}
