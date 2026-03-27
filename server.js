const http = require("http");
const fs = require("fs");
const path = require("path");
const { mdToHtml } = require("./parser");
const { renderPage, renderStaticPage } = require("./renderer");
const { getRequestBody } = require("./utils/request");
const { getNextArticleId, getArticlePath } = require("./utils/article");
const { validateMarkdownSecurity } = require("./utils/markdown-security");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const ARTICLES_DIR = path.join(ROOT, "articles");
const STYLES_DIR = path.join(ROOT, "styles");
const PAGES_DIR = path.join(ROOT, "pages");
const ASSETS_DIR = path.join(ROOT, "assets");
const UTILS_DIR = path.join(ROOT, "utils");
const OUTPUTS_DIR = path.join(ROOT, "outputs");
const livereloadClients = new Set();
const MAX_MARKDOWN_CHARS = 100_000;

function isJsonRequest(req) {
  const contentType = req.headers["content-type"] || "";
  return /^application\/json\b/i.test(contentType);
}

function hasTrustedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;

  try {
    const parsed = new URL(origin);
    const host = req.headers.host || "";
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.host === host;
  } catch {
    return false;
  }
}

function serveFile(res, filePath, type) {
  fs.readFile(filePath, "utf8", (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    res.writeHead(200, { "Content-Type": `${type}; charset=utf-8` });
    res.end(data);
  });
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".gif") return "image/gif";
  if (ext === ".webp") return "image/webp";
  if (ext === ".svg") return "image/svg+xml";
  if (ext === ".avif") return "image/avif";
  return "application/octet-stream";
}

