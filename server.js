const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 27125;
const os = require("os");
const VAULT_BASE =
  process.env.OBSIDIAN_VAULT_PATH ||
  path.join(os.homedir(), "Documents/vaults/notes");

const server = http.createServer((req, res) => {
  // CORS configuration
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  // Handle preflight requests
  if (req.method === "OPTIONS") {
    res.writeHead(200);
    res.end();
    return;
  }

  // GET /status - returns status and base vault path
  if (req.url === "/status" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", vaultBase: VAULT_BASE }));
    return;
  }

  // POST /save - saves or appends markdown note to vault directory
  if (req.url === "/save" && req.method === "POST") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
    });

    req.on("end", () => {
      try {
        const data = JSON.parse(body);
        const { filename, content, mode, subfolder } = data;

        if (!filename || !content) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({ error: "Missing filename or content parameter" }),
          );
          return;
        }

        // Sanitize subfolder to prevent directory traversal
        // Default to notes/book-notes/records if not provided
        const targetSubfolder = subfolder
          ? path.normalize(subfolder).replace(/^(\.\.[\/\\])+/, "")
          : "notes/book-notes/records";
        const targetDir = path.join(VAULT_BASE, targetSubfolder);

        // Strip path separators from filename to prevent directory traversal
        const safeFilename = path.basename(filename);
        const filePath = path.join(targetDir, safeFilename);

        // Ensure target directory exists
        fs.mkdirSync(targetDir, { recursive: true });

        let finalContent = content;

        if (mode === "append" && fs.existsSync(filePath)) {
          // Read existing file
          const existingContent = fs.readFileSync(filePath, "utf8");

          // Separate additional notes clearly
          // Extract only the headers and quotes from new content, skipping title and frontmatter
          // The new content starts with frontmatter, title, source, etc.
          // We look for the first markdown header like "## ["
          const headerMarker = "\n\n## [";
          const newSnippetsStart = content.indexOf(headerMarker);

          if (newSnippetsStart !== -1) {
            const newSnippetsOnly = content.substring(newSnippetsStart).trim();
            finalContent = existingContent.trim() + "\n\n" + newSnippetsOnly;
          } else {
            // Fallback: append raw content if structure is different
            finalContent = existingContent.trim() + "\n\n---\n\n" + content;
          }
        }

        fs.writeFileSync(filePath, finalContent, "utf8");
        console.log(`Saved: ${filePath} (${mode || "write"} mode)`);

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            success: true,
            path: filePath,
            vaultPath: path.join(targetSubfolder, safeFilename),
          }),
        );
      } catch (err) {
        console.error("Error saving file:", err);
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 404 fallback
  res.writeHead(404);
  res.end();
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(
    `\x1b[36m====================================================\x1b[0m`,
  );
  console.log(`\x1b[36m🚀 YouTube Snip Helper Server is running!\x1b[0m`);
  console.log(`\x1b[36m👉 Address: http://127.0.0.1:${PORT}\x1b[0m`);
  console.log(`\x1b[36m📂 Base Vault: ${VAULT_BASE}\x1b[0m`);
  console.log(
    `\x1b[36m====================================================\x1b[0m`,
  );
});
