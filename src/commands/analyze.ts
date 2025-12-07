import { Command } from 'commander';
import { writeFile } from 'node:fs/promises';
import { SEOAnalyzer, GRADING_PROFILES, type SEOReport, type GradingProfileName } from '@capyseo/core';
import {
  consoleReporter,
  jsonReporter,
  sarifReporter,
  htmlReporter,
  csvReporter,
} from '@capyseo/core/reporters';
import ora from 'ora';
import { crawlDirectory, crawlUrl } from '../utils/crawler';
import { loadConfig } from '../utils/config';
import { handleError, ExitCodes } from '../utils/errors';
import { parsePositiveInt, parseScore } from '../utils/validation';

export const analyzeCommand = new Command('analyze')
  .description('Analyze a site for SEO issues')
  .argument('<target>', 'Directory path or URL to analyze')
  .option('--ai', 'Enable AI-powered suggestions')
  .option(
    '--ai-provider <provider>',
    'AI provider: gemini, openai, anthropic, ollama (auto-detected from env)'
  )
  .option('--ai-model <model>', 'AI model to use (provider-specific)')
  .option('--ci', 'CI mode: exit with error code if score below minimum')
  .option('--min-score <number>', 'Minimum acceptable score', '0')
  .option(
    '--format <format>',
    'Output format: console, json, sarif, html, csv',
    'console'
  )
  .option('-o, --output <path>', 'Output file path')
  .option('--max-pages <number>', 'Maximum pages to analyze', '100')
  .option('--no-live', 'Disable live HTTP checks for links/security')
  .option('--spa', 'Enable JavaScript rendering for single-page applications (requires Playwright)')
  .option('--config <path>', 'Path to config file')
  .option(
    '--profile <profile>',
    'Grading profile: casual (lenient), strict (balanced), enterprise (demanding)',
    'strict'
  )
  .action(async (target, options) => {
    // Validate options before starting
    const maxPages = parsePositiveInt(options.maxPages, '--max-pages');
    const minScore = parseScore(options.minScore, '--min-score');

    // Validate profile
    const profileName = options.profile as GradingProfileName;
    if (!GRADING_PROFILES[profileName]) {
      console.error(`Invalid profile: ${profileName}. Use: casual, strict, or enterprise`);
      process.exit(1);
    }
    const profile = GRADING_PROFILES[profileName];

    const spinner = ora(`Capyseo is analyzing (${profile.name} mode)...`).start();

    try {
      const config = await loadConfig(options.config);

      // Auto-detect AI API key from environment when --ai is enabled
      const aiApiKey = options.ai
        ? process.env.GEMINI_API_KEY ||
          process.env.GOOGLE_API_KEY ||
          process.env.OPENAI_API_KEY ||
          process.env.ANTHROPIC_API_KEY
        : undefined;

      const analyzer = new SEOAnalyzer({
        aiProvider: options.ai ? options.aiProvider : undefined,
        aiApiKey,
        aiModel: options.ai ? options.aiModel : undefined,
        liveChecks: options.live !== false,
        profile: profileName,
      });

      const isUrl = target.startsWith('http');

      spinner.text = isUrl
        ? options.spa
          ? 'Crawling site with JavaScript rendering...'
          : 'Crawling site...'
        : 'Finding HTML files...';

      const { urls, fetcher } = isUrl
        ? await crawlUrl(target, { maxPages, spa: options.spa })
        : await crawlDirectory(target);

      if (urls.length === 0) {
        spinner.fail('No pages found to analyze');
        process.exit(1);
      }

      spinner.text = `Found ${urls.length} pages. Analyzing...`;

      const reports: SEOReport[] = [];
      let processed = 0;

      for await (const report of analyzer.analyzeSite(urls, fetcher)) {
        reports.push(report);
        processed++;
        spinner.text = `Analyzed ${processed}/${urls.length} pages`;
      }

      spinner.stop();

      // Format output
      const reporters: Record<string, (reports: SEOReport[]) => string> = {
        console: consoleReporter,
        json: jsonReporter,
        sarif: sarifReporter,
        html: htmlReporter,
        csv: csvReporter,
      };

      const reporter = reporters[options.format] ?? consoleReporter;
      const output = reporter(reports);

      if (options.output) {
        await writeFile(options.output, output);
        console.log(`Report saved to ${options.output}`);
      } else {
        console.log(output);
      }

      // CI mode
      if (options.ci) {
        const avgScore =
          reports.reduce((sum, r) => sum + r.score, 0) / reports.length;

        if (avgScore < minScore) {
          console.error(
            `\nScore ${avgScore.toFixed(1)} is below minimum ${minScore}`
          );
          process.exit(ExitCodes.SCORE_BELOW_MIN);
        }

        // Check for errors if configured
        const errorCount = reports.reduce(
          (sum, r) =>
            sum + r.issues.filter((i) => i.severity === 'error').length,
          0
        );

        if (config?.ci?.failOn?.includes('error') && errorCount > 0) {
          console.error(`\n${errorCount} errors found`);
          process.exit(ExitCodes.ANALYSIS_FAILED);
        }
      }
    } catch (error) {
      spinner.fail('Analysis failed');
      handleError(error, 'analyzing site');
    }
  });
