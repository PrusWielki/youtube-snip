# YouTube Snip

A Firefox extension and background helper designed to snip YouTube video transcripts directly into your local Obsidian vault in kebab-case markdown notes.

## Quick Documentation Links

- 🚀 **[Installation & Setup](docs/installation.md)**: Addon installation and managing the background `systemd` service.
- ⌨️ **[Shortcuts & Tridactyl](docs/shortcuts.md)**: Hotkeys and Vim-bindings integration.
- ⚙️ **[Technical Details](docs/technical.md)**: Vault configs, directory settings, and frontmatter syntax.
- 🤝 **[Contributing Guide](docs/contributing.md)**: Commit message style and coding standards.

## Feature Overview

- **Semantic Capturing**: Auto-aligns snippet selection window to nearest sentence boundaries (`.`, `?`, `!`).
- **Passive Interception**: Hooks into the browser player context to extract timedtext responses natively.
- **Editable Vault Paths**: Configure target folders dynamically inside the extension popup settings page.
- **Wikilinked Metadata**: Generates YAML frontmatter with date, link, and channel author wrapped in `[[]]`.
- **Append & Overwrite Modes**: Supports adding new clips directly onto existing notes cleanly.

## Development & Packaging

If you want to modify or package the extension from source:

1. Install dependencies:
   ```bash
   npm install
   ```
2. Format code:
   ```bash
   npm run format
   ```
3. Lint extension for AMO compliance:
   ```bash
   npm run lint
   ```
4. Package extension to a zip file:
   ```bash
   npm run build
   ```
   The packaged file will be saved in `dist/youtube_snip-1.0.0.zip` ready for publishing.
