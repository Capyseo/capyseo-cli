# capyseo-cli — Command-Line SEO Tool

**Terminal interface for Capyseo SEO analysis**

## Package Overview

The `capyseo` CLI provides command-line access to Capyseo's SEO analysis engine. It can:

- **Analyze** local HTML files or live websites
- **Generate** sitemaps from directories or URLs
- **Watch** files for changes with real-time analysis
- **Initialize** project configuration
- **Crawl** websites with configurable depth and concurrency
- **Export** reports in multiple formats (console, JSON, HTML, JUnit)

## Installation

```bash
# Global installation
npm install -g @capyseo/cli

# Or use npx
npx @capyseo/cli analyze ./dist

# Or run with bun
bun x @capyseo/cli analyze ./dist
```

## Commands

### analyze
Analyze a directory or URL for SEO issues.

```bash
# Analyze local directory
capyseo analyze ./dist

# Analyze remote URL
capyseo analyze https://example.com

# With AI suggestions
capyseo analyze ./dist --ai

# Limit pages
capyseo analyze https://example.com --max-pages 10

# Export JSON report
capyseo analyze ./dist --reporter json > report.json

# Use sitemap for crawling
capyseo analyze https://example.com --use-sitemap

# Enable SPA rendering
capyseo analyze https://example.com --spa
```

**Options:**
- `--ai` — Enable AI-powered suggestions (requires `GEMINI_API_KEY`)
- `--max-pages <number>` — Maximum pages to analyze (default: 50)
- `--reporter <type>` — Output format: console, json, html, junit (default: console)
- `--config <path>` — Path to config file
- `--use-sitemap` — Use sitemap.xml for URL discovery
- `--respect-robots` — Respect robots.txt rules (default: true)
- `--crawl-delay <ms>` — Delay between requests (default: 100)
- `--spa` — Enable JavaScript rendering for SPAs
- `--user-agent <string>` — Custom user agent string

### generate
Generate a sitemap.xml file.

```bash
# From directory
capyseo generate sitemap ./dist

# From URL
capyseo generate sitemap https://example.com

# With custom output
capyseo generate sitemap ./dist --output ./public/sitemap.xml

# Include priority and changefreq
capyseo generate sitemap https://example.com --priority 0.8
```

**Options:**
- `--output <path>` — Output file path (default: ./sitemap.xml)
- `--base-url <url>` — Base URL for sitemap entries
- `--priority <number>` — Default priority (0.0-1.0)
- `--changefreq <freq>` — Update frequency (daily, weekly, monthly)

### watch
Watch for HTML changes and analyze in real-time.

```bash
# Watch directory
capyseo watch ./dist

# With AI
capyseo watch ./dist --ai

# Custom debounce
capyseo watch ./dist --debounce 1000
```

**Options:**
- `--ai` — Enable AI suggestions
- `--debounce <ms>` — Debounce time (default: 500)
- `--config <path>` — Path to config file

### init
Create a configuration file.

```bash
# Create capyseo.config.json
capyseo init

# Custom path
capyseo init --config my-config.json
```

## Configuration File

Create `capyseo.config.json` in your project root:

```json
{
  "analyze": {
    "maxPages": 100,
    "useSitemap": true,
    "respectRobots": true,
    "crawlDelay": 200,
    "spa": false,
    "userAgent": "Capyseo/1.0",
    "ai": {
      "enabled": false,
      "provider": "gemini",
      "apiKey": "${GEMINI_API_KEY}"
    }
  },
  "generate": {
    "output": "./sitemap.xml",
    "priority": 0.7,
    "changefreq": "weekly"
  },
  "reporter": "console"
}
```

Environment variables are expanded using `${VAR_NAME}` syntax.

## Development Commands

```bash
bun install      # Install dependencies
bun run build    # Build CLI binary
bun run dev      # Run in development mode
bun run lint     # Biome linting
bun run format   # Auto-format code
```

## Architecture

```
src/
├── cli.ts               # Main CLI entry point (Commander.js)
├── commands/
│   ├── analyze.ts      # Analyze command
│   ├── generate.ts     # Generate command
│   ├── watch.ts        # Watch command
│   └── init.ts         # Init command
└── utils/
    ├── config.ts       # Config file loading
    ├── crawler.ts      # Website/directory crawling
    └── validation.ts   # Input validation
```

## Development Workflow

### Local Testing
```bash
# Run CLI directly
bun src/cli.ts analyze ./test-site

# Test specific command
bun src/cli.ts generate sitemap ./test-site

# With debug output
DEBUG=capyseo:* bun src/cli.ts analyze ./test-site
```

### Building
```bash
# Build for distribution
bun run build

# Build standalone binary
bun run build:binary

# Test built version
./dist/cli.js analyze ./test-site
```

### Linking for Development
```bash
# Link local core package
bun link @capyseo/core

# Verify link
ls -la node_modules/@capyseo/core
```

## Key Implementation Details

### Crawler (utils/crawler.ts)

The crawler supports both directories and URLs:

**Directory Crawling:**
```typescript
const result = await crawlDirectory('./dist');
// Returns: { urls: string[], fetcher: (url) => Promise<html> }
```

**URL Crawling:**
```typescript
const result = await crawlUrl('https://example.com', {
  maxPages: 50,
  useSitemap: true,
  respectRobots: true,
  crawlDelay: 100,
  userAgent: 'Capyseo/1.0',
  spa: false, // Enable Playwright rendering
  onProgress: (info) => {
    console.log(`Crawled ${info.crawled}, queued ${info.queued}`);
  },
});
```

