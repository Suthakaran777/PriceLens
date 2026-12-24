package com.pricelens.service;

import com.pricelens.dto.BestDealResponse;
import com.pricelens.dto.PriceHistoryDto;
import com.pricelens.dto.ProductMatchRequest;
import com.pricelens.dto.ProductMatchResponse;
import com.pricelens.dto.ProductOfferDto;
import com.pricelens.entity.PriceHistory;
import com.pricelens.entity.Product;
import com.pricelens.entity.ProductOffer;
import com.pricelens.entity.Store;
import com.pricelens.exception.ResourceNotFoundException;
import com.pricelens.provider.ExternalOfferCandidate;
import com.pricelens.provider.ProductOfferProvider;
import com.pricelens.provider.ProviderSearchResult;
import com.pricelens.repository.PriceHistoryRepository;
import com.pricelens.repository.ProductOfferRepository;
import com.pricelens.repository.ProductRepository;
import com.pricelens.repository.StoreRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Coordinates real scanned product observations, live offer discovery providers,
 * smart caching (to conserve free-tier SerpAPI quota), price history, and best-deal ranking.
 * Contains zero hardcoded or seeded demo data.
 */
@Service
public class ProductService {

    private static final Logger log = LoggerFactory.getLogger(ProductService.class);

    private final ProductRepository productRepository;
    private final StoreRepository storeRepository;
    private final ProductOfferRepository offerRepository;
    private final PriceHistoryRepository priceHistoryRepository;
    private final PriceCalculatorService priceCalculatorService;
    private final ProductMatchingService matchingService;
    private final List<ProductOfferProvider> offerProviders;
    private final long cacheMinutes;

    public ProductService(
            ProductRepository productRepository,
            StoreRepository storeRepository,
            ProductOfferRepository offerRepository,
            PriceHistoryRepository priceHistoryRepository,
            PriceCalculatorService priceCalculatorService,
            ProductMatchingService matchingService,
            List<ProductOfferProvider> offerProviders,
            @Value("${pricelens.serpapi.cache-minutes:360}") long cacheMinutes) {
        this.productRepository = productRepository;
        this.storeRepository = storeRepository;
        this.offerRepository = offerRepository;
        this.priceHistoryRepository = priceHistoryRepository;
        this.priceCalculatorService = priceCalculatorService;
        this.matchingService = matchingService;
        this.offerProviders = offerProviders;
        this.cacheMinutes = Math.max(0, cacheMinutes);
    }

