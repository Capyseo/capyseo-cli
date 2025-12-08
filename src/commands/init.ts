import { access, writeFile } from 'node:fs/promises';
import { Command } from 'commander';
import { handleError, success, warn } from '../utils/errors';

export const initCommand = new Command('init')
  .description('Initialize Capyseo configuration')
  .option('--typescript', 'Generate TypeScript config file')
  .option('--force', 'Overwrite existing config file')
  .action(async (options) => {
    try {
      const ext = options.typescript ? 'ts' : 'js';
      const filename = `capyseo.config.${ext}`;

      const config = `${options.typescript ? '// @ts-check\n' : ''}/** @type {import('@capyseo/core').CapyseoConfig} */
${options.typescript ? 'const config: import("@capyseo/core").CapyseoConfig = ' : 'export default '}{
  // Rules configuration
  rules: {
    'meta-title': { severity: 'error' },
    'meta-description': { severity: 'error' },
    'image-alt': { severity: 'error' },
    'heading-hierarchy': { severity: 'warning' },
    'open-graph': { severity: 'warning' },
    'json-ld': { severity: 'info' },
    'broken-links': { severity: 'error' },
    'security-headers': { severity: 'info' },
  },

  // AI configuration (optional)
  ai: {
    enabled: true,
    model: 'gemini-2.5-flash',
    cacheDir: '.capyseo-cache',
    cacheTTL: 86400000, // 24 hours
  },

  // Crawling settings
  crawl: {
    maxPages: 100,
    exclude: ['/admin/*', '/api/*', '/*.pdf'],
    respectRobotsTxt: true,
  },

  // CI settings
  ci: {
    minScore: 80,
    failOn: ['error'],
  },
}${options.typescript ? ';\n\nexport default config;' : ';'}
`;

      // Check if file already exists
      if (!options.force) {
        try {
          await access(filename);
          warn(`${filename} already exists. Use --force to overwrite.`);
          process.exit(0);
        } catch {
          // File doesn't exist, continue
        }
      }

      await writeFile(filename, config);
      success(`Created ${filename}`);
      console.log('\nNext steps:');
      console.log('  1. Edit the config file to customize rules');
      console.log('  2. Run: capyseo analyze ./dist');
      console.log('  3. For AI features, set GEMINI_API_KEY env variable');
      console.log('\nAvailable commands:');
      console.log('  capyseo analyze <dir|url>  Analyze pages for SEO issues');
      console.log('  capyseo generate sitemap   Generate sitemap.xml');
      console.log('  capyseo generate robots    Generate robots.txt');
      console.log('  capyseo generate meta      Generate meta tags with AI');
      console.log('  capyseo watch <dir>        Watch for changes');
    } catch (error) {
      handleError(error, 'initializing config');
    }
  });
