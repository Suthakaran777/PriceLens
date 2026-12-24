package com.pricelens.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record WatchlistCreateRequest(
        @NotNull(message = "productId is required")
        Long productId,

        @DecimalMin(value = "0.01", message = "Target price must be greater than zero")
        BigDecimal targetPrice,

        @Size(max = 1000)
        String productUrl
) {
}
