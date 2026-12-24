# PriceLens – Smart Multi-Store Price Comparison

**PriceLens** is a Manifest V3 Chrome Extension (**pure JavaScript + React + Vite + Tailwind CSS**) paired with a **Java 21 + Spring Boot + MySQL + Swagger/OpenAPI** backend. When you open a product page on Amazon India, Flipkart, Croma, or any other e-commerce website exposing structured product metadata, PriceLens detects the product automatically and compares real final payable prices across matching **New** and **Second-Hand & Refurbished** listings.

> **Zero hardcoded / seeded demo data:** PriceLens only displays real scanned browser observations and live Google Shopping results returned by your configured SerpAPI key.

---

## Architecture

```mermaid
flowchart LR
    Page["Shopping Product Page<br/>(Amazon, Flipkart, Croma, or any site)"] --> CS["Content Script (IIFE)<br/>ProductDetector + Shadow DOM Widget"]
    CS <-->|"chrome.runtime.sendMessage"| SW["Background Service Worker<br/>(ES Module)"]
    Popup["Popup UI (React)<br/>Compare | History | Watchlist"] <-->|"chrome.runtime.sendMessage"| SW
    SW <--> Local["chrome.storage.local<br/>Theme, Watchlist, Recents, Cache"]
    SW <-->|"REST API (:8081)"| API["Spring Boot Backend<br/>ProductMatching + BigDecimal Calc"]
    API <--> DB["MySQL 8<br/>(pricelens_db)"]
    API <--> Serp["SerpAPI<br/>(Google Shopping India)"]
```

---

## Key Features

- **Automatic Product Detection (Any Website):**
  - Configurable site selectors for **Amazon India**, **Flipkart**, **Croma**, **Reliance Digital**, **Vijay Sales**, and **Tata CLiQ**.
  - Universal fallback extractor parsing **JSON-LD (`Product` / `ProductGroup`)**, **schema.org Microdata**, and **OpenGraph meta tags** for any other store.
  - Handles late-loading prices (`MutationObserver` + retries), SPA navigation, and manual **Rescan** with automatic `chrome.scripting.executeScript` fallback.
- **Floating Shadow DOM Widget:**
  - Non-intrusive bottom-right assistant completely isolated from host-page CSS.
  - Collapsible pill mode, loading skeletons, error + retry state, **↻ Refresh** button, **View all offers** toggle, and live light/dark theme sync with the popup.
- **Smart Matching & Final Price Calculation (`BigDecimal`):**
  - Cleans verbose Amazon marketing titles & strips marketplace internal SKUs (`MOB...`, `B0...`) before searching.
  - Blocks accessories/parts (back covers, cases, tempered glass, chargers, cables, etc.), penalizes variant mismatches (`Pro`, `Max`, `Ultra`, `Plus`, etc.), and checks storage capacity (`128GB` vs `256GB` vs `512GB`).
  - Separates **New Store Offers** (used for `Best Deal` & savings math) from **Second-Hand & Refurbished Options** under a dedicated heading.
  - Calculates: `Final Price = Listed Price + Delivery Charge - Discount - Coupon Discount` and marks unknown delivery/coupon fields as estimates (`*`).
  - Requires `https://` links, deduplicates same-store offers (preferring your real scanned price), and enforces price-sanity bounds (`45%–220%` New, `25%–120%` Second-Hand).
- **Popup Tabs (`Compare` | `History` | `Watchlist`):**
  - **History:** Real recorded MySQL price snapshots (`GET /api/products/{id}/price-history`), Lowest / Current / Highest stats, trend badge, and inline SVG sparkline chart.
  - **Watchlist:** Save products with optional target price, local persistence via `chrome.storage.local` + best-effort backend sync (`/api/watchlist`), and `TARGET REACHED` highlighting.
- **Smart Caching:**
  - Caches live SerpAPI results in MySQL (`pricelens.serpapi.cache-minutes=360`) to conserve free-tier search quota until you click **Refresh Prices**.

