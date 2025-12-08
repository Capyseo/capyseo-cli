import { readFile } from 'node:fs/promises';
import { SEOAnalyzer } from '@capyseo/core';
import { consoleReporter } from '@capyseo/core/reporters';
import { watch } from 'chokidar';
import { Command } from 'commander';
import { loadConfig } from '../utils/config';

export const watchCommand = new Command('watch')
  .description('Watch for HTML changes and analyze in real-time')
  .argument('<directory>', 'Directory to watch')
  .option('--ai', 'Enable AI-powered suggestions')
  .option('--debounce <ms>', 'Debounce time in milliseconds', '500')
  .option('--config <path>', 'Path to config file')
  .action(async (directory, options) => {
    const config = await loadConfig(options.config);

    const analyzer = new SEOAnalyzer({
      geminiApiKey: options.ai ? process.env.GEMINI_API_KEY : undefined,
      liveChecks: false, // Disable live checks in watch mode for speed
    });

    console.log(`Watching ${directory} for HTML changes...`);
    console.log('Press Ctrl+C to stop\n');

    const debounceTime = Number.parseInt(options.debounce);
    const pending = new Map<string, NodeJS.Timeout>();

    const analyzeFile = async (path: string) => {
      try {
        const content = await readFile(path, 'utf-8');
        const report = await analyzer.analyzePage(content, path);
        const output = consoleReporter([report]);
        console.log(output);
        console.log('\n---\n');
      } catch (error) {
        console.error(`Error analyzing ${path}:`, error);
      }
    };

    const watcher = watch(`${directory}/**/*.html`, {
      ignoreInitial: true,
      persistent: true,
    });

    watcher.on('change', (path) => {
      // Debounce
      const existingTimeout = pending.get(path);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
      }

      pending.set(
        path,
        setTimeout(() => {
          pending.delete(path);
          console.log(`\nFile changed: ${path}`);
          analyzeFile(path);
        }, debounceTime),
      );
    });

    watcher.on('add', (path) => {
      console.log(`\nNew file: ${path}`);
      analyzeFile(path);
    });

    watcher.on('error', (error) => {
      console.error('Watcher error:', error);
    });

    // Keep process running
    process.on('SIGINT', () => {
      console.log('\nStopping watcher...');
      watcher.close();
      process.exit(0);
    });
  });
