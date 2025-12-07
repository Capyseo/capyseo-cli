import type { CapyseoConfig } from '@capyseo/core';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const CONFIG_FILES = [
  'capyseo.config.ts',
  'capyseo.config.js',
  'capyseo.config.mjs',
  '.capyseorc.json',
];

export async function loadConfig(
  configPath?: string
): Promise<CapyseoConfig | null> {
  const cwd = process.cwd();

  // If explicit path provided
  if (configPath) {
    const fullPath = resolve(cwd, configPath);
    if (!existsSync(fullPath)) {
      console.warn(`Config file not found: ${configPath}`);
      return null;
    }
    return loadConfigFile(fullPath);
  }

  // Search for config files
  for (const filename of CONFIG_FILES) {
    const fullPath = resolve(cwd, filename);
    if (existsSync(fullPath)) {
      return loadConfigFile(fullPath);
    }
  }

  return null;
}

async function loadConfigFile(path: string): Promise<CapyseoConfig | null> {
  try {
    if (path.endsWith('.json')) {
      const content = await readFile(path, 'utf-8');
      return JSON.parse(content);
    }

    // For JS/TS files, use dynamic import
    const module = await import(path);
    return module.default || module;
  } catch (error) {
    console.warn(`Failed to load config from ${path}:`, error);
    return null;
  }
}