    @Transactional
    public ProductMatchResponse matchAndCompare(ProductMatchRequest request) {
        Product product = findOrCreateProduct(request);

        // 1. Always save the real price observation scanned from the user's browser tab.
        if (request.listedPrice() != null && request.productUrl() != null && !request.productUrl().isBlank()) {
            String domain = extractDomain(request.productUrl());
            String storeName = (request.storeName() == null || request.storeName().isBlank())
                    ? humanizeDomain(domain)
                    : request.storeName().trim();

            Store store = getOrCreateStore(domain, storeName, false);
            upsertOffer(
                    product,
                    store,
                    request.listedPrice(),
                    BigDecimal.ZERO,
                    null,
                    null,
                    100,
                    request.productUrl(),
                    request.availability() == null ? "UNKNOWN" : request.availability(),
                    matchingService.detectCondition(request.title(), "NEW"),
                    "BROWSER_OBSERVATION",
                    request.title(),
                    false
            );
        }

        // 2. Check live external offer providers (respecting cache window unless forceRefresh=true).
        boolean liveConfigured = offerProviders.stream().anyMatch(ProductOfferProvider::isAvailable);
        boolean forceRefresh = Boolean.TRUE.equals(request.forceRefresh());
        boolean hasFreshCachedLiveOffers = !forceRefresh && hasFreshLiveOffers(product.getId());
        boolean queriedLiveNow = false;

        String providerDiagnostic = "";
        int totalRawCandidates = 0;
        int totalAccepted = 0;
        boolean providerHadError = false;

        if (liveConfigured && !hasFreshCachedLiveOffers) {
            if (forceRefresh) {
                List<ProductOffer> existingOffers = offerRepository.findByProductIdOrderByFinalPriceAsc(product.getId());
                for (ProductOffer existing : existingOffers) {
                    if (!"BROWSER_OBSERVATION".equals(existing.getDataSource())) {
                        offerRepository.delete(existing);
                    }
                }
                // Flush DELETEs before INSERTs so unique constraint (product_id, store_id) never collides.
                offerRepository.flush();
            }

            BigDecimal referencePrice = request.listedPrice();
            for (ProductOfferProvider provider : offerProviders) {
                if (!provider.isAvailable()) {
                    continue;
                }
                queriedLiveNow = true;
                ProviderSearchResult searchResult = provider.searchOffers(product);
                if (searchResult.error()) {
                    providerHadError = true;
                    providerDiagnostic = searchResult.statusMessage();
                    continue;
                }

                List<ExternalOfferCandidate> candidates = searchResult.candidates();
                totalRawCandidates += candidates.size();
                int accepted = 0;
                int rejectedPrice = 0;
                int rejectedMatch = 0;

                for (ExternalOfferCandidate candidate : candidates) {
                    if (candidate.productUrl() == null || !candidate.productUrl().toLowerCase().startsWith("https://")) {
                        continue;
                    }
                    String conditionType = matchingService.detectCondition(candidate.title(), candidate.conditionType());
                    if (!matchingService.isPricePlausible(referencePrice, candidate.listedPrice(), conditionType)) {
                        rejectedPrice++;
                        log.info("Rejected price outlier: store='{}' price={} ref={} cond={} title='{}'",
                                candidate.storeName(), candidate.listedPrice(), referencePrice, conditionType, candidate.title());
                        continue;
                    }

                    int confidence = matchingService.calculateConfidence(
                            product.getTitle(),
                            product.getBrand(),
                            product.getModelNumber(),
                            candidate.title(),
                            candidate.brand(),
                            candidate.modelNumber()
                    );

                    if (confidence < 60) {
                        rejectedMatch++;
                        log.info("Rejected low match ({}%): store='{}' title='{}'",
                                confidence, candidate.storeName(), candidate.title());
                        continue;
                    }

                    accepted++;
                    totalAccepted++;
                    Store store = getOrCreateStore(candidate.storeDomain(), candidate.storeName(), false);
                    upsertOffer(
                            product,
                            store,
                            candidate.listedPrice(),
                            candidate.discount(),
                            candidate.deliveryCharge(),
                            candidate.couponDiscount(),
                            confidence,
                            candidate.productUrl(),
                            candidate.availability(),
                            conditionType,
                            candidate.dataSource(),
                            candidate.title(),
                            false
                    );
                }

                providerDiagnostic = searchResult.statusMessage()
                        + " (accepted " + accepted
                        + (rejectedPrice > 0 ? ", price-filtered " + rejectedPrice : "")
                        + (rejectedMatch > 0 ? ", mismatch-filtered " + rejectedMatch : "")
                        + ")";
                log.info("Provider '{}' for '{}': {}", provider.providerName(), product.getTitle(), providerDiagnostic);
            }
        }

        List<ProductOfferDto> offers = getOffersForProduct(product.getId(), request.listedPrice());
        ProductOfferDto bestOffer = pickBestOffer(offers);
        BigDecimal savings = computeSavings(offers, bestOffer, request.listedPrice());
        boolean containsDemo = offers.stream().anyMatch(ProductOfferDto::demoData);

        String sourceSummary;
        if (!liveConfigured) {
            sourceSummary = "Scanned browser observations only (configure SERPAPI_API_KEY for live web-wide search)";
        } else if (providerHadError) {
            sourceSummary = providerDiagnostic;
        } else if (hasFreshCachedLiveOffers) {
            sourceSummary = "Cached live Google Shopping results + scanned browser observations";
        } else if (queriedLiveNow && totalAccepted == 0) {
            sourceSummary = providerDiagnostic.isBlank()
                    ? "SerpAPI returned 0 matching offers (" + totalRawCandidates + " scanned)"
                    : providerDiagnostic;
        } else if (queriedLiveNow) {
            sourceSummary = "Live Google Shopping (SerpAPI) + scanned browser observations";
        } else {
            sourceSummary = "Scanned browser observations";
        }

        return new ProductMatchResponse(
                product.getId(),
                product.getTitle(),
                product.getBrand(),
                product.getModelNumber(),
                product.getImageUrl(),
                offers,
                bestOffer,
                savings,
                containsDemo,
                liveConfigured,
                sourceSummary
        );
    }

