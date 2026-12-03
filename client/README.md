# RABAH Storefront

Angular standalone application for the Arabic/English storefront. Production builds preserve the public origin and route model; API requests use relative `/api` paths through the existing hosting rewrites.

## Development

```powershell
npm ci
npm start
```

The development server uses `proxy.conf.json`. Run `npm test -- --watch=false` for unit tests and `npm run build` for the production build. The build runs `generate:seo`, which retrieves and validates the public sitemap before generating sitemap and robots files; provide `SITE_URL` and `SITEMAP_SOURCE_URL` only as HTTPS origins when needed.

Use `/scroll-preview` to review the mobile-only sticky-stacking treatment. The root homepage remains unchanged pending approval; stacking is disabled at widths of 768px and above and when reduced motion is requested.

Admin pages are lazy-loaded. Admin data comes from the API; unavailable data is represented by loading, empty, error, and retry states rather than fabricated records. Policy routes are `/policies/privacy`, `/policies/terms`, `/policies/returns`, `/policies/shipping`, and `/policies/contact`. All policy content is explicitly marked as a draft pending owner and legal approval.

Do not add production API origins to client code or store secrets in Angular environment files.
