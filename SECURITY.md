# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |

## Reporting a Vulnerability

If you discover a security vulnerability, please report it by emailing **security@capyseo.dev**.

Please include:
- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Any suggested fixes

We will acknowledge receipt within 48 hours and aim to provide a fix within 7 days for critical issues.

**Please do not open public issues for security vulnerabilities.**

## Security Considerations

### API Keys

- Never commit API keys to version control
- Use environment variables for all secrets
- API keys are never logged or included in reports

### File System Access

- The CLI only reads files within the specified target directory
- Output files are only written to explicitly specified paths

### Web Crawling

- The crawler respects `robots.txt` by default
- Rate limiting prevents overloading target servers
