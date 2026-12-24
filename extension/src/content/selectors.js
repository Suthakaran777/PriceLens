/**
 * Configurable extraction selectors per known store.
 * When a shopping website updates its HTML classes, only this config file
 * needs adjustment — the extractor logic itself stays untouched.
 *
 * Stores NOT listed here are still supported via `genericExtractor.js`
 * (JSON-LD Product / ProductGroup, OpenGraph meta tags, and schema.org Microdata).
 */
export const SITE_SELECTOR_CONFIGS = Object.freeze({
  amazon_in: {
    storeId: 'amazon_in',
    sourceLabel: 'Amazon India selector',
    isProductPage: (url) => /\/(dp|gp\/product|gp\/aw\/d)\/[A-Z0-9]{8,12}/i.test(url),
    title: ['#productTitle', '#title span', 'h1#title', 'h1'],
    brand: ['#bylineInfo', '#brand', 'tr.po-brand td.a-span9 span'],
    modelNumber: [
      'tr.po-model_name td.a-span9 span',
      'tr.po-model_number td.a-span9 span',
    ],
    price: [
      '#corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price) .a-offscreen',
      '#corePrice_feature_div .a-price:not(.a-text-price) .a-offscreen',
      '#apex_desktop .a-price:not(.a-text-price) .a-offscreen',
      '#priceblock_dealprice',
      '#priceblock_ourprice',
      '.a-price[data-a-color="price"] .a-offscreen',
      '.a-price .a-price-whole',
    ],
    image: ['#landingImage', '#imgBlkFront', '#main-image-container img'],
    availability: ['#availability span', '#availability'],
    tableModelKeys: ['item model number', 'model number', 'model name', 'part number'],
    tableBrandKeys: ['brand', 'manufacturer'],
  },

  flipkart: {
    storeId: 'flipkart',
    sourceLabel: 'Flipkart selector',
    isProductPage: (url) => /\/p\/|pid=/i.test(url),
    title: [
      'h1.VU-ZEz',
      'span.VU-ZEz',
      'span.B_NuCI',
      'h1 span',
      'h1',
    ],
    brand: ['span.mEh187', 'span.G6XhRU', 'a.R0cyWM', 'a[href*="brand"]'],
    modelNumber: [],
    price: [
      'div.Nx9bqj.CxhGGd',
      'div._30jeq3._16Jk6d',
      'div.Nx9bqj',
      'div._30jeq3',
      'div.hZ3P6w.bnqy13',
      'div.hl05eU div.Nx9bqj',
      '[class*="price"] div',
    ],
    image: [
      'img.DByuf4.IZexXJ',
      'img._396cs4',
      'img._2r_T1I',
      'img.vU5WPQ',
      'img[src*="rukminim"]',
    ],
    availability: ['div.Z8JjpR', 'div._16FRp0', 'button._2KpZ6l._2U9uOA'],
    tableModelKeys: ['model number', 'model name', 'part number', 'sku'],
    tableBrandKeys: ['brand'],
  },

  croma: {
    storeId: 'croma',
    sourceLabel: 'Croma selector',
    isProductPage: (url) => /\/p\/\d+/i.test(url),
    title: ['h1.pd-title', 'h1[class*="pd-title"]', 'h1'],
    brand: ['.brand-name', 'a[class*="brand"]'],
    modelNumber: [],
    price: [
      '#pdp-product-price',
      '.new-price .amount',
      '[data-testid="new-price"]',
      '.pdp-price-info .amount',
    ],
    image: ['.pd-main-img img', 'img[data-testid="product-image"]', '.swiper-slide-active img'],
    availability: ['.out-of-stock', '.stock-status', 'button[class*="add-to-cart"]'],
    tableModelKeys: ['model number', 'model', 'item model number', 'sku'],
    tableBrandKeys: ['brand', 'manufacturer'],
  },

  reliance_digital: {
    storeId: 'reliance_digital',
    sourceLabel: 'Reliance Digital selector',
    isProductPage: (url) => /\/p\/\d+|\/product\//i.test(url),
    title: ['h1.pdp__title', 'h1'],
    brand: ['.pdp__brand-name'],
    modelNumber: [],
    price: ['.pdp__offerPrice', '.pdp__priceSection .TextWeb__Text-sc-1cyx778-0'],
    image: ['#myimage', '.pdp__main-image img'],
    availability: ['.pdp__outOfStock', '#add_to_cart_main_btn'],
    tableModelKeys: ['model number', 'model'],
    tableBrandKeys: ['brand'],
  },

  vijay_sales: {
    storeId: 'vijay_sales',
    sourceLabel: 'Vijay Sales selector',
    isProductPage: (url) => /-\d{4,}\/?$|\/pdp\//i.test(url),
    title: ['h1.productFullDetail__productName', 'h1'],
    brand: ['.productFullDetail__brand'],
    modelNumber: [],
    price: ['.productFullDetail__productPrice', '.discountedPrice', '[class*="special-price"]'],
    image: ['.productFullDetail__image img', 'img.active-image'],
    availability: ['.out-of-stock', '.add-to-cart'],
    tableModelKeys: ['model number', 'model name'],
    tableBrandKeys: ['brand'],
  },

  tatacliq: {
    storeId: 'tatacliq',
    sourceLabel: 'Tata CLiQ selector',
    isProductPage: (url) => /\/p-mp\d+/i.test(url),
    title: ['h1.ProductDetailsMainCard__productName', 'h1'],
    brand: ['.ProductDetailsMainCard__brandName'],
    modelNumber: [],
    price: ['.ProductDetailsMainCard__price', '[class*="discountedPrice"]'],
    image: ['.ProductGallery__image img'],
    availability: ['.ProductDetailsMainCard__soldOut', '.ProductDetailsMainCard__addToBag'],
    tableModelKeys: ['model number', 'model name', 'style code'],
    tableBrandKeys: ['brand'],
  },
});
