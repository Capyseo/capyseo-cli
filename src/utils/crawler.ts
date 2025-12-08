import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  JSRenderer,
  type JSRendererOptions,
  RobotsChecker,
  discoverSitemap,
  isPlaywrightAvailable,
  parseRobotsTxt,
  parseSitemap,
} from '@capyseo/core';
import { glob } from 'glob';

export interface CrawlResult {
  urls: string[];
  fetcher: (url: string) => Promise<{ html: string; headers?: Headers }>;
  /** Crawl depth for each URL (0 = root/sitemap entry) */
  depths?: Map<string, number>;
  /** Pages that link to each URL (for orphan detection) */
  inboundLinks?: Map<string, Set<string>>;
}

export interface CrawlOptions {
  /** Maximum pages to crawl */
  maxPages?: number;
  /** Use sitemap.xml as primary URL source */
  useSitemap?: boolean;
  /** Respect robots.txt */
  respectRobots?: boolean;
  /** Crawl delay in milliseconds (overridden by robots.txt if higher) */
  crawlDelay?: number;
  /** User agent string */
  userAgent?: string;
  /** Callback for progress updates */
  onProgress?: (info: { crawled: number; queued: number; current: string }) => void;
  /** Enable JavaScript rendering for SPAs */
  spa?: boolean;
  /** JavaScript renderer options */
  spaOptions?: JSRendererOptions;
}

export async function crawlDirectory(dir: string): Promise<CrawlResult> {
  const files = await glob('**/*.html', {
    cwd: dir,
    ignore: ['node_modules/**', '**/node_modules/**'],
  });

  const urls = files.map((f) => `/${f.replace(/\\/g, '/')}`);

  const fetcher = async (url: string): Promise<{ html: string; headers?: Headers }> => {
    const filePath = join(dir, url);
    const html = await readFile(filePath, 'utf-8');
    return { html };
  };

  return { urls, fetcher };
}

