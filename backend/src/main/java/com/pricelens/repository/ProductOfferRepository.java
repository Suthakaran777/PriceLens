package com.pricelens.repository;

import com.pricelens.entity.ProductOffer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductOfferRepository extends JpaRepository<ProductOffer, Long> {
    List<ProductOffer> findByProductIdOrderByFinalPriceAsc(Long productId);
    Optional<ProductOffer> findByProductIdAndStoreId(Long productId, Long storeId);
}
