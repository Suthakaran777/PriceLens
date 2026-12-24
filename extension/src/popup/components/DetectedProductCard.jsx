import { useState } from 'react';
import { Bookmark, BookmarkCheck, ExternalLink, Package, Radar, Store, Tag } from 'lucide-react';
import { formatINR } from '../../shared/format';

function AvailabilityBadge({ availability }) {
  if (!availability || availability === 'unknown') return null;

  const isInStock = availability === 'in_stock';
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
        isInStock
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
      }`}
    >
      {isInStock ? 'In stock' : 'Out of stock'}
    </span>
  );
}

export function DetectedProductCard({
  product,
  isSaved = false,
  savedTargetPrice = null,
  onSaveWatchlist,
  onRemoveWatchlist,
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const [showTargetForm, setShowTargetForm] = useState(false);
  const [targetInput, setTargetInput] = useState(
    savedTargetPrice ? String(savedTargetPrice) : '',
  );
  const showImage = Boolean(product.imageUrl) && !imageFailed;
  const hasPrice = typeof product.listedPrice === 'number' && product.listedPrice > 0;

  const handleConfirmSave = (event) => {
    event.preventDefault();
    const numeric = targetInput.trim() ? Number(targetInput.trim()) : null;
    onSaveWatchlist?.(Number.isFinite(numeric) && numeric > 0 ? numeric : null);
    setShowTargetForm(false);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <Store className="h-3 w-3" />
          {product.storeName}
        </span>

        <div className="flex items-center gap-1.5">
          <AvailabilityBadge availability={product.availability} />
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
            Scanned
          </span>
          {onSaveWatchlist && (
            <button
              type="button"
              onClick={() => {
                if (isSaved) {
                  onRemoveWatchlist?.();
                  setShowTargetForm(false);
                } else {
                  setShowTargetForm((prev) => !prev);
                }
              }}
              title={isSaved ? 'Remove from watchlist' : 'Save to watchlist'}
              aria-label={isSaved ? 'Remove from watchlist' : 'Save to watchlist'}
              className={`rounded-md p-1 transition ${
                isSaved
                  ? 'bg-indigo-50 text-indigo-600 hover:bg-rose-50 hover:text-rose-600 dark:bg-indigo-500/20 dark:text-indigo-300'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-400'
              }`}
            >
              {isSaved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200/70 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-500">
          {showImage ? (
            <img
              src={product.imageUrl}
              alt={product.title}
              onError={() => setImageFailed(true)}
              className="h-full w-full object-contain p-1"
            />
          ) : (
            <Package className="h-6 w-6" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 text-[13px] font-semibold leading-snug text-slate-900 dark:text-slate-100">
            {product.title}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Tag className="h-3 w-3" />
              {product.brand || 'Unknown'}
            </span>
            {product.modelNumber && <span>• Model: {product.modelNumber}</span>}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Current listed</span>
            <span className="text-base font-bold text-slate-900 dark:text-white">
              {hasPrice ? formatINR(product.listedPrice) : 'Price unavailable'}
            </span>
          </div>
        </div>
      </div>

      {showTargetForm && !isSaved && (
        <form
          onSubmit={handleConfirmSave}
          className="mt-2.5 flex items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800"
        >
          <input
            type="number"
            min="1"
            step="1"
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            placeholder="Target ₹ (optional)"
            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            Save
          </button>
        </form>
      )}

      {(product.detectionSource || product.productUrl) && (
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[10px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span className="inline-flex min-w-0 items-center gap-1 truncate">
            <Radar className="h-3 w-3 shrink-0 text-indigo-500" />
            <span className="truncate">{product.detectionSource || 'Live page scan'}</span>
          </span>
          {product.productUrl && (
            <a
              href={product.productUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-0.5 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Open <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}
