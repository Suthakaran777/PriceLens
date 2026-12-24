/**
 * Helper for sending messages from the Popup (or content script in Phase 2)
 * to the MV3 background service worker.
 */
export async function sendExtensionMessage(message) {
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
    return {
      ok: false,
      error: 'Chrome runtime messaging is unavailable outside the extension context.',
    };
  }

  try {
    const response = await chrome.runtime.sendMessage(message);
    if (!response) {
      return { ok: false, error: 'No response received from background service worker.' };
    }
    return response;
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown messaging error.';
    return { ok: false, error: errorMessage };
  }
}
