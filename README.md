# Free LLM Gateway — 免费 AI API 统一网关

> 一个轻量级 API 网关，自动从 GitHub 抓取免费 AI API Key，提供统一的 OpenAI 兼容入口。
> 你只需要记住一个 Key，网关自动在后台轮转、切换、重试。

---

## 🟢 当前部署状态：Railway（国内可用）

| 项目 | 值 |
|------|------|
| **生产 URL** | `https://gateway-production-f831.up.railway.app` |
| **API Base** | `https://gateway-production-f831.up.railway.app/v1` |
| **Master Key** | `sk-free-llm-gateway` |
| **平台** | Railway（前 30 天免费试用，之后 $1/月） |
| **区域** | sfo (旧金山) |
| **国内可达** | ✅ 已验证（health / models / chat completions 全部 200 OK） |
| **Key 池** | ~22 个 Key，8+ 个模型 |
| **GitHub 仓库** | `LancerXiao/free-llm-gateway` |

---

## 快速使用

### curl 测试

```bash
# 健康检查（无需认证）
curl https://gateway-production-f831.up.railway.app/health

# 查看可用模型
curl -H "Authorization: Bearer sk-free-llm-gateway" \
  https://gateway-production-f831.up.railway.app/v1/models

# 发送聊天请求
curl -X POST https://gateway-production-f831.up.railway.app/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-free-llm-gateway" \
  -d '{
    "model": "kimi-k2.5",
    "messages": [{"role": "user", "content": "你好"}],
    "max_tokens": 100
  }'
```

### Python 测试

```python
from openai import OpenAI

client = OpenAI(
    api_key="sk-free-llm-gateway",
    base_url="https://gateway-production-f831.up.railway.app/v1"
)

response = client.chat.completions.create(
    model="kimi-k2.5",
    messages=[{"role": "user", "content": "你好"}],
    max_tokens=100
)
print(response.choices[0].message.content)
```

### Cursor 配置

1. `Ctrl+Shift+J` → 打开设置
2. Enable OpenAI API Key → 开启
3. 填写：
   - **OpenAI API Key**: `sk-free-llm-gateway`
   - **Override OpenAI Base URL**: `https://gateway-production-f831.up.railway.app/v1`
4. Add Model → 输入 `kimi-k2.5` 或 `smart-chat`

### Claude Code 配置

```bash
set ANTHROPIC_BASE_URL=https://gateway-production-f831.up.railway.app
set ANTHROPIC_API_KEY=sk-free-llm-gateway
set ANTHROPIC_MODEL=kimi-k2.5
```

---

## 可用模型

| 模型 ID | 说明 |
|---------|------|
| `smart-chat` | 智能路由（默认） |
| `kimi-k2.5` | Kimi |
| `deepseek-v4-pro` | DeepSeek V4 Pro |
| `deepseek-v4-flash` | DeepSeek V4 Flash |
| `claude-opus-4-7` | Claude Opus 4.7 |
| `gemini-2.5-flash` | Gemini 2.5 Flash |
| `qwen/qwen3.6-flash` | Qwen 3.6 Flash |
| `openrouter/owl-alpha` | OpenRouter |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | NVIDIA Nemotron |

> 模型列表动态变化，调用 `GET /v1/models` 获取最新列表。

---

## 管理接口

| 接口 | 方法 | 认证 | 说明 |
|------|------|------|------|
| `/health` | GET | ❌ | 查看网关状态和 Key 池信息 |
| `/v1/models` | GET | ✅ | 列出当前可用模型 |
| `/v1/chat/completions` | POST | ✅ | 聊天补全（OpenAI 兼容） |
| `/v1/refresh` | POST | ✅ | 强制刷新 Key 池 |

---

## 工作原理

```
Cursor / Claude Code / VS Code
        │
        │ Master Key: sk-free-llm-gateway
        ▼
┌─────────────────────────────────────┐
│   Free LLM Gateway (Railway)        │
│                                      │
│  ┌─────────────────────────────┐    │
│  │   Key 池管理器               │    │
│  │   • 从 GitHub 自动抓取 Key  │    │
│  │   • 正则提取（无需 LLM）    │    │
│  │   • 按模型分组              │    │
│  │   • 失败自动切换            │    │
│  │   • 最多重试 3 次           │    │
│  │   • 1 小时内存缓存          │    │
│  └────────────┬────────────────┘    │
└───────────────┼─────────────────────┘
                │ 自动选择最优 Key
                ▼
┌─────────────────────────────────────┐
│  aiapiv2.pekpik.com (后端)          │
│  kimi / deepseek / claude / gemini  │
└─────────────────────────────────────┘
```

