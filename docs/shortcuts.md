# Keyboard Shortcuts & Integration

## Default Shortcuts

- **`Ctrl+Shift+Y`**: Snips the caption segments surrounding the current video time.
- **`Ctrl+Shift+Comma`**: Exports all queued snippets for the current video.

You can customize these shortcuts anytime inside Firefox:

1. Go to `about:addons`.
2. Click the gear icon in the top right and select **"Manage Extension Shortcuts"**.
3. Locate **YouTube Snip** and set your preferred keys.

---

## Tridactyl Integration (Recommended)

Since you are using Tridactyl, you can bypass browser-level shortcut conflicts by binding the commands directly to Vim-like keys. Add the following to your `~/.tridactylrc` or run them in the Tridactyl command line:

```text
:bind ys js browser.runtime.sendMessage("youtube-snip@patryk.local", {action: "snip"})
:bind ye js browser.runtime.sendMessage("youtube-snip@patryk.local", {action: "export"})
```

Now, pressing **`ys`** in normal mode will snip, and pressing **`ye`** will export to your vault.

_Note: If you change the extension ID in `manifest.json` (under `browser_specific_settings.gecko.id`) or if you publish to AMO and use the AMO-assigned ID, make sure to update the `"youtube-snip@patryk.local"` string in your Tridactyl bindings to match your new ID._
