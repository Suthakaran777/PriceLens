import { Globe, Radar, RefreshCw } from 'lucide-react';

export function EmptyStoreState({ activeTab, storeCountLabel, isRescanning, onRescan }) {
  const isWeb = Boolean(activeTab?.isWebPage);
  const storeName = activeTab?.store?.name;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
        {isWeb ? <Radar className="h-5 w-5" /> : <Globe className="h-5 w-5" />}
      </div>

      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {isWeb && storeName ? `No product detected on ${storeName}` : 'Open any shopping product page'}
      </h2>

      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {isWeb
          ? 'Open a specific product detail page (not a home or search page), then tap Scan This Page to extract live details and compare across stores.'
          : 'Visit any e-commerce product page to automatically extract real product info and compare final payable prices via your PriceLens backend.'}
      </p>

      <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        Coverage: {storeCountLabel}
      </div>

      {isWeb && (
        <div className="mt-3.5">
          <button
            type="button"
            disabled={isRescanning}
            onClick={onRescan}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRescanning ? 'animate-spin' : ''}`} />
            {isRescanning ? 'Scanning page...' : 'Scan This Page'}
          </button>
        </div>
      )}
    </section>
  );
}
