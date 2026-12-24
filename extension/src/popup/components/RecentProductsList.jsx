import { Clock, Trash2 } from 'lucide-react';
import { formatINR, formatRelativeTime } from '../../shared/format';

export function RecentProductsList({ items, onClear }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <Clock className="h-3.5 w-3.5" />
          Recently Viewed
        </h3>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 transition hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          No scanned products yet. Visit any shopping product page to detect it automatically.
        </div>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li key={item.productUrl || item.id}>
              <a
                href={item.productUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                    {item.title}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {item.storeName} • {formatRelativeTime(item.viewedAt)}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {typeof item.listedPrice === 'number' && item.listedPrice > 0
                    ? formatINR(item.listedPrice)
                    : '—'}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
