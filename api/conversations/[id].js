module.exports = (req, res) => {
  const { id } = req.query;
  if (req.method === "DELETE") {
    return res.status(200).json({ deleted: true });
  }
  const now = new Date().toISOString();
  return res.status(200).json({
    id: String(id || "default"),
    title: "KLH Academic Rules Chat",
    created_at: now,
    updated_at: now,
    messages: [],
  });
};