### Key 刷新策略

当前采用**懒加载**模式（非定时刷新）：

```
请求进来 → 检查缓存是否过期(>1h) → 过期则重新从 GitHub 抓取 → 返回结果
           ↘ 未过期直接用缓存
```

- 如果 1 小时内没有任何请求，Key 池不会主动更新
- Railway 函数长时间空闲会休眠，重启后缓存丢失，首次请求会触发抓取
- 可通过 `POST /v1/refresh` 手动强制刷新

---

## 部署运维

### 更新部署

```bash
cd D:\cursor_project\cursor-glm5-setup\github\free-llm-gateway
railway up --service gateway
```

### 修改 Master Key

```bash
railway variable set MASTER_KEY=你的新Key
railway redeploy
```

### 查看状态

```bash
railway status
```

### 查看日志

```bash
railway logs
```

---

## 部署历史与平台对比

### 已部署的平台

| 平台 | 状态 | 国内可达 | 费用 | 备注 |
|------|------|---------|------|------|
| **Railway** 🟢 | Online | ✅ | 前30天免费，后 $1/月 | **当前使用** |
| **Vercel** | Ready | ❌ 被墙 | 免费 | *.vercel.app 国内不可达 |
| Cloudflare Workers | 未部署 | ❌ workers.dev 被墙 | 免费 | 需自定义域名可达 |

### 平台对比（2026-06-08 实测）

| 对比项 | Cloudflare Workers | Vercel | Railway (当前) |
|--------|-------------------|--------|----------------|
| 国内可达 | ❌ workers.dev 被墙 | ❌ vercel.app 被墙 | ✅ up.railway.app 可达 |
| 完全免费 | ✅ 10万请求/天 | ✅ | ⚠️ 30天后 $1/月 |
| 持久化缓存 | ✅ KV 存储 | ❌ 纯内存 | ❌ 纯内存 |
| 定时自动刷新 | ✅ Cron Trigger | ❌ | ❌ |
| 流式响应 | ✅ 原生支持 | ⚠️ 需特殊处理 | ✅ 原生支持 |
| 冷启动 | ~5ms | ~500ms | 休眠后较慢 |

### 国内可达性测试结果（2026-06-08）

| 平台域名 | TCP 443 | HTTP |
|----------|---------|------|
| `up.railway.app` (Railway) | ✅ OK | ✅ 200 |
| `onrender.com` (Render) | ✅ OK | ✅ 200 |
| `fly.dev` (Fly.io) | ✅ OK | ✅ 200 |
| `deno.dev` (Deno Deploy) | ✅ OK | ✅ 200 |
| `vercel.app` (Vercel) | ❌ 超时 | ❌ |
| `workers.dev` (CF Workers) | ❌ FAILED | ❌ |

### 未来免费方案

如果需要完全免费（$0/月），推荐方案：
1. 购买廉价域名（~$1/年的 .xyz）
2. 部署到 Cloudflare Workers（完全免费）
3. 将域名 DNS 指向 Cloudflare，通过 CF CDN 国内可达

---

## 注意事项

1. **Key 有效期**：后端 Key 通常 24-48 小时过期，网关缓存 1 小时
2. **可用性**：公开 Key 的额度有限，高峰期可能全部不可用
3. **速率限制**：每个 Key 通常有 RPM 限制（5-20 RPM）
4. **延迟**：经过 Railway → 后端双层代理，延迟约 2-4 秒
5. **缓存**：使用函数实例内存缓存，休眠后丢失
6. **费用**：Railway 前 30 天免费试用，之后 $1/月

---

## 故障排除

### "No API keys available"
→ Key 池为空，POST `/v1/refresh` 强制刷新，或等 1 小时自动刷新

### "All 3 retries failed"
→ 所有 Key 都不可用（额度耗尽），建议稍后重试或换一个模型

### 401 Unauthorized
→ 检查 Authorization header 是否正确（`Bearer sk-free-llm-gateway`）

### 模型不可用
→ 不同 Key 支持不同模型，GET `/v1/models` 确认可用模型列表

### 首次请求很慢（>10s）
→ Railway 函数休眠后冷启动，属正常现象。频繁使用则不会休眠。
