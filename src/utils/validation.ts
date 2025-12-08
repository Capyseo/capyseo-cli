import chalk from 'chalk';
import { ExitCodes } from './errors';

/**
 * Parse and validate a positive integer
 */
export function parsePositiveInt(value: string, optionName: string): number {
  const num = Number.parseInt(value, 10);

  if (Number.isNaN(num)) {
    console.error(chalk.red(`✗ Invalid ${optionName}: "${value}" is not a number`));
    process.exit(ExitCodes.VALIDATION_ERROR);
  }

  if (num <= 0) {
    console.error(chalk.red(`✗ Invalid ${optionName}: must be a positive number`));
    process.exit(ExitCodes.VALIDATION_ERROR);
  }

  return num;
}

/**
 * Parse and validate a score (0-100)
 */
export function parseScore(value: string, optionName: string): number {
  const num = Number.parseInt(value, 10);

  if (Number.isNaN(num)) {
    console.error(chalk.red(`✗ Invalid ${optionName}: "${value}" is not a number`));
    process.exit(ExitCodes.VALIDATION_ERROR);
  }

  if (num < 0 || num > 100) {
    console.error(chalk.red(`✗ Invalid ${optionName}: must be between 0 and 100`));
    process.exit(ExitCodes.VALIDATION_ERROR);
  }

  return num;
}

/**
 * Validate a URL
 */
export function validateUrl(value: string, optionName: string): string {
  try {
    new URL(value);
    return value;
  } catch {
    console.error(chalk.red(`✗ Invalid ${optionName}: "${value}" is not a valid URL`));
    process.exit(ExitCodes.VALIDATION_ERROR);
  }
}

/**
 * Parse severity levels
 */
export function parseSeverities(
  values: string[],
  optionName: string,
): ('error' | 'warning' | 'info')[] {
  const valid = ['error', 'warning', 'info'] as const;
  const result: ('error' | 'warning' | 'info')[] = [];

  for (const value of values) {
    const lower = value.toLowerCase();
    if (!valid.includes(lower as (typeof valid)[number])) {
      console.error(
        chalk.red(`✗ Invalid ${optionName}: "${value}" must be one of: ${valid.join(', ')}`),
      );
      process.exit(ExitCodes.VALIDATION_ERROR);
    }
    result.push(lower as 'error' | 'warning' | 'info');
  }

  return result;
}

/**
 * Validate priority (0.0-1.0)
 */
export function parsePriority(value: string, optionName: string): string {
  const num = Number.parseFloat(value);

  if (Number.isNaN(num)) {
    console.error(chalk.red(`✗ Invalid ${optionName}: "${value}" is not a number`));
    process.exit(ExitCodes.VALIDATION_ERROR);
  }

  if (num < 0 || num > 1) {
    console.error(chalk.red(`✗ Invalid ${optionName}: must be between 0.0 and 1.0`));
    process.exit(ExitCodes.VALIDATION_ERROR);
  }

  return value;
}

/**
 * Validate changefreq for sitemaps
 */
export function parseChangeFreq(value: string, optionName: string): string {
  const valid = ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'];

  if (!valid.includes(value.toLowerCase())) {
    console.error(chalk.red(`✗ Invalid ${optionName}: must be one of: ${valid.join(', ')}`));
    process.exit(ExitCodes.VALIDATION_ERROR);
  }

  return value.toLowerCase();
}
