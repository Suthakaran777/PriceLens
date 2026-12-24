package com.pricelens.provider;

import com.fasterxml.jackson.databind.JsonNode;
import com.pricelens.entity.Product;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;

import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Live Google Shopping provider powered by SerpAPI.
 *
 * Key correctness guarantees:
 * - Preserves short model tokens inside parentheses like `(4b)` or `(2a)` while stripping
 *   color/RAM/display fluff.
 * - Handles `shopping_results` and `inline_shopping_results`.
 * - Resolves Google redirect links and safe HTTPS URLs without breaking on query chars like `|`.
 * - Gives every merchant a unique `storeDomain` key so multiple stores never overwrite each other.
 * - Reports exact per-reason drop counters when items are filtered out.
 */
@Component
@Order(1)
public class SerpApiGoogleShoppingProvider implements ProductOfferProvider {

    private static final Logger log = LoggerFactory.getLogger(SerpApiGoogleShoppingProvider.class);
    private static final Pattern NUMBER_PATTERN = Pattern.compile("(\\d[\\d,]*(?:\\.\\d{1,2})?)");
    private static final Pattern MARKETPLACE_SKU_PATTERN = Pattern.compile("^(?:[A-Z]{3}[A-Z0-9]{13}|B0[A-Z0-9]{8})$", Pattern.CASE_INSENSITIVE);
    private static final Pattern STORAGE_PATTERN = Pattern.compile("\\b(\\d+\\s?(?:GB|TB))\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern SHORT_MODEL_PAREN_PATTERN = Pattern.compile("^[a-z0-9]{1,5}$", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAREN_PATTERN = Pattern.compile("\\(([^)]*)\\)");

    private static final Set<String> KNOWN_SECOND_HAND_DOMAINS = Set.of(
            "cashify.in",
            "controlz.world",
            "sahivalue.com",
            "grest.in",
            "budli.in",
            "2gud.com"
    );

    private final RestClient restClient;
    private final boolean enabled;
    private final String apiKey;
    private final String baseUrl;
    private final String country;
    private final String language;
    private final int maxResults;

    public SerpApiGoogleShoppingProvider(
            @Value("${pricelens.serpapi.enabled:true}") boolean enabled,
            @Value("${pricelens.serpapi.api-key:}") String apiKey,
            @Value("${pricelens.serpapi.base-url:https://serpapi.com/search.json}") String baseUrl,
            @Value("${pricelens.serpapi.country:in}") String country,
            @Value("${pricelens.serpapi.language:en}") String language,
            @Value("${pricelens.serpapi.max-results:20}") int maxResults) {
        this.restClient = RestClient.create();
        this.enabled = enabled;
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.baseUrl = baseUrl;
        this.country = country;
        this.language = language;
        this.maxResults = Math.max(1, Math.min(maxResults, 30));
    }

    @Override
    public String providerName() {
        return "SERPAPI_GOOGLE_SHOPPING";
    }

    @Override
    public boolean isAvailable() {
        return enabled && !apiKey.isBlank();
    }

    @Override
    public List<ExternalOfferCandidate> findOffers(Product product) {
        return searchOffers(product).candidates();
    }

