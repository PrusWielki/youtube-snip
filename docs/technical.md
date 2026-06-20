# Technical Specifications

## Directory & Network Config

- **Port**: `27125` (configurable in extension settings)
- **Base Vault Directory**: `~/Documents/vaults/notes` by default (resolves dynamically via `process.env.OBSIDIAN_VAULT_PATH` or falls back to user home directory in [server.js](../server.js))
- **Vault Subfolder Path**: Configurable relative path (defaults to `notes/book-notes/records`)

## Markdown Output Format

Notes are saved with slugified kebab-case filenames (e.g. `atomic-habits-part-1.md`). The output format includes frontmatter:

```markdown
---
date: 2026-06-20
link: https://www.youtube.com/watch?v=zshCt3HmfYQ
author: "[[YouTube Channel Name]]"
---

# Title of YouTube Video

## [Timestamp](https://www.youtube.com/watch?v=zshCt3HmfYQ&t=seconds)

> Snipped transcript text...
```

If the export mode is set to **Append**, subsequent exports of new clips from the same video will append to the end of this note, skipping the frontmatter block to avoid metadata duplicates.
