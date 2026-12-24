package com.pricelens.provider;

import com.pricelens.entity.Product;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SerpApiGoogleShoppingProviderTest {

    private final SerpApiGoogleShoppingProvider provider =
            new SerpApiGoogleShoppingProvider(true, "test-key", "https://serpapi.com/search.json", "in", "en", 20);

    @Test
    void preservesShortModelTokensInParenthesesAndSkipsRamInQuery() {
        Product p = new Product();
        p.setTitle("Nothing Phone (4b) (White, 128 GB) (6 GB RAM)");
        p.setModelNumber("MOBHQENATV85KYCZ");

        assertEquals("Nothing Phone 4b 128 GB", provider.buildSearchQuery(p));
    }

    @Test
    void stripsVerboseAmazonDescriptionAfterColon() {
        Product p = new Product();
        p.setTitle("Apple iPhone 17 Pro 256 GB: 15.93 cm (6.3\") Display with Promotion up to 120Hz");
        p.setModelNumber("B0TEST1234");

        assertEquals("Apple iPhone 17 Pro 256 GB", provider.buildSearchQuery(p));
    }

    @Test
    void givesUniqueStoreDomainForGoogleRedirectLinks() {
        assertEquals(
                "croma.merchant",
                provider.resolveStoreDomain("https://www.google.com/shopping/product/12345", "Croma")
        );
        assertEquals(
                "reliance-digital.merchant",
                provider.resolveStoreDomain("https://www.google.com/aclk?sa=l", "Reliance Digital")
        );
        assertEquals(
                "croma.com",
                provider.resolveStoreDomain("https://www.croma.com/p/12345", "Croma")
        );
    }
}
