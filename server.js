/**
 * Free LLM Gateway — 免费 AI API 统一网关 (Railway/Node.js Edition)
 * ==================================================
 * 标准 Node.js + Express 服务器，可部署到 Railway / Render / Zeabur 等任何平台
 */

const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

// ─── 配置 ───
const CONFIG = {
  KEY_SOURCE_URL:
    "https://raw.githubusercontent.com/alistaitsacle/free-llm-api-keys/main/README.md",
  BACKEND_BASE: "https://aiapiv2.pekpik.com/v1",
  CACHE_TTL: 3600, // 1 小时
  MAX_RETRIES: 3,
};

// ─── 内存缓存 ───
let cachedPool = null;
let cachedPoolTimestamp = 0;

// ─── 中间件 ───
app.use(express.json({ limit: "1mb" }));

// CORS
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, x-api-key"
  );
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  next();
});

// ─── 工具函数 ───
function verifyAuth(req) {
  const authHeader = req.headers.authorization || "";
  const bearer = authHeader.replace(/^Bearer\s+/i, "");
  const xApiKey = req.headers["x-api-key"] || "";
  const masterKey = process.env.MASTER_KEY || "sk-free-llm-gateway";
  return bearer === masterKey || xApiKey === masterKey;
}

// ─── Key 池管理 ───
function extractKeysFromReadme(content) {
  const keys = [];
  const sections = content.split(/^###\s+/m);

  for (let s = 1; s < sections.length; s++) {
    const section = sections[s];
    const titleLine = section.split("\n")[0].toLowerCase();

    let model = "smart-chat";
    const modelMap = [
      ["claude opus 4.7", "claude-opus-4-7"],
      ["gemini", "gemini-2.5-flash"],
      ["multi-model", "smart-chat"],
      ["kimi", "kimi-k2.5"],
      ["deepseek-v4-flash", "deepseek-v4-flash"],
      ["deepseek-v4-pro", "deepseek-v4-pro"],
      ["openrouter", "openrouter/owl-alpha"],
      ["nvidia", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free"],
      ["poolside/laguna-m", "poolside/laguna-m.1:free"],
      ["poolside/laguna-xs", "poolside/laguna-xs.2:free"],
      ["qwen3.6-flash", "qwen/qwen3.6-flash"],
      ["qwen3.6-max", "qwen/qwen3.6-max-preview"],
      ["qwen3.6-35b", "qwen/qwen3.6-35b-a3b"],
      ["qwen3.6-27b", "qwen/qwen3.6-27b"],
      ["qwen3.5-plus", "qwen/qwen3.5-plus-20260420"],
      ["image / audio / embedding", "text-embedding-3-small"],
      ["embedding", "text-embedding-3-small"],
      ["baidu", "baidu/cobuddy:free"],
      ["google/gemini", "google/gemini-3.1-flash-lite"],
      ["ibm", "ibm-granite/granite-4.1-8b"],
      ["inclusionai/ring", "inclusionai/ring-2.6-1t"],
      ["mistralai", "mistralai/mistral-medium-3-5"],
      ["openai/gpt-chat", "openai/gpt-chat-latest"],
      ["perceptron", "perceptron/perceptron-mk1"],
      ["x-ai/grok", "x-ai/grok-4.3"],
      ["deepseek/deepseek-v4-flash", "deepseek/deepseek-v4-flash"],
      ["deepseek/deepseek-v4-pro", "deepseek/deepseek-v4-pro"],
      ["inclusionai/ling", "inclusionai/ling-2.6-1t:free"],
      ["openai/gpt-5.5-pro", "openai/gpt-5.5-pro"],
      ["openai/gpt-5.5", "openai/gpt-5.5"],
    ];

    for (const [keyword, modelId] of modelMap) {
      if (titleLine.includes(keyword)) {
        model = modelId;
        break;
      }
    }

    const tableModelMatch = section.match(
      /\|\s*`?([a-zA-Z0-9_/:.\-]+)`?\s*\|\s*[🆕✅❌⚠️]/
    );
    if (tableModelMatch) {
      model = tableModelMatch[1];
    }

    const keyPattern = /`((?:sk-)[a-zA-Z0-9_-]{20,})`/g;
    let match;
    while ((match = keyPattern.exec(section)) !== null) {
      keys.push({ key: match[1], model, fails: 0, lastUsed: 0 });
    }
  }

  return keys;
}

async function getKeyPool(forceRefresh) {
  const now = Date.now();
  const age = (now - cachedPoolTimestamp) / 1000;

  if (!forceRefresh && cachedPool && cachedPool.length > 0 && age < CONFIG.CACHE_TTL) {
    return cachedPool;
  }

  try {
    const resp = await fetch(CONFIG.KEY_SOURCE_URL, {
      headers: { "User-Agent": "free-llm-gateway/1.0" },
    });
    if (resp.ok) {
      const content = await resp.text();
      const keys = extractKeysFromReadme(content);

      if (keys.length > 0) {
        // 合并旧缓存的失败计数
        if (cachedPool && cachedPool.length > 0) {
          const oldMap = new Map(cachedPool.map((k) => [k.key, k]));
          for (const k of keys) {
            const old = oldMap.get(k.key);
            if (old) {
              k.fails = old.fails;
              k.lastUsed = old.lastUsed;
            }
          }
        }
        cachedPool = keys;
        cachedPoolTimestamp = now;
        console.log(`[KeyPool] Refreshed: ${keys.length} keys loaded`);
        return keys;
      }
    }
  } catch (e) {
    console.error("[KeyPool] Failed to fetch from GitHub:", e.message);
  }

  if (cachedPool && cachedPool.length > 0) return cachedPool;
  return [];
}

function selectKey(pool, model) {
  let candidates = pool.filter((k) => k.model === model && k.fails < 3);

  if (candidates.length === 0) {
    const modelBase = model.split("/").pop().split(":")[0].toLowerCase();
    candidates = pool
      .filter((k) => {
        const keyBase = k.model.split("/").pop().split(":")[0].toLowerCase();
        return keyBase.includes(modelBase) || modelBase.includes(keyBase);
      })
      .filter((k) => k.fails < 3);
  }

  if (candidates.length === 0) {
    candidates = pool.filter((k) => k.model === "smart-chat" && k.fails < 3);
  }

  if (candidates.length === 0) {
    candidates = pool.filter((k) => k.fails < 3);
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => a.lastUsed - b.lastUsed);
  return candidates[0];
}

function markKeyFailed(pool, failedKey) {
  for (const k of pool) {
    if (k.key === failedKey) {
      k.fails++;
      break;
    }
  }
}

function markKeyUsed(pool, usedKey) {
  for (const k of pool) {
    if (k.key === usedKey) {
      k.lastUsed = Date.now();
      break;
    }
  }
}

// ─── 路由 ───

// 健康检查
app.get(["/", "/health"], async (req, res) => {
  const pool = await getKeyPool();
  const models = [...new Set(pool.map((k) => k.model))];
  res.json({
    status: "ok",
    version: "free-llm-gateway v1.0 (railway)",
    total_keys: pool.length,
    available_models: models,
    backend: CONFIG.BACKEND_BASE,
    key_source: "alistaitsacle/free-llm-api-keys",
    cache_ttl: CONFIG.CACHE_TTL + "s",
  });
});

// 强制刷新 Key 池
app.post("/v1/refresh", async (req, res) => {
  if (!verifyAuth(req)) return res.status(401).json({ error: "Unauthorized" });
  const pool = await getKeyPool(true);
  res.json({ message: "Key pool refreshed", total_keys: pool.length });
});

// 模型列表
app.get("/v1/models", async (req, res) => {
  if (!verifyAuth(req)) {
    return res.status(401).json({ error: { message: "Unauthorized" } });
  }
  const pool = await getKeyPool();
  const models = [...new Set(pool.map((k) => k.model))];
  const now = Math.floor(Date.now() / 1000);
  res.json({
    object: "list",
    data: models.map((m) => ({
      id: m,
      object: "model",
      created: now,
      owned_by: "free-llm-gateway",
    })),
  });
});

// Chat Completions（核心）
app.post("/v1/chat/completions", async (req, res) => {
  if (!verifyAuth(req)) {
    return res.status(401).json({ error: { message: "Unauthorized" } });
  }

  const body = req.body;
  if (!body || !body.messages) {
    return res.status(400).json({ error: { message: "Invalid request body" } });
  }

  const model = body.model || "smart-chat";
  const pool = await getKeyPool();

  if (pool.length === 0) {
    return res.status(503).json({
      error: { message: "No API keys available. Try /v1/refresh to reload." },
    });
  }

  let lastError = null;
  for (let attempt = 0; attempt < CONFIG.MAX_RETRIES; attempt++) {
    const keyInfo = selectKey(pool, model);
    if (!keyInfo) {
      const available = [...new Set(pool.map((k) => k.model))];
      return res.status(503).json({
        error: {
          message: `No available key for model "${model}". Available: ${available.join(", ")}`,
        },
      });
    }

    const forwardBody = { ...body, model: keyInfo.model };

    try {
      const resp = await fetch(`${CONFIG.BACKEND_BASE}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${keyInfo.key}`,
          "User-Agent": "free-llm-gateway/1.0",
        },
        body: JSON.stringify(forwardBody),
      });

      if (resp.ok) {
        markKeyUsed(pool, keyInfo.key);

        if (body.stream) {
          // SSE 流式透传
          res.setHeader("Content-Type", "text/event-stream");
          res.setHeader("Cache-Control", "no-cache");
          res.setHeader("Connection", "keep-alive");
          res.setHeader("X-Model-Used", keyInfo.model);
          res.status(200);

          const reader = resp.body.getReader();
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              res.write(value);
            }
          } finally {
            reader.releaseLock();
            res.end();
          }
          return;
        }

        // 非流式透传
        const respBody = await resp.text();
        res.setHeader("Content-Type", "application/json");
        res.setHeader("X-Model-Used", keyInfo.model);
        res.status(200).send(respBody);
        return;
      }

      const status = resp.status;
      lastError = await resp.text();

      if (status === 429 || status === 503 || status === 402) {
        markKeyFailed(pool, keyInfo.key);
        console.log(
          `[Retry] Key failed (${status}): ${keyInfo.key.substring(0, 15)}... model=${keyInfo.model}`
        );
        continue;
      }

      return res.status(status).json({
        error: { message: lastError, status },
        meta: { model_used: keyInfo.model, attempt: attempt + 1 },
      });
    } catch (e) {
      lastError = e.message;
      markKeyFailed(pool, keyInfo.key);
      continue;
    }
  }

  res.status(502).json({
    error: {
      message: `All ${CONFIG.MAX_RETRIES} retries failed for model "${model}"`,
      last_error: lastError,
    },
  });
});

// 404
app.use((req, res) => {
  res.status(404).json({ error: { message: `Not found: ${req.method} ${req.path}` } });
});

// ─── 启动 ───
app.listen(PORT, () => {
  console.log(`[Free LLM Gateway] Listening on port ${PORT}`);
  console.log(`[Config] Backend: ${CONFIG.BACKEND_BASE}`);
  console.log(`[Config] Key source: ${CONFIG.KEY_SOURCE_URL}`);
  console.log(`[Config] Cache TTL: ${CONFIG.CACHE_TTL}s`);
});
