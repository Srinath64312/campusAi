const chatHandler = require("./chat");
const documentsHandler = require("./documents");
const loadSampleHandler = require("./documents/load-sample");
const pdfHandler = require("./documents/[id]/pdf");
const conversationsHandler = require("./conversations");
const conversationDetailHandler = require("./conversations/[id]");

function wrapRes(res) {
  if (typeof res.status === "function" && typeof res.json === "function") {
    return res;
  }
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    if (!res.headersSent) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
    }
    res.end(JSON.stringify(data));
    return res;
  };
  res.send = (body) => {
    res.end(body);
    return res;
  };
  res.redirect = (code, location) => {
    res.statusCode = code;
    res.setHeader("Location", location);
    res.end();
    return res;
  };
  return res;
}

function readRawBody(req) {
  return new Promise((resolve) => {
    if (req.body !== undefined) return resolve(req.body);
    if (req.method === "GET" || req.method === "HEAD") return resolve(undefined);
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve(data);
      }
    });
    req.on("error", () => resolve({}));
  });
}

module.exports = async (req, res) => {
  const wRes = wrapRes(res);
  req.body = await readRawBody(req);
  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath.endsWith("/chat")) {
    return chatHandler(req, wRes);
  }
  if (urlPath.endsWith("/documents/load-sample")) {
    return loadSampleHandler(req, wRes);
  }
  if (urlPath.match(/\/documents\/[^/]+\/pdf$/)) {
    return pdfHandler(req, wRes);
  }
  if (urlPath.endsWith("/documents")) {
    return documentsHandler(req, wRes);
  }
  if (urlPath.endsWith("/conversations")) {
    return conversationsHandler(req, wRes);
  }
  if (urlPath.match(/\/conversations\/[^/]+$/)) {
    req.query = { ...(req.query || {}), id: urlPath.split("/").pop() };
    return conversationDetailHandler(req, wRes);
  }

  return wRes.status(404).json({ detail: `Route not found: ${urlPath}` });
};
