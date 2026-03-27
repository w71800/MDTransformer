(function (global) {
  function validateMarkdown(markdown) {
    var errors = [];
    var lines = markdown.replace(/\r\n/g, "\n").split("\n");

    function addError(lineNo, reason, snippet) {
      var text = (snippet || "").trim();
      var preview = text ? '：「' + text + '」' : "";
      errors.push("第 " + lineNo + " 行 - " + reason + preview);
    }

    var inCodeFence = false;

    for (var i = 0; i < lines.length; i += 1) {
      var raw = lines[i];
      var lineNo = i + 1;
      var trimmed = raw.trim();

      if (/^```/.test(trimmed)) {
        addError(lineNo, "目前不支援程式碼區塊語法（```）", raw);
        inCodeFence = !inCodeFence;
        continue;
      }

      if (inCodeFence) {
        continue;
      }

      var headingPrefix = trimmed.match(/^(#{1,6})(?!#)/);
      if (headingPrefix) {
        var hashCount = headingPrefix[1].length;
        var afterHashes = trimmed.slice(hashCount);
        if (hashCount > 2) {
          addError(lineNo, "標題只支援 # 與 ##", raw);
        } else if (!afterHashes.startsWith(" ")) {
          addError(lineNo, "標題 # 後面需要空白", raw);
        } else if (!/^\s+\S/.test(afterHashes)) {
          addError(lineNo, "標題格式不完整，請在 # 後輸入標題文字", raw);
        }
      }

      if (/^\d+\.\S/.test(trimmed)) {
        addError(lineNo, "有序清單編號後面需要空白", raw);
      }

      if (/^[-*]\S/.test(trimmed)) {
        addError(lineNo, "無序清單符號後面需要空白", raw);
      }

      if (/^>/.test(trimmed)) {
        addError(lineNo, "目前不支援引用區塊（>）", raw);
      }

      if (/\|/.test(trimmed) && /\|/.test(trimmed.replace(/^\|/, ""))) {
        addError(lineNo, "可能是表格語法，目前不支援 table", raw);
      }
    }

    if (inCodeFence) {
      addError(lines.length, "程式碼區塊未正確關閉（缺少結尾 ```）", "");
    }

    var redOpenCount = (markdown.match(/\{\{red:/g) || []).length;
    var redCloseCount = (markdown.match(/\}\}/g) || []).length;
    if (redOpenCount !== redCloseCount) {
      errors.push(
        "{{red:...}} 標記未成對（找到 " +
          redOpenCount +
          " 個開頭、" +
          redCloseCount +
          " 個結尾）"
      );
    }

    return errors;
  }

  global.validateMarkdown = validateMarkdown;
})(window);
