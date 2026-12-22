# Notation+ Studio

A clean, modern teaching smartboard PWA deployed on **`board.tanvirtarif.com`** via GitHub Pages.

## Custom Subdomain Setup (`board.tanvirtarif.com`)

1. **DNS Record (Cloudflare / Domain Registrar):**
   - Type: `CNAME`
   - Name: `board`
   - Target: `tanvirtarif.github.io`
   - Proxy status: DNS only (recommended until GitHub Pages issues SSL)
2. **GitHub Pages Settings:**
   - Go to **Settings → Pages**
   - Under **Build and deployment → Source**, choose **GitHub Actions**
   - Confirm Custom domain is `board.tanvirtarif.com` and enable **Enforce HTTPS**
3. **Firebase Auth:**
   - `board.tanvirtarif.com` is already authorized for Google Sign-In.

## Local Development

```bash
npm install
npm run dev
```
