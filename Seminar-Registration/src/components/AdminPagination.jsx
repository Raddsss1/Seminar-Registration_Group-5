export default function AdminPagination({ page, total, onPage, disabled = false }) {
  const pages = Math.max(1, Math.ceil(total / 20));
  return <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm"><p className="text-slate-400">{total} {total === 1 ? "result" : "results"} · Page {page} of {pages}</p><div className="flex gap-2"><button onClick={() => onPage(page - 1)} disabled={disabled || page <= 1} className="min-h-11 rounded-lg border border-slate-700 px-4 disabled:cursor-not-allowed disabled:opacity-40">Previous</button><button onClick={() => onPage(page + 1)} disabled={disabled || page >= pages} className="min-h-11 rounded-lg border border-slate-700 px-4 disabled:cursor-not-allowed disabled:opacity-40">Next</button></div></div>;
}
