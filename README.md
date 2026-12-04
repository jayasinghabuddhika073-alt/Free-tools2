# Quicky ✦ Free File Tools

A premium, tropical, bento-grid toolkit that runs **100% in your browser**.
No accounts, no servers — your files never leave your device.

## Tools included
| # | Tool | How it works |
|---|------|--------------|
| 01 | Word Counter | Live words / characters / sentences / reading time |
| 02 | QR Generator | Type text → QR code → download PNG (padded, white) |
| 03 | QR Scanner | Live camera scanning + image upload fallback |
| 04 | Image Converter | JPG ⇄ PNG ⇄ WebP, resize to any width |
| 05 | Word → PDF | .docx → clean, paginated PDF |
| 06 | PDF → Word | PDF text → editable .doc |
| 07 | Edit Word | Mini rich-text editor → export .doc |

## Files
```
quicky/
├── index.html   — structure & bento grid
├── style.css    — tropical theme, animations, responsive layout
├── app.js       — all tool logic (vanilla JS)
└── README.md
```
The five CDN `<script>` tags in `index.html` load tiny single-file libraries
(qrcode, jsQR, jsPDF, pdf.js, mammoth) — no build step, no frameworks.

## How to preview locally

### Option A — just open it (most tools work)
Double-click `index.html`. Everything except the camera works from `file://`
(Word counter, QR generator, QR image scan, image converter, converters, editor).

### Option B — local server (recommended, enables camera)
From inside the `quicky` folder run **one** of:

```bash
# Python (pre-installed on most systems)
python -m http.server 8000

# Node.js
npx serve .

# VS Code: right-click index.html → "Open with Live Server"
```

Then open **http://localhost:8000** — the QR camera scanner will work too.

## Notes
- PDF → Word extracts **text only** (scanned/image PDFs won't convert).
- Word → PDF preserves text with automatic page breaks.
- Both Word exports open directly in Microsoft Word / LibreOffice.