---

## Folder Structure

```text
PriceLens/
├── .gitignore
├── README.md
├── extension/                                  # Chrome Extension (MV3, JS + React)
│   ├── package.json
│   ├── vite.config.js                          # Popup + background ESM build
│   ├── vite.content.config.js                  # Self-contained content.js IIFE build
│   ├── popup.html
│   ├── scripts/generate-icons.mjs
│   ├── public/
│   │   ├── manifest.json
│   │   └── icons/
│   ├── tests/
│   │   └── format.test.mjs                     # Node built-in unit tests
│   └── src/
│       ├── background/serviceWorker.js
│       ├── content/
│       │   ├── contentScript.js
│       │   ├── ProductDetector.js
│       │   ├── selectors.js
│       │   ├── domUtils.js
│       │   ├── genericExtractor.js
│       │   ├── siteExtractor.js
│       │   └── widget/
│       │       ├── FloatingWidget.jsx
│       │       ├── widgetHost.jsx
│       │       └── widgetStyles.js
│       ├── popup/
│       │   ├── main.jsx
│       │   ├── App.jsx
│       │   ├── popup.css
│       │   └── components/
│       │       ├── Header.jsx
│       │       ├── DetectedProductCard.jsx
│       │       ├── BestDealBanner.jsx
│       │       ├── OffersPreviewList.jsx
│       │       ├── PriceHistoryPanel.jsx
│       │       ├── WatchlistPanel.jsx
│       │       ├── RecentProductsList.jsx
│       │       └── EmptyStoreState.jsx
│       └── shared/
│           ├── api.js
│           ├── constants.js
│           ├── format.js
│           ├── messaging.js
│           └── storage.js
└── backend/                                    # Spring Boot 3.4 + Java 21 + MySQL
    ├── pom.xml
    └── src/
        ├── main/
        │   ├── resources/
        │   │   ├── application.properties
        │   │   └── application-local.properties.example
        │   └── java/com/pricelens/
        │       ├── PriceLensApplication.java
        │       ├── config/                     # CorsConfig, OpenApiConfig
        │       ├── controller/                 # ProductController, WatchlistController
        │       ├── dto/                        # Validated Java record DTOs
        │       ├── entity/                     # Store, Product, ProductOffer, PriceHistory, WatchlistItem
        │       ├── exception/                  # GlobalExceptionHandler, ResourceNotFoundException
        │       ├── provider/                   # ProductOfferProvider, ProviderSearchResult, SerpApiGoogleShoppingProvider
        │       ├── repository/                 # Spring Data JPA repositories
        │       └── service/                    # ProductService, ProductMatchingService, PriceCalculatorService, WatchlistService
        └── test/java/com/pricelens/
            ├── provider/SerpApiGoogleShoppingProviderTest.java
            └── service/
                ├── PriceCalculatorServiceTest.java
                └── ProductMatchingServiceTest.java
```

---

## Setup & Running

### 1. Backend (`backend/`, port `8081`)

**Prerequisites:** Java 21+, MySQL 8 (running on `localhost:3306`), IntelliJ IDEA (or Maven installed on PATH).

1. Open **`PriceLens/backend`** in IntelliJ IDEA so it detects `pom.xml` automatically.
2. Provide credentials safely via **Run Configuration → Environment variables** *(do not commit real secrets to Git)*:
   ```text
   DB_USERNAME=root;DB_PASSWORD=your_mysql_password;SERPAPI_API_KEY=your_serpapi_key
   ```
   *(You can also copy `application-local.properties.example` to `application-local.properties`, which is gitignored.)*
