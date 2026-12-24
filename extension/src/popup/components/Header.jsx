import { Moon, Search, Sun } from 'lucide-react';

export function Header({ theme, activeTab, phaseLabel, version, onToggleTheme }) {
  const storeName = activeTab?.store?.name;

  return (
    <header className="flex items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-teal-500 text-white shadow-sm">
          <Search className="h-4 w-4" strokeWidth={2.5} />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <h1 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              PriceLens
            </h1>
            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
              v{version || '0.5.0'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {storeName ? `On ${storeName}` : phaseLabel}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      </button>
    </header>
  );
}