    @Transactional(readOnly = true)
    public List<ProductOfferDto> getOffersForProduct(Long productId) {
        return getOffersForProduct(productId, null);
    }

    @Transactional(readOnly = true)
    public List<ProductOfferDto> getOffersForProduct(Long productId, BigDecimal referencePrice) {
        if (!productRepository.existsById(productId)) {
            throw new ResourceNotFoundException("Product not found with id: " + productId);
        }

        // If caller didn't supply a reference price, anchor sanity checks on the real browser scan price.
        List<ProductOffer> allRows = offerRepository.findByProductIdOrderByFinalPriceAsc(productId);
        BigDecimal anchorPrice = referencePrice != null
                ? referencePrice
                : allRows.stream()
                        .filter(o -> "BROWSER_OBSERVATION".equals(o.getDataSource()))
                        .map(ProductOffer::getFinalPrice)
                        .findFirst()
                        .orElse(null);

        return allRows
                .stream()
                .filter(offer -> offer.getFinalPrice() != null
                        && offer.getFinalPrice().compareTo(BigDecimal.ZERO) > 0
                        && offer.getProductUrl() != null
                        && offer.getProductUrl().toLowerCase().startsWith("https://"))
                // Enforce price sanity at READ TIME too so legacy bad MySQL rows never show up.
                .filter(offer -> "BROWSER_OBSERVATION".equals(offer.getDataSource())
                        || matchingService.isPricePlausible(anchorPrice, offer.getFinalPrice(), offer.getConditionType()))
                .map(this::toOfferDto)
                // Always sort NEW offers first (lowest final price), then SECOND_HAND offers.
                .sorted(Comparator
                        .comparing((ProductOfferDto o) -> "SECOND_HAND".equalsIgnoreCase(o.conditionType()) ? 1 : 0)
                        .thenComparing(ProductOfferDto::finalPrice))
                .toList();
    }

