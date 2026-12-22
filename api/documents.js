const DOC_ITEM = {
  id: "klh-y25",
  name: "KLH Y25 B.Tech AI & DS Regulations",
  filename: "Problem 1 KLH_Document.pdf",
  page_count: 28,
  chunk_count: 171,
  created_at: "2026-12-22T00:00:00Z",
};

module.exports = (req, res) => {
  res.status(200).json([DOC_ITEM]);
};