export async function crawlUrl(baseUrl: string, options: CrawlOptions = {}): Promise<CrawlResult> {
  const {
    maxPages = 50,
    useSitemap = true,
    respectRobots = true,
    crawlDelay = 100,
    userAgent = 'Capyseo/1.0 (+https://capyseo.dev)',
    onProgress,
    spa = false,
    spaOptions,
  } = options;

  // Initialize JS renderer for SPA mode
  let jsRenderer: JSRenderer | null = null;
  if (spa) {
    if (!(await isPlaywrightAvailable())) {
      throw new Error(
        'SPA mode requires Playwright. Install with: bun add playwright && bunx playwright install chromium',
      );
    }
    jsRenderer = new JSRenderer({
      userAgent,
      ...spaOptions,
    });
  }

  const visited = new Set<string>();
  const toVisit: Array<{ url: string; depth: number }> = [];
  const urls: string[] = [];
  const htmlCache = new Map<string, { html: string; headers: Headers }>();
  const depths = new Map<string, number>();
  const inboundLinks = new Map<string, Set<string>>();

  const baseHost = new URL(baseUrl).host;
  const origin = new URL(baseUrl).origin;

  // Initialize robots.txt checker
  let robotsChecker: RobotsChecker | null = null;
  let effectiveCrawlDelay = crawlDelay;

  if (respectRobots) {
    try {
      const response = await fetch(`${origin}/robots.txt`, {
        headers: { 'User-Agent': userAgent },
        signal: AbortSignal.timeout(10000),
      });

      if (response.ok) {
        const text = await response.text();
        const robots = parseRobotsTxt(text);
        robotsChecker = new RobotsChecker(robots, 'capyseo');

        // Use robots.txt crawl delay if higher
        if (robotsChecker.crawlDelay !== undefined) {
          effectiveCrawlDelay = Math.max(crawlDelay, robotsChecker.crawlDelay * 1000);
        }
      }
    } catch {
      // robots.txt not available, proceed without
    }
  }

  // Try to use sitemap
  if (useSitemap) {
    try {
      const sitemapUrl = await discoverSitemap(baseUrl, { userAgent });

      if (sitemapUrl) {
        const response = await fetch(sitemapUrl, {
          headers: { 'User-Agent': userAgent },
          signal: AbortSignal.timeout(30000),
        });

        if (response.ok) {
          const xml = await response.text();
          const sitemap = parseSitemap(xml);

          // Add sitemap URLs with depth 0
          for (const entry of sitemap.urls) {
            try {
              const url = new URL(entry.loc);
              if (url.host === baseHost) {
                const normalized = url.pathname + url.search;

                // Check robots.txt
                if (robotsChecker && !robotsChecker.isAllowed(normalized)) {
                  continue;
                }

                toVisit.push({ url: entry.loc, depth: 0 });
              }
            } catch {
              // Invalid URL
            }
          }
        }
      }
    } catch {
      // Sitemap not available
    }
  }

  // Add base URL if no sitemap entries
  if (toVisit.length === 0) {
    toVisit.push({ url: baseUrl, depth: 0 });
  }

  // Crawl loop
  while (toVisit.length > 0 && urls.length < maxPages) {
    const item = toVisit.shift();
    if (!item) continue;
    const { url, depth } = item;

    // Normalize URL
    let normalizedUrl: string;
    let pathname: string;

    try {
      const parsed = new URL(url);
      parsed.hash = '';
      normalizedUrl = parsed.href;
      pathname = parsed.pathname;
    } catch {
      continue;
    }

    if (visited.has(normalizedUrl)) continue;
    visited.add(normalizedUrl);

    // Check robots.txt
    if (robotsChecker && !robotsChecker.isAllowed(pathname)) {
      continue;
    }

    // Progress callback
    if (onProgress) {
      onProgress({
        crawled: urls.length,
        queued: toVisit.length,
        current: pathname,
      });
    }

    try {
      let html: string;
      let headers: Headers | undefined;

      if (jsRenderer) {
        // SPA mode: use Playwright to render JavaScript
        const rendered = await jsRenderer.render(normalizedUrl);
        html = rendered.html;
        headers = rendered.headers;
      } else {
        // Standard mode: simple fetch
        const response = await fetch(normalizedUrl, {
          headers: { 'User-Agent': userAgent },
        });

        if (!response.ok) continue;

        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('text/html')) continue;

        html = await response.text();
        headers = response.headers;
      }

      urls.push(pathname);
      htmlCache.set(pathname, { html, headers });
      depths.set(pathname, depth);

      // Extract internal links
      const linkRegex = /href=["']([^"'#]+)["']/g;
      let match: RegExpExecArray | null = null;
      match = linkRegex.exec(html);

      while (match !== null) {
        const href = match[1];

        // Skip non-navigable links
        if (
          href.startsWith('mailto:') ||
          href.startsWith('tel:') ||
          href.startsWith('javascript:') ||
          href.startsWith('data:')
        ) {
          continue;
        }

        try {
          const linkUrl = new URL(href, normalizedUrl);

          // Only follow same-host links
          if (linkUrl.host === baseHost) {
            const linkPath = linkUrl.pathname;

            // Track inbound links for orphan detection
            if (!inboundLinks.has(linkPath)) {
              inboundLinks.set(linkPath, new Set());
            }
            inboundLinks.get(linkPath)?.add(pathname);

            // Add to crawl queue if not visited
            if (!visited.has(linkUrl.href)) {
              toVisit.push({ url: linkUrl.href, depth: depth + 1 });
            }
          }
        } catch {
          // Ignore invalid URLs
        }

        match = linkRegex.exec(html);
      }

      // Apply crawl delay
      if (effectiveCrawlDelay > 0) {
        await new Promise((resolve) => setTimeout(resolve, effectiveCrawlDelay));
      }
    } catch {
      // Fetch failed, skip
    }
  }

  // Close JS renderer after crawling
  if (jsRenderer) {
    await jsRenderer.close();
  }

  // Create new renderer for fetcher if in SPA mode (lazy init)
  const createSpaFetcher = spa;

  const fetcher = async (pathname: string): Promise<{ html: string; headers?: Headers }> => {
    const cached = htmlCache.get(pathname);
    if (cached) {
      return cached;
    }

    // Fetch if not cached
    const fullUrl = new URL(pathname, baseUrl).href;

    if (createSpaFetcher) {
      // Use Playwright for SPA content
      const renderer = new JSRenderer({
        userAgent,
        ...spaOptions,
      });
      try {
        const rendered = await renderer.render(fullUrl);
        return { html: rendered.html, headers: rendered.headers };
      } finally {
        await renderer.close();
      }
    }

    // Standard fetch
    const response = await fetch(fullUrl, {
      headers: { 'User-Agent': userAgent },
    });
    const html = await response.text();

    return { html, headers: response.headers };
  };

  return { urls, fetcher, depths, inboundLinks };
}

/**
 * Find orphan pages (pages with no internal links pointing to them)
 */
export function findOrphanPages(result: CrawlResult): string[] {
  if (!result.inboundLinks) return [];

  const orphans: string[] = [];

  for (const url of result.urls) {
    const links = result.inboundLinks.get(url);
    // A page is orphan if no other pages link to it
    // (exclude pages that only link to themselves)
    if (!links || links.size === 0 || (links.size === 1 && links.has(url))) {
      orphans.push(url);
    }
  }

  return orphans;
}

/**
 * Get crawl statistics
 */
export function getCrawlStats(result: CrawlResult): {
  totalPages: number;
  maxDepth: number;
  depthDistribution: Map<number, number>;
  orphanPages: string[];
} {
  const depthDistribution = new Map<number, number>();
  let maxDepth = 0;

  if (result.depths) {
    for (const depth of result.depths.values()) {
      maxDepth = Math.max(maxDepth, depth);
      depthDistribution.set(depth, (depthDistribution.get(depth) || 0) + 1);
    }
  }

  return {
    totalPages: result.urls.length,
    maxDepth,
    depthDistribution,
    orphanPages: findOrphanPages(result),
  };
}