    @Override
    public ProviderSearchResult searchOffers(Product product) {
        if (!isAvailable()) {
            return ProviderSearchResult.failure("SerpAPI key is not configured.");
        }

        String query = buildSearchQuery(product);
        if (query.isBlank()) {
            return ProviderSearchResult.failure("Product title is empty; cannot search.");
        }

        URI requestUri = UriComponentsBuilder.fromUriString(baseUrl)
                .queryParam("engine", "google_shopping")
                .queryParam("q", query)
                .queryParam("gl", country)
                .queryParam("hl", language)
                .queryParam("api_key", apiKey)
                .build()
                .encode()
                .toUri();

        try {
            JsonNode root = restClient.get()
                    .uri(requestUri)
                    .retrieve()
                    .body(JsonNode.class);

            if (root == null) {
                log.warn("SerpAPI returned empty body for query '{}'", query);
                return ProviderSearchResult.failure("SerpAPI returned an empty response.");
            }

            if (root.has("error")) {
                String errMsg = sanitizeError(root.path("error").asText("Unknown SerpAPI error"));
                log.warn("SerpAPI error for query '{}': {}", query, errMsg);
                return ProviderSearchResult.failure("SerpAPI error: " + errMsg);
            }

            List<JsonNode> items = new ArrayList<>();
            collectItems(root.path("shopping_results"), items);
            collectItems(root.path("inline_shopping_results"), items);

            if (items.isEmpty()) {
                log.info("SerpAPI returned 0 shopping_results for query '{}'", query);
                return ProviderSearchResult.ok(
                        List.of(),
                        "SerpAPI returned 0 shopping results for \"" + query + "\""
                );
            }

            // Log first item's field names once to aid debugging schema changes cleanly (no secrets).
            logFirstItemSchema(items.get(0));

            int noPrice = 0;
            int noSource = 0;
            int noLink = 0;
            int excluded = 0;
            int noTitle = 0;

            List<ExternalOfferCandidate> candidates = new ArrayList<>();
            for (JsonNode item : items) {
                if (candidates.size() >= maxResults) {
                    break;
                }

                BigDecimal sellingPrice = extractPrice(item);
                if (sellingPrice == null || sellingPrice.compareTo(BigDecimal.ZERO) <= 0) {
                    noPrice++;
                    continue;
                }

                String source = extractSourceName(item);
                if (source.isBlank()) {
                    noSource++;
                    continue;
                }

                String candidateTitle = item.path("title").asText("").trim();
                if (candidateTitle.isBlank()) {
                    noTitle++;
                    continue;
                }

                LinkPick linkPick = pickSecureProductLink(item, candidateTitle, source);
                if (linkPick == null) {
                    noLink++;
                    continue;
                }

                String storeDomain = resolveStoreDomain(linkPick.url(), source);
                if (storeDomain == null) {
                    excluded++;
                    continue;
                }

                String secondHandFlag = item.path("second_hand_condition").asText("").trim();
                String providerCondition = (!secondHandFlag.isBlank()
                        || isSecondHandDomain(storeDomain)
                        || source.toLowerCase().contains("cashify")
                        || source.toLowerCase().contains("refurb"))
                        ? "SECOND_HAND"
                        : "NEW";

                BigDecimal deliveryCharge = parseDeliveryCharge(item.path("delivery").asText(""));

                if (candidates.size() < 3) {
                    log.info("SerpAPI sample[{}]: store='{}' price={} directLink={} title='{}'",
                            candidates.size(), source, sellingPrice, linkPick.direct(), candidateTitle);
                }

                candidates.add(new ExternalOfferCandidate(
                        source,
                        storeDomain,
                        candidateTitle,
                        null,
                        null,
                        sellingPrice,
                        BigDecimal.ZERO,
                        deliveryCharge,
                        null,
                        linkPick.url(),
                        "UNKNOWN",
                        providerCondition,
                        linkPick.direct() ? providerName() : "SERPAPI_SEARCH_LINK",
                        false
                ));
            }

            String dropInfo = "";
            if (candidates.isEmpty()) {
                dropInfo = " [noPrice=" + noPrice
                        + ", noSource=" + noSource
                        + ", noLink=" + noLink
                        + ", excluded=" + excluded
                        + ", noTitle=" + noTitle + "]";
            }

            String status = "SerpAPI \"" + query + "\": " + items.size() + " raw, " + candidates.size() + " usable" + dropInfo;
            log.info(status);
            return ProviderSearchResult.ok(candidates, status);
        } catch (RestClientResponseException ex) {
            String errBody = sanitizeError(ex.getResponseBodyAsString());
            String shortMsg = "SerpAPI HTTP " + ex.getStatusCode().value()
                    + (errBody.isBlank() ? "" : ": " + errBody);
            log.warn("SerpAPI HTTP failure for query '{}': {}", query, shortMsg);
            return ProviderSearchResult.failure(shortMsg);
        } catch (Exception ex) {
            String errMsg = sanitizeError(ex.getMessage());
            log.warn("SerpAPI lookup failed for query '{}': {}", query, errMsg);
            return ProviderSearchResult.failure("SerpAPI request failed: " + errMsg);
        }
    }

