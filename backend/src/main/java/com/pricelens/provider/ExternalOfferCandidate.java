package com.pricelens.provider;

import java.math.BigDecimal;

/**
 * Normalized offer candidate returned by any modular ProductOfferProvider.
 */
public record ExternalOfferCandidate(
        String storeName,
        String storeDomain,
        String title,
        String brand,
        String modelNumber,
        BigDecimal listedPrice,
        BigDecimal discount,
        BigDecimal deliveryCharge, // null when unknown -> triggers estimate flag
        BigDecimal couponDiscount, // null when unknown -> triggers estimate flag
        String productUrl,
        String availability,
        String conditionType, // NEW or SECOND_HAND
        String dataSource,
        boolean demoData
) {
}
