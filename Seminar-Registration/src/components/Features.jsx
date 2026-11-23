import { Search, CalendarDays, Users, BookmarkCheck, CalendarPlus, Clock } from "lucide-react";

const features = [
  { title: "Find your next seminar", description: "Search by topic, organizer, or location, then narrow your options with category filters.", icon: Search },
  { title: "Know before you go", description: "See the schedule, venue, organizer, and available seats before you decide to join.", icon: CalendarDays },
  { title: "Reserve a seat", description: "Sign in as an attendee and book a place in an upcoming seminar while seats are available.", icon: Users },
  { title: "Keep your bookings together", description: "Find your saved seminars in My registrations. If plans change, cancel before the session starts.", icon: BookmarkCheck },
  { title: "Run your own seminar", description: "Use the organizer dashboard to publish and edit events, view attendees, and share event QR codes.", icon: CalendarPlus },
  { title: "Plan in Philippine time", description: "Every seminar schedule is shown in Philippine time (UTC+8), so you can plan around one clear timezone.", icon: Clock },
];

export default function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-24 px-4 py-20 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-indigo-400">Built around your next session</p>
          <h2 id="features-title" className="text-3xl font-bold text-white sm:text-5xl">Less planning. More learning.</h2>
          <p className="mt-5 text-base leading-relaxed text-slate-400 sm:text-lg">From finding a topic you love to sharing a session of your own, Event-O keeps the essentials in one place.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {features.map(({ title, description, icon: Icon }) => (
            <article key={title} className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition-colors hover:border-indigo-500/40">
              <div className="mb-6 flex size-12 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-300"><Icon size={23} aria-hidden="true" /></div>
              <h3 className="text-lg font-semibold text-slate-100">{title}</h3>
              <p className="mt-3 text-sm leading-7 text-slate-400">{description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
