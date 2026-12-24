package com.pricelens.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI priceLensOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("PriceLens API")
                        .version("0.5.0")
                        .description(
                                "Multi-store product matching, BigDecimal final price calculation, price history, "
                                        + "and watchlist API backed by real browser observations and live Google "
                                        + "Shopping search (SerpAPI). Zero hardcoded or seeded demo data."));
    }
}
