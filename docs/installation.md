# Installation Guide

## 1. Load the Extension in Firefox

This extension is built for private use and can be loaded as a temporary addon:

1. Open Firefox and go to `about:debugging`.
2. Click on **"This Firefox"** in the left sidebar.
3. Click **"Load Temporary Add-on..."**.
4. Navigate to your local `youtube-snip/extension/` folder and select [manifest.json](../extension/manifest.json).

_Note: Temporary extensions are unloaded when Firefox restarts. To keep it permanently, you can sign it as an `.xpi` file or run Firefox developer/nightly editions with signature enforcement disabled._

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
