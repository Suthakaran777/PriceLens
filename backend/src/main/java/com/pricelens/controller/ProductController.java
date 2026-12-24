package com.pricelens.controller;

import com.pricelens.dto.BestDealResponse;
import com.pricelens.dto.PriceHistoryDto;
import com.pricelens.dto.ProductMatchRequest;
import com.pricelens.dto.ProductMatchResponse;
import com.pricelens.dto.ProductOfferDto;
import com.pricelens.service.ProductService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/products")
@Tag(name = "Products", description = "Product detection, matching, cross-store offers, best deal, and price history")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping("/detect")
    @Operation(summary = "Register a detected product and retrieve matching cross-store offers")
    public ResponseEntity<ProductMatchResponse> detectProduct(
            @RequestParam String title,
            @RequestParam(required = false) String brand,
            @RequestParam(required = false) String modelNumber,
            @RequestParam(required = false) BigDecimal price,
            @RequestParam(required = false) String url,
            @RequestParam(required = false) String storeName,
            @RequestParam(required = false) String imageUrl,
            @RequestParam(required = false) String availability,
            @RequestParam(required = false) Boolean forceRefresh) {

        ProductMatchRequest request = new ProductMatchRequest(
                title,
                brand,
                modelNumber,
                price,
                url,
                storeName,
                imageUrl,
                availability,
                null,
                forceRefresh
        );
        return ResponseEntity.ok(productService.matchAndCompare(request));
    }

    @PostMapping("/match")
    @Operation(summary = "Match a product across all stores using model number, brand, specs, and title similarity")
    public ResponseEntity<ProductMatchResponse> matchProduct(@Valid @RequestBody ProductMatchRequest request) {
        return ResponseEntity.ok(productService.matchAndCompare(request));
    }

    @GetMapping("/{id}/offers")
    @Operation(summary = "Get all offers for a product ordered by lowest final payable price")
    public ResponseEntity<List<ProductOfferDto>> getOffers(@PathVariable Long id) {
        return ResponseEntity.ok(productService.getOffersForProduct(id));
    }

    @GetMapping("/{id}/price-history")
    @Operation(summary = "Get historical price records, lowest price, and price trend for a product")
    public ResponseEntity<PriceHistoryDto> getPriceHistory(@PathVariable Long id) {
        return ResponseEntity.ok(productService.getPriceHistory(id));
    }

    @GetMapping("/best-deal")
    @Operation(summary = "Get the single lowest final payable price offer for a product")
    public ResponseEntity<BestDealResponse> getBestDeal(@RequestParam Long productId) {
        return ResponseEntity.ok(productService.getBestDeal(productId));
    }
}
