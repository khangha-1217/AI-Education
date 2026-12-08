const { parseProperties } = require("../lib/properties.cjs");

module.exports = function propertiesLoader(source) {
  return `export default ${JSON.stringify(parseProperties(source))};`;
};
