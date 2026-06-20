# Installation Guide

## 1. Install the Firefox Extension

### Option A: Official Firefox Add-ons Store (Recommended)

Once the extension is published, you can install it directly from the Firefox Add-ons store. This ensures you get automatic updates whenever a new version is released.
_(Link will be available here once approved on AMO)_

### Option B: Manual / Developer Mode (Temporary)

If you want to run the extension locally or test custom changes:

1. Open Firefox and navigate to `about:debugging`.
2. Click on **"This Firefox"** in the left sidebar.
3. Click **"Load Temporary Add-on..."**.
4. Select [manifest.json](../extension/manifest.json) from the `extension/` directory.

_Note: Temporary extensions are automatically unloaded when Firefox restarts. For permanent local installation, you can package and self-sign the extension._

## 2. Managing the Background Helper Server

The local server writes notes directly to your vault root. It is configured and running as a systemd user service.

### Systemd commands to manage the server:

- **Check Server Status:**
  ```bash
  systemctl --user status youtube-snip.service
  ```
- **Restart Server:**
  ```bash
  systemctl --user restart youtube-snip.service
  ```
- **Stop Server:**
  ```bash
  systemctl --user stop youtube-snip.service
  ```
- **Disable Server Auto-Start:**
  ```bash
  systemctl --user disable youtube-snip.service
  ```
- **View Live Logs:**
  ```bash
  journalctl --user -u youtube-snip.service -f
  ```

If you wish to run the server manually in a terminal, navigate to the repository folder and run:

```bash
./start.sh
```
