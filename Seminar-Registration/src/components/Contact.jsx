import { Mail, ArrowUpRight, CalendarDays } from "lucide-react";
import { contactEmail } from "../config/site";

export default function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="scroll-mt-24 px-4 py-20 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-9 max-w-2xl">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-indigo-400">Get in touch</p>
          <h2 id="contact-title" className="text-3xl font-bold text-white sm:text-5xl">A question about Event-O?</h2>
          <p className="mt-5 leading-relaxed text-slate-400">Find help with your account, bookings, or your next seminar.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <article className="min-w-0 rounded-2xl border border-indigo-500/25 bg-indigo-950/20 p-6 sm:p-8">
            <Mail aria-hidden="true" className="mb-5 text-indigo-300" size={26} />
            <h3 className="text-xl font-semibold">Contact the Event-O team</h3>
            {contactEmail ? <>
              <p className="mt-3 text-sm leading-7 text-slate-400">For account or platform questions, send us an email. Include the seminar title, if relevant, and a short description of what happened.</p>
              <a href={`mailto:${contactEmail}?subject=Event-O%20support`} className="mt-5 inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg text-sm font-medium text-indigo-300 underline underline-offset-4 hover:text-indigo-200"><span className="min-w-0 break-all">{contactEmail}</span><ArrowUpRight aria-hidden="true" size={17} className="shrink-0" /></a>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">Opens your email app. Please don’t include passwords or verification codes.</p>
            </> : <>
              <p className="mt-3 text-sm leading-7 text-slate-400">Email support is not available yet. Our frequently asked questions cover booking, cancellation, and publishing a seminar.</p>
              <a href="#faqs" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded text-sm font-medium text-indigo-300 hover:text-indigo-200">Read the FAQs <ArrowUpRight aria-hidden="true" size={17} /></a>
            </>}
          </article>
          <article className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/50 p-6 sm:p-8">
            <CalendarDays aria-hidden="true" className="mb-5 text-indigo-300" size={26} />
            <h3 className="text-xl font-semibold">Questions about a seminar?</h3>
            <p className="mt-3 text-sm leading-7 text-slate-400">Start with the seminar’s details for its schedule, venue, and organizer. For session-specific arrangements or certificates, use any contact details the organizer has shared in the description.</p>
            <a href="#seminars" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded text-sm font-medium text-indigo-300 hover:text-indigo-200">Find your seminar <ArrowUpRight aria-hidden="true" size={17} /></a>
          </article>
        </div>
      </div>
    </section>
  );
}