    @Transactional(readOnly = true)
    public BestDealResponse getBestDeal(Long productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + productId));
        List<ProductOfferDto> offers = getOffersForProduct(productId);
        if (offers.isEmpty()) {
            throw new ResourceNotFoundException("No offers available yet for product id: " + productId);
        }

        ProductOfferDto best = pickBestOffer(offers);
        BigDecimal highest = offers.stream()
                .filter(o -> best.conditionType().equalsIgnoreCase(o.conditionType()))
                .map(ProductOfferDto::finalPrice)
                .max(Comparator.naturalOrder())
                .orElse(best.finalPrice());
        BigDecimal savings = highest.subtract(best.finalPrice()).max(BigDecimal.ZERO);

        return new BestDealResponse(
                product.getId(),
                product.getTitle(),
                best,
                highest,
                savings,
                offers.size(),
                best.demoData()
        );
    }

    @Transactional(readOnly = true)
    public PriceHistoryDto getPriceHistory(Long productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + productId));

        List<PriceHistory> records = priceHistoryRepository.findByProductIdOrderByRecordedAtAsc(productId);
        if (records.isEmpty()) {
            return new PriceHistoryDto(
                    product.getId(),
                    product.getTitle(),
                    null,
                    null,
                    null,
                    null,
                    "UNCHANGED",
                    false,
                    List.of()
            );
        }

        List<PriceHistoryDto.PricePointDto> points = records.stream()
                .map(r -> new PriceHistoryDto.PricePointDto(
                        r.getId(),
                        r.getStore().getName(),
                        r.getListedPrice(),
                        r.getFinalPrice(),
                        r.isDemoData(),
                        r.getRecordedAt()
                ))
                .toList();

        BigDecimal current = records.get(records.size() - 1).getFinalPrice();
        BigDecimal previous = records.size() >= 2 ? records.get(records.size() - 2).getFinalPrice() : current;
        BigDecimal lowest = records.stream().map(PriceHistory::getFinalPrice).min(Comparator.naturalOrder()).orElse(current);
        BigDecimal highest = records.stream().map(PriceHistory::getFinalPrice).max(Comparator.naturalOrder()).orElse(current);

        int cmp = current.compareTo(previous);
        String trend = cmp < 0 ? "LOWER" : (cmp > 0 ? "HIGHER" : "UNCHANGED");
        boolean containsDemo = records.stream().anyMatch(PriceHistory::isDemoData);

        return new PriceHistoryDto(
                product.getId(),
                product.getTitle(),
                current,
                lowest,
                highest,
                previous,
                trend,
                containsDemo,
                points
        );
    }

    public Store getOrCreateStore(String domain, String name, boolean presetStore) {
        String cleanDomain = domain.toLowerCase().trim();
        return storeRepository.findByDomainIgnoreCase(cleanDomain)
                .orElseGet(() -> storeRepository.save(new Store(cleanDomain, name, null, presetStore)));
    }

    public ProductOffer upsertOffer(
            Product product,
            Store store,
            BigDecimal listedPrice,
            BigDecimal discount,
            BigDecimal deliveryCharge,
            BigDecimal couponDiscount,
            int matchConfidence,
            String productUrl,
            String availability,
            String conditionType,
            String dataSource,
            String matchedTitle,
            boolean demoData) {

        PriceCalculatorService.FinalPriceResult calculated =
                priceCalculatorService.calculate(listedPrice, discount, deliveryCharge, couponDiscount);

        ProductOffer offer = offerRepository.findByProductIdAndStoreId(product.getId(), store.getId())
                .orElseGet(ProductOffer::new);

        boolean priceChanged = offer.getFinalPrice() == null
                || offer.getFinalPrice().compareTo(calculated.finalPrice()) != 0;

        offer.setProduct(product);
        offer.setStore(store);
        offer.setListedPrice(listedPrice);
        offer.setDiscount(discount == null ? BigDecimal.ZERO : discount);
        offer.setDeliveryCharge(deliveryCharge);
        offer.setCouponDiscount(couponDiscount);
        offer.setFinalPrice(calculated.finalPrice());
        offer.setEstimate(calculated.estimate());
        offer.setMatchConfidence(matchConfidence);
        offer.setProductUrl(productUrl);
        offer.setAvailability(availability);
        offer.setConditionType(conditionType);
        offer.setDataSource(dataSource);
        offer.setMatchedTitle(matchedTitle != null && matchedTitle.length() > 500
                ? matchedTitle.substring(0, 500)
                : matchedTitle);
        offer.setDemoData(demoData);
        offer.setLastCheckedAt(Instant.now());

        ProductOffer saved = offerRepository.save(offer);

        if (priceChanged) {
            priceHistoryRepository.save(new PriceHistory(
                    product, store, listedPrice, calculated.finalPrice(), demoData, Instant.now()
            ));
        }

        return saved;
    }

    private boolean hasFreshLiveOffers(Long productId) {
        if (cacheMinutes <= 0) {
            return false;
        }
        Instant cutoff = Instant.now().minus(Duration.ofMinutes(cacheMinutes));
        return offerRepository.findByProductIdOrderByFinalPriceAsc(productId).stream()
                .anyMatch(o -> !"BROWSER_OBSERVATION".equals(o.getDataSource())
                        && !o.isDemoData()
                        && o.getLastCheckedAt() != null
                        && o.getLastCheckedAt().isAfter(cutoff));
    }

    private Product findOrCreateProduct(ProductMatchRequest request) {
        if (request.modelNumber() != null && !request.modelNumber().isBlank()) {
            Optional<Product> byModel = productRepository.findFirstByModelNumberIgnoreCase(request.modelNumber().trim());
            if (byModel.isPresent()) {
                Product existing = byModel.get();
                existing.setUpdatedAt(Instant.now());
                if (existing.getImageUrl() == null && request.imageUrl() != null) {
                    existing.setImageUrl(request.imageUrl());
                }
                return productRepository.save(existing);
            }
        }

        String normalizedTitle = matchingService.normalizeText(request.title());
        Optional<Product> byTitle = productRepository.findFirstByNormalizedTitle(normalizedTitle);
        if (byTitle.isPresent()) {
            Product existing = byTitle.get();
            existing.setUpdatedAt(Instant.now());
            return productRepository.save(existing);
        }

        Product created = new Product();
        created.setTitle(request.title().trim());
        created.setNormalizedTitle(normalizedTitle);
        created.setBrand(request.brand() == null || request.brand().isBlank() ? "Unknown" : request.brand().trim());
        created.setModelNumber(request.modelNumber() == null || request.modelNumber().isBlank() ? null : request.modelNumber().trim());
        created.setImageUrl(request.imageUrl());
        created.setKeyAttributes(
                request.keyAttributes() != null && !request.keyAttributes().isBlank()
                        ? request.keyAttributes()
                        : matchingService.extractKeyAttributes(request.title())
        );
        created.setCreatedAt(Instant.now());
        created.setUpdatedAt(Instant.now());
        return productRepository.save(created);
    }

    private ProductOfferDto pickBestOffer(List<ProductOfferDto> offers) {
        if (offers.isEmpty()) {
            return null;
        }
        return offers.stream()
                .filter(o -> !"SECOND_HAND".equalsIgnoreCase(o.conditionType()))
                .findFirst()
                .orElse(offers.get(0));
    }

    private BigDecimal computeSavings(List<ProductOfferDto> offers, ProductOfferDto bestOffer, BigDecimal referencePrice) {
        if (offers.isEmpty() || bestOffer == null) {
            return BigDecimal.ZERO;
        }
        BigDecimal best = bestOffer.finalPrice();
        BigDecimal baseline = referencePrice != null
                ? referencePrice
                : offers.stream()
                        .filter(o -> bestOffer.conditionType().equalsIgnoreCase(o.conditionType()))
                        .map(ProductOfferDto::finalPrice)
                        .max(Comparator.naturalOrder())
                        .orElse(best);
        return baseline.subtract(best).max(BigDecimal.ZERO);
    }

    private ProductOfferDto toOfferDto(ProductOffer offer) {
        return new ProductOfferDto(
                offer.getId(),
                offer.getStore().getName(),
                offer.getStore().getDomain(),
                offer.getListedPrice(),
                offer.getDiscount(),
                offer.getDeliveryCharge(),
                offer.getCouponDiscount(),
                offer.getFinalPrice(),
                offer.isEstimate(),
                offer.getMatchConfidence(),
                offer.getProductUrl(),
                offer.getAvailability(),
                offer.getConditionType(),
                offer.getDataSource(),
                offer.getMatchedTitle(),
                offer.isDemoData(),
                offer.getLastCheckedAt()
        );
    }

    private String extractDomain(String url) {
        try {
            String host = URI.create(url).getHost();
            return host == null ? "unknown.store" : host.toLowerCase().replaceFirst("^www\\.", "");
        } catch (Exception ex) {
            return "unknown.store";
        }
    }

    private String humanizeDomain(String domain) {
        String label = domain.split("\\.")[0];
        if (label.isBlank()) {
            return domain;
        }
        return Character.toUpperCase(label.charAt(0)) + label.substring(1);
    }
}
