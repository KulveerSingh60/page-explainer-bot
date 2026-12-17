# Page Explainer Bot

An AI-powered **Page Explainer** assistant built for both **desktop** (as a Manifest V3 Chrome Extension) and **mobile** (as a single-file web app hosted on GitHub Pages), powered by **Cloudflare Workers AI**.

---

## Project Structure

```text
page-explainer-bot/
├── index.html              # Mobile-friendly web app (served by GitHub Pages)
├── README.md               # Project documentation
├── extension/              # Unpacked Chrome Extension (desktop)
│   ├── manifest.json
│   ├── background.js
│   └── content.js
└── worker/                 # Cloudflare Worker backend (optional backup)
    └── worker.js
