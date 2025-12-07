# Contributing to @capyseo/cli

Thank you for your interest in contributing! This document provides guidelines for contributors.

## Getting Started

```bash
# Clone the repository
git clone https://github.com/capyseo/cli.git
cd cli

# Install dependencies
bun install

# Build
bun run build

# Test locally
bun ./src/cli.ts analyze ./path/to/site
```

## Development

### Project Structure

```
src/
├── commands/     # CLI commands (analyze, generate, etc.)
├── utils/        # Utilities (crawler, config, etc.)
└── cli.ts        # Main entry point
```

### Adding New Commands

1. Create a new file in `src/commands/`
2. Follow the Commander.js pattern from existing commands
3. Register the command in `src/cli.ts`

### Code Style

We use [Biome](https://biomejs.dev/) for formatting and linting:

```bash
bun run lint      # Check
bun run format    # Fix
```

### Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(analyze): add --spa flag for SPA support
fix(crawler): handle timeout errors gracefully
docs: update CLI reference
```

## Pull Requests

1. Fork and create a branch from `main`
2. Make your changes
3. Run `bun run lint`
4. Submit a PR with a clear description

## Questions?

Open an issue or start a discussion.
