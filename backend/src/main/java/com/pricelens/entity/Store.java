package com.pricelens.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Represents ANY online shopping platform (Amazon India, Flipkart, Croma,
 * Reliance Digital, Vijay Sales, or any website discovered via Google Shopping / browsing).
 */
@Entity
@Table(name = "stores")
public class Store {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 120)
    private String domain;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 300)
    private String logoUrl;

    @Column(nullable = false)
    private boolean presetStore;

    public Store() {
    }

    public Store(String domain, String name, String logoUrl, boolean presetStore) {
        this.domain = domain;
        this.name = name;
        this.logoUrl = logoUrl;
        this.presetStore = presetStore;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getDomain() {
        return domain;
    }

    public void setDomain(String domain) {
        this.domain = domain;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getLogoUrl() {
        return logoUrl;
    }

    public void setLogoUrl(String logoUrl) {
        this.logoUrl = logoUrl;
    }

    public boolean isPresetStore() {
        return presetStore;
    }

    public void setPresetStore(boolean presetStore) {
        this.presetStore = presetStore;
    }
}
