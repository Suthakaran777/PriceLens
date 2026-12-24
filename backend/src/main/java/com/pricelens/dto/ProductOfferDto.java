package com.pricelens.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record ProductOfferDto(
        Long id,
        String storeName,
        String storeDomain,
        BigDecimal listedPrice,
        BigDecimal discount,
        BigDecimal deliveryCharge,
        BigDecimal couponDiscount,
        BigDecimal finalPrice,
        boolean estimate,
        int matchConfidence,
        String productUrl,
        String availability,
        String conditionType, // NEW or SECOND_HAND
        String dataSource,
        String matchedTitle,
        boolean demoData,
        Instant lastCheckedAt
) {
}
