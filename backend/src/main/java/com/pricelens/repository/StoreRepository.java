package com.pricelens.repository;

import com.pricelens.entity.Store;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface StoreRepository extends JpaRepository<Store, Long> {
    Optional<Store> findByDomainIgnoreCase(String domain);
}
