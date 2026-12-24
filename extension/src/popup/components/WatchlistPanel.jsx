import { Bookmark, ExternalLink, Package, Target, Trash2 } from 'lucide-react';
import { formatINR, formatRelativeTime } from '../../shared/format';

export function WatchlistPanel({ items, onDelete }) {
  if (!items || items.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
          <Bookmark className="h-5 w-5" />
        </div>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Your watchlist is empty
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Click the bookmark button on any scanned product to track its price and set a target alert.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Saved Products ({items.length})
        </h2>
        <span className="text-[10px] text-slate-400 dark:text-slate-500">
          Saved locally
        </span>
      </div>

      <ul className="space-y-2">
        {items.map((item) => {
          const hasCurrent = typeof item.currentBestPrice === 'number' && item.currentBestPrice > 0;
          const hasTarget = typeof item.targetPrice === 'number' && item.targetPrice > 0;
          const targetReached = hasCurrent && hasTarget && item.currentBestPrice <= item.targetPrice;

          return (
            <li
              key={item.id || item.productUrl}
              className={`rounded-xl border p-3 transition ${
                targetReached
                  ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex gap-2.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200/70 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-800">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-contain p-0.5"
                    />
                  ) : (
                    <Package className="h-4 w-4" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                    {item.storeName || 'Saved store'} • {formatRelativeTime(item.savedAt)}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {hasCurrent ? formatINR(item.currentBestPrice) : '—'}
                  </span>
                  {hasTarget && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                      <Target className="h-3 w-3 text-indigo-500" />
                      Target {formatINR(item.targetPrice)}
                    </span>
                  )}
                  {targetReached && (
                    <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                      Target reached
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <a
                    href={item.productUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Open saved product"
                    className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onDelete(item)}
                    aria-label="Remove from watchlist"
                    className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
