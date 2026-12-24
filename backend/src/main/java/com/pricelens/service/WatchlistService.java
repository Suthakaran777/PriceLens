package com.pricelens.service;

import com.pricelens.dto.WatchlistCreateRequest;
import com.pricelens.dto.WatchlistItemDto;
import com.pricelens.entity.Product;
import com.pricelens.entity.ProductOffer;
import com.pricelens.entity.WatchlistItem;
import com.pricelens.exception.ResourceNotFoundException;
import com.pricelens.repository.ProductOfferRepository;
import com.pricelens.repository.ProductRepository;
import com.pricelens.repository.WatchlistRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Service
public class WatchlistService {

    private final WatchlistRepository watchlistRepository;
    private final ProductRepository productRepository;
    private final ProductOfferRepository offerRepository;

    public WatchlistService(
            WatchlistRepository watchlistRepository,
            ProductRepository productRepository,
            ProductOfferRepository offerRepository) {
        this.watchlistRepository = watchlistRepository;
        this.productRepository = productRepository;
        this.offerRepository = offerRepository;
    }

    @Transactional
    public WatchlistItemDto save(WatchlistCreateRequest request) {
        Product product = productRepository.findById(request.productId())
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + request.productId()));

        List<ProductOffer> offers = offerRepository.findByProductIdOrderByFinalPriceAsc(product.getId());
        BigDecimal currentBest = offers.isEmpty() ? null : offers.get(0).getFinalPrice();

        WatchlistItem item = watchlistRepository.findFirstByProductId(product.getId())
                .orElseGet(WatchlistItem::new);
        item.setProduct(product);
        item.setTargetPrice(request.targetPrice());
        item.setCurrentBestPrice(currentBest);
        item.setProductUrl(request.productUrl() != null ? request.productUrl() : (offers.isEmpty() ? null : offers.get(0).getProductUrl()));
        if (item.getId() == null) {
            item.setCreatedAt(Instant.now());
        }

        return toDto(watchlistRepository.save(item));
    }

    @Transactional(readOnly = true)
    public List<WatchlistItemDto> listAll() {
        return watchlistRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public void delete(Long id) {
        if (!watchlistRepository.existsById(id)) {
            throw new ResourceNotFoundException("Watchlist item not found with id: " + id);
        }
        watchlistRepository.deleteById(id);
    }

    private WatchlistItemDto toDto(WatchlistItem item) {
        Product product = item.getProduct();
        boolean targetReached = item.getTargetPrice() != null
                && item.getCurrentBestPrice() != null
                && item.getCurrentBestPrice().compareTo(item.getTargetPrice()) <= 0;

        return new WatchlistItemDto(
                item.getId(),
                product.getId(),
                product.getTitle(),
                product.getBrand(),
                product.getModelNumber(),
                product.getImageUrl(),
                item.getTargetPrice(),
                item.getCurrentBestPrice(),
                targetReached,
                item.getProductUrl(),
                item.getCreatedAt()
        );
    }
}
