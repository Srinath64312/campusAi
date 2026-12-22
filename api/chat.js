const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const STOPWORDS = new Set([
  "what", "is", "the", "are", "for", "and", "in", "of", "to", "a", "an",
  "can", "i", "my", "how", "does", "it", "when", "who", "from", "which",
  "on", "do", "will", "get", "because", "needed", "write", "there",
  "under", "between", "difference", "happens", "if",
]);

const SYSTEM_PROMPT = `You are the KLH Academic Rules Assistant for Koneru Lakshmaiah Education Foundation (KLEF), Y25 B.Tech. AI & DS regulations.

STRICT RULES:
1. Answer ONLY using the provided context passages from KLH_Document.pdf. Do NOT use outside knowledge or guess.
2. Answer EVERY part of the user's question completely, including exact numbers, percentages, credit counts, fines, and Markdown table values (e.g., pass percentages, grade points, CGPA ranges).
3. Always cite the exact Section Name and Page Number(s) for every fact using the format: (Section: <section_name>, Page: <page_number>). Never omit the Page number.
4. If the provided context does NOT contain enough information to answer the question, reply:
   "This information is not available in KLH_Document.pdf."`;

let cachedChunks = null;
function loadChunks() {
  if (cachedChunks) return cachedChunks;
  const candidates = [
    path.join(__dirname, "_data", "chunks.json"),
    path.join(process.cwd(), "_data", "chunks.json"),
    path.join(process.cwd(), "api", "_data", "chunks.json"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      cachedChunks = JSON.parse(fs.readFileSync(p, "utf-8"));
      return cachedChunks;
    }
  }
  throw new Error("chunks.json not found");
}

function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
    (t) => !STOPWORDS.has(t) && t.length > 1
  );
}

function keywordOverlap(terms, targetLower) {
  if (!terms.length) return 0;
  let hits = 0;
  for (const t of terms) {
    if (targetLower.includes(t)) hits += 1;
  }
  return hits / terms.length;
}

function retrieve(query, k = 5, docIds = null, customChunks = []) {
  const baseChunks = loadChunks().map((c) => ({
    ...c,
    doc_id: c.doc_id || "klh-y25",
    doc_name: c.doc_name || "KLH_Document.pdf",
  }));
  const allChunks = [...baseChunks, ...(Array.isArray(customChunks) ? customChunks : [])];
  const filtered =
    Array.isArray(docIds) && docIds.length
      ? allChunks.filter((c) => docIds.includes(c.doc_id))
      : allChunks;

  const normQ = query
    .toLowerCase()
    .replace(/unauthorised/g, "unauthorized")
    .replace(/regular semester/g, "credit load per semester");
  const qTerms = [...new Set(tokenize(normQ))];

  const scored = filtered.map((chunk) => {
    const textLower = chunk.text.toLowerCase();
    const secLower = (chunk.metadata.section_name || "").toLowerCase();
    const lex = keywordOverlap(qTerms, textLower);
    const sec = keywordOverlap(qTerms, secLower);
    const tableBoost = chunk.metadata.content_type === "table" && lex > 0.2 ? 0.05 : 0;
    const score = 0.75 * lex + 0.25 * sec + tableBoost;
    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const selected = [];
  const pageCounts = new Map();
  for (const item of scored) {
    const pg = Number(item.chunk.metadata.pdf_page || item.chunk.metadata.page_number || 0);
    const cnt = pageCounts.get(pg) || 0;
    if (cnt >= 2) continue;
    selected.push(item);
    pageCounts.set(pg, cnt + 1);
    if (selected.length >= k) break;
  }
  return selected;
}

async function callCloudLlm(messages) {
  const providers = [];
  if (process.env.GROQ_API_KEY) {
    providers.push({
      name: "Groq (gpt-oss-120b)",
      url: "https://api.groq.com/openai/v1/chat/completions",
      key: process.env.GROQ_API_KEY,
      model: "openai/gpt-oss-120b",
    });
    providers.push({
      name: "Groq (gpt-oss-20b)",
      url: "https://api.groq.com/openai/v1/chat/completions",
      key: process.env.GROQ_API_KEY,
      model: "openai/gpt-oss-20b",
    });
  }
  if (process.env.OPENROUTER_API_KEY) {
    providers.push({
      name: "OpenRouter",
      url: "https://openrouter.ai/api/v1/chat/completions",
      key: process.env.OPENROUTER_API_KEY,
      model: "google/gemma-4-31b-it:free",
    });
  }

  if (!providers.length) {
    throw new Error("GROQ_API_KEY is not configured in Vercel Environment Variables.");
  }

  const errors = [];
  for (const p of providers) {
    try {
      const resp = await fetch(p.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${p.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: p.model,
          temperature: 0,
          max_tokens: 1500,
          messages,
        }),
      });
      if (!resp.ok) {
        errors.push(`${p.name}: HTTP ${resp.status}`);
        continue;
      }
      const data = await resp.json();
      const content = data?.choices?.[0]?.message?.content?.trim();
      if (content) return content;
      errors.push(`${p.name}: empty content`);
    } catch (err) {
      errors.push(`${p.name}: ${err.message}`);
    }
  }
  throw new Error(`All LLM providers failed: ${errors.join("; ")}`);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ detail: "Method not allowed" });
  }
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const query = String(body.query || "").trim();
    if (!query) {
      return res.status(400).json({ detail: "Query is required" });
    }

    const conversationId = body.conversation_id || crypto.randomUUID();
    const retrieved = retrieve(query, 5, body.doc_ids || null, body.custom_chunks || []);
    const contextText = retrieved
      .map((item, idx) => {
        const m = item.chunk.metadata;
        return `--- Passage ${idx + 1} (Document: ${item.chunk.doc_name || "KLH_Document.pdf"} | Section: ${m.section_name} | Page: ${m.page_number} | Type: ${m.content_type}) ---\n${item.chunk.text}`;
      })
      .join("\n\n");

    const answer = await callCloudLlm([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `Context:\n${contextText}\n\nQuestion: ${query}` },
    ]);

    const now = new Date().toISOString();
    const citations = retrieved.map((item, idx) => ({
      index: idx + 1,
      chunk_id: item.chunk.id,
      doc_id: item.chunk.doc_id || "klh-y25",
      doc_name: item.chunk.doc_name || "KLH_Document.pdf",
      page_number: Number(item.chunk.metadata.pdf_page || item.chunk.metadata.page_number || 1),
      excerpt: item.chunk.text.slice(0, 320),
      score: Number(item.score.toFixed(4)),
    }));

    return res.status(200).json({
      conversation_id: conversationId,
      user_message: {
        id: crypto.randomUUID(),
        conversation_id: conversationId,
        role: "user",
        content: query,
        citations: [],
        created_at: now,
      },
      assistant_message: {
        id: crypto.randomUUID(),
        conversation_id: conversationId,
        role: "assistant",
        content: answer,
        citations,
        created_at: now,
      },
    });
  } catch (err) {
    return res.status(500).json({ detail: err.message || "Internal server error" });
  }
};
