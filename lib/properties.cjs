// UTF-8 properties: one key=value per line; comments start with # or !.
function parseProperties(source) {
  const messages = Object.create(null);
  for (const [index, line] of source.replace(/^\uFEFF/, "").split(/\r?\n/).entries()) {
    if (!line.trim() || /^\s*[#!]/.test(line)) continue;
    const separator = line.indexOf("=");
    const key = line.slice(0, separator).trim();
    if (separator < 1 || !/^[a-zA-Z][\w.-]*$/.test(key)) {
      throw new Error(`Invalid properties entry on line ${index + 1}`);
    }
    if (Object.hasOwn(messages, key)) throw new Error(`Duplicate message key: ${key}`);
    messages[key] = line.slice(separator + 1).replace(/\\(n|r|t|\\)/g, (_, escaped) =>
      ({ n: "\n", r: "\r", t: "\t", "\\": "\\" })[escaped]);
  }
  return messages;
}

module.exports = { parseProperties };
