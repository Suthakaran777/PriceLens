import { ArrowDownRight, ArrowUpRight, LineChart, Minus, RefreshCw } from 'lucide-react';
import { formatINR, formatRelativeTime } from '../../shared/format';

function TrendBadge({ trend }) {
  if (trend === 'LOWER') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
        <ArrowDownRight className="h-3 w-3" />
        Lower than previous
      </span>
    );
  }
  if (trend === 'HIGHER') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
        <ArrowUpRight className="h-3 w-3" />
        Higher than previous
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
      <Minus className="h-3 w-3" />
      Unchanged
    </span>
  );
}

function PriceSparkline({ points }) {
  const width = 320;
  const height = 104;
  const padX = 14;
  const padY = 14;

  const values = points.map((p) => p.finalPrice);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(1, maxVal - minVal);

  const coords = points.map((point, index) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (index / (points.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (point.finalPrice - minVal) / span) * (height - padY * 2);
    return { x, y, point };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`
      : '';

  const minCoord = coords.reduce((low, c) => (c.point.finalPrice < low.point.finalPrice ? c : low));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[104px] w-full overflow-visible"
        role="img"
        aria-label="Price trend chart"
      >
        <defs>
          <linearGradient id="plHistoryFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {areaPath && <path d={areaPath} fill="url(#plHistoryFill)" />}
        <path
          d={linePath}
          fill="none"
          stroke="#4f46e5"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {coords.map((c, idx) => {
          const isLowest = c === minCoord;
          const isLast = idx === coords.length - 1;
          return (
            <circle
              key={c.point.id ?? idx}
              cx={c.x}
              cy={c.y}
              r={isLowest || isLast ? 4 : 2.5}
              fill={isLowest ? '#10b981' : '#4f46e5'}
              stroke="#ffffff"
              strokeWidth="1.5"
            >
              <title>
                {c.point.storeName}: {formatINR(c.point.finalPrice)}
              </title>
            </circle>
          );
        })}
      </svg>

      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
        <span>Oldest ({points.length} records)</span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
          Lowest point
        </span>
      </div>
    </div>
  );
}

export function PriceHistoryPanel({
  productId,
  history,
  isLoading,
  error,
  onRefresh,
  onCompareFirst,
}) {
  if (!productId) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
          <LineChart className="h-5 w-5" />
        </div>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          No product history loaded yet
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Scan a product and click Compare Prices to record real price snapshots and view trends.
        </p>
        {onCompareFirst && (
          <button
            type="button"
            onClick={onCompareFirst}
            className="mt-3 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            Go to Compare
          </button>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Real Price History
        </h2>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline disabled:opacity-50 dark:text-indigo-400"
        >
          <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {isLoading && (
        <div className="space-y-2">
          <div className="pl-skeleton h-16 rounded-xl" />
          <div className="pl-skeleton h-28 rounded-xl" />
        </div>
      )}

      {!isLoading && error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {!isLoading && !error && history && history.points.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          No recorded price snapshots yet for this product.
        </div>
      )}

      {!isLoading && !error && history && history.points.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-2">
            <TrendBadge trend={history.trend} />
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              {history.points.length} snapshot{history.points.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/70 p-2 text-center dark:border-emerald-800/50 dark:bg-emerald-950/30">
              <div className="text-[9px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                Lowest
              </div>
              <div className="mt-0.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                {formatINR(history.lowestPrice ?? 0)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2 text-center dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[9px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                Current
              </div>
              <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                {formatINR(history.currentPrice ?? 0)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-2 text-center dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[9px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                Highest
              </div>
              <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                {formatINR(history.highestPrice ?? 0)}
              </div>
            </div>
          </div>

          {history.points.length >= 2 ? (
            <PriceSparkline points={history.points} />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-center text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Only 1 real snapshot recorded so far. The trend chart builds automatically as prices
              change over time.
            </div>
          )}

          <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
            {[...history.points].reverse().slice(0, 8).map((point, idx) => (
              <li
                key={point.id ?? idx}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-slate-800 dark:text-slate-200">
                    {point.storeName}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {formatRelativeTime(point.recordedAt)}
                  </div>
                </div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatINR(point.finalPrice)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
