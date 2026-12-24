package com.pricelens.controller;

import com.pricelens.dto.WatchlistCreateRequest;
import com.pricelens.dto.WatchlistItemDto;
import com.pricelens.service.WatchlistService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/watchlist")
@Tag(name = "Watchlist", description = "Save products, track prices, and manage target prices")
public class WatchlistController {

    private final WatchlistService watchlistService;

    public WatchlistController(WatchlistService watchlistService) {
        this.watchlistService = watchlistService;
    }

    @PostMapping
    @Operation(summary = "Save or update a product in the watchlist with an optional target price")
    public ResponseEntity<WatchlistItemDto> addToWatchlist(@Valid @RequestBody WatchlistCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(watchlistService.save(request));
    }

    @GetMapping
    @Operation(summary = "List all saved watchlist products")
    public ResponseEntity<List<WatchlistItemDto>> getWatchlist() {
        return ResponseEntity.ok(watchlistService.listAll());
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Remove a product from the watchlist")
    public ResponseEntity<Void> deleteFromWatchlist(@PathVariable Long id) {
        watchlistService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
