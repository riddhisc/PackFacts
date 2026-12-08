# Packfacts

**Know what's in your food.** Scan a product's barcode, or photograph its nutrition table, and see protein, carbs, fat, ingredients and allergens in seconds. Runs in your browser: no backend, no accounts, no tracking.

## How it works

1. **Barcode lookup.** Scan with the camera, upload a photo, or type the number. The product is fetched from [Open Food Facts](https://world.openfoodfacts.org) and shown with Nutri-Score, ingredients and allergens.
2. **Nutrition label reading.** If there is no barcode or the product is missing, the app reads the nutrition table from your photo on your device. Every value is editable, because text reading can make mistakes.
3. **Portion calculator.** Enter the grams you eat and every value is recalculated.

## Privacy

Photos never leave your device. A barcode lookup sends only the barcode number to Open Food Facts.

## Data and limits

- Product data comes from Open Food Facts, a community database (ODbL licence). Some products are missing and some entries are wrong.
- Label reading works best on a sharp, close photo of the table, and takes the first number on each line (usually per 100 g).
- Always check the pack, especially for allergens. This is not medical or dietary advice.

## Run locally

```bash
python -m http.server 5500
```
Open http://localhost:5500. Camera access needs HTTPS or localhost.

## Deploy

Push to GitHub, then Settings → Pages → Source: **GitHub Actions**. The included workflow publishes the site on every push.

## Built with

[html5-qrcode](https://github.com/mebjas/html5-qrcode) 2.3.8 (barcode reading), [Tesseract.js](https://github.com/naptha/tesseract.js) 5.1.1 (text recognition), Open Food Facts API, and plain HTML, CSS and JavaScript.
