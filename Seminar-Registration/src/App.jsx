import Hero from "./components/Hero";
import Navbar from "./components/Navbar";
import HowItWorks from "./components/HowItWorks";
import Features from "./components/Features";
import FAQ from "./components/FAQ";
import CTA from "./components/CTA";
import Footer from "./components/Footer";
import SeminarHub from "./components/SeminarHub";
import Contact from "./components/Contact";
import { lazy, Suspense, useEffect } from "react";
import { readAttendeeRoute, useLocationHash } from "./lib/attendee-routing";
import { readOrganizerRoute } from "./lib/organizer-routing";
import { workspaceRedirect } from "./lib/workspace-access";
import { useAuth } from "./context/AuthContext";
import AuthControls from "./components/AuthControls";
import { readAdminRoute } from "./lib/admin-routing";
import { recoveryRequested } from "./lib/password-recovery";

const AttendeeDashboard = lazy(() => import("./components/AttendeeDashboard"));
const OrganizerDashboard = lazy(() => import("./components/OrganizerDashboard"));
const AdminDashboard = lazy(() => import("./components/AdminDashboard"));
const AdminSignUp = lazy(() => import("./components/AdminSignUp"));
const ResetPassword = lazy(() => import("./components/ResetPassword"));

// Each orb: position, size, color, and opacity.
// Tweak top/left/right and size to rearrange. Keep opacity low so content stays readable.
const orbs = [
  {
    pos: "top-[2%] -left-40",
    size: "h-[34rem] w-[34rem]",
    color: "bg-indigo-400",
    opacity: "opacity-20",
  },
  {
    pos: "top-[10%] -right-32",
    size: "h-[28rem] w-[28rem]",
    color: "bg-indigo-500",
    opacity: "opacity-15",
  },
  {
    pos: "top-[42%] -left-48",
    size: "h-[32rem] w-[32rem]",
    color: "bg-indigo-500",
    opacity: "opacity-15",
  },
  {
    pos: "top-[55%] -right-40",
    size: "h-[36rem] w-[36rem]",
    color: "bg-cyan-500",
    opacity: "opacity-20",
  },
  {
    pos: "top-[72%] left-[20%]",
    size: "h-[26rem] w-[26rem]",
    color: "bg-cyan-500",
    opacity: "opacity-10",
  },
];

function Background() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {orbs.map((orb, i) => (
        <div
          key={i}
          className={`absolute rounded-full blur-[120px] ${orb.pos} ${orb.size} ${orb.color} ${orb.opacity}`}
        />
      ))}
    </div>
  );
}

function App() {
  const { user, ready, recoveryUserId, profile, profileError, refreshProfile } = useAuth();
  const hash = useLocationHash();
  const recovering = recoveryRequested() || Boolean(recoveryUserId);
  const redirect = !recovering && user && profile && profile.is_active !== false ? workspaceRedirect(profile.role, hash) : "";
  useEffect(() => {
    if (redirect) window.location.replace(redirect);
  }, [redirect]);
  if (recovering) return <Suspense fallback={<div role="status" className="min-h-screen bg-slate-950 p-8 text-white">Loading password reset…</div>}><ResetPassword /></Suspense>;
  if (!ready || (user && !profile && !profileError) || redirect) {
    return <div role="status" className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-slate-300">Opening your workspace…</div>;
  }
  if (user && profile?.is_active === false) {
    return <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white"><section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8"><h1 className="text-2xl font-semibold">Your app access is suspended</h1><p className="my-5 leading-7 text-slate-300">Please contact the Event-O team about restoring your access. Your account and bookings have not been deleted.</p><div className="flex flex-wrap items-center justify-between gap-4"><button onClick={refreshProfile} className="min-h-11 rounded-lg border border-slate-600 px-4 text-sm hover:border-indigo-400">Check access again</button><AuthControls onSignedOut={() => window.location.replace("#/home")} /></div></section></main>;
  }
  if (user && (profileError || !["attendee", "organizer", "admin"].includes(profile?.role))) {
    return <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white"><section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8"><h1 className="text-2xl font-semibold">We couldn’t open your dashboard</h1><p role="alert" className="my-5 leading-7 text-slate-300">{profileError || "Your account type could not be recognized. Please contact the Event-O team."}</p><div className="flex flex-wrap items-center justify-between gap-4"><button onClick={refreshProfile} className="min-h-11 rounded-lg border border-slate-600 px-4 text-sm hover:border-indigo-400">Try again</button><AuthControls onSignedOut={() => window.location.replace("#/home")} /></div></section></main>;
  }
  if (hash === "#/signup/admin") return <Suspense fallback={<div role="status" className="min-h-screen bg-slate-950 p-8 text-white">Loading admin signup…</div>}><AdminSignUp /></Suspense>;
  const route = readAttendeeRoute(hash);
  const organizerRoute = readOrganizerRoute(hash);
  const adminRoute = readAdminRoute(hash);
  if (adminRoute.admin) return <Suspense fallback={<div role="status" className="min-h-screen bg-slate-950 p-8 text-white">Loading admin workspace…</div>}><AdminDashboard route={adminRoute} /></Suspense>;
  if (organizerRoute.organizer) return <Suspense fallback={<div role="status" className="min-h-screen bg-slate-950 p-8 text-white">Loading organizer workspace…</div>}><OrganizerDashboard route={organizerRoute} /></Suspense>;
  if (route.attendee) return <Suspense fallback={<div role="status" className="min-h-screen bg-slate-950 p-8 text-white">Loading attendee workspace…</div>}><AttendeeDashboard route={route} /></Suspense>;
  return (
    <div className="relative min-h-screen bg-slate-950 text-white overflow-hidden">
      <Background />

      {/* Content sits above the background */}
      <div className="relative z-10">
        <Navbar />
        <Hero />
        <SeminarHub />
        <HowItWorks />
        <Features />
        <FAQ />
        <CTA />
        <Contact />
        <Footer />
      </div>
    </div>
  );
}

export default App;
