// background.js

// Listen for keyboard commands defined in manifest.json
chrome.commands.onCommand.addListener((command) => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs.length === 0) return;
    const tabId = tabs[0].id;

    if (command === "snip-transcript") {
      chrome.tabs.sendMessage(tabId, { action: "snip" }).catch((err) => {
        console.log("YouTube Snip: Content script not ready for sniping.", err);
      });
    } else if (command === "export-snippets") {
      chrome.tabs.sendMessage(tabId, { action: "export" }).catch((err) => {
        console.log(
          "YouTube Snip: Content script not ready for exporting.",
          err,
        );
      });
    }
  });
});

// Listen for external messages (e.g. from Tridactyl)
chrome.runtime.onMessageExternal.addListener((message, sender) => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs.length === 0) return;
    const tabId = tabs[0].id;

    if (message.action === "snip") {
      chrome.tabs.sendMessage(tabId, { action: "snip" }).catch((err) => {
        console.log(
          "YouTube Snip: Content script not ready for sniping (external).",
          err,
        );
      });
    } else if (message.action === "export") {
      chrome.tabs.sendMessage(tabId, { action: "export" }).catch((err) => {
        console.log(
          "YouTube Snip: Content script not ready for exporting (external).",
          err,
        );
      });
    }
  });
});
