import { safeFetch, SSRFError } from '@/lib/security/ssrf-guard';
import type { WebsiteStatus } from '@/types/database';

export interface WebsiteAnalysisResult {
  url_analyzed: string;
  http_status: number | null;
  is_https: boolean;
  has_valid_ssl: boolean;
  final_url: string | null;
  redirect_chain: string[];
  is_responsive: boolean | null;
  performance_score: number | null;
  seo_score: number | null;
  accessibility_score: number | null;
  best_practices_score: number | null;
  page_title: string | null;
  meta_description: string | null;
  has_meta_description: boolean;
  has_og_tags: boolean;
  has_structured_data: boolean;
  has_contact_form: boolean;
  has_whatsapp_link: boolean;
  has_phone_visible: boolean;
  has_address_visible: boolean;
  technologies: string[];
  website_status: WebsiteStatus;
  raw_pagespeed_data: Record<string, unknown> | null;
}

function normalizeUrlInput(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function extractHtmlSignals(html: string) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch?.[1]
    ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 200)
    : null;

  const metaDescMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i) ??
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*>/i);
  const metaDescription = metaDescMatch?.[1]
    ? metaDescMatch[1].trim().slice(0, 500)
    : null;

  const hasViewport = /<meta[^>]+name=["']viewport["'][^>]*>/i.test(html);
  const hasOgTags = /<meta[^>]+property=["']og:/i.test(html);
  const hasStructuredData = /application\/ld\+json/i.test(html);
  const hasContactForm = /<form[\s>]/i.test(html);
  const hasWhatsappLink =
    /wa\.me\/|api\.whatsapp\.com|whatsapp\.com\/send/i.test(html);
  const hasPhoneVisible =
    /\(?\d{2}\)?\s*9?\d{4}[-\s]?\d{4}/.test(html) || /tel:\+?\d+/i.test(html);
  const hasAddressVisible =
    /\b(rua|av\.|avenida|alameda|praça|cep|bairro)\b/i.test(html);

  const technologies: string[] = [];
  if (/wp-content|wp-includes/i.test(html)) technologies.push('WordPress');
  if (/_next\/static/i.test(html)) technologies.push('Next.js');
  if (/cdn\.shopify\.com/i.test(html)) technologies.push('Shopify');
  if (/wixstatic\.com/i.test(html)) technologies.push('Wix');
  if (/gtag\(|googletagmanager\.com/i.test(html)) technologies.push('Google Analytics');
  if (/connect\.facebook\.net|fbq\(/i.test(html)) technologies.push('Meta Pixel');

  return {
    pageTitle,
    metaDescription,
    hasMetaDescription: Boolean(metaDescription && metaDescription.length > 0),
    isResponsive: hasViewport,
    hasOgTags,
    hasStructuredData,
    hasContactForm,
    hasWhatsappLink,
    hasPhoneVisible,
    hasAddressVisible,
    technologies,
  };
}

interface PageSpeedResponse {
  lighthouseResult?: {
    categories?: {
      performance?: { score?: number | null };
      seo?: { score?: number | null };
      accessibility?: { score?: number | null };
      'best-practices'?: { score?: number | null };
    };
  };
}

async function fetchPageSpeedScores(targetUrl: string): Promise<{
  performance_score: number | null;
  seo_score: number | null;
  accessibility_score: number | null;
  best_practices_score: number | null;
  raw: Record<string, unknown> | null;
}> {
  const endpoint = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed');
  endpoint.searchParams.set('url', targetUrl);
  endpoint.searchParams.set('strategy', 'mobile');
  endpoint.searchParams.append('category', 'performance');
  endpoint.searchParams.append('category', 'seo');
  endpoint.searchParams.append('category', 'accessibility');
  endpoint.searchParams.append('category', 'best-practices');

  if (process.env.PAGESPEED_API_KEY) {
    endpoint.searchParams.set('key', process.env.PAGESPEED_API_KEY);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30_000);

  try {
    const res = await fetch(endpoint.toString(), {
      signal: controller.signal,
      cache: 'no-store',
    });

    if (!res.ok) {
      return {
        performance_score: null,
        seo_score: null,
        accessibility_score: null,
        best_practices_score: null,
        raw: null,
      };
    }

    const data = (await res.json()) as PageSpeedResponse;
    const cats = data.lighthouseResult?.categories;

    const toScore = (s?: number | null) =>
      typeof s === 'number' ? Math.round(s * 100) : null;

    return {
      performance_score: toScore(cats?.performance?.score),
      seo_score: toScore(cats?.seo?.score),
      accessibility_score: toScore(cats?.accessibility?.score),
      best_practices_score: toScore(cats?.['best-practices']?.score),
      raw: data as unknown as Record<string, unknown>,
    };
  } catch {
    return {
      performance_score: null,
      seo_score: null,
      accessibility_score: null,
      best_practices_score: null,
      raw: null,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Analyzes a business website via SSRF-safe HTTP fetch + PageSpeed Insights API.
 */
export async function analyzeWebsite(rawUrl: string): Promise<WebsiteAnalysisResult> {
  const url = normalizeUrlInput(rawUrl);

  try {
    const { response, finalUrl, redirectChain } = await safeFetch(
      url,
      {
        headers: {
          'User-Agent': 'LeadHunterBot/1.0 (+https://leadhunter.ai)',
          Accept: 'text/html,application/xhtml+xml',
        },
      },
      3,
      10_000
    );

    const isHttps = finalUrl.startsWith('https://');
    const httpStatus = response.status;
    const hasValidSsl = isHttps && response.ok;

    if (!response.ok) {
      return {
        url_analyzed: url,
        http_status: httpStatus,
        is_https: isHttps,
        has_valid_ssl: false,
        final_url: finalUrl,
        redirect_chain: redirectChain,
        is_responsive: null,
        performance_score: null,
        seo_score: null,
        accessibility_score: null,
        best_practices_score: null,
        page_title: null,
        meta_description: null,
        has_meta_description: false,
        has_og_tags: false,
        has_structured_data: false,
        has_contact_form: false,
        has_whatsapp_link: false,
        has_phone_visible: false,
        has_address_visible: false,
        technologies: [],
        website_status: httpStatus >= 400 ? 'unavailable' : 'found',
        raw_pagespeed_data: null,
      };
    }

    const html = (await response.text()).slice(0, 500_000);
    const signals = extractHtmlSignals(html);
    const pageSpeed = await fetchPageSpeedScores(finalUrl);

    return {
      url_analyzed: url,
      http_status: httpStatus,
      is_https: isHttps,
      has_valid_ssl: hasValidSsl,
      final_url: finalUrl,
      redirect_chain: redirectChain,
      is_responsive: signals.isResponsive,
      performance_score: pageSpeed.performance_score,
      seo_score: pageSpeed.seo_score,
      accessibility_score: pageSpeed.accessibility_score,
      best_practices_score: pageSpeed.best_practices_score,
      page_title: signals.pageTitle,
      meta_description: signals.metaDescription,
      has_meta_description: signals.hasMetaDescription,
      has_og_tags: signals.hasOgTags,
      has_structured_data: signals.hasStructuredData,
      has_contact_form: signals.hasContactForm,
      has_whatsapp_link: signals.hasWhatsappLink,
      has_phone_visible: signals.hasPhoneVisible,
      has_address_visible: signals.hasAddressVisible,
      technologies: signals.technologies,
      website_status: 'found',
      raw_pagespeed_data: pageSpeed.raw,
    };
  } catch (err) {
    if (err instanceof SSRFError) {
      throw err;
    }

    return {
      url_analyzed: url,
      http_status: null,
      is_https: url.startsWith('https://'),
      has_valid_ssl: false,
      final_url: null,
      redirect_chain: [],
      is_responsive: null,
      performance_score: null,
      seo_score: null,
      accessibility_score: null,
      best_practices_score: null,
      page_title: null,
      meta_description: null,
      has_meta_description: false,
      has_og_tags: false,
      has_structured_data: false,
      has_contact_form: false,
      has_whatsapp_link: false,
      has_phone_visible: false,
      has_address_visible: false,
      technologies: [],
      website_status: 'unavailable',
      raw_pagespeed_data: null,
    };
  }
}
