function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function parseInline(text) {
  let html = escapeHtml(text);
  html = html.replace(
    /\{\{red:([\s\S]+?)\}\}/g,
    '<span class="article-text-red">$1</span>'
  );
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");
  html = html.replace(
    /!\[([^\]]*)\]\(([^)]+)\)/g,
    '<img class="article-image" alt="$1" src="$2" />'
  );
  html = html.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    '<a class="article-link" href="$2">$1</a>'
  );
  return html;
}

function mdToHtml(markdown) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let paragraphBuffer = [];
  let listBuffer = [];
  let listType = null;

  function flushParagraph() {
    if (!paragraphBuffer.length) return;
    const content = paragraphBuffer.join("<br />");
    out.push(`<p class="article-paragraph">${parseInline(content)}</p>`);
    paragraphBuffer = [];
  }

  function flushList() {
    if (!listBuffer.length) return;
    const tag = listType === "ol" ? "ol" : "ul";
    out.push(`<${tag} class="article-list">`);
    for (const item of listBuffer) {
      if (!item.details.length) {
        out.push(`<li class="article-list-item">${parseInline(item.title)}</li>`);
        continue;
      }

      const details = parseInline(item.details.join("<br />"));
      out.push('<li class="article-list-item">');
      out.push(`<span class="article-list-title">${parseInline(item.title)}</span>`);
      out.push(`<p class="article-list-description">${details}</p>`);
      out.push("</li>");
    }
    out.push(`</${tag}>`);
    listBuffer = [];
    listType = null;
  }

  for (const raw of lines) {
    const line = raw.trim();

    if (!line) {
      flushParagraph();
      continue;
    }

    const h = line.match(/^(#{1,6})\s+(.+)$/);
    if (h) {
      flushParagraph();
      flushList();
      const level = h[1].length;
      const text = parseInline(h[2]);
      if (level === 1) out.push(`<h1 class="article-title">${text}</h1>`);
      else out.push(`<h${level} class="article-heading">${text}</h${level}>`);
      continue;
    }

    const ol = line.match(/^\d+\.\s+(.+)$/);
    if (ol) {
      flushParagraph();
      if (listType && listType !== "ol") flushList();
      listType = "ol";
      listBuffer.push({ title: ol[1], details: [] });
      continue;
    }

    const ul = line.match(/^[-*]\s+(.+)$/);
    if (ul) {
      flushParagraph();
      if (listType && listType !== "ul") flushList();
      listType = "ul";
      listBuffer.push({ title: ul[1], details: [] });
      continue;
    }

    if (listType && listBuffer.length && /^\s{2,}\S+/.test(raw)) {
      listBuffer[listBuffer.length - 1].details.push(line);
      continue;
    }

    // Leaving a list context: close the list before handling normal paragraph text.
    if (listType && listBuffer.length) {
      flushList();
    }

    if (/^!\[([^\]]*)\]\(([^)]+)\)$/.test(line)) {
      flushParagraph();
      flushList();
      out.push(`<figure class="article-figure">${parseInline(line)}</figure>`);
      continue;
    }

    paragraphBuffer.push(line);
  }

  flushParagraph();
  flushList();
  return out.join("\n");
}

module.exports = {
  mdToHtml,
};
