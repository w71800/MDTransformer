function isUnsafeUrl(url) {
  const normalized = String(url || "").trim();
  if (!normalized) return true;

  // Prevent attribute-breaking and control-character injection.
  if (/["'<>`\\]/.test(normalized)) return true;
  if (/[\u0000-\u001F\u007F]/.test(normalized)) return true;

  // Block dangerous URL schemes.
  if (/^(javascript|data|vbscript|file):/i.test(normalized)) return true;

  return false;
}

function validateMarkdownSecurity(markdown) {
  const errors = [];
  const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
  const linkPattern = /!\[[^\]]*\]\(([^)]+)\)|\[[^\]]+\]\(([^)]+)\)/g;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    linkPattern.lastIndex = 0;
    let match = linkPattern.exec(line);
    while (match) {
      const url = match[1] || match[2] || "";
      if (isUnsafeUrl(url)) {
        errors.push(`第 ${i + 1} 行 - 偵測到不安全的連結或圖片 URL：${url}`);
      }
      match = linkPattern.exec(line);
    }
  }

  return errors;
}

module.exports = {
  validateMarkdownSecurity,
};
