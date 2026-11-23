import { useEffect, useState } from "react";
import { Database, CalendarDays, Users, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AuthControls from "./AuthControls";
import DashboardGreeting from "./DashboardGreeting";
import LogInModal from "./LogInModal";
import AdminAccounts from "./AdminAccounts";
import AdminEvents from "./AdminEvents";

const navigation = [["database","Database",Database],["events","List of events",CalendarDays],["accounts","Manage accounts",Users]];

function Workspace({ route }) {
  const { profile } = useAuth();
  useEffect(() => { document.getElementById("admin-main")?.focus({ preventScroll: true }); }, [route.view]);
  const links = () => navigation.map(([view,label,Icon]) => <a key={view} href={`#/admin/${view}`} aria-current={route.view === view ? "page" : undefined} className={`flex min-h-11 min-w-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${route.view === view ? "bg-indigo-500/15 text-indigo-200 ring-1 ring-indigo-400/20" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}><Icon aria-hidden="true" size={18} className="shrink-0" /><span>{label}</span></a>);
  return <div className="min-h-screen bg-slate-950 text-white">
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-800 bg-slate-950 px-5 py-7 lg:flex"><a href="#/admin/database" className="rounded text-2xl font-semibold">Event-O<span className="text-indigo-400">.</span></a><p className="mb-9 mt-2 text-xs uppercase tracking-[0.18em] text-slate-500">Admin workspace</p><nav aria-label="Admin navigation" className="space-y-2">{links()}</nav><div className="mt-auto border-t border-slate-800 pt-5"><ShieldCheck aria-hidden="true" size={20} className="mb-3 text-indigo-400" /><p className="text-sm leading-6 text-slate-500">Account administration and event oversight.</p></div></aside>
    <div className="min-w-0 lg:pl-64"><header className="sticky top-0 z-30 flex min-w-0 items-center justify-between gap-4 border-b border-slate-800 bg-slate-950/95 px-4 py-4 backdrop-blur-sm sm:px-8"><div className="min-w-0"><p className="text-sm text-slate-400">Admin dashboard</p><DashboardGreeting profile={profile} /></div><AuthControls onSignedOut={() => { window.location.hash = "/home"; }} /></header>
      <nav aria-label="Admin mobile navigation" className="grid grid-cols-1 gap-2 border-b border-slate-800 p-3 min-[360px]:grid-cols-3 lg:hidden">{links()}</nav>
      <main id="admin-main" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-8 outline-none sm:px-8 sm:py-10">{route.view === "events" ? <AdminEvents /> : <AdminAccounts key={route.view} manage={route.view === "accounts"} />}</main>
    </div>
  </div>;
}

export default function AdminDashboard({ route }) {
  const { user, ready, profile, profileError } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  if (!ready || (user && !profile && !profileError)) return <div role="status" className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-slate-300">Loading your admin dashboard…</div>;
  if (!user || profile?.role !== "admin" || profile.is_active === false || profileError) return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white">
      <section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/50 p-8">
        <p className="text-xl font-semibold">Event-O</p>
        <h1 className="mt-7 text-2xl font-bold">{!user ? "Admin account required" : "Admin access is unavailable"}</h1>
        <p className="mt-4 leading-7 text-slate-400">{profileError || "Sign in with an admin account to access the registered-user database, review events, and manage account access."}</p>
        {!user && <div className="mt-6 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4">
          <h2 className="font-semibold">Don’t have an admin account yet?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">Create an admin account using the private admin key provided by the site administrator.</p>
          <a href="#/signup/admin" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-indigo-600 px-5 py-2 hover:bg-indigo-500">Sign up as Admin</a>
        </div>}
        <div className="mt-6 flex flex-wrap gap-3">
          {!user && <button onClick={() => setLoginOpen(true)} className="min-h-11 rounded-lg border border-indigo-400 px-5 py-2 hover:bg-indigo-500/10">Log in as admin</button>}
          {!user ? <a href="#/home" className="inline-flex min-h-11 items-center rounded-lg border border-slate-700 px-4">Back to homepage</a> : <AuthControls onSignedOut={() => { window.location.hash = "/home"; }} />}
        </div>
      </section>
      {loginOpen && <LogInModal initialRole="admin" onClose={() => setLoginOpen(false)} />}
    </main>
  );
  return <Workspace key={user.id} route={route} />;
}
