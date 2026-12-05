# QR Toolkit

A private, offline-capable QR toolkit. No backend, no tracking, no build step.

- **Scan safely**: camera, image, drag-drop or paste. Links are checked for scam signs (shorteners, lookalike domains, raw IPs, http).
- **Understand and act**: UPI payments (payee, ID, amount), Wi-Fi (copy password), contacts (.vcf), events (.ics), maps, mail and phone.
- **Create**: link/text, Wi-Fi, UPI and contact codes with colour, exported as SVG or PNG.
- **Text from images (OCR)**: upload, drop or paste a picture and get the full text plus every word and letter with its position and confidence, in English, Hindi or Marathi. Powered by Tesseract.js, fully on-device. An image with no QR code on the Scan tab falls through to this automatically.
- **QR Drop**: send text or small files (up to 150 KB) between devices as an animated QR stream, fully offline. The receiver just uses the Scan tab.
- **Secret QR**: AES-GCM encrypted codes (PBKDF2, 250k iterations); only the passphrase opens them.
- **Scan screen**: read QR codes shown anywhere on your desktop.
- **History**: last 100 scans, stored only in your browser, exportable to CSV.
- **Installable PWA** that works offline after the first visit.

Camera access needs HTTPS (GitHub Pages) or localhost.
