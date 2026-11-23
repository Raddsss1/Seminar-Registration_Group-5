import { Plus } from "lucide-react";

const faqs = [
  { question: "How do I join a seminar?", answer: "Browse the available seminars and open View details. Sign in with an attendee account and choose Reserve my seat. Your booking will appear in My registrations." },
  { question: "Can I cancel my registration?", answer: "Yes. Open My registrations, choose Cancel registration, and confirm. You can cancel before the seminar starts; your seat will then be available to someone else." },
  { question: "Are there any fees to join?", answer: "All seminars currently published on Event-O are free to join. No payment is required to reserve a seat." },
  { question: "How do I publish a seminar?", answer: "Create an organizer account and log in as Organizer to open your dashboard. Choose Create event, enter the details and capacity, and publish. Use My events to edit upcoming events, view registered attendees, or generate an event QR code." },
  { question: "Does Event-O issue attendance certificates?", answer: "Event-O does not issue or store attendance certificates. Ask the seminar organizer whether they offer a certificate separately." },
  { question: "Where can I get help?", answer: <>For booking steps, check the answers above. For account or platform questions, visit our <a href="#contact" className="rounded text-indigo-300 underline underline-offset-4 hover:text-indigo-200">Contact section</a>. For questions about a session’s content or venue, check with its organizer.</> },
];

export default function FAQ() {
  return (
    <section id="faqs" aria-labelledby="faqs-title" className="scroll-mt-24 px-4 py-20 sm:px-8">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-indigo-400">A little clarity</p>
          <h2 id="faqs-title" className="text-3xl font-bold text-white sm:text-4xl">Good questions.<br />Clear answers.</h2>
          <p className="mt-5 max-w-sm leading-relaxed text-slate-400">Here’s what to know about booking, publishing, and managing your place at a seminar.</p>
        </div>
        <div className="space-y-3">
          {faqs.map(({ question, answer }) => (
            <details key={question} name="event-o-faq" className="group rounded-xl border border-slate-800 bg-slate-900/60 open:border-indigo-500/40">
              <summary className="flex min-h-14 cursor-pointer list-none items-start justify-between gap-4 rounded-xl p-5 text-left text-base font-medium text-slate-100 [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300">
                <span>{question}</span><Plus aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-indigo-300 transition-transform group-open:rotate-45" />
              </summary>
              <div className="px-5 pb-5 text-sm leading-7 text-slate-400">{answer}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
