import chalk from 'chalk';

export const ExitCodes = {
  SUCCESS: 0,
  ANALYSIS_FAILED: 1,
  VALIDATION_ERROR: 2,
  FILE_ERROR: 3,
  NETWORK_ERROR: 4,
  CONFIG_ERROR: 5,
  SCORE_BELOW_MIN: 10,
} as const;

export type ExitCode = (typeof ExitCodes)[keyof typeof ExitCodes];

export function handleError(error: unknown, context: string): never {
  const message = error instanceof Error ? error.message : String(error);

  if (isFileError(error)) {
    console.error(chalk.red(`✗ File error (${context}):`), message);
    if (message.includes('ENOENT')) {
      console.error(chalk.yellow('  File or directory not found'));
    } else if (message.includes('EACCES') || message.includes('EPERM')) {
      console.error(chalk.yellow('  Permission denied'));
    }
    process.exit(ExitCodes.FILE_ERROR);
  }

  if (isNetworkError(error)) {
    console.error(chalk.red(`✗ Network error (${context}):`), message);
    console.error(chalk.yellow('  Check your internet connection or URL'));
    process.exit(ExitCodes.NETWORK_ERROR);
  }

  console.error(chalk.red(`✗ Error (${context}):`), message);
  process.exit(ExitCodes.ANALYSIS_FAILED);
}

function isFileError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message;
  return (
    message.includes('ENOENT') ||
    message.includes('EACCES') ||
    message.includes('EPERM') ||
    message.includes('EISDIR') ||
    message.includes('ENOTDIR')
  );
}

function isNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message;
  return (
    message.includes('ECONNREFUSED') ||
    message.includes('ENOTFOUND') ||
    message.includes('ETIMEDOUT') ||
    message.includes('fetch failed') ||
    message.includes('network')
  );
}

export function success(message: string): void {
  console.log(chalk.green('✓'), message);
}

export function warn(message: string): void {
  console.log(chalk.yellow('⚠'), message);
}

export function info(message: string): void {
  console.log(chalk.blue('ℹ'), message);
}
