import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DEFAULT_SITE_URL = 'https://rabah-store.onrender.com';
const languages = new Set(['ar', 'en']);
const policyPaths = ['/policies/privacy', '/policies/terms', '/policies/returns', '/policies/shipping', '/policies/contact'];
const publicDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');
const siteUrl = normaliseOrigin(process.env.SITE_URL ?? DEFAULT_SITE_URL);
const sitemapSourceUrl = new URL(
  '/api/sitemap.xml',
  normaliseOrigin(process.env.SITEMAP_SOURCE_URL ?? siteUrl),
).toString();

async function main() {
  const sitemap = addPolicyUrls(await downloadSitemap());
  validateSitemap(sitemap);

  await mkdir(publicDirectory, { recursive: true });
  await Promise.all([
    writeFile(path.join(publicDirectory, 'sitemap.xml'), sitemap, 'utf8'),
    writeFile(path.join(publicDirectory, 'robots.txt'), buildRobotsTxt(), 'utf8'),
  ]);

  const urlCount = [...sitemap.matchAll(/<loc>/g)].length;
  console.log(`Generated sitemap.xml (${urlCount} public URLs) and robots.txt for ${siteUrl}.`);
}

function addPolicyUrls(sitemap) {
  const existing = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]));
  const additions = [];
  for (const pathname of policyPaths) {
    const alternateUrls = [...languages].map((language) => new URL(`${pathname}?lang=${language}`, siteUrl).toString());
    for (const location of alternateUrls) {
      if (existing.has(location)) continue;
      const alternates = alternateUrls
        .map((url, index) => `    <xhtml:link rel="alternate" hreflang="${index === 0 ? 'ar' : 'en'}" href="${url}" />`)
        .join('\n');
      additions.push([
        '  <url>',
        `    <loc>${location}</loc>`,
        alternates,
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${alternateUrls[0]}" />`,
        '  </url>',
      ].join('\n'));
    }
  }
  if (!additions.length) return sitemap;
  return sitemap.replace('</urlset>', `${additions.join('\n')}\n</urlset>`);
}

async function downloadSitemap() {
  let response;
  try {
    response = await fetch(sitemapSourceUrl, {
      headers: { Accept: 'application/xml, text/xml;q=0.9, */*;q=0.1' },
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    throw new Error(`Could not retrieve the public sitemap from ${sitemapSourceUrl}.`, { cause: error });
  }

  if (!response.ok) {
    throw new Error(`Could not retrieve the public sitemap from ${sitemapSourceUrl}: HTTP ${response.status}.`);
  }

  const sitemap = (await response.text()).trim();
  if (!response.headers.get('content-type')?.includes('xml')) {
    throw new Error(`Expected XML from ${sitemapSourceUrl}, received ${response.headers.get('content-type') ?? 'no Content-Type'}.`);
  }
  return `${sitemap}\n`;
}

function validateSitemap(sitemap) {
  if (!sitemap.startsWith('<?xml') || !sitemap.includes('<urlset ') || !sitemap.endsWith('</urlset>\n')) {
    throw new Error(`The sitemap returned by ${sitemapSourceUrl} is not a valid XML sitemap.`);
  }

  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  if (!locations.length) throw new Error(`The sitemap returned by ${sitemapSourceUrl} has no URLs.`);

  for (const location of locations) validatePublicLocation(location);
}

function validatePublicLocation(location) {
  const url = new URL(location);
  if (url.origin !== siteUrl) throw new Error(`Sitemap URL must use ${siteUrl}: ${location}`);

  const isPublicPath = url.pathname === '/'
    || url.pathname === '/catalog'
    || /^\/catalog\/[^/]+$/.test(url.pathname)
    || /^\/product\/[^/]+$/.test(url.pathname)
    || /^\/policies\/(?:privacy|terms|returns|shipping|contact)$/.test(url.pathname);
  const queryKeys = [...url.searchParams.keys()];
  if (!isPublicPath || queryKeys.length !== 1 || !languages.has(url.searchParams.get('lang') ?? '')) {
    throw new Error(`Sitemap contains a non-public URL: ${location}`);
  }
}

function buildRobotsTxt() {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /account/',
    'Disallow: /orders',
    'Disallow: /track-order',
    'Disallow: /login',
    'Disallow: /auth',
    'Allow: /api/products',
    'Allow: /api/categories',
    'Allow: /api/store-settings',
    'Allow: /api/sitemap.xml',
    'Disallow: /api/',
    '',
    `Sitemap: ${new URL('/sitemap.xml', siteUrl).toString()}`,
    '',
  ].join('\n');
}

function normaliseOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('SITE_URL and SITEMAP_SOURCE_URL must be HTTPS origin URLs without a path, credentials, query, or hash.');
  }
  return url.origin;
}

await main();
