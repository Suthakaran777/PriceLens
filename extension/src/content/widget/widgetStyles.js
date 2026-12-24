/**
 * Self-contained CSS injected directly inside the Shadow DOM root.
 * Using Shadow DOM isolates PriceLens completely from host website stylesheets
 * (Amazon, Flipkart, Croma, or any other store) and prevents our styles from
 * affecting the shopping page.
 */
export const WIDGET_STYLES = `
:host {
  all: initial;
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2147483640;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  line-height: 1.4;
  color-scheme: light;
}

*, *::before, *::after {
  box-sizing: border-box;
}

.pl-root {
  --pl-bg: #ffffff;
  --pl-surface: #f8fafc;
  --pl-border: #e2e8f0;
  --pl-text: #0f172a;
  --pl-muted: #64748b;
  --pl-accent: #4f46e5;
  --pl-accent-hover: #4338ca;
  --pl-success-bg: #ecfdf5;
  --pl-success-border: #a7f3d0;
  --pl-success-text: #047857;
  --pl-success-solid: #059669;
  --pl-warn-bg: #fef3c7;
  --pl-warn-text: #92400e;
  --pl-danger-bg: #fef2f2;
  --pl-danger-border: #fecaca;
  --pl-danger-text: #b91c1c;
  --pl-shadow: 0 18px 40px -12px rgba(15, 23, 42, 0.25), 0 4px 12px rgba(15, 23, 42, 0.1);
  color: var(--pl-text);
  font-size: 12px;
}

.pl-root[data-theme="dark"] {
  color-scheme: dark;
  --pl-bg: #0f172a;
  --pl-surface: #1e293b;
  --pl-border: #334155;
  --pl-text: #f8fafc;
  --pl-muted: #94a3b8;
  --pl-accent: #6366f1;
  --pl-accent-hover: #818cf8;
  --pl-success-bg: rgba(16, 185, 129, 0.14);
  --pl-success-border: rgba(52, 211, 153, 0.35);
  --pl-success-text: #6ee7b7;
  --pl-success-solid: #10b981;
  --pl-warn-bg: rgba(245, 158, 11, 0.2);
  --pl-warn-text: #fcd34d;
  --pl-danger-bg: rgba(239, 68, 68, 0.16);
  --pl-danger-border: rgba(248, 113, 113, 0.35);
  --pl-danger-text: #fca5a5;
  --pl-shadow: 0 20px 44px -10px rgba(0, 0, 0, 0.55), 0 4px 12px rgba(0, 0, 0, 0.35);
}

/* Collapsed floating pill */
.pl-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  border-radius: 999px;
  border: 1px solid var(--pl-border);
  background: var(--pl-bg);
  color: var(--pl-text);
  box-shadow: var(--pl-shadow);
  cursor: pointer;
  font: inherit;
  font-weight: 600;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.pl-pill:hover {
  transform: translateY(-1px);
}

.pl-pill-dot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 999px;
  background: linear-gradient(135deg, #4f46e5, #14b8a6);
  color: #ffffff;
}

.pl-pill-save {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--pl-success-solid);
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
}

/* Expanded card */
.pl-card {
  width: 318px;
  max-height: calc(100vh - 48px);
  display: flex;
  flex-direction: column;
  border-radius: 16px;
  border: 1px solid var(--pl-border);
  background: var(--pl-bg);
  box-shadow: var(--pl-shadow);
  overflow: hidden;
}

.pl-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--pl-border);
  background: var(--pl-surface);
}

.pl-brand {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pl-logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: linear-gradient(135deg, #4f46e5, #14b8a6);
  color: #ffffff;
}

.pl-title {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.pl-subtitle {
  margin: 0;
  font-size: 10px;
  color: var(--pl-muted);
}

.pl-header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.pl-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--pl-muted);
  cursor: pointer;
  padding: 0;
  transition: background 0.15s ease, color 0.15s ease;
}

.pl-icon-btn:hover {
  background: var(--pl-border);
  color: var(--pl-text);
}

.pl-body {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
}

.pl-product {
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid var(--pl-border);
  background: var(--pl-surface);
}

.pl-product-name {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--pl-text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.pl-product-meta {
  margin-top: 6px;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--pl-muted);
}

.pl-current-price {
  font-size: 14px;
  font-weight: 700;
  color: var(--pl-text);
}

.pl-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.pl-section-label {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--pl-muted);
}

.pl-demo-badge {
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--pl-warn-bg);
  color: var(--pl-warn-text);
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
}

.pl-offers {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pl-offer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid var(--pl-border);
  background: var(--pl-bg);
  text-decoration: none;
  color: inherit;
  transition: border-color 0.15s ease;
}

.pl-offer:hover {
  border-color: var(--pl-accent);
}

.pl-offer-best {
  border-color: var(--pl-success-border);
  background: var(--pl-success-bg);
}

.pl-offer-store {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 12px;
}

.pl-offer-sub {
  margin-top: 2px;
  font-size: 10px;
  color: var(--pl-muted);
}

.pl-offer-price {
  text-align: right;
  font-weight: 700;
  font-size: 12.5px;
  white-space: nowrap;
}

.pl-best-tag {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--pl-success-solid);
  color: #ffffff;
  font-size: 8.5px;
  font-weight: 700;
  text-transform: uppercase;
}

.pl-best-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid var(--pl-success-border);
  background: var(--pl-success-bg);
  color: var(--pl-success-text);
}

.pl-best-label {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.pl-best-store {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--pl-text);
}

.pl-save-pill {
  padding: 4px 9px;
  border-radius: 999px;
  background: var(--pl-success-solid);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.pl-btn-primary {
  width: 100%;
  padding: 8px 12px;
  border-radius: 9px;
  border: none;
  background: var(--pl-accent);
  color: #ffffff;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease;
}

.pl-btn-primary:hover {
  background: var(--pl-accent-hover);
}

.pl-btn-ghost {
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid var(--pl-border);
  background: transparent;
  color: var(--pl-text);
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.pl-note {
  margin: 0;
  font-size: 10px;
  color: var(--pl-muted);
  text-align: center;
}

.pl-error {
  padding: 10px;
  border-radius: 10px;
  border: 1px solid var(--pl-danger-border);
  background: var(--pl-danger-bg);
  color: var(--pl-danger-text);
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 11px;
}

@keyframes pl-shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}

.pl-skeleton {
  height: 14px;
  border-radius: 6px;
  background: linear-gradient(
    90deg,
    rgba(148, 163, 184, 0.18) 25%,
    rgba(148, 163, 184, 0.34) 50%,
    rgba(148, 163, 184, 0.18) 75%
  );
  background-size: 200% 100%;
  animation: pl-shimmer 1.3s ease-in-out infinite;
}

.pl-skeleton-lg {
  height: 44px;
  border-radius: 9px;
}
`;
