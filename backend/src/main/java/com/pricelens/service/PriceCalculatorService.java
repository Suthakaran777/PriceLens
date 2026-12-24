package com.pricelens.service;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Computes final payable price using BigDecimal:
 *   Final Price = Listed Price + Delivery Charge - Discount - Coupon Discount
 * Flags the calculation as an estimate whenever delivery or coupon info is unknown (null).
 */
@Service
public class PriceCalculatorService {

    public record FinalPriceResult(BigDecimal finalPrice, boolean estimate) {
    }

    public FinalPriceResult calculate(
            BigDecimal listedPrice,
            BigDecimal discount,
            BigDecimal deliveryCharge,
            BigDecimal couponDiscount) {

        BigDecimal safeListed = safeNonNegative(listedPrice);
        BigDecimal safeDiscount = safeNonNegative(discount);
        BigDecimal safeDelivery = deliveryCharge == null ? BigDecimal.ZERO : safeNonNegative(deliveryCharge);
        BigDecimal safeCoupon = couponDiscount == null ? BigDecimal.ZERO : safeNonNegative(couponDiscount);

        boolean estimate = (deliveryCharge == null || couponDiscount == null);

        BigDecimal rawFinal = safeListed
                .add(safeDelivery)
                .subtract(safeDiscount)
                .subtract(safeCoupon);

        BigDecimal clamped = rawFinal.compareTo(BigDecimal.ZERO) < 0 ? BigDecimal.ZERO : rawFinal;
        return new FinalPriceResult(clamped.setScale(2, RoundingMode.HALF_UP), estimate);
    }

    private BigDecimal safeNonNegative(BigDecimal value) {
        if (value == null || value.compareTo(BigDecimal.ZERO) < 0) {
            return BigDecimal.ZERO;
        }
        return value;
    }
}