    private void logFirstItemSchema(JsonNode first) {
        List<String> fields = new ArrayList<>();
        Iterator<String> it = first.fieldNames();
        while (it.hasNext()) {
            fields.add(it.next());
        }
        log.info("SerpAPI first item fields={} | source='{}' | price='{}' | hasLink={} | hasProductLink={}",
                fields,
                first.path("source").asText(""),
                first.path("price").asText(""),
                first.hasNonNull("link"),
                first.hasNonNull("product_link"));
    }

    private void collectItems(JsonNode arrayNode, List<JsonNode> bucket) {
        if (arrayNode != null && arrayNode.isArray()) {
            for (JsonNode item : arrayNode) {
                bucket.add(item);
            }
        }
    }

    String buildSearchQuery(Product product) {
        String rawTitle = product.getTitle() == null ? "" : product.getTitle().trim();
        String model = product.getModelNumber() == null ? "" : product.getModelNumber().trim();

        String beforeDelimiter = rawTitle
                .split("\\s*[:|–—]\\s*|\\s+with\\s+|\\s+featuring\\s+")[0]
                .trim();

        // Keep short model tokens inside parentheses like "(4b)", "(2a)", "(1)" while removing
        // color / storage / RAM parentheticals like "(White, 128 GB)" or "(6 GB RAM)".
        Matcher parenMatcher = PAREN_PATTERN.matcher(beforeDelimiter);
        StringBuffer cleanedBuffer = new StringBuffer();
        while (parenMatcher.find()) {
            String inner = parenMatcher.group(1).trim();
            if (SHORT_MODEL_PAREN_PATTERN.matcher(inner).matches()) {
                parenMatcher.appendReplacement(cleanedBuffer, Matcher.quoteReplacement(" " + inner + " "));
            } else {
                parenMatcher.appendReplacement(cleanedBuffer, " ");
            }
        }
        parenMatcher.appendTail(cleanedBuffer);

        String coreTitle = cleanedBuffer.toString().replaceAll("\\s+", " ").trim();
        if (coreTitle.length() < 4) {
            coreTitle = rawTitle;
        }

        StringBuilder sb = new StringBuilder(coreTitle);

        // Append ONLY the primary storage capacity (first GB/TB >= 32GB, not RAM like 6 GB) if missing.
        Matcher storageMatcher = STORAGE_PATTERN.matcher(rawTitle);
        while (storageMatcher.find()) {
            String spec = storageMatcher.group(1).replaceAll("\\s+", " ").trim();
            String numericPart = spec.replaceAll("[^0-9]", "");
            int num = numericPart.isEmpty() ? 0 : Integer.parseInt(numericPart);
            boolean isTb = spec.toUpperCase().contains("TB");
            if (!isTb && num < 32) {
                continue; // skip RAM like 6 GB / 8 GB / 12 GB so search query stays broad & clean
            }
            if (!sb.toString().toLowerCase().replaceAll("\\s+", "").contains(spec.toLowerCase().replaceAll("\\s+", ""))) {
                sb.append(" ").append(spec);
                break;
            }
        }

        if (!model.isBlank()
                && !isMarketplaceInternalSku(model)
                && !sb.toString().toLowerCase().contains(model.toLowerCase())) {
            sb.insert(0, model + " ");
        }

        String query = sb.toString().replaceAll("\\s+", " ").trim();
        String[] words = query.split(" ");
        if (words.length > 8) {
            query = String.join(" ", java.util.Arrays.copyOfRange(words, 0, 8));
        }
        return query.length() > 75 ? query.substring(0, 75).trim() : query;
    }

    private String extractSourceName(JsonNode item) {
        String source = item.path("source").asText("").trim();
        if (!source.isBlank()) {
            return source;
        }
        String merchant = item.path("merchant").path("name").asText("").trim();
        if (!merchant.isBlank()) {
            return merchant;
        }
        return item.path("seller").asText("").trim();
    }

    private record LinkPick(String url, boolean direct) {
    }

