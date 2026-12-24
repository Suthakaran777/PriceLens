package com.pricelens.repository;

import com.pricelens.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {
    Optional<Product> findFirstByModelNumberIgnoreCase(String modelNumber);
    List<Product> findByBrandIgnoreCase(String brand);
    Optional<Product> findFirstByNormalizedTitle(String normalizedTitle);
}
