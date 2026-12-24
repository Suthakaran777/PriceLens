package com.pricelens.dto;

import java.math.BigDecimal;
import java.util.List;

public record ProductMatchResponse(
        Long productId,
        String title,
        String brand,
        String modelNumber,
        String imageUrl,
        List<ProductOfferDto> offers,
        ProductOfferDto bestOffer,
        BigDecimal potentialSavings,
        boolean containsDemoData,
        boolean liveSearchConfigured,
        String dataSourceSummary
) {
}
