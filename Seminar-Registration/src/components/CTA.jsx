export default function CTA() {
  return (
    <section id="cta" aria-labelledby="cta-title" className="px-4 py-16 sm:px-8">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl border border-indigo-500/25 bg-gradient-to-br from-indigo-950/70 via-slate-900/60 to-slate-950 px-6 py-14 text-center sm:px-12 sm:py-20">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-indigo-500/10 blur-3xl" />
        <div className="relative mx-auto max-w-2xl">
          <h2 id="cta-title" className="text-3xl font-bold leading-tight text-white sm:text-5xl">Your next seminar is a seat away.</h2>
          <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">Explore free sessions, find a topic that interests you, and make time to learn something new.</p>
          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
            <a href="#seminars" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-indigo-600 px-5 py-3 font-medium text-white transition-colors hover:bg-indigo-500">Browse seminars</a>
            <a href="#contact" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-600 px-5 py-3 text-slate-200 transition-colors hover:border-indigo-400 hover:text-white">Get in touch</a>
          </div>
        </div>
      </div>
    </section>
  );
}