3. Start `PriceLensApplication.java` (runs on **`http://localhost:8081`** so it doesn't collide with apps on `8080`, and auto-creates its own separate database **`pricelens_db`**).
4. Verify Swagger UI:
   ```text
   http://localhost:8081/swagger-ui.html
   ```

*(Optional CLI start if Maven is installed: `mvn spring-boot:run` inside `backend/`.)*

### 2. Chrome Extension (`extension/`, `v0.6.0`)

```powershell
cd extension
npm install
npm run build
```

1. Open **`chrome://extensions`** in Google Chrome.
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select **`PriceLens/extension/dist`**.
4. Pin **PriceLens** to your toolbar and refresh any open shopping tabs (`F5`).

> After editing extension source files, run `npm run build` and click **↻ Refresh** on the PriceLens card in `chrome://extensions`.

---

## REST API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/products/detect` | Record a scanned product and fetch matched offers |
| `POST` | `/api/products/match` | Match product across stores (`forceRefresh=true` bypasses cache) |
| `GET` | `/api/products/{id}/offers` | Get offers sorted `NEW` first, then `SECOND_HAND` |
| `GET` | `/api/products/{id}/price-history` | Get recorded MySQL snapshots, lowest/highest, and trend |
| `GET` | `/api/products/best-deal?productId={id}` | Get lowest final payable price offer & savings |
| `POST` | `/api/watchlist` | Save or update a product with optional target price |
| `GET` | `/api/watchlist` | List saved watchlist items |
| `DELETE` | `/api/watchlist/{id}` | Remove a watchlist item |

---

## Testing

### Automated Tests
- **Extension helpers (Node built-in test runner):**
  ```powershell
  cd extension
  npm test
  ```
- **Backend unit tests (JUnit 5):**
  In IntelliJ IDEA, right-click `backend/src/test/java` → **Run All Tests** (or run `mvn test` if Maven is on PATH):
  - `PriceCalculatorServiceTest` — exact `BigDecimal` math, estimate flags, negative clamping
  - `ProductMatchingServiceTest` — model/spec matching, verbose Amazon titles, storage mismatch, accessory blocking, refurbished classification, price bounds
  - `SerpApiGoogleShoppingProviderTest` — query cleanup (`(4b)` preservation, Amazon colon stripping), unique domain keys for Google redirect URLs

### Manual End-to-End Test Checklist
- [ ] Product detection on **Amazon India** (verify core title, price, image, model/brand)
- [ ] Product detection on **Flipkart** (verify color/storage variant updates on switch)
- [ ] Product detection on **Croma** or a **generic JSON-LD store**
- [ ] Missing product fields / non-product page (verify graceful empty state & **Scan This Page**)
- [ ] Floating widget: collapse to pill, expand, **↻ Refresh**, **View all offers**, close (`×`), dark/light sync
- [ ] Compare offers: verify **New Store Offers** appear first, **Second-Hand & Refurbished Options** below, zero `₹0` items, no back cases
- [ ] **History** tab: verify real snapshot count, Lowest/Current/Highest cards, trend badge, SVG chart (after 2+ snapshots)
- [ ] **Watchlist** tab: save with target price, reopen Chrome to verify persistence, remove item

---

## Troubleshooting

| Issue | Fix |
| :--- | :--- |
| **`Unsupported message type.`** | Chrome cached an older background worker. Open `chrome://extensions` → click **↻ Refresh** on PriceLens (or Remove & Load unpacked `extension/dist`), then press `F5` on the shopping tab. |
| **Port `8080` shows another app's Swagger** | PriceLens runs on **`http://localhost:8081/swagger-ui.html`**. Override anytime with `$env:SERVER_PORT="8085"`. |
| **MySQL Workbench `Error Code: 1175` (Safe Update Mode)** | Use `TRUNCATE TABLE pricelens_db.product_offers; TRUNCATE TABLE pricelens_db.price_history;` instead of `DELETE`. |
| **Only current store shows up** | Check the diagnostic line at the bottom of the widget (and IntelliJ logs for `SerpAPI query=...`). Verify your SerpAPI key is valid and has free credits left, then click **↻ Refresh**. |
| **Security before pushing to GitHub** | Move your real `DB_PASSWORD` and `SERPAPI_API_KEY` out of `application.properties` into environment variables or `application-local.properties`, and rotate any key you shared publicly. |
