# Snaptext

**Turn any image into text.** Snaptext reads the words in a photo, screenshot or scan, and also decodes QR codes, all privately in your browser: no backend, no accounts, no tracking, no build step.

**Live app:** https://riddhisc.github.io/QR-Code-Scanner/

## Why this exists

Copying text out of an image usually means uploading it to someone else's server. Snaptext does it on your device. It also explains any QR code it finds, warns about scam signs, and can make codes and send small files between devices with no internet.

## Features

### Scan a code
- Scan with the **camera** (switch between cameras, torch where supported), from a **screen** (desktop), or from an **image** (upload, drag and drop, or paste with Ctrl+V).
- Every result is identified and shown with safe next steps:

| Content | What you get |
|---|---|
| Link | Domain shown clearly, scam-sign checks, open in a new tab |
| UPI payment | Payee name, UPI ID, amount and note shown before you pay |
| Wi-Fi | Network, security type and password, with a copy button |
| Contact (vCard) | Name, phone, email, organisation, save as `.vcf` |
| Calendar event | Save as `.ics` |
| Location | Open in maps |
| Email, phone, SMS | Open in the matching app |
| Secret (encrypted) | Decrypt with the passphrase |
| Anything else | Plain text with copy and share |

- **Link safety checks** flag: link shorteners that hide the destination, lookalike (punycode) domains, raw IP addresses, unencrypted `http`, text before `@` that disguises the real site, domain endings often used in scams, and unusually many subdomains. These are warning signs, not a guarantee. Always check the address yourself.
- Uploading an image also extracts any **text** in it. If the image has no QR code, you are taken straight to the Text tab.

### Make a code
Generate codes for a link or text, Wi-Fi, a UPI payment, a contact, or an **encrypted secret message**. Pick a colour and download as SVG or PNG.

### Image to text (OCR)
- Upload, drop or paste an image and get the full text in an editable box, with copy and `.txt` download.
- **Important details** are picked out automatically (phone numbers, emails, links, amounts, dates), each one copyable with a click.
- Any **QR code** in the image is decoded and explained in the same result.
- See **every word and every letter**, with its position on the image and a confidence score. Green is reliable, amber is uncertain, red means double-check.
- Languages: English, Hindi, English + Hindi, Marathi.
- An optional **Enhance contrast** step (grayscale and contrast boost) often improves results on photos of paper and screenshots.
- Large images are scaled to 2,000 px on the long side, and at most 2,500 letter or word boxes are drawn.

### Send a file (QR Drop)
Send text or a file (up to 150 KB) to another device as an animated stream of QR codes, with no internet, Bluetooth or cable. The receiver opens the **Scan** tab and points the camera at the sender's screen. Data is compressed, split into frames, and the stream loops so a missed frame is picked up on the next pass. A progress bar shows how many frames have arrived.

### Password-protected codes
Messages are encrypted with **AES-GCM**, using a key derived from your passphrase with **PBKDF2 (SHA-256, 250,000 iterations)** and a random salt and IV. Anyone can scan the code, but only someone with the passphrase can read it. There is no recovery if you forget the passphrase.

### History
Your last 100 scans are kept in your browser only, and can be exported to CSV or cleared at any time.

### Installable and offline
It is a Progressive Web App. Install it from the browser, and it keeps working without internet after the first visit. The text engine downloads its language data the first time you use a language, and caches it.

## Privacy

- Images, camera frames, scanned content and history never leave your device.
- No analytics, cookies or accounts.
- The only network requests are to load the page itself, three open-source libraries and the Inter font from public CDNs, and the OCR language data on first use.

## Run it locally

No install is needed. From the project folder:

```bash
python -m http.server 5500
```

Then open http://localhost:5500. Camera access works on `localhost` and on any HTTPS site.

## Deploy

The repo includes a GitHub Actions workflow (`.github/workflows/static.yml`) that publishes the site to GitHub Pages on every push to `master`. In the repository settings, under **Pages**, set the source to **GitHub Actions**.

## Project structure

```
index.html              Page structure and tabs
style.css               Design tokens and styles (light and dark)
app.js                  All app logic
sw.js                   Service worker: fresh files first, offline fallback
manifest.webmanifest    PWA manifest
icon.svg                App icon
.github/workflows/      GitHub Pages deployment
```

## Built with

| Purpose | Library |
|---|---|
| QR detection | Native `BarcodeDetector` API, with [jsQR](https://github.com/cozmo/jsQR) 1.4.0 as a fallback |
| QR generation | [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 |
| Text recognition | [Tesseract.js](https://github.com/naptha/tesseract.js) 5.1.1 |
| Encryption | Web Crypto API (built into the browser) |
| Compression | `CompressionStream` (built into the browser) |
| Typeface | [Inter](https://rsms.me/inter/) |

## Design

A neutral grayscale palette with one accent colour, an 8 px spacing grid, and WCAG 2.2 AA contrast in both light and dark mode. Buttons and fields are at least 44 px tall on touch screens. It follows your system light or dark setting and respects reduced-motion preferences.

## Browser support

Current Chrome, Edge, Firefox and Safari. Notes:

- The camera needs HTTPS or `localhost`.
- **Scan screen** works on desktop browsers only.
- **Torch** depends on your phone and browser.
- QR Drop and Secret QR need modern browser features (`CompressionStream`, Web Crypto), available in current versions of the browsers above.

## Known limits

- OCR works best on clear printed text. Handwriting, blur and decorative fonts are weak.
- QR Drop is intended for small files (150 KB maximum).
- Link checks are heuristics and cannot confirm a site is safe.

## Ideas for later

- Scan many codes in a row (batch mode) with CSV export
- Unit tests for the parsing and safety-check logic
- Screenshots and a short demo GIF in this README

## Author

Built by [riddhisc](https://github.com/riddhisc).
