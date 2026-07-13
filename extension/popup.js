// popup.js

let activeVideoId = null;
let activeVideoTitle = "";

document.addEventListener("DOMContentLoaded", async () => {
  // Initialize navigation tabs
  initTabs();

  // Load and auto-save settings
  await initSettings();

  // Get active YouTube video details
  await detectActiveVideo();

  // Render snippets list
  await renderSnippets();

  // Check helper server status
  checkServerStatus();
});

// Tab Switching Logic
function initTabs() {
  const tabs = document.querySelectorAll(".tab-btn");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      // Remove active from all tabs
      document
        .querySelectorAll(".tab-btn")
        .forEach((t) => t.classList.remove("active"));
      document
        .querySelectorAll(".tab-pane")
        .forEach((p) => p.classList.remove("active"));

      // Add active to current
      tab.classList.add("active");
      const paneId = tab.dataset.tab;
      document.getElementById(paneId).classList.add("active");
    });
  });
}

// Check if the helper server is running
async function checkServerStatus() {
  const settings = await chrome.storage.local.get({
    serverPort: 27125,
    subfolder: "notes/book-notes/records",
  });
  const statusBadge = document.getElementById("server-status");
  const statusText = statusBadge.querySelector(".status-text");
  const vaultPathDisplay = document.getElementById("vault-path-display");

  try {
    const res = await fetch(`http://127.0.0.1:${settings.serverPort}/status`);
    if (res.ok) {
      const data = await res.json();
      statusBadge.className = "status-badge connected";
      statusText.textContent = "Server On";
      if (data.vaultBase) {
        // Construct target path
        vaultPathDisplay.textContent = `${data.vaultBase}/${settings.subfolder}`;
      }
    } else {
      throw new Error();
    }
  } catch (err) {
    statusBadge.className = "status-badge disconnected";
    statusText.textContent = "Server Off";
    vaultPathDisplay.textContent = `${settings.subfolder} (Server Offline)`;
  }
}

// Detect if user is viewing a YouTube video
async function detectActiveVideo() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tabs.length === 0) return;
  const tab = tabs[0];

  if (tab.url && tab.url.includes("youtube.com/watch")) {
    const url = new URL(tab.url);
    activeVideoId = url.searchParams.get("v");
    activeVideoTitle = tab.title.replace(" - YouTube", "").trim();

    document.getElementById("active-video-title").textContent =
      activeVideoTitle;
  } else {
    document.getElementById("active-video-title").textContent =
      "No YouTube video active";
    document.getElementById("active-video-title").style.color = "#71717a";
  }
}

// Load and Render Snippets
async function renderSnippets() {
  const data = await chrome.storage.local.get({ snippets: [] });
  const listContainer = document.getElementById("snippets-list");
  const countSpan = document.getElementById("snippet-count");
  const exportBtn = document.getElementById("export-btn");
  const clearBtn = document.getElementById("clear-all-btn");

  // Filter snippets for active video
  const videoSnippets = data.snippets.filter(
    (s) => s.videoId === activeVideoId,
  );
  countSpan.textContent = videoSnippets.length;

  if (videoSnippets.length === 0 || !activeVideoId) {
    // Show empty state
    listContainer.innerHTML = `
      <div class="empty-state">
        <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 01-2.25 2.25M16.5 7.5V18a2.25 2.25 0 002.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 002.25 2.25h13.5M6 7.5h3v3H6v-3z" />
        </svg>
        <p class="empty-title">Queue is empty</p>
        <p class="empty-desc"></p>
      </div>
    `;
    const emptyDesc = listContainer.querySelector(".empty-desc");
    if (activeVideoId) {
      const kbd = document.createElement("kbd");
      kbd.className = "inline-kbd";
      kbd.textContent = "Ctrl+Shift+Y";
      emptyDesc.textContent = "Press ";
      emptyDesc.appendChild(kbd);
      emptyDesc.appendChild(
        document.createTextNode(" on the page to clip transcripts."),
      );
    } else {
      emptyDesc.textContent = "Open a YouTube video to begin snipping.";
    }
    exportBtn.classList.add("disabled");
    exportBtn.disabled = true;
    clearBtn.style.display = "none";
    return;
  }

  // Enable actions
  exportBtn.classList.remove("disabled");
  exportBtn.disabled = false;
  clearBtn.style.display = "block";

  // Sort chronological
  videoSnippets.sort((a, b) => a.start - b.start);

  listContainer.innerHTML = "";
  videoSnippets.forEach((snip, index) => {
    const card = document.createElement("div");
    card.className = "snippet-card";

    card.innerHTML = `
      <div class="snippet-card-header">
        <a href="#" class="snippet-time"></a>
        <button class="delete-btn">
          <svg class="delete-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div class="snippet-text"></div>
    `;

    // Populate dynamic text safely
    const timeLink = card.querySelector(".snippet-time");
    timeLink.textContent = snip.timestamp;
    timeLink.dataset.time = snip.start;

    const deleteBtn = card.querySelector(".delete-btn");
    deleteBtn.dataset.created = snip.createdAt;

    const textDiv = card.querySelector(".snippet-text");
    textDiv.textContent = snip.text;

    // Seek to timestamp on click
    timeLink.addEventListener("click", (e) => {
      e.preventDefault();
      seekToVideoTime(snip.start);
    });

    // Delete snippet on click
    deleteBtn.addEventListener("click", async (e) => {
      const created = parseInt(e.currentTarget.dataset.created);
      await deleteSnippet(created);
      await renderSnippets();
    });

    listContainer.appendChild(card);
  });
}

