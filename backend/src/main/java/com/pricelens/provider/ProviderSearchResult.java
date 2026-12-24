package com.pricelens.provider;

import java.util.List;

/**
 * Wraps the result of a live offer provider search along with an honest status
 * message (never containing secrets or API keys) so failures are surfaced cleanly
 * instead of silently pretending zero offers exist.
 */
public record ProviderSearchResult(
        List<ExternalOfferCandidate> candidates,
        String statusMessage,
        boolean error
) {
    public static ProviderSearchResult ok(List<ExternalOfferCandidate> candidates, String statusMessage) {
        return new ProviderSearchResult(candidates, statusMessage, false);
    }

    public static ProviderSearchResult failure(String statusMessage) {
        return new ProviderSearchResult(List.of(), statusMessage, true);
    }
}
