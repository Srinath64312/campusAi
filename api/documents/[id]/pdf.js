const fs = require("fs");
const path = require("path");

module.exports = (req, res) => {
  const candidates = [
    path.join(process.cwd(), "frontend", "public", "klh_document.pdf"),
    path.join(process.cwd(), "Problem 1 KLH_Document.pdf"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", 'inline; filename="KLH_Document.pdf"');
      return res.status(200).send(fs.readFileSync(p));
    }
  }
  return res.redirect(302, "/klh_document.pdf");
};