**Important features:**
- **SSRF Protection**: Blocks private IPs (inherited from core)
- **Sitemap Support**: Automatically discovers and parses sitemap.xml
- **Robots.txt**: Respects crawl-delay and disallow rules
- **Depth Tracking**: Tracks crawl depth for each URL
- **Orphan Detection**: Identifies pages with no inbound links
- **SPA Support**: Optional Playwright rendering for JavaScript apps

### Configuration Loading (utils/config.ts)

```typescript
const config = await loadConfig('./capyseo.config.json');
// Expands ${ENV_VAR} references
// Merges with CLI flags
// Validates schema
```

### Progress Indicators

Uses `ora` spinner library:

```typescript
import ora from 'ora';

const spinner = ora('Crawling pages...').start();

// Update text
spinner.text = `Crawled ${count}/${total} pages`;

// Success
spinner.succeed('Analysis complete');

// Error
spinner.fail('Analysis failed');
```

## Common Development Tasks

### Adding a New Command

1. **Create command file** in `src/commands/new-command.ts`:
```typescript
import { Command } from 'commander';
import { SEOAnalyzer } from '@capyseo/core';

export const newCommand = new Command('new')
  .description('Description of new command')
  .argument('<input>', 'Input description')
  .option('--flag', 'Flag description')
  .action(async (input, options) => {
    // Command implementation
    console.log('Running new command', input, options);
  });
```

2. **Register in** `src/cli.ts`:
```typescript
import { newCommand } from './commands/new-command';

program.addCommand(newCommand);
```

3. **Test locally**:
```bash
bun src/cli.ts new ./test-input --flag
```

### Adding Crawler Features

Edit `src/utils/crawler.ts`:

```typescript
export interface CrawlOptions {
  // Add new option
  newOption?: boolean;
}

export async function crawlUrl(baseUrl: string, options: CrawlOptions) {
  const { newOption = false } = options;

  // Use option
  if (newOption) {
    // Implementation
  }
}
```

### Custom Reporters

While reporters live in `@capyseo/core`, you can customize output:

```typescript
import { jsonReporter } from '@capyseo/core/reporters';

// Get raw report data
const reports = await analyzeMultiplePages(urls);

// Custom formatting
const customOutput = reports.map(r => ({
  url: r.url,
  score: r.score,
  errorCount: r.issues.filter(i => i.severity === 'error').length,
}));

console.log(JSON.stringify(customOutput, null, 2));
```

## Dependencies

### Direct Dependencies
- `@capyseo/core` — SEO analysis engine
- `chalk` — Terminal colors
- `chokidar` — File watching
- `commander` — CLI framework
- `glob` — File pattern matching
- `ora` — Terminal spinners

### Dev Dependencies
- `@biomejs/biome` — Linting
- `bun-types` — Bun type definitions
- `typescript` — Type checking

## Build Configuration

### package.json Scripts
```json
{
  "scripts": {
    "build": "bun build ./src/cli.ts --outdir ./dist --target node --external playwright",
    "build:binary": "bun build ./src/cli.ts --compile --outfile capyseo --external playwright",
    "dev": "bun --watch ./src/cli.ts",
    "lint": "biome check .",
    "format": "biome format --write ."
  }
}
```

**Important:** `playwright` is marked as `--external` to avoid bundling the entire browser binaries.

### Binary Output
```bash
# Creates standalone executable
bun run build:binary

# Test binary
./capyseo --version
./capyseo analyze ./dist
```

## Environment Variables

```bash
# AI Integration
export GEMINI_API_KEY=your-api-key
export OPENAI_API_KEY=your-api-key
export ANTHROPIC_API_KEY=your-api-key

# Ollama (local)
export OLLAMA_BASE_URL=http://localhost:11434

# Debug logging
export DEBUG=capyseo:*
```

## Common Gotchas

### Module Not Found: @capyseo/core
```bash
# Solution: Link core package
cd ../capyseo-core
bun run build
bun link

cd ../capyseo-cli
bun link @capyseo/core
```

### Playwright Not Found
```bash
# Install Playwright
bun add playwright
bunx playwright install chromium

# Or disable SPA mode
capyseo analyze https://example.com  # No --spa flag
```

### Permission Denied
```bash
# Make binary executable
chmod +x capyseo
chmod +x dist/cli.js
```

### JSON Reporter Output
```bash
# Redirect to file
capyseo analyze ./dist --reporter json > report.json

# Or use tee for both terminal and file
capyseo analyze ./dist --reporter json | tee report.json
```

## Testing Workflows

### Manual Testing
```bash
# Create test site
mkdir test-site
echo '<html><head><title>Test</title></head><body><h1>Hello</h1></body></html>' > test-site/index.html

# Test analyze
bun src/cli.ts analyze ./test-site

# Test generate
bun src/cli.ts generate sitemap ./test-site

# Test watch (in another terminal, modify test-site files)
bun src/cli.ts watch ./test-site
```

### Integration Testing
```bash
# Test with real site
capyseo analyze https://example.com --max-pages 5

# Test sitemap generation
capyseo generate sitemap https://example.com --max-pages 10

# Test AI integration
GEMINI_API_KEY=your-key capyseo analyze ./dist --ai
```

## CI/CD Notes

### GitHub Actions
The CLI CI workflow:
1. Clones and builds `@capyseo/core`
2. Links core package
3. Runs `bun run lint`
4. Runs `bun run build`

### Publishing
```bash
# Build before publish
bun run build

# Verify package contents
npm pack --dry-run

# Publish to npm
npm publish --access public
```

## Related Packages

- **@capyseo/core** — SEO analysis engine (required dependency)
- **@capyseo/sveltekit** — SvelteKit integration (different use case)

## Support

- **Issues**: https://github.com/Capyseo/capyseo-cli/issues
- **Docs**: https://capyseo.dev/cli
- **NPM**: https://www.npmjs.com/package/@capyseo/cli
