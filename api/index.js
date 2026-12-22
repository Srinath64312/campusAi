const chatHandler = require("./chat");
const documentsHandler = require("./documents");
const loadSampleHandler = require("./documents/load-sample");
const pdfHandler = require("./documents/[id]/pdf");
const conversationsHandler = require("./conversations");
const conversationDetailHandler = require("./conversations/[id]");

module.exports = async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath.endsWith("/chat")) {
    return chatHandler(req, res);
  }
  if (urlPath.endsWith("/documents/load-sample")) {
    return loadSampleHandler(req, res);
  }
  if (urlPath.match(/\/documents\/[^/]+\/pdf$/)) {
    return pdfHandler(req, res);
  }
  if (urlPath.endsWith("/documents")) {
    return documentsHandler(req, res);
  }
  if (urlPath.endsWith("/conversations")) {
    return conversationsHandler(req, res);
  }
  if (urlPath.match(/\/conversations\/[^/]+$/)) {
    req.query = { ...(req.query || {}), id: urlPath.split("/").pop() };
    return conversationDetailHandler(req, res);
  }

  return res.status(404).json({ detail: `Route not found: ${urlPath}` });
};
