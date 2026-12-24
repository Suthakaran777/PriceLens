package com.pricelens.service;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Computes honest product similarity that handles BOTH concise titles (Flipkart/Croma)
 * and verbose marketing titles (Amazon India, e.g. "Apple iPhone 17 Pro 256 GB: 15.93 cm
 * (6.3") Display with Promotion up to 120Hz...").
 *
 * Key rules:
 * - Hard-blocks accessories/parts (covers, cases, screen guards, chargers, cables).
 * - Classifies refurbished/renewed/pre-owned/used/open-box items as SECOND_HAND.
 * - Penalizes variant mismatches (Pro / Max / Plus / Ultra / Lite / Air / FE).
 * - Checks primary storage/RAM compatibility (128GB vs 256GB vs 512GB) strictly.
 */
@Service
public class ProductMatchingService {

    private static final Pattern SPEC_PATTERN = Pattern.compile(
            "\\b(\\d+(?:\\.\\d+)?\\s?(?:gb|tb|mb|mah|inch|in|cm|mm|hz|w|kg|l))\\b",
            Pattern.CASE_INSENSITIVE);

    private static final Pattern STORAGE_CAPACITY_PATTERN = Pattern.compile(
            "\\b(32|64|128|256|512)\\s?gb\\b|\\b([124])\\s?tb\\b",
            Pattern.CASE_INSENSITIVE);

    private static final Pattern MARKETPLACE_SKU_PATTERN = Pattern.compile(
            "^(?:[A-Z]{3}[A-Z0-9]{13}|B0[A-Z0-9]{8})$",
            Pattern.CASE_INSENSITIVE);

    private static final Set<String> STOP_WORDS = Set.of(
            "the", "and", "for", "with", "new", "edition", "series", "buy", "online",
            "india", "in", "mobiles", "mobile", "smartphone", "phone", "ram", "rom", "5g", "4g",
            "refurbished", "renewed", "pre", "owned", "preowned", "second", "hand", "used", "open", "box", "unboxed",
            "gb", "tb", "inch", "cm", "display"
    );

    private static final Set<String> ACCESSORY_AND_JUNK_TERMS = Set.of(
            "cover", "back cover", "backcover", "case", "back case", "flip cover", "bumper",
            "tempered", "tempered glass", "screen guard", "screen protector", "lens protector",
            "camera protector", "skin", "wrap", "sticker", "pouch", "sleeve", "holster",
            "charger", "adapter", "cable", "usb", "earphone", "earbud", "headset", "stand",
            "mount", "holder", "tripod", "strap", "band", "battery", "replacement", "lcd",
            "touch", "combo", "dummy", "empty box", "magsafe", "wallet"
    );

    private static final Set<String> SECOND_HAND_TERMS = Set.of(
            "refurbished", "renewed", "pre owned", "preowned", "second hand", "secondhand",
            "used", "open box", "unboxed", "fair condition", "good condition", "superb condition"
    );

    private static final Set<String> VARIANT_MODIFIERS = Set.of(
            "pro", "max", "plus", "ultra", "mini", "lite", "fe", "se", "neo", "air", "fold", "flip", "edge"
    );

    private static final BigDecimal NEW_MIN_PRICE_RATIO = new BigDecimal("0.45");
    private static final BigDecimal NEW_MAX_PRICE_RATIO = new BigDecimal("2.20");
    private static final BigDecimal SECOND_HAND_MIN_PRICE_RATIO = new BigDecimal("0.25");
    private static final BigDecimal SECOND_HAND_MAX_PRICE_RATIO = new BigDecimal("1.20");

    public String normalizeText(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        return input.toLowerCase()
                .replaceAll("[^a-z0-9\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }

    /**
     * Extracts the concise core product name before Amazon-style marketing descriptions.
     * Example: "Apple iPhone 17 Pro 256 GB: 15.93 cm Display..." -> "Apple iPhone 17 Pro 256 GB"
     */
    public String extractCoreTitle(String rawTitle) {
        if (rawTitle == null || rawTitle.isBlank()) {
            return "";
        }
        String core = rawTitle.split("\\s*[:|–—]\\s*|\\s+with\\s+|\\s+featuring\\s+")[0].trim();
        return core.length() >= 4 ? core : rawTitle.trim();
    }

    public String normalizeModel(String modelNumber) {
        if (modelNumber == null || modelNumber.isBlank()) {
            return "";
        }
        return modelNumber.toLowerCase().replaceAll("[^a-z0-9]", "");
    }

    public String extractKeyAttributes(String title) {
        if (title == null || title.isBlank()) {
            return "";
        }
        Set<String> specs = new HashSet<>();
        Matcher matcher = SPEC_PATTERN.matcher(title);
        while (matcher.find()) {
            specs.add(matcher.group(1).toLowerCase().replaceAll("\\s+", ""));
        }
        return specs.stream().sorted().collect(Collectors.joining(","));
    }

    public Set<String> extractStorageCapacities(String title) {
        if (title == null || title.isBlank()) {
            return Set.of();
        }
        Set<String> caps = new HashSet<>();
        Matcher matcher = STORAGE_CAPACITY_PATTERN.matcher(title);
        while (matcher.find()) {
            caps.add(matcher.group(0).toLowerCase().replaceAll("\\s+", ""));
        }
        return caps;
    }

    public String detectCondition(String candidateTitle, String providerCondition) {
        if ("SECOND_HAND".equalsIgnoreCase(providerCondition)) {
            return "SECOND_HAND";
        }
        String normCandidate = " " + normalizeText(candidateTitle) + " ";
        for (String term : SECOND_HAND_TERMS) {
            if (normCandidate.contains(" " + normalizeText(term) + " ")) {
                return "SECOND_HAND";
            }
        }
        return "NEW";
    }

    public boolean isAccessoryOrJunkMismatch(String targetTitle, String candidateTitle) {
        String normTarget = " " + normalizeText(targetTitle) + " ";
        String normCandidate = " " + normalizeText(candidateTitle) + " ";

        for (String term : ACCESSORY_AND_JUNK_TERMS) {
            String padded = " " + normalizeText(term) + " ";
            if (normCandidate.contains(padded) && !normTarget.contains(padded)) {
                return true;
            }
        }
        return false;
    }

    public boolean hasVariantMismatch(String targetCoreTitle, String candidateCoreTitle) {
        Set<String> tTokens = new HashSet<>(Arrays.asList(normalizeText(targetCoreTitle).split(" ")));
        Set<String> cTokens = new HashSet<>(Arrays.asList(normalizeText(candidateCoreTitle).split(" ")));

        for (String modifier : VARIANT_MODIFIERS) {
            if (tTokens.contains(modifier) != cTokens.contains(modifier)) {
                return true;
            }
        }
        return false;
    }

    public boolean isPricePlausible(BigDecimal referencePrice, BigDecimal candidatePrice) {
        return isPricePlausible(referencePrice, candidatePrice, "NEW");
    }

    public boolean isPricePlausible(BigDecimal referencePrice, BigDecimal candidatePrice, String conditionType) {
        if (candidatePrice == null || candidatePrice.compareTo(BigDecimal.ZERO) <= 0) {
            return false;
        }
        if (referencePrice == null || referencePrice.compareTo(BigDecimal.ZERO) <= 0) {
            return true;
        }
        boolean isSecondHand = "SECOND_HAND".equalsIgnoreCase(conditionType);
        BigDecimal minRatio = isSecondHand ? SECOND_HAND_MIN_PRICE_RATIO : NEW_MIN_PRICE_RATIO;
        BigDecimal maxRatio = isSecondHand ? SECOND_HAND_MAX_PRICE_RATIO : NEW_MAX_PRICE_RATIO;

        BigDecimal minAllowed = referencePrice.multiply(minRatio).setScale(2, RoundingMode.HALF_UP);
        BigDecimal maxAllowed = referencePrice.multiply(maxRatio).setScale(2, RoundingMode.HALF_UP);
        return candidatePrice.compareTo(minAllowed) >= 0 && candidatePrice.compareTo(maxAllowed) <= 0;
    }

    public int calculateConfidence(
            String targetTitle,
            String targetBrand,
            String targetModel,
            String candidateTitle,
            String candidateBrand,
            String candidateModel) {

        if (candidateTitle == null || candidateTitle.isBlank()) {
            return 0;
        }

        // Compare core product titles so Amazon marketing specs after `:` never poison matching.
        String targetCore = extractCoreTitle(targetTitle);
        String candidateCore = extractCoreTitle(candidateTitle);

        if (isAccessoryOrJunkMismatch(targetTitle, candidateTitle)) {
            return 0;
        }

        if (hasVariantMismatch(targetCore, candidateCore)) {
            return 15;
        }

        // If BOTH specify storage capacity (e.g. 256GB vs 512GB) and they conflict, penalize hard.
        Set<String> tCaps = extractStorageCapacities(targetCore.isBlank() ? targetTitle : targetTitle);
        Set<String> cCaps = extractStorageCapacities(candidateTitle);
        if (!tCaps.isEmpty() && !cCaps.isEmpty() && tCaps.stream().noneMatch(cCaps::contains)) {
            return 25;
        }

        String normCandidateTitle = normalizeText(candidateTitle);
        String normCandidateModel = normalizeModel(candidateTitle);
        String tModel = normalizeModel(targetModel);
        boolean usableModel = targetModel != null
                && !targetModel.isBlank()
                && !MARKETPLACE_SKU_PATTERN.matcher(targetModel.trim()).matches();

        double score = 0.0;

        if (usableModel) {
            String cModel = normalizeModel(candidateModel);
            if (!cModel.isBlank() && tModel.equals(cModel)) {
                score += 40.0;
            } else if (normCandidateModel.contains(tModel)) {
                score += 34.0;
            }
            score += scoreBrand(targetBrand, candidateBrand, normCandidateTitle, 20.0);
            score += scoreStorageAndSpecs(tCaps, cCaps, targetCore, candidateCore, 20.0);
            score += scoreCoreTitleOverlap(targetCore, candidateCore, 20.0);
        } else {
            // Core-title + brand + storage scoring (Amazon/Flipkart/generic pages without MPN)
            score += scoreBrand(targetBrand, candidateBrand, normCandidateTitle, 25.0);
            score += scoreStorageAndSpecs(tCaps, cCaps, targetCore, candidateCore, 30.0);
            score += scoreCoreTitleOverlap(targetCore, candidateCore, 45.0);
        }

        return (int) Math.max(0, Math.min(100, Math.round(score)));
    }

    private double scoreBrand(String targetBrand, String candidateBrand, String normCandidateTitle, double maxPts) {
        String cleanTarget = normalizeText(targetBrand)
                .replaceAll("\\b(mobiles|electronics|store|official|india)\\b", "")
                .trim();
        if (cleanTarget.isBlank() || cleanTarget.equals("unknown")) {
            return maxPts * 0.4;
        }
        String cleanCandidate = normalizeText(candidateBrand);
        if ((!cleanCandidate.isBlank() && cleanCandidate.contains(cleanTarget))
                || normCandidateTitle.contains(cleanTarget)) {
            return maxPts;
        }
        return 0.0;
    }

    private double scoreStorageAndSpecs(
            Set<String> tCaps, Set<String> cCaps, String targetCore, String candidateCore, double maxPts) {
        if (!tCaps.isEmpty() && !cCaps.isEmpty()) {
            boolean matchesCap = tCaps.stream().anyMatch(cCaps::contains);
            return matchesCap ? maxPts : 0.0;
        }
        Set<String> tSpecs = toSet(extractKeyAttributes(targetCore));
        Set<String> cSpecs = toSet(extractKeyAttributes(candidateCore));
        if (tSpecs.isEmpty() && cSpecs.isEmpty()) {
            return maxPts * 0.6;
        }
        if (tSpecs.isEmpty() || cSpecs.isEmpty()) {
            return maxPts * 0.4;
        }
        long overlap = tSpecs.stream().filter(cSpecs::contains).count();
        return maxPts * ((double) overlap / Math.min(tSpecs.size(), cSpecs.size()));
    }

    /**
     * Uses recall-weighted overlap against the shorter core title so concise store names
     * ("iPhone 17 Pro 256GB") match verbose Amazon/Flipkart titles cleanly.
     */
    private double scoreCoreTitleOverlap(String targetCore, String candidateCore, double maxPts) {
        Set<String> tTokens = tokenize(targetCore);
        Set<String> cTokens = tokenize(candidateCore);
        if (tTokens.isEmpty() || cTokens.isEmpty()) {
            return 0.0;
        }
        long matches = tTokens.stream().filter(cTokens::contains).count();
        double recall = (double) matches / tTokens.size();
        double precision = (double) matches / cTokens.size();
        double blended = (recall * 0.7) + (precision * 0.3);
        return maxPts * Math.min(1.0, blended);
    }

    private Set<String> toSet(String csv) {
        if (csv == null || csv.isBlank()) {
            return Set.of();
        }
        return new HashSet<>(Arrays.asList(csv.split(",")));
    }

    private Set<String> tokenize(String text) {
        // Split merged capacity tokens like "256gb" -> "256 gb" so both styles match.
        String expanded = text == null ? "" : text.replaceAll("(\\d)(gb|tb|mb|hz)", "$1 $2");
        String normalized = normalizeText(expanded);
        if (normalized.isBlank()) {
            return Set.of();
        }
        return Arrays.stream(normalized.split(" "))
                .filter(token -> token.length() > 1 && !STOP_WORDS.contains(token))
                .collect(Collectors.toSet());
    }
}
