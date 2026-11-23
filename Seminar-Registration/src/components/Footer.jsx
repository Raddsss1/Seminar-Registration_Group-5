export default function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950/80 px-4 py-8 sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 text-sm sm:flex-row sm:items-center">
        <div><a href="#top" className="rounded text-lg font-semibold text-white">Event-O</a><p className="mt-2 text-slate-500">A Group 5 project. Make room for learning.</p></div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-3 text-slate-400">
          <a href="#seminars" className="rounded py-2 hover:text-white">Seminars</a>
          <a href="#faqs" className="rounded py-2 hover:text-white">FAQs</a>
          <a href="#contact" className="rounded py-2 hover:text-white">Contact</a>
          <a href="#top" className="rounded py-2 hover:text-white">Back to top ↑</a>
        </nav>
      </div>
    </footer>
  );
}
