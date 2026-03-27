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

module.exports = {
  renderPage,
};
