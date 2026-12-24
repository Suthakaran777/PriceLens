package com.pricelens.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ProductMatchRequest(
        @NotBlank(message = "Product title is required")
        @Size(max = 500, message = "Title must be 500 characters or fewer")
        String title,

        @Size(max = 120)
        String brand,

        @Size(max = 120)
        String modelNumber,

        @DecimalMin(value = "0.01", message = "Price must be greater than zero")
        BigDecimal listedPrice,

        @Size(max = 1500)
        String productUrl,

        @Size(max = 120)
        String storeName,

        @Size(max = 1000)
        String imageUrl,

        @Size(max = 60)
        String availability,

        @Size(max = 500)
        String keyAttributes,

        Boolean forceRefresh
) {
}
