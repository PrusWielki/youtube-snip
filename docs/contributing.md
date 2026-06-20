# Contributing Guide

We welcome contributions to YouTube Snip! Please follow these guidelines when submitting pull requests or making commits.

## Commit Message Style Guide

We enforce the use of **Conventional Commits** written in **entirely lowercase** letters. This helps keep the repository history readable and easy to scan.

### Format

```text
<type>: <description>
```

- **`<type>`**: Must be one of the following:
  - `feat`: A new feature
  - `fix`: A bug fix
  - `docs`: Documentation changes
  - `style`: Changes that do not affect the meaning of the code (formatting, white-space, etc.)
  - `refactor`: A code change that neither fixes a bug nor adds a feature
  - `chore`: Updates to build process, dependency packages, or configurations
- **`<description>`**: A brief summary of the change, written in lowercase.

### Examples

- **Correct**: `feat: add option to change default target folder`
- **Correct**: `chore: update web-ext dependency`
- **Incorrect**: `Feat: Add option to change default target folder` (uses capitalization)
- **Incorrect**: `feat: Add option to change default target folder` (uses capitalization)
- **Incorrect**: `added option to change default target folder` (not conventional commit format)

---

## Code Style & Standards

1. **Formatting**: Before committing, ensure your code is formatted correctly by running:
   ```bash
   npm run format
   ```
2. **Linting**: Ensure there are no warnings or errors in the extension code by running:
   ```bash
   npm run lint
   ```
3. **Packaging**: To package the extension for publishing to AMO, run:
   ```bash
   npm run build
   ```
   This generates a zip file at `dist/youtube_snip-1.0.0.zip` ready for store uploads.
