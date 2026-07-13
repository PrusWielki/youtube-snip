// content-isolated.js

let currentTranscript = null;
let currentVideoId = null;
let captionsPromiseResolver = null;

// Helper: Format seconds into MM:SS or H:MM:SS
function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// Helper: Get video title
function getVideoTitle() {
  const titleEl =
    document.querySelector("h1.ytd-watch-metadata") ||
    document.querySelector(".title.ytd-video-primary-info-renderer") ||
    document.querySelector('meta[name="title"]');
  if (titleEl) {
    return (
      titleEl.textContent?.trim() ||
      titleEl.getAttribute("content")?.trim() ||
      "YouTube Video"
    );
  }
  return document.title.replace(" - YouTube", "").trim();
}

// Helper: Get video ID
function getVideoId() {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get("v");
}

// Helper: Get channel author (channel name)
function getChannelAuthor() {
  const dataEl = document.getElementById("yt-snip-data");
  if (dataEl && dataEl.dataset.author) {
    return dataEl.dataset.author.trim();
  }

  const authorEl =
    document.querySelector("ytd-channel-name a") ||
    document.querySelector("#owner-name a") ||
    document.querySelector(".yt-user-info a") ||
    document.querySelector(
      "ytd-video-owner-renderer ytd-channel-name yt-formatted-string",
    );
  if (authorEl) {
    const text = authorEl.textContent.trim();
    if (text) return text;
  }

  const metaAuthor =
    document.querySelector('span[itemprop="author"] link[itemprop="name"]') ||
    document.querySelector('meta[itemprop="author"]') ||
    document.querySelector('link[itemprop="author"]');
  if (metaAuthor) {
    const name =
      metaAuthor.getAttribute("content") || metaAuthor.getAttribute("href");
    if (name) return name.trim();
  }

  return "Unknown Channel";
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

// Show a beautiful, modern glassmorphism toast notification
function showToast(message, submessage = "") {
  const existing = document.getElementById("yt-snip-toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "yt-snip-toast";

  Object.assign(toast.style, {
    position: "fixed",
    bottom: "24px",
    right: "24px",
    backgroundColor: "rgba(28, 28, 30, 0.9)",
    backdropFilter: "blur(12px)",
    webkitBackdropFilter: "blur(12px)",
    color: "#ffffff",
    padding: "16px 20px",
    borderRadius: "12px",
    boxShadow: "0 8px 32px 0 rgba(0, 0, 0, 0.4)",
    border: "1px solid rgba(255, 255, 255, 0.1)",
    fontFamily:
      '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    zIndex: "99999",
    transition: "all 0.35s cubic-bezier(0.16, 1, 0.3, 1)",
    transform: "translateY(100px) scale(0.9)",
    opacity: "0",
    maxWidth: "350px",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  });

  const title = document.createElement("div");
  title.innerText = message;
  Object.assign(title.style, {
    fontWeight: "600",
    fontSize: "14px",
    color: "#38bdf8",
    letterSpacing: "-0.01em",
  });

  const content = document.createElement("div");
  content.innerText = submessage;
  Object.assign(content.style, {
    fontSize: "12px",
    color: "#e2e8f0",
    overflow: "hidden",
    textOverflow: "ellipsis",
    display: "-webkit-box",
    webkitLineClamp: "3",
    webkitBoxOrient: "vertical",
    lineHeight: "1.4",
  });

  toast.appendChild(title);
  if (submessage) toast.appendChild(content);

  document.body.appendChild(toast);

  // Trigger animation
  requestAnimationFrame(() => {
    toast.style.transform = "translateY(0) scale(1)";
    toast.style.opacity = "1";
  });

  // Remove after 4 seconds
  setTimeout(() => {
    toast.style.transform = "translateY(-20px) scale(0.95)";
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 350);
  }, 4000);
}

// Grab segments within window, optionally expanding to sentence boundaries
function getSemanticSnippets(
  currentTime,
  windowSeconds = 15,
  expandToSentences = true,
) {
  if (!currentTranscript || currentTranscript.length === 0) return [];

  const startBound = Math.max(0, currentTime - windowSeconds);
  const endBound = currentTime + windowSeconds;

  let firstIdx = -1;
  let lastIdx = -1;

  // Find overlapping segments
  for (let i = 0; i < currentTranscript.length; i++) {
    const seg = currentTranscript[i];
    const overlaps =
      (seg.start >= startBound && seg.start <= endBound) ||
      (seg.end >= startBound && seg.end <= endBound) ||
      (seg.start <= startBound && seg.end >= endBound);
    if (overlaps) {
      if (firstIdx === -1) firstIdx = i;
      lastIdx = i;
    }
  }

  if (firstIdx === -1) return [];

  if (expandToSentences) {
    // Look backwards (up to 6 segments) to find sentence start boundary
    const maxLookback = Math.min(6, firstIdx);
    for (let j = 1; j <= maxLookback; j++) {
      const idx = firstIdx - j;
      if (idx >= 0) {
        const prevText = currentTranscript[idx].text.trim();
        if (/[.!?]$/.test(prevText)) {
          firstIdx = idx + 1;
          break;
        }
        if (j === maxLookback) {
          firstIdx = idx;
        }
      }
    }

    // Look forwards (up to 6 segments) to find sentence end boundary
    const maxLookforward = Math.min(6, currentTranscript.length - 1 - lastIdx);
    for (let j = 0; j <= maxLookforward; j++) {
      const idx = lastIdx + j;
      const text = currentTranscript[idx].text.trim();
      if (/[.!?]$/.test(text)) {
        lastIdx = idx;
        break;
      }
      if (j === maxLookforward) {
        lastIdx = idx;
      }
    }
  }

  return currentTranscript.slice(firstIdx, lastIdx + 1);
}

// Synchronous DOM Check: Reads parsed transcript segments stored in the shared DOM element
function getStoredTranscriptFromDOM() {
  const dataEl = document.getElementById("yt-snip-data");
  const activeId = getVideoId();
  if (
    dataEl &&
    dataEl.dataset.videoId === activeId &&
    dataEl.dataset.transcript
  ) {
    try {
      const transcript = JSON.parse(dataEl.dataset.transcript);
      return { transcript, videoId: activeId };
    } catch (e) {
      console.error(
        "YouTube Snip: Failed to parse DOM transcript data attribute",
        e,
      );
    }
  }
  return null;
}

// Helper: Query captions on-demand with a timeout
function requestCaptionsOnDemand() {
  return new Promise((resolve) => {
    captionsPromiseResolver = resolve;
    window.postMessage({ type: "YT_SNIP_REQUEST_CAPTIONS" }, "*");
    setTimeout(() => {
      if (captionsPromiseResolver) {
        captionsPromiseResolver(null);
        captionsPromiseResolver = null;
      }
    }, 2000); // 2 second timeout
  });
}

// Receive captions tracklist from injected page script (via window messaging)
window.addEventListener("message", async (event) => {
  if (event.source !== window) return;

  if (event.data && event.data.type === "YT_SNIP_CAPTIONS_DATA") {
    const { videoId, transcript } = event.data;

    console.log(
      "YouTube Snip: Received transcript data from page context message:",
      {
        videoId,
        hasTranscript: !!(transcript && transcript.length > 0),
        segmentCount: transcript ? transcript.length : 0,
      },
    );

    if (!transcript || !videoId) {
      currentTranscript = null;
      currentVideoId = null;
      if (captionsPromiseResolver) {
        captionsPromiseResolver(null);
        captionsPromiseResolver = null;
      }
      return;
    }

    currentVideoId = videoId;
    currentTranscript = transcript;

    if (captionsPromiseResolver) {
      captionsPromiseResolver(currentTranscript);
      captionsPromiseResolver = null;
    }
  } else if (event.data && event.data.type === "YT_SNIP_TRIGGER_SNIP") {
    console.log("YouTube Snip: Triggering snip from page context message.");
    performSnip();
  }
});

// Perform snippet capture
async function performSnip() {
  const video = document.querySelector("video");
  if (!video) {
    showToast("Snip Failed", "No video element found.");
    return;
  }

  const currentTime = video.currentTime;
  const videoId = getVideoId();
  const videoTitle = getVideoTitle();

  if (!videoId) {
    showToast("Snip Failed", "Could not extract video ID.");
    return;
  }

  // 1. First attempt: Synchronous DOM check (highly reliable)
  const stored = getStoredTranscriptFromDOM();
  if (stored) {
    console.log("YouTube Snip: Stored transcript found in DOM, loading...");
    currentTranscript = stored.transcript;
    currentVideoId = stored.videoId;
  }

  // 2. Second attempt: On-demand page query if transcript is still missing
  if (!currentTranscript) {
    console.log(
      "YouTube Snip: Transcript missing, triggering on-demand scan...",
    );
    await requestCaptionsOnDemand();
  }

  if (!currentTranscript) {
    showToast(
      "Captions Not Loaded",
      "Please turn Closed Captions (CC) ON in the video player.",
    );
    return;
  }

  chrome.storage.local.get(
    {
      windowSeconds: 15,
      expandToSentences: true,
    },
    (config) => {
      const segments = getSemanticSnippets(
        currentTime,
        config.windowSeconds,
        config.expandToSentences,
      );
      if (segments.length === 0) {
        showToast(
          "Snip Failed",
          "No transcript found around the current timestamp.",
        );
        return;
      }

      const text = segments.map((s) => s.text).join(" ");
      const start = segments[0].start;
      const end = segments[segments.length - 1].end;
      const timestamp = formatTime(start);

      const snippet = {
        videoTitle,
        videoId,
        author: getChannelAuthor(),
        start,
        end,
        text,
        timestamp,
        createdAt: Date.now(),
      };

      chrome.storage.local.get({ snippets: [] }, (data) => {
        const snippets = data.snippets;
        snippets.push(snippet);
        chrome.storage.local.set({ snippets }, () => {
          showToast(
            "Snipped!",
            `[${timestamp}] "${text.substring(0, 80)}${text.length > 80 ? "..." : ""}"`,
          );
        });
      });
    },
  );
}

// Perform export of snippets for current video to local server
function performExport() {
  const videoId = getVideoId();
  if (!videoId) {
    showToast("Export Failed", "Could not retrieve YouTube Video ID.");
    return;
  }

  chrome.storage.local.get(
    {
      snippets: [],
      serverPort: 27125,
      exportMode: "overwrite",
      subfolder: "notes/book-notes/records",
    },
    (data) => {
      const allSnippets = data.snippets;
      const videoSnippets = allSnippets.filter((s) => s.videoId === videoId);

      if (videoSnippets.length === 0) {
        showToast("Export Failed", "No snippets in the queue for this video.");
        return;
      }

      // Sort chronologically
      videoSnippets.sort((a, b) => a.start - b.start);

      const videoTitle = videoSnippets[0].videoTitle;
      const filename = `${toKebabCase(videoTitle)}.md`;

      const author = videoSnippets[0].author || "Unknown Channel";
      const dateStr = new Date().toISOString().split("T")[0];

      // Construct markdown with Obsidian frontmatter
      let markdown = `---\n`;
      markdown += `date: ${dateStr}\n`;
      markdown += `link: https://www.youtube.com/watch?v=${videoId}\n`;
      markdown += `author: "[[${author}]]"\n`;
      markdown += `---\n\n`;
      markdown += `# ${videoTitle}\n\n`;

      for (const snip of videoSnippets) {
        markdown += `## [${snip.timestamp}](https://www.youtube.com/watch?v=${videoId}&t=${Math.floor(snip.start)})\n`;
        markdown += `> ${snip.text}\n\n`;
      }

      const serverUrl = `http://127.0.0.1:${data.serverPort}/save`;
      fetch(serverUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          filename,
          content: markdown.trim(),
          mode: data.exportMode,
          subfolder: data.subfolder,
        }),
      })
        .then((res) => {
          if (!res.ok) throw new Error("Server error");
          return res.json();
        })
        .then((resData) => {
          if (resData.success) {
            showToast(
              "Exported to Obsidian!",
              `Saved ${videoSnippets.length} clips to ${filename}`,
            );

            // Remove exported snippets from storage
            const remaining = allSnippets.filter((s) => s.videoId !== videoId);
            chrome.storage.local.set({ snippets: remaining });
          } else {
            showToast(
              "Export Failed",
              resData.error || "Server rejected request",
            );
          }
        })
        .catch((err) => {
          console.error(err);
          showToast(
            "Export Failed",
            `Could not connect to helper server on port ${data.serverPort}. Make sure it is running!`,
          );
        });
    },
  );
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "snip") {
    performSnip();
  } else if (message.action === "export") {
    performExport();
  }
});

