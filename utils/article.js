const fs = require("fs");
const path = require("path");

function getNextArticleId(articlesDir, cb) {
  fs.readdir(articlesDir, (err, files) => {
    if (err) {
      cb(err);
      return;
    }
    const ids = files
      .map((name) => name.match(/^(\d+)\.md$/))
      .filter(Boolean)
      .map((m) => Number(m[1]));

    const nextId = ids.length ? Math.max(...ids) + 1 : 1;
    cb(null, nextId);
  });
}

function getArticlePath(articlesDir, id) {
  return path.join(articlesDir, `${id}.md`);
}

module.exports = {
  getNextArticleId,
  getArticlePath,
};
