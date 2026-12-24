import { ProductDetector } from './ProductDetector';
import { FloatingWidgetHost } from './widget/widgetHost';

/**
 * Guard prevents double-initializing if Chrome injects the script more than once
 * (for example, when `RESCAN_ACTIVE_TAB` falls back to `chrome.scripting.executeScript`).
 */
if (!window.__PRICELENS_DETECTOR__) {
  const widgetHost = new FloatingWidgetHost();
  const detector = new ProductDetector({
    onProductDetected: (product) => widgetHost.show(product),
    onProductCleared: () => widgetHost.hide(),
  });

  window.__PRICELENS_WIDGET_HOST__ = widgetHost;
  window.__PRICELENS_DETECTOR__ = detector;
  detector.start();
} else {
  // Re-triggered by manual Rescan injection: force a fresh scan immediately.
  window.__PRICELENS_DETECTOR__.detectAndReport(true);
}