// Inject the main-world script to hook into YouTube's SPA navigation events and page scope variables
function inject() {
  let attempts = 0;

  // Hook Media Session API for headphone controls
  try {
    if (
      navigator.mediaSession &&
      typeof navigator.mediaSession.setActionHandler === "function"
    ) {
      let youtubeNextTrackHandler = null;
      const originalSetActionHandler = navigator.mediaSession.setActionHandler;

      navigator.mediaSession.setActionHandler = function (action, callback) {
        if (action === "nexttrack") {
          youtubeNextTrackHandler = callback;
          console.log(
            "YouTube Snip (Injected): Intercepted setActionHandler for 'nexttrack'.",
          );
          return;
        }
        return originalSetActionHandler.apply(this, arguments);
      };

      originalSetActionHandler.call(
        navigator.mediaSession,
        "nexttrack",
        (details) => {
          const configEl = document.getElementById("yt-snip-config");
          const enabled = configEl
            ? configEl.dataset.mediaKeySnipEnabled === "true"
            : true;
          if (enabled) {
            console.log(
              "YouTube Snip (Injected): Next track button pressed. Performing snip...",
            );
            window.postMessage({ type: "YT_SNIP_TRIGGER_SNIP" }, "*");
          } else if (youtubeNextTrackHandler) {
            console.log(
              "YouTube Snip (Injected): Next track button pressed. Forwarding to YouTube's handler.",
            );
            youtubeNextTrackHandler(details);
          }
        },
      );
      console.log(
        "YouTube Snip (Injected): MediaSession 'nexttrack' hook set up successfully.",
      );
    }
  } catch (e) {
    console.error(
      "YouTube Snip (Injected): Failed to hook Media Session API:",
      e,
    );
  }

  function parseTranscript(text, contentType) {
    if (contentType && contentType.includes("json")) {
      const data = JSON.parse(text);
      if (!data || !data.events) return [];

      const segments = [];
      for (const event of data.events) {
        if (!event.segs || event.segs.length === 0) continue;

        const txt = event.segs
          .map((s) => s.utf8)
          .join("")
          .replace(/\r?\n|\r/g, " ")
          .trim();
        if (!txt || txt === "\n") continue;

        const start = event.tStartMs / 1000;
        const duration = (event.dDurationMs || 0) / 1000;
        const end = start + duration;

        segments.push({ start, end, text: txt });
      }
      return segments;
    } else {
      // Parse XML format (default for exact baseUrls)
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(text, "text/xml");

      const parserError = xmlDoc.getElementsByTagName("parsererror");
      if (parserError.length > 0) {
        console.error(
          "YouTube Snip (Injected): XML parsing error, attempting JSON fallback:",
          parserError[0].textContent,
        );
        try {
          return parseTranscript(text, "json");
        } catch (e) {
          return [];
        }
      }

      const textNodes = xmlDoc.getElementsByTagName("text");
      const segments = [];
      for (let i = 0; i < textNodes.length; i++) {
        const node = textNodes[i];
        const txt = node.textContent.trim().replace(/\r?\n|\r/g, " ");
        if (!txt) continue;

        const start = parseFloat(node.getAttribute("start") || "0");
        const dur = parseFloat(node.getAttribute("dur") || "0");
        const end = start + dur;

        segments.push({ start, end, text: txt });
      }
      return segments;
    }
  }

  function processInterceptedTranscript(text, contentType, url) {
    try {
      const parsedUrl = new URL(url, window.location.href);
      const videoId = parsedUrl.searchParams.get("v");
      if (!videoId) return;

      const segments = parseTranscript(text, contentType);
      if (segments && segments.length > 0) {
        let dataEl = document.getElementById("yt-snip-data");
        if (!dataEl) {
          dataEl = document.createElement("div");
          dataEl.id = "yt-snip-data";
          dataEl.style.display = "none";
          document.body.appendChild(dataEl);
        }
        dataEl.dataset.transcript = JSON.stringify(segments);
        dataEl.dataset.videoId = videoId;
        dataEl.dataset.error = "";
        console.log(
          "YouTube Snip (Injected): Intercepted and parsed transcript for video",
          videoId,
          `(segments: ${segments.length})`,
        );
        window.postMessage(
          { type: "YT_SNIP_CAPTIONS_DATA", videoId, transcript: segments },
          "*",
        );
      }
    } catch (e) {
      console.error(
        "YouTube Snip (Injected): Failed to process intercepted transcript:",
        e,
      );
    }
  }

  // Hook XMLHttpRequest immediately
  try {
    const XHR = XMLHttpRequest.prototype;
    const open = XHR.open;
    const send = XHR.send;

    XHR.open = function (method, url) {
      this._url = url;
      return open.apply(this, arguments);
    };

    XHR.send = function () {
      this.addEventListener("load", function () {
        if (this._url && this._url.includes("/api/timedtext")) {
          try {
            const contentType = this.getResponseHeader("content-type") || "";
            const text = this.responseText;
            if (text.length > 0) {
              processInterceptedTranscript(text, contentType, this._url);
            }
          } catch (e) {
            console.error(
              "YouTube Snip (Injected): XHR interception error:",
              e,
            );
          }
        }
      });
      return send.apply(this, arguments);
    };
    console.log("YouTube Snip (Injected): XMLHttpRequest hooked successfully.");
  } catch (e) {
    console.error("YouTube Snip (Injected): Failed to hook XMLHttpRequest:", e);
  }

  // Hook Fetch immediately
  try {
    const originalFetch = window.fetch;
    window.fetch = async function (...args) {
      const url =
        typeof args[0] === "string"
          ? args[0]
          : args[0] instanceof URL
            ? args[0].href
            : args[0] && args[0].url;
      const response = await originalFetch.apply(this, args);

      if (url && url.includes("/api/timedtext")) {
        try {
          const cloned = response.clone();
          const contentType = cloned.headers.get("content-type") || "";
          const text = await cloned.text();
          if (text.length > 0) {
            processInterceptedTranscript(text, contentType, url);
          }
        } catch (e) {
          console.error(
            "YouTube Snip (Injected): Fetch interception error:",
            e,
          );
        }
      }
      return response;
    };
    console.log("YouTube Snip (Injected): Fetch hooked successfully.");
  } catch (e) {
    console.error("YouTube Snip (Injected): Failed to hook fetch:", e);
  }

  async function fetchTranscript(trackUrl) {
    try {
      console.log("YouTube Snip (Injected): Fetching trackUrl:", trackUrl);
      const response = await fetch(trackUrl);
      const contentType = response.headers.get("content-type") || "";
      const text = await response.text();

      console.log(
        "YouTube Snip (Injected): Fetch response status:",
        response.status,
        "length:",
        text.length,
        "content-type:",
        contentType,
      );

      if (text.length === 0) {
        console.log(
          "YouTube Snip (Injected): Empty response. Attempting with &fmt=json3...",
        );
        const responseJson3 = await fetch(trackUrl + "&fmt=json3");
        const textJson3 = await responseJson3.text();
        console.log(
          "YouTube Snip (Injected): JSON3 fallback response length:",
          textJson3.length,
        );
        if (textJson3.length > 0) {
          return parseTranscript(textJson3, "json");
        }
        return null;
      }

      return parseTranscript(text, contentType);
    } catch (err) {
      console.error(
        "YouTube Snip (Injected): Failed to fetch transcript:",
        err,
      );
      return null;
    }
  }

  async function getCaptions() {
    let tracks = null;
    let videoId = null;
    let author = "Unknown Channel";

    try {
      const player =
        document.getElementById("movie_player") ||
        document.querySelector(".html5-video-player");
      if (player) {
        if (typeof player.getPlayerResponse === "function") {
          const response = player.getPlayerResponse();
          if (response) {
            tracks =
              response.captions?.playerCaptionsTracklistRenderer?.captionTracks;
            videoId = response.videoDetails?.videoId;
            author = response.videoDetails?.author || author;
            console.log(
              "YouTube Snip (Injected): getPlayerResponse tracks:",
              tracks ? tracks.length : 0,
            );
          }
        }

        if (!tracks && typeof player.getOption === "function") {
          tracks = player.getOption("captions", "tracklist");
          const videoData =
            typeof player.getVideoData === "function"
              ? player.getVideoData()
              : null;
          if (videoData) {
            videoId = videoData.video_id;
            author = videoData.author || author;
          }
          console.log(
            "YouTube Snip (Injected): getOption tracklist tracks:",
            tracks ? tracks.length : 0,
          );
        }
      }
    } catch (err) {
      console.log(
        "YouTube Snip (Injected): movie_player API check failed, falling back",
        err,
      );
    }

    if (!tracks) {
      const playerResponse = window.ytInitialPlayerResponse;
      if (playerResponse) {
        tracks =
          playerResponse.captions?.playerCaptionsTracklistRenderer
            ?.captionTracks || null;
        console.log(
          "YouTube Snip (Injected): ytInitialPlayerResponse tracks:",
          tracks ? tracks.length : 0,
        );
        videoId = videoId || playerResponse.videoDetails?.videoId;
        author = playerResponse.videoDetails?.author || author;
      }
    }

    if (!tracks) {
      try {
        const response = window.ytplayer?.config?.args?.raw_player_response;
        if (response) {
          const parsed = JSON.parse(response);
          tracks =
            parsed.captions?.playerCaptionsTracklistRenderer?.captionTracks;
          console.log(
            "YouTube Snip (Injected): raw_player_response tracks:",
            tracks ? tracks.length : 0,
          );
          videoId = videoId || parsed.videoDetails?.videoId;
          author = parsed.videoDetails?.author || author;
        }
      } catch (e) {}
    }

    if (!videoId) {
      const urlParams = new URLSearchParams(window.location.search);
      videoId = urlParams.get("v");
    }

    console.log("YouTube Snip (Injected): Check details:", {
      videoId,
      hasTracks: !!(tracks && tracks.length > 0),
    });

    let dataEl = document.getElementById("yt-snip-data");
    if (!dataEl) {
      dataEl = document.createElement("div");
      dataEl.id = "yt-snip-data";
      dataEl.style.display = "none";
      document.body.appendChild(dataEl);
    }

    if (tracks && tracks.length > 0 && videoId) {
      const track =
        tracks.find(
          (t) => t.languageCode === "en" && !t.vssId.startsWith("a."),
        ) ||
        tracks.find((t) => t.languageCode === "en") ||
        tracks[0];

      console.log("YouTube Snip (Injected): Loading captions track...", track);

      const transcript = await fetchTranscript(track.baseUrl);

      if (transcript && transcript.length > 0) {
        dataEl.dataset.transcript = JSON.stringify(transcript);
        dataEl.dataset.videoId = videoId;
        dataEl.dataset.author = author;
        dataEl.dataset.error = "";
        console.log(
          "YouTube Snip (Injected): DOM updated with transcript for video",
          videoId,
          `(segments: ${transcript.length})`,
        );
        window.postMessage(
          { type: "YT_SNIP_CAPTIONS_DATA", videoId, transcript },
          "*",
        );
      } else {
        dataEl.dataset.error = "fetch_failed";
        window.postMessage(
          { type: "YT_SNIP_CAPTIONS_DATA", videoId: null, transcript: null },
          "*",
        );
      }
    } else {
      dataEl.dataset.error = "no_captions";
      window.postMessage(
        { type: "YT_SNIP_CAPTIONS_DATA", videoId: null, transcript: null },
        "*",
      );

      if (attempts < 15) {
        attempts++;
        console.log(
          `YouTube Snip (Injected): Caption data not ready. Attempt ${attempts}/15...`,
        );
        setTimeout(getCaptions, 500);
      } else {
        console.log(
          "YouTube Snip (Injected): Max attempts reached, no captions found.",
        );
      }
    }
  }

  window.addEventListener("yt-navigate-finish", () => {
    attempts = 0;
    const dataEl = document.getElementById("yt-snip-data");
    if (dataEl) dataEl.remove();
    setTimeout(getCaptions, 500);
  });

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    if (event.data && event.data.type === "YT_SNIP_REQUEST_CAPTIONS") {
      attempts = 0;
      getCaptions();
    }
  });

  if (
    document.readyState === "complete" ||
    document.readyState === "interactive"
  ) {
    getCaptions();
  } else {
    window.addEventListener("DOMContentLoaded", getCaptions);
  }
}

function syncSettingsToDOM() {
  chrome.storage.local.get({ mediaKeySnipEnabled: true }, (config) => {
    let configEl = document.getElementById("yt-snip-config");
    if (!configEl) {
      configEl = document.createElement("div");
      configEl.id = "yt-snip-config";
      configEl.style.display = "none";
      (document.head || document.documentElement).appendChild(configEl);
    }
    configEl.dataset.mediaKeySnipEnabled = config.mediaKeySnipEnabled
      ? "true"
      : "false";
  });
}

// Initial sync
syncSettingsToDOM();

// Keep in sync when settings change
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes.mediaKeySnipEnabled !== undefined) {
    syncSettingsToDOM();
  }
});

// Inject code to main world
const script = document.createElement("script");
script.textContent = `(${inject.toString()})();`;
(document.head || document.documentElement).appendChild(script);
script.remove();