// Jump to a specific time in the YouTube video player
async function seekToVideoTime(seconds) {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tabs.length === 0) return;

  chrome.scripting
    .executeScript({
      target: { tabId: tabs[0].id },
      func: (secs) => {
        const video = document.querySelector("video");
        if (video) video.currentTime = secs;
      },
      args: [seconds],
    })
    .catch((err) => console.log("Could not seek video time", err));
}

// Delete snippet from storage
async function deleteSnippet(createdAt) {
  const data = await chrome.storage.local.get({ snippets: [] });
  const remaining = data.snippets.filter((s) => s.createdAt !== createdAt);
  await chrome.storage.local.set({ snippets: remaining });
}

// Clear all snippets for current video
document.getElementById("clear-all-btn").addEventListener("click", async () => {
  const data = await chrome.storage.local.get({ snippets: [] });
  const remaining = data.snippets.filter((s) => s.videoId !== activeVideoId);
  await chrome.storage.local.set({ snippets: remaining });
  await renderSnippets();
});

// Export snippets to Obsidian
document.getElementById("export-btn").addEventListener("click", async () => {
  const data = await chrome.storage.local.get({
    snippets: [],
    serverPort: 27125,
    exportMode: "overwrite",
    subfolder: "notes/book-notes/records",
  });

  const videoSnippets = data.snippets.filter(
    (s) => s.videoId === activeVideoId,
  );
  if (videoSnippets.length === 0) return;

  // Sort chronological
  videoSnippets.sort((a, b) => a.start - b.start);

  const filename = `${toKebabCase(activeVideoTitle)}.md`;

  const author = videoSnippets[0].author || "Unknown Channel";
  const dateStr = new Date().toISOString().split("T")[0];

  // Construct markdown with Obsidian frontmatter
  let markdown = `---\n`;
  markdown += `date: ${dateStr}\n`;
  markdown += `link: https://www.youtube.com/watch?v=${activeVideoId}\n`;
  markdown += `author: "[[${author}]]"\n`;
  markdown += `---\n\n`;
  markdown += `# ${activeVideoTitle}\n\n`;

  for (const snip of videoSnippets) {
    markdown += `## [${snip.timestamp}](https://www.youtube.com/watch?v=${activeVideoId}&t=${Math.floor(snip.start)})\n`;
    markdown += `> ${snip.text}\n\n`;
  }

  const exportBtn = document.getElementById("export-btn");
  const originalText = exportBtn.querySelector("span").textContent;

  exportBtn.querySelector("span").textContent = "Exporting...";
  exportBtn.disabled = true;

  try {
    const res = await fetch(`http://127.0.0.1:${data.serverPort}/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename,
        content: markdown.trim(),
        mode: data.exportMode,
        subfolder: data.subfolder,
      }),
    });

    if (!res.ok) throw new Error("Server error");
    const resData = await res.json();

    if (resData.success) {
      // Clear exported from storage
      const remaining = data.snippets.filter(
        (s) => s.videoId !== activeVideoId,
      );
      await chrome.storage.local.set({ snippets: remaining });

      exportBtn.querySelector("span").textContent = "Saved!";
      setTimeout(() => {
        renderSnippets();
      }, 1000);
    } else {
      alert(`Export failed: ${resData.error}`);
      resetExportBtn();
    }
  } catch (err) {
    alert(
      `Could not connect to the helper server on port ${data.serverPort}. Make sure it is running!`,
    );
    resetExportBtn();
  }

  function resetExportBtn() {
    exportBtn.querySelector("span").textContent = originalText;
    exportBtn.disabled = false;
  }
});

// Settings Initialization and Autosave
async function initSettings() {
  const form = document.getElementById("settings-form");
  const defaults = {
    windowSeconds: 15,
    expandToSentences: true,
    mediaKeySnipEnabled: true,
    exportMode: "overwrite",
    serverPort: 27125,
    subfolder: "notes/book-notes/records",
  };

  const settings = await chrome.storage.local.get(defaults);

  // Set initial form values
  form.windowSeconds.value = settings.windowSeconds;
  form.expandToSentences.checked = settings.expandToSentences;
  form.mediaKeySnipEnabled.checked = settings.mediaKeySnipEnabled;
  form.serverPort.value = settings.serverPort;
  form.subfolder.value = settings.subfolder;

  // Set radio buttons
  const radios = form.querySelectorAll('input[type="radio"]');
  radios.forEach((radio) => {
    if (radio.value === settings.exportMode) {
      radio.checked = true;
    }
  });

  // Listen for changes to save settings instantly (autosave)
  form.addEventListener("input", async (e) => {
    const updated = {
      windowSeconds: parseInt(form.windowSeconds.value),
      expandToSentences: form.expandToSentences.checked,
      mediaKeySnipEnabled: form.mediaKeySnipEnabled.checked,
      serverPort: parseInt(form.serverPort.value),
      subfolder: form.subfolder.value,
      exportMode: form.querySelector('input[name="exportMode"]:checked').value,
    };

    await chrome.storage.local.set(updated);
    await checkServerStatus();
  });
}

// Utility: Escape HTML tags
function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Helper: Convert string to kebab-case
function toKebabCase(str) {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}
