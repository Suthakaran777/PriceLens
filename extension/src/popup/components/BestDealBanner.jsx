import { Sparkles } from 'lucide-react';
import { formatDataSourceLabel } from '../../shared/api';
import { formatINR } from '../../shared/format';

export function BestDealBanner({ bestOffer, savings, dataSourceSummary }) {
  return (
    <section className="rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-3.5 dark:border-emerald-800/60 dark:from-emerald-950/50 dark:to-teal-950/40">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Best Final Price
          </div>
          <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {bestOffer.storeName}
            <span className="ml-1.5 text-[11px] font-normal text-slate-500 dark:text-slate-400">
              ({bestOffer.matchConfidence}% match)
            </span>
          </p>
          <p className="mt-0.5 text-[10px] text-emerald-800/80 dark:text-emerald-200/70">
            Source: {formatDataSourceLabel(bestOffer.dataSource)}
          </p>
        </div>

        <div className="text-right">
          <div className="text-lg font-bold leading-none text-emerald-700 dark:text-emerald-300">
            {formatINR(bestOffer.finalPrice)}
            {bestOffer.isEstimate && (
              <span className="ml-0.5 text-xs font-medium" title="Estimated final price (delivery or coupon unknown)">
                *
              </span>
            )}
          </div>
          {savings > 0 && (
            <span className="mt-1 inline-block rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
              Save {formatINR(savings)}
            </span>
          )}
        </div>
      </div>

      {dataSourceSummary && (
        <p className="mt-2 text-[10px] text-emerald-800/80 dark:text-emerald-200/70">
          {dataSourceSummary}
        </p>
      )}
    </section>
  );
}
