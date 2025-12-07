import { Command } from 'commander';
import { writeFile } from 'node:fs/promises';
import { crawlDirectory, crawlUrl } from '../utils/crawler';
import { handleError, success, ExitCodes } from '../utils/errors';

export const generateCommand = new Command('generate').description(
  'Generate SEO assets'
);

generateCommand
  .command('sitemap')
  .description('Generate sitemap.xml')
  .argument('<target>', 'Directory or URL to crawl')
  .option('--origin <url>', 'Site origin URL (required for directories)')
  .option('-o, --output <path>', 'Output path', './sitemap.xml')
  .option('--changefreq <freq>', 'Default change frequency', 'weekly')
  .option('--priority <priority>', 'Default priority', '0.5')
  .action(async (target, options) => {
    try {
      const isUrl = target.startsWith('http');

      if (!isUrl && !options.origin) {
        console.error('--origin is required when analyzing a directory');
        process.exit(ExitCodes.VALIDATION_ERROR);
      }

      const origin = options.origin || new URL(target).origin;

      console.log(`Crawling ${target}...`);

      const { urls } = isUrl
        ? await crawlUrl(target, 1000)
        : await crawlDirectory(target);

      console.log(`Found ${urls.length} pages`);

      const today = new Date().toISOString().split('T')[0];

      const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map((url) => {
    const path = url
      .replace(/\/index\.html$/, '/')
      .replace(/\.html$/, '');
    return `  <url>
    <loc>${origin}${path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${options.changefreq}</changefreq>
    <priority>${options.priority}</priority>
  </url>`;
  })
  .join('\n')}
</urlset>`;

      await writeFile(options.output, sitemap);
      success(`Sitemap generated: ${options.output} (${urls.length} URLs)`);
    } catch (error) {
      handleError(error, 'generating sitemap');
    }
  });

generateCommand
  .command('robots')
  .description('Generate robots.txt')
  .option('--sitemap <url>', 'Sitemap URL')
  .option('--disallow <paths...>', 'Paths to disallow')
  .option('--allow <paths...>', 'Paths to explicitly allow')
  .option('--crawl-delay <seconds>', 'Crawl delay in seconds')
  .option('-o, --output <path>', 'Output path', './robots.txt')
  .action(async (options) => {
    try {
      const lines = ['User-agent: *'];

      if (options.allow) {
        for (const path of options.allow) {
          lines.push(`Allow: ${path}`);
        }
      }

      if (options.disallow) {
        for (const path of options.disallow) {
          lines.push(`Disallow: ${path}`);
        }
      } else {
        lines.push('Allow: /');
      }

      if (options.crawlDelay) {
        lines.push(`Crawl-delay: ${options.crawlDelay}`);
      }

      if (options.sitemap) {
        lines.push('', `Sitemap: ${options.sitemap}`);
      }

      await writeFile(options.output, lines.join('\n') + '\n');
      success(`robots.txt generated: ${options.output}`);
    } catch (error) {
      handleError(error, 'generating robots.txt');
    }
  });

generateCommand
  .command('meta')
  .description('Generate meta tags for a page (requires AI)')
  .argument('<url>', 'URL to analyze')
  .option('--title', 'Generate title suggestion')
  .option('--description', 'Generate meta description')
  .option('--all', 'Generate all meta suggestions', true)
  .action(async (url, options) => {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      console.error('GEMINI_API_KEY environment variable required');
      console.error('Set it with: export GEMINI_API_KEY=your_api_key');
      process.exit(ExitCodes.CONFIG_ERROR);
    }

    console.log(`Fetching ${url}...`);

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const html = await response.text();

      // Extract text content
      const textMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
      const bodyHtml = textMatch ? textMatch[1] : html;
      const text = bodyHtml
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      const { GeminiClient } = await import('@capyseo/core');
      const ai = new GeminiClient(apiKey);

      if (options.all || options.title) {
        console.log('\nSuggested Title:');
        const title = await ai.suggestTitle(text);
        console.log(`  ${title}`);
      }

      if (options.all || options.description) {
        console.log('\nSuggested Meta Description:');
        const desc = await ai.generateMetaDescription(text);
        console.log(`  ${desc}`);
      }

      console.log('\nContent Analysis:');
      const analysis = await ai.analyzeContent(text);
      console.log(`  Primary Keyword: ${analysis.primaryKeyword}`);
      console.log(
        `  Secondary Keywords: ${analysis.secondaryKeywords.join(', ')}`
      );
      console.log(`  Readability Score: ${analysis.readabilityScore}/100`);

      if (analysis.contentGaps.length > 0) {
        console.log(`  Content Gaps: ${analysis.contentGaps.join(', ')}`);
      }
    } catch (error) {
      handleError(error, 'generating meta tags');
    }
  });
