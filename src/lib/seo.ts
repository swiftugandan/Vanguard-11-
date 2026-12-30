/**
 * Dynamic client-side SEO metadata & canonical URL synchronization for Vanguard 11+.
 * Keeps <title>, meta description, OpenGraph, Twitter Card, and canonical links accurate per active view.
 */

export const OG_IMAGE_PATH = '/src/assets/images/vanguard_og_card_1798645879623.jpg';

export interface RouteSeoMeta {
  title: string;
  description: string;
}

export const DEFAULT_SEO_META: RouteSeoMeta = {
  title: 'Vanguard 11+ – Warwickshire GL 11+ Exam Prep & Mocks',
  description:
    'Prepare for Warwickshire & West Midlands GL 11+ exams with adaptive daily practice, timed mock papers, printable OMR sheets, and parent progress tools.',
};

function upsertMeta(selector: string, attrs: Record<string, string>): void {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
}

function upsertLink(rel: string, href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applyRouteSeo(meta: RouteSeoMeta): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const origin = window.location.origin;
  const canonicalUrl = `${origin}${window.location.pathname}`;
  const ogImageUrl = `${origin}${OG_IMAGE_PATH}`;

  document.title = meta.title;
  upsertLink('canonical', canonicalUrl);

  upsertMeta('meta[name="description"]', { name: 'description', content: meta.description });
  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: meta.title });
  upsertMeta('meta[property="og:description"]', { property: 'og:description', content: meta.description });
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonicalUrl });
  upsertMeta('meta[property="og:image"]', { property: 'og:image', content: ogImageUrl });

  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: meta.title });
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: meta.description });
  upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: ogImageUrl });
}
