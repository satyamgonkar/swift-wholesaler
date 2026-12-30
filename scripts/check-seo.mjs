#!/usr/bin/env node
/**
 * Automated static SEO verification script for JK ENTERPRISES.
 * Inspects dist/ HTML pages, sitemap.xml, robots.txt, JSON-LD, meta tags,
 * canonical URLs, OpenGraph, heading hierarchy, image alt/dimensions, and security hygiene.
 */
import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(import.meta.dirname, '..', 'dist');
if (!fs.existsSync(distDir)) {
  console.error('Error: dist/ does not exist. Run "npm run build" first.');
  process.exit(1);
}

function walkHtml(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkHtml(full));
    else if (entry.name.endsWith('.html')) results.push(full);
  }
  return results;
}

const errors = [];
const warnings = [];
const files = walkHtml(distDir).sort();
const indexableUrls = [];

for (const file of files) {
  const rel = path.relative(distDir, file).replaceAll('\\', '/');
  const html = fs.readFileSync(file, 'utf8');
  const isNoIndexPage = rel === 'admin/index.html' || rel === 'product/index.html' || rel === '404.html';

  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  const title = titleMatch?.[1]?.trim() ?? '';
  if (!title) errors.push(`${rel}: missing <title>`);
  else if (title.length < 20 || title.length > 75) {
    warnings.push(`${rel}: title length ${title.length} (aim for 20–75 chars): "${title}"`);
  }

  const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
  const desc = descMatch?.[1]?.trim() ?? '';
  if (!isNoIndexPage) {
    if (!desc) errors.push(`${rel}: missing meta description`);
    else if (desc.length < 50 || desc.length > 165) {
      warnings.push(`${rel}: description length ${desc.length} (aim for 50–165 chars)`);
    }
  }

  const canonicalMatch = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);
  const canonical = canonicalMatch?.[1]?.trim() ?? '';
  if (!canonical) errors.push(`${rel}: missing canonical URL`);
  if (!isNoIndexPage && canonical) indexableUrls.push(canonical);

  const hasNoIndex = /<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html);
  if (isNoIndexPage && !hasNoIndex) errors.push(`${rel}: expected noindex directive`);
  if (!isNoIndexPage && hasNoIndex) errors.push(`${rel}: public page unexpectedly marked noindex`);

  // OpenGraph & Twitter checks on public pages
  if (!isNoIndexPage) {
    for (const tag of ['og:site_name', 'og:title', 'og:description', 'og:url', 'og:type', 'og:locale', 'og:image']) {
      if (!new RegExp(`property="${tag}"`, 'i').test(html)) {
        errors.push(`${rel}: missing ${tag}`);
      }
    }
    if (!/name="twitter:card"/i.test(html)) errors.push(`${rel}: missing twitter:card`);
    if (!/name="twitter:image"/i.test(html)) errors.push(`${rel}: missing twitter:image`);
  }

  // Heading check (at most 1 h1; public static pages should have 1 h1)
  const h1Count = (html.match(/<h1[\s>]/gi) ?? []).length;
  if (!isNoIndexPage && h1Count !== 1) {
    errors.push(`${rel}: expected exactly 1 <h1>, found ${h1Count}`);
  }

  // JSON-LD check on public pages
  const ldBlocks = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  if (!isNoIndexPage && ldBlocks.length === 0) {
    errors.push(`${rel}: missing JSON-LD structured data`);
  }
  for (const [, rawJson] of ldBlocks) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed['@type'] === 'Product' && parsed.offers?.price === 0) {
        errors.push(`${rel}: Product JSON-LD contains fake price 0`);
      }
    } catch {
      errors.push(`${rel}: invalid JSON-LD block`);
    }
  }

  // Check images for alt & explicit dimensions
  for (const imgTag of html.match(/<img\b[^>]*>/gi) ?? []) {
    if (!/\balt="/i.test(imgTag)) errors.push(`${rel}: <img> missing alt attribute: ${imgTag.slice(0, 60)}`);
    if (!/\bwidth="/i.test(imgTag) || !/\bheight="/i.test(imgTag)) {
      warnings.push(`${rel}: <img> missing explicit width/height: ${imgTag.slice(0, 60)}`);
    }
  }

  // Ensure no placeholder localhost URL leaks into canonical/OG
  if (canonical.includes('localhost') || canonical.includes('127.0.0.1')) {
    errors.push(`${rel}: canonical URL points to localhost (${canonical})`);
  }

  // Check public pages never leak Admin links outside Footer
  if (!isNoIndexPage) {
    const beforeFooter = html.split('<footer')[0] ?? html;
    if (beforeFooter.includes('href="/admin/"')) {
      errors.push(`${rel}: public header/main contains /admin/ link`);
    }
  }
}

// sitemap.xml verification
const sitemapPath = path.join(distDir, 'sitemap.xml');
if (!fs.existsSync(sitemapPath)) {
  errors.push('dist/sitemap.xml is missing');
} else {
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) => m[1].trim());
  if (locs.length !== indexableUrls.length) {
    warnings.push(`sitemap.xml has ${locs.length} URLs, found ${indexableUrls.length} indexable HTML pages`);
  }
  for (const forbidden of ['/admin/', '/product/', '/404']) {
    if (locs.some((u) => u.includes(forbidden))) {
      errors.push(`sitemap.xml must not contain ${forbidden}`);
    }
  }
}

// robots.txt verification
const robotsPath = path.join(distDir, 'robots.txt');
if (!fs.existsSync(robotsPath)) {
  errors.push('dist/robots.txt is missing');
} else {
  const robots = fs.readFileSync(robotsPath, 'utf8');
  if (!/Disallow:\s*\/admin\//i.test(robots)) errors.push('robots.txt missing Disallow: /admin/');
  if (!/Sitemap:\s*https?:\/\//i.test(robots)) errors.push('robots.txt missing Sitemap URL');
}

// _headers production hygiene warning
const headersPath = path.join(distDir, '_headers');
if (fs.existsSync(headersPath)) {
  const headers = fs.readFileSync(headersPath, 'utf8');
  if (/localhost:4747|127\.0\.0\.1:4747/.test(headers)) {
    warnings.push('_headers allows localhost:4747 in connect-src (remove before live production deploy)');
  }
  if (/X-Robots-Tag:\s*noindex/i.test(headers)) {
    warnings.push('_headers sends X-Robots-Tag: noindex (preview staging mode — remove before main domain launch)');
  }
}

// Check placeholder site domain notice
if (indexableUrls.some((u) => u.includes('.example'))) {
  warnings.push('Canonical/sitemap URLs still use placeholder domain ".example" (update astro.config.mjs, src/data/site.json, public/robots.txt before launch)');
}

console.log(`SEO Audit — ${files.length} HTML page(s), ${indexableUrls.length} indexable`);
if (warnings.length > 0) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) console.log(`  ⚠ ${w}`);
}
if (errors.length > 0) {
  console.error(`\nErrors (${errors.length}):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log('\n✓ SEO check passed with 0 errors.');
