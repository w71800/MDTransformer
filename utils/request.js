function getRequestBody(req, maxSize = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let size = 0;

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxSize) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      raw += chunk.toString("utf8");
    });

    req.on("end", () => resolve(raw));
    req.on("error", (err) => reject(err));
  });
}

module.exports = {
  getRequestBody,
};