    /**
     * Picks the best safe HTTPS link from the SerpAPI item and tracks whether it is a
     * direct product/merchant link (`direct = true`) or a fallback Google Shopping search
     * link (`direct = false`) so the UI never misleads the user about price mismatches.
     */
    private LinkPick pickSecureProductLink(JsonNode item, String title, String source) {
        String[] candidates = {
                item.path("link").asText("").trim(),
                item.path("offer_link").asText("").trim(),
                item.path("merchant").path("link").asText("").trim(),
                item.path("url").asText("").trim(),
                item.path("product_link").asText("").trim()
        };

        for (String url : candidates) {
            if (isSafeHttpsUrl(url)) {
                return new LinkPick(url, true);
            }
        }

        // Last resort: search Google Shopping for the exact store + candidate title.
        String searchQuery = URLEncoder.encode(title + " " + source, StandardCharsets.UTF_8);
        return new LinkPick("https://www.google.com/search?tbm=shop&gl=" + country + "&q=" + searchQuery, false);
    }

    private boolean isSafeHttpsUrl(String url) {
        if (url == null || url.isBlank()) {
            return false;
        }
        String lower = url.toLowerCase();
        if (!lower.startsWith("https://")) {
            return false;
        }
        return !url.contains(" ") && url.length() <= 1490;
    }

    String resolveStoreDomain(String url, String sourceName) {
        String host = null;
        try {
            String afterScheme = url.substring("https://".length());
            int slashIdx = afterScheme.indexOf('/');
            String authority = slashIdx >= 0 ? afterScheme.substring(0, slashIdx) : afterScheme;
            host = authority.split("\\?")[0].split(":")[0].toLowerCase().replaceFirst("^www\\.", "");
        } catch (Exception ignored) {
            // Fall through to merchant slug.
        }

        if (host != null && !host.isBlank() && !isGoogleRedirectHost(host)) {
            return host;
        }

        String slug = sourceName.toLowerCase()
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        if (slug.isBlank()) {
            return null;
        }
        return slug + ".merchant";
    }

    private boolean isGoogleRedirectHost(String host) {
        return host.equals("google.com")
                || host.endsWith(".google.com")
                || host.equals("google.co.in")
                || host.endsWith(".google.co.in")
                || host.contains("googleusercontent.");
    }

    private boolean isMarketplaceInternalSku(String model) {
        return MARKETPLACE_SKU_PATTERN.matcher(model.trim()).matches();
    }

    private boolean isSecondHandDomain(String domain) {
        String lower = domain.toLowerCase();
        return KNOWN_SECOND_HAND_DOMAINS.stream().anyMatch(d -> lower.equals(d) || lower.endsWith("." + d));
    }

    private BigDecimal extractPrice(JsonNode item) {
        JsonNode extracted = item.path("extracted_price");
        if (extracted.isNumber()) {
            BigDecimal val = extracted.decimalValue();
            if (val.compareTo(BigDecimal.ZERO) > 0) {
                return val;
            }
        }
        return parseAmount(item.path("price").asText(""));
    }

    private BigDecimal parseDeliveryCharge(String deliveryText) {
        if (deliveryText == null || deliveryText.isBlank()) {
            return null;
        }
        String lower = deliveryText.toLowerCase();
        if (lower.contains("free")) {
            return BigDecimal.ZERO;
        }
        return parseAmount(deliveryText);
    }

    private BigDecimal parseAmount(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        Matcher matcher = NUMBER_PATTERN.matcher(raw);
        if (!matcher.find()) {
            return null;
        }
        try {
            BigDecimal parsed = new BigDecimal(matcher.group(1).replace(",", ""));
            return parsed.compareTo(BigDecimal.ZERO) > 0 ? parsed : null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private String sanitizeError(String message) {
        if (message == null) {
            return "unknown error";
        }
        String cleaned = message;
        if (!apiKey.isBlank()) {
            cleaned = cleaned.replace(apiKey, "***");
        }
        cleaned = cleaned.replaceAll("[\\r\\n]+", " ").trim();
        return cleaned.length() > 180 ? cleaned.substring(0, 180) + "..." : cleaned;
    }
}
