# Free LLM Gateway — 免费 AI API 统一网关

> 一个轻量级 API 网关，自动从 GitHub 抓取免费 AI API Key，提供统一的 OpenAI 兼容入口。
> 你只需要记住一个 Key，网关自动在后台轮转、切换、重试。

## 🟢 已部署 & 国内可用

| 项目 | 值 |
|------|------|
| **生产 URL** | `https://gateway-production-f831.up.railway.app` |
| **API Base** | `https://gateway-production-f831.up.railway.app/v1` |
| **Master Key** | `sk-free-llm-gateway` |
| **平台** | Railway (免费 $5/月额度) |
| **区域** | sfo (旧金山) |
| **国内可达** | ✅ 已验证 |

## 快速使用

### curl 测试

```bash
# 健康检查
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

> 模型列表动态变化，调用 `GET /v1/models` 获取最新列表。

## 管理接口

| 接口 | 方法 | 认证 | 说明 |
|------|------|------|------|
| `/health` | GET | ❌ | 查看网关状态和 Key 池信息 |
| `/v1/models` | GET | ✅ | 列出当前可用模型 |
| `/v1/chat/completions` | POST | ✅ | 聊天补全（OpenAI 兼容） |
| `/v1/refresh` | POST | ✅ | 强制刷新 Key 池 |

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
│  │   • 按模型分组              │    │
│  │   • 失败自动切换            │    │
│  │   • 最多重试 3 次           │    │
│  │   • 1 小时缓存              │    │
│  └────────────┬────────────────┘    │
└───────────────┼─────────────────────┘
                │ 自动选择最优 Key
                ▼
┌─────────────────────────────────────┐
│  aiapiv2.pekpik.com (后端)          │
│  kimi / deepseek / claude / gemini  │
└─────────────────────────────────────┘
```

## 部署/更新

```bash
cd free-llm-gateway
railway up --service gateway
```

## 修改 Master Key

```bash
railway variable set MASTER_KEY=你的新Key
railway redeploy
```

## 注意事项

1. **Key 有效期**：后端 Key 通常 24-48 小时过期，网关每小时自动刷新
2. **可用性**：公开 Key 的额度有限，高峰期可能全部不可用
3. **速率限制**：每个 Key 通常有 RPM 限制（5-20 RPM）
4. **延迟**：经过 Railway → 后端双层代理，延迟约 2-4 秒
5. **免费额度**：Railway 每月 $5 免费额度，足够个人使用

## 成本

| 项目 | 费用 |
|------|------|
| Railway (免费额度) | **$0/月** |
| 后端 API Key | **$0**（来自公开项目） |
| **总计** | **$0/月** |

## 故障排除

### "No API keys available"
→ Key 池为空，POST `/v1/refresh` 强制刷新，或等 1 小时自动刷新

### "All 3 retries failed"
→ 所有 Key 都不可用（额度耗尽），建议稍后重试或换一个模型

### 401 Unauthorized
→ 检查 Authorization header 是否正确（`Bearer sk-free-llm-gateway`）

### 模型不可用
→ 不同 Key 支持不同模型，GET `/v1/models` 确认可用模型列表
