#!/usr/bin/env bun
import { Command } from 'commander';
import { analyzeCommand } from './commands/analyze';
import { generateCommand } from './commands/generate';
import { initCommand } from './commands/init';
import { watchCommand } from './commands/watch';

const program = new Command();

program
  .name('capyseo')
  .description('Framework-agnostic AI-powered SEO toolkit')
  .version('0.1.0');

program.addCommand(analyzeCommand);
program.addCommand(generateCommand);
program.addCommand(initCommand);
program.addCommand(watchCommand);

program.parse();
