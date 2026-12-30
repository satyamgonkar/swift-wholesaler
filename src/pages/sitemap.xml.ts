import type { APIRoute } from 'astro';
import defaultSite from '@/data/site.json';
import defaultProducts from '@/data/products.json';
import { slugifySku } from '@/lib/filter';
import { buildCanonicalUrl } from '@/lib/seo';
import type { Product, SiteConfig } from '@/lib/types';

export const GET: APIRoute = () => {
  const site = defaultSite as SiteConfig;
  const products = defaultProducts as Product[];
  const lastmod = new Date().toISOString().split('T')[0];

  const entries = [
    { path: '/', priority: '1.0', changefreq: 'weekly' },
    { path: '/about/', priority: '0.7', changefreq: 'monthly' },
    { path: '/contact/', priority: '0.7', changefreq: 'monthly' },
    { path: '/terms/', priority: '0.5', changefreq: 'monthly' },
    ...products.map((product) => ({
      path: `/products/${slugifySku(product.sku)}/`,
      priority: '0.8',
      changefreq: 'weekly',
    })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (entry) => `  <url>
    <loc>${buildCanonicalUrl(site.siteUrl, entry.path)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
