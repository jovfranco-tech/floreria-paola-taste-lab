# Security Boundary Assurance — Florería Paola AR Taste Lab

## 1. Portfolio Classification & System Scope

As established in [`README.md`](../README.md) (line 7) and [`docs/DESIGN_EVALUATION.md`](./DESIGN_EVALUATION.md), **Florería Paola AR — Design Taste Lab** is a **public before-and-after front-end design laboratory**.

The application is a static single-page application (React 19 + Vite 8) comparing two visual executions of the same local-business content via client-side hash routing:

| Route | Role | Data / Transaction Boundary |
| --- | --- | --- |
| `/` (`src/pages/IndexPage.jsx`) | Neutral comparison selector | Static presentation only; links to `#/baseline` and `#/taste` |
| `#/baseline` (`src/baseline/BaselinePage.jsx`) | Original reference layout | Static presentation + external WhatsApp quote CTAs (`wa.me`) |
| `#/taste` (`src/taste/TastePage.jsx`) | Redesigned layout | Static presentation + contextual external WhatsApp quote CTAs (`wa.me`) |

**Explicit Non-Production & Zero-Data Boundary:**

- **Zero orders processed:** No shopping cart, order submission form, or order-management backend exists.
- **Zero payments processed:** No payment processor, checkout flow, or financial data handling exists.
- **Zero accounts or authentication:** No login, user registration, session tokens, cookies, or identity provider exists.
- **Zero customer data collected or stored:** No database, analytics tracker, form submission endpoint, or PII persistence exists.
- **WhatsApp quote CTA only:** All conversion actions are outbound `https://wa.me/...` links (URL-encoded via `encodeURIComponent` in the redesign) that hand off contact initiation to the user's own WhatsApp client.

## 2. Client-Side & Source-Code Security Controls

Automated verification in `tests/taste-lab.test.mjs` enforces the following invariants across `src/`:

1. **Zero dangerous HTML injection sinks:** No `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, or `document.write`.
2. **Zero dynamic code execution:** No `eval(...)` or `new Function(...)`.
3. **Zero embedded credentials or client secrets:** No `VITE_*_KEY`, `VITE_*_SECRET`, `VITE_*_TOKEN`, Stripe keys, Google API keys, or GitHub tokens in runtime source.
4. **Reverse-tabnabbing protection:** Every anchor using `target="_blank"` explicitly declares `rel="noopener noreferrer"`.
5. **Minimal dependency surface:** Production dependencies are strictly limited to `react` and `react-dom` (zero backend, auth, payment, or database SDKs), verified with `npm audit --omit=dev` (0 vulnerabilities).

## 3. HTTP Security Headers & Deployment Gate (`vercel.json`)

The hosting configuration in [`vercel.json`](../vercel.json) enforces all five baseline HTTP security headers across `/(.*)`:

| Header | Configured Value | Purpose |
| --- | --- | --- |
| `X-Content-Type-Options` | `nosniff` | Prevents MIME-type sniffing |
| `X-Frame-Options` | `DENY` | Prevents clickjacking via iframe embedding |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Limits referrer leakage on cross-origin navigation |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Disables unneeded browser sensor APIs |
| `Cross-Origin-Opener-Policy` | `same-origin` | Isolates browsing context from cross-origin popups |

Git-triggered Vercel deployments are explicitly gated in `vercel.json` (`git.deploymentEnabled`) so repository maintenance commits do not trigger unplanned production redeploys.

## 4. Third-Party Media & External Links Boundary

- **Demonstration imagery:** `#/baseline` references Picsum placeholder URLs and `#/taste` references Unsplash CDN demonstration URLs explicitly labeled as reference imagery (`Imagen de referencia`). They are not production business assets and carry no claim of completed deliveries (aligned with `docs/DESIGN_EVALUATION.md` *Claims boundary*).
- **Typography:** Google Fonts (`Outfit`, `Karla`, `Cormorant Garamond`) are loaded via HTTPS stylesheet imports.
- **Outbound links:** External destinations are limited to WhatsApp (`https://wa.me/...`) and social profile links (`instagram.com`, `facebook.com`, `tiktok.com`).

## 5. Verification & Assurance Commands

Security, design-journey integrity, compiled bundle smoke checks, and live production availability are verified via:

```bash
npm run lint
npm run build
npm test
npm run verify:prod-parity
npm audit --omit=dev
```

For vulnerability reporting procedures and authorized testing boundaries, refer to [`SECURITY.md`](../SECURITY.md).
