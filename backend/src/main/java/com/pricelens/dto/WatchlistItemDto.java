package com.pricelens.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record WatchlistItemDto(
        Long id,
        Long productId,
        String title,
        String brand,
        String modelNumber,
        String imageUrl,
        BigDecimal targetPrice,
        BigDecimal currentBestPrice,
        boolean targetReached,
        String productUrl,
        Instant createdAt
) {
}
