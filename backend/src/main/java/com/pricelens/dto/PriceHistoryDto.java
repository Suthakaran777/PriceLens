package com.pricelens.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record PriceHistoryDto(
        Long productId,
        String productTitle,
        BigDecimal currentPrice,
        BigDecimal lowestPrice,
        BigDecimal highestPrice,
        BigDecimal previousPrice,
        String trend, // HIGHER, LOWER, UNCHANGED
        boolean containsDemoData,
        List<PricePointDto> points
) {
    public record PricePointDto(
            Long id,
            String storeName,
            BigDecimal listedPrice,
            BigDecimal finalPrice,
            boolean demoData,
            Instant recordedAt
    ) {
    }
}
