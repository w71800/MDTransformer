function renderPage(title, bodyHtml) {
  return `<!doctype html>
<html lang="zh-Hant">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <link rel="stylesheet" href="/styles/article.css" />
  </head>
  <body class="page-body">
    <main class="article-container">
      ${bodyHtml}
    </main>
    <script>
      (function () {
        var es = new EventSource("/__livereload");
        es.onmessage = function () {
          window.location.reload();
        };
      })();
    </script>
  </body>
</html>`;
}

const CLASS_STYLE_MAP = {
  "page-body":
    'margin:0;background:#f7f8fb;color:#1f2937;font-family:"Microsoft JhengHei","PingFang TC",sans-serif;',
  "article-container":
    "max-width:760px;margin:32px auto;background:#fff;border-radius:12px;padding:28px 24px;box-shadow:0 8px 24px rgba(0,0,0,0.06);",
  "article-title": "margin:0 0 20px;line-height:1.6;font-size:32px;color:rgb(42, 75, 113);",
  "article-heading":
    "margin:28px 0 10px;line-height:1.6;font-size:24px;color:rgb(42, 75, 113);",
  "article-paragraph": "margin:0 0 14px;line-height:2;font-size:19px;",
  "article-figure": "margin:18px 0 22px;",
  "article-image": "display:block;width:100%;height:auto;border-radius:8px;",
  "article-list": "margin:8px 0 16px 24px;padding:0;",
  "article-list-item": "line-height:2;font-size:19px;margin-bottom:6px;",
  "article-list-title": "display:inline;",
  "article-list-description": "margin:0;",
  "article-link": "color:#0369a1;text-decoration:none;",
  "article-text-red": "color:#ff0000;",
};

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function mergeStyles(baseStyle, extraStyle) {
  if (!baseStyle) return extraStyle;
  if (!extraStyle) return baseStyle;
  return `${baseStyle}${extraStyle}`;
}

function inlineClassStyles(html) {
  return html.replace(/<([a-zA-Z0-9-]+)\s+([^>]*?)>/g, (full, tag, attrs) => {
    const classMatch = attrs.match(/\bclass\s*=\s*"([^"]*)"/i);
    if (!classMatch) return full;

    const classNames = classMatch[1].split(/\s+/).filter(Boolean);
    const inlineStyle = classNames.map((name) => CLASS_STYLE_MAP[name] || "").join("");
    const styleMatch = attrs.match(/\bstyle\s*=\s*"([^"]*)"/i);
    const mergedStyle = mergeStyles(styleMatch ? styleMatch[1] : "", inlineStyle);

    let nextAttrs = attrs.replace(/\s*\bclass\s*=\s*"[^"]*"/i, "");
    if (styleMatch) {
      nextAttrs = nextAttrs.replace(
        /\bstyle\s*=\s*"[^"]*"/i,
        `style="${escapeHtml(mergedStyle)}"`
      );
    } else if (mergedStyle) {
      nextAttrs = `${nextAttrs} style="${escapeHtml(mergedStyle)}"`;
    }

    nextAttrs = nextAttrs.trim();
    return `<${tag}${nextAttrs ? ` ${nextAttrs}` : ""}>`;
  });
}

function minifyToOneLine(html) {
  return html.replace(/>\s+</g, "><").replace(/\s+/g, " ").trim();
}

function renderStaticPage(title, bodyHtml) {
  const template = `<main class="article-container">${bodyHtml}</main>`;
  return minifyToOneLine(inlineClassStyles(template));
}

module.exports = {
  renderPage,
  renderStaticPage,
};
