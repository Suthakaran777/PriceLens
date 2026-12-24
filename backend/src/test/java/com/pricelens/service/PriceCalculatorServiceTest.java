package com.pricelens.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PriceCalculatorServiceTest {

    private final PriceCalculatorService calculator = new PriceCalculatorService();

    @Test
    void calculatesExactFinalPriceWhenAllFieldsKnown() {
        var result = calculator.calculate(
                new BigDecimal("51999"),
                new BigDecimal("2000"),
                BigDecimal.ZERO,
                new BigDecimal("1000")
        );

        assertEquals(new BigDecimal("48999.00"), result.finalPrice());
        assertFalse(result.estimate());
    }

    @Test
    void marksEstimateWhenDeliveryOrCouponIsUnknown() {
        var missingDelivery = calculator.calculate(
                new BigDecimal("52499"),
                new BigDecimal("1500"),
                null,
                new BigDecimal("500")
        );
        assertEquals(new BigDecimal("50499.00"), missingDelivery.finalPrice());
        assertTrue(missingDelivery.estimate());

        var missingCoupon = calculator.calculate(
                new BigDecimal("50000"),
                BigDecimal.ZERO,
                new BigDecimal("99"),
                null
        );
        assertEquals(new BigDecimal("50099.00"), missingCoupon.finalPrice());
        assertTrue(missingCoupon.estimate());
    }

    @Test
    void clampsNegativeFinalPriceToZero() {
        var result = calculator.calculate(
                new BigDecimal("1000"),
                new BigDecimal("1500"),
                BigDecimal.ZERO,
                new BigDecimal("200")
        );
        assertEquals(new BigDecimal("0.00"), result.finalPrice());
    }
}