function serveBinaryFile(res, filePath, type) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    res.writeHead(200, { "Content-Type": type });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = req.url || "/";
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "same-origin");

  if (url === "/__livereload") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    });
    res.write("retry: 1000\n\n");
    livereloadClients.add(res);

    req.on("close", () => {
      livereloadClients.delete(res);
    });
    return;
  }

  if (url === "/styles/article.css") {
    return serveFile(res, path.join(STYLES_DIR, "article.css"), "text/css");
  }

  if (url === "/styles/editor.css") {
    return serveFile(res, path.join(STYLES_DIR, "editor.css"), "text/css");
  }

  if (req.method === "GET" && (url === "/new" || url === "/editor")) {
    return serveFile(res, path.join(PAGES_DIR, "new.html"), "text/html");
  }

  if (req.method === "GET" && url.startsWith("/assets/")) {
    let decodedPath;
    try {
      decodedPath = decodeURIComponent(url);
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Bad Request");
      return;
    }

    const relativePath = decodedPath.replace(/^\/assets\//, "");
    const assetPath = path.resolve(ASSETS_DIR, relativePath);
    if (!assetPath.startsWith(ASSETS_DIR + path.sep)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }
    return serveBinaryFile(res, assetPath, getMimeType(assetPath));
  }

  if (req.method === "GET" && url.startsWith("/utils/")) {
    let decodedPath;
    try {
      decodedPath = decodeURIComponent(url);
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Bad Request");
      return;
    }

    const relativePath = decodedPath.replace(/^\/utils\//, "");
    const utilPath = path.resolve(UTILS_DIR, relativePath);
    if (!utilPath.startsWith(UTILS_DIR + path.sep)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    return serveFile(res, utilPath, "text/javascript");
  }

  if (req.method === "POST" && url === "/api/articles") {
    if (!isJsonRequest(req)) {
      res.writeHead(415, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Content-Type 必須為 application/json" }));
      return;
    }

    if (!hasTrustedOrigin(req)) {
      res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "不受信任的請求來源" }));
      return;
    }

    return getRequestBody(req)
      .then((raw) => {
        let data;
        try {
          data = JSON.parse(raw || "{}");
        } catch {
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ error: "JSON 格式錯誤" }));
          return;
        }

        const markdown = typeof data.markdown === "string" ? data.markdown.trim() : "";
        if (!markdown) {
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ error: "markdown 內容不可為空" }));
          return;
        }

        if (markdown.length > MAX_MARKDOWN_CHARS) {
          res.writeHead(413, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ error: "markdown 內容過長，請縮短後再試" }));
          return;
        }

        const securityErrors = validateMarkdownSecurity(markdown);
        if (securityErrors.length) {
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          res.end(
            JSON.stringify({
              error: "markdown 內容包含不安全格式",
              details: securityErrors,
            })
          );
          return;
        }

        getNextArticleId(ARTICLES_DIR, (idErr, nextId) => {
          if (idErr) {
            res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ error: "讀取文章目錄失敗" }));
            return;
          }

          const outputPath = getArticlePath(ARTICLES_DIR, nextId);
          fs.writeFile(outputPath, markdown + "\n", "utf8", (writeErr) => {
            if (writeErr) {
              res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
              res.end(JSON.stringify({ error: "寫入文章失敗" }));
              return;
            }

            const articleHtml = mdToHtml(markdown);
            const titleLine = markdown.split(/\r?\n/).find((line) => line.startsWith("# "));
            const title = titleLine ? titleLine.slice(2).trim() : `Article ${nextId}`;
            const staticHtml = renderStaticPage(title, articleHtml);
            const staticOutputPath = path.join(OUTPUTS_DIR, `${nextId}.html`);

            fs.mkdir(OUTPUTS_DIR, { recursive: true }, (mkdirErr) => {
              if (mkdirErr) {
                res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
                res.end(JSON.stringify({ error: "建立輸出目錄失敗" }));
                return;
              }

              fs.writeFile(staticOutputPath, staticHtml, "utf8", (htmlWriteErr) => {
                if (htmlWriteErr) {
                  res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
                  res.end(JSON.stringify({ error: "寫入靜態 HTML 失敗" }));
                  return;
                }

                notifyLivereload();
                res.writeHead(201, { "Content-Type": "application/json; charset=utf-8" });
                res.end(
                  JSON.stringify({
                    id: nextId,
                    path: `/${nextId}`,
                    output: `/outputs/${nextId}.html`,
                  })
                );
              });
            });
          });
        });
      })
      .catch((err) => {
        const status = err && err.message === "Payload too large" ? 413 : 500;
        res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
        res.end(
          JSON.stringify({
            error: status === 413 ? "內容過大，請縮短後再試" : "伺服器錯誤",
          })
        );
      });
  }

  const articleMatch = url.match(/^\/(\d+)\/?$/);
  if (articleMatch) {
    const id = articleMatch[1];
    const mdPath = getArticlePath(ARTICLES_DIR, id);
    return fs.readFile(mdPath, "utf8", (err, md) => {
      if (err) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Article not found");
        return;
      }

      const html = mdToHtml(md);
      const titleLine = md.split(/\r?\n/).find((line) => line.startsWith("# "));
      const title = titleLine ? titleLine.slice(2).trim() : `Article ${id}`;

      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(renderPage(title, html));
    });
  }

  if (url === "/" || url === "/index") {
    const body = `
      <h1 class="article-title">MD 靜態文章實驗</h1>
      <p class="article-paragraph">請前往 <a class="article-link" href="/1">/1</a> 查看文章。</p>
      <p class="article-paragraph">快速上稿請前往 <a class="article-link" href="/new">/new</a>。</p>
    `;
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(renderPage("MD 靜態文章實驗", body));
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
});

server.listen(PORT, () => {
  console.log(`Server running: http://localhost:${PORT}`);
});

function notifyLivereload() {
  for (const client of livereloadClients) {
    client.write(`data: reload\n\n`);
  }
}

// Watch markdown and stylesheet updates to trigger browser auto refresh.
for (const watchPath of [ARTICLES_DIR, STYLES_DIR, PAGES_DIR, UTILS_DIR]) {
  fs.watch(watchPath, { recursive: true }, () => {
    notifyLivereload();
  });
}
