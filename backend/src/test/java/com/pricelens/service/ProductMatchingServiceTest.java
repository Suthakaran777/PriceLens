package com.pricelens.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ProductMatchingServiceTest {

    private final ProductMatchingService matcher = new ProductMatchingService();

    @Test
    void givesHighConfidenceWhenModelBrandAndSpecsMatch() {
        int score = matcher.calculateConfidence(
                "Samsung Galaxy S24 5G (Onyx Black, 128 GB, 8 GB RAM)",
                "Samsung",
                "SM-S921B/DS",
                "Samsung Galaxy S24 SM-S921B/DS 8GB RAM 128GB",
                "Samsung",
                "SM-S921B/DS"
        );
        assertTrue(score >= 80, "Expected high confidence match, got " + score);
    }

    @Test
    void matchesConciseStoreTitleAgainstVerboseAmazonTitle() {
        int score = matcher.calculateConfidence(
                "Apple iPhone 17 Pro 256 GB: 15.93 cm (6.3\") Display with Promotion up to 120Hz, A19 Pro Chip",
                "Apple",
                "B0TEST1234",
                "Apple iPhone 17 Pro (256GB, Cosmic Orange)",
                null,
                null
        );
        assertTrue(score >= 75, "Expected concise iPhone 17 Pro listing to match verbose Amazon title, got " + score);
    }

    @Test
    void rejectsDifferentStorageCapacityEvenForSameModel() {
        int score = matcher.calculateConfidence(
                "Apple iPhone 17 Pro 256 GB: 15.93 cm Display with A19 Pro Chip",
                "Apple",
                null,
                "Apple iPhone 17 Pro (512GB, Silver)",
                null,
                null
        );
        assertTrue(score < 50, "Expected storage mismatch penalty, got " + score);
    }

    @Test
    void rejectsBackCoversCasesAndAccessories() {
        int score = matcher.calculateConfidence(
                "Nothing Phone (4b) (White, 128 GB) (6 GB RAM)",
                "Nothing Mobiles",
                "MOBHQENATV85KYCZ",
                "Nothing Phone 4b Back Cover Case (White, Silicone)",
                null,
                null
        );
        assertEquals(0, score);
    }

    @Test
    void classifiesRefurbishedPhoneAsSecondHandWithGoodMatch() {
        String condition = matcher.detectCondition(
                "Refurbished Nothing Phone (4b) (White, 128 GB) (6 GB RAM)",
                "NEW"
        );
        assertEquals("SECOND_HAND", condition);

        int score = matcher.calculateConfidence(
                "Nothing Phone (4b) (White, 128 GB) (6 GB RAM)",
                "Nothing Mobiles",
                "MOBHQENATV85KYCZ",
                "Refurbished Nothing Phone (4b) (White, 128 GB) (6 GB RAM)",
                null,
                null
        );
        assertTrue(score >= 70, "Expected refurbished match to score well, got " + score);
    }

    @Test
    void rejectsVariantMismatchEvenWithSimilarTitle() {
        int score = matcher.calculateConfidence(
                "Samsung Galaxy S24 5G (128 GB, 8 GB RAM)",
                "Samsung",
                "SM-S921B",
                "Samsung Galaxy S24 Ultra 5G (256 GB, 12 GB RAM)",
                "Samsung",
                "SM-S928B"
        );
        assertTrue(score < 50, "Expected low confidence for variant mismatch, got " + score);
    }

    @Test
    void appliesAppropriatePriceBoundsForNewAndSecondHand() {
        BigDecimal reference = new BigDecimal("29999");
        assertFalse(matcher.isPricePlausible(reference, BigDecimal.ZERO, "NEW"));
        assertFalse(matcher.isPricePlausible(reference, new BigDecimal("299"), "NEW"));
        assertFalse(matcher.isPricePlausible(reference, new BigDecimal("11949"), "NEW"));
        assertTrue(matcher.isPricePlausible(reference, new BigDecimal("28499"), "NEW"));
        assertTrue(matcher.isPricePlausible(reference, new BigDecimal("33000"), "NEW"));

        assertTrue(matcher.isPricePlausible(reference, new BigDecimal("11949"), "SECOND_HAND"));
        assertFalse(matcher.isPricePlausible(reference, new BigDecimal("299"), "SECOND_HAND"));
    }
}
