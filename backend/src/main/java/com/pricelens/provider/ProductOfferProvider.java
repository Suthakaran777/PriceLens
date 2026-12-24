package com.pricelens.provider;

import com.pricelens.entity.Product;

import java.util.List;

/**
 * Modular interface for discovering real cross-store offers for a product.
 * Additional providers (Amazon PA-API, Flipkart Affiliate API, RapidAPI, etc.)
 * can implement this interface and register as Spring @Component beans.
 */
public interface ProductOfferProvider {

    String providerName();

    boolean isAvailable();

    List<ExternalOfferCandidate> findOffers(Product product);

    default ProviderSearchResult searchOffers(Product product) {
        List<ExternalOfferCandidate> candidates = findOffers(product);
        return ProviderSearchResult.ok(candidates, "");
    }
}
