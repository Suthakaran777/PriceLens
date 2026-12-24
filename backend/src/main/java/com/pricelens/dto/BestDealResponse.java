package com.pricelens.dto;

import java.math.BigDecimal;

public record BestDealResponse(
        Long productId,
        String productTitle,
        ProductOfferDto bestOffer,
        BigDecimal highestOfferPrice,
        BigDecimal potentialSavings,
        int offerCount,
        boolean demoData
) {
}
