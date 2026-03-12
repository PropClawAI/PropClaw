# PropClaw Enterprise Skill Pack（基于PRD v1.0）实现方案

> 目标：把 PRD 中的“12 Skills + 5 Plugins + Embedded SQLite/Vector Search + 多集成连接器 + 安全模型”落到可交付的工程实现、可测试的接口与可迭代的里程碑。

---

## 1. 范围与交付物

### 1.1 In-Scope（本次实现覆盖）

- **NPM Skill Pack**：`@propclaw/enterprise-pack`
- **12 个 Skills**：按 PRD 的名字、参数、输出形态实现，支持 LLM 调用与（部分）用户直接调用
- **5 个 Plugins**：后台服务 + 中间件 hooks
- **嵌入式数据层**：默认 SQLite（可切换 PostgreSQL），含 8 张表
- **向量检索/文档索引**：基于 OpenClaw memory tool 的索引与检索封装
- **集成连接器**：CoStar / LoopNet / Yardi / DealPath / Salesforce / FRED / SMTP（以“连接器适配层”形式提供）
- **安全能力**：RBAC、审计日志、PII 过滤、HITL gate、密钥/加密
- **CLI 工具**：`propclaw init / doctor / migrate / index-docs`（最小可用）

### 1.2 Out-of-Scope（明确不做或后续做）

- 完整 UI（Web 控制台）
- 自建向量数据库（如 Qdrant）——仅作为企业部署可选项给出适配接口
- 自建消息通道（Slack/Teams 等由 OpenClaw gateway 承担）
- 对外 SaaS Hosting（本包“非独立服务”）

### 1.3 关键交付物

- 可安装包：`npm install @propclaw/enterprise-pack`
- 可运行示例：本地 OpenClaw + PropClaw 配置 + 至少 3 条 happy-path demo（deal-search / underwrite / portfolio-status）
- 完整开发者文档：README、配置 Schema、技能清单、插件说明、数据字典、运行手册
- 测试与质量：单测、集成测试、契约测试（技能 JSON schema）、lint、CI

---

## 2. 总体架构与代码组织

### 2.1 总体架构（与 PRD 对齐）

PropClaw 作为 **OpenClaw Runtime 内的扩展包**运行：

- **Skills**：LLM 可调用的“工具”，通过 OpenClaw 的 tool/skill 机制注册
- **Plugins**：生命周期 hook（middleware）与后台 service（registerService）
- **Data**：本地 SQLite（默认）+ OpenClaw memory（向量/语义检索）
- **Integrations**：通过 `web_fetch` + `exec`（Node/Python）封装的连接器层

### 2.2 推荐仓库结构（Monorepo）

> 便于技能/插件/CLI/共享库复用；最终对外发布仍是单个 npm 包。

```
propclaw-enterprise-pack/
  packages/
    enterprise-pack/           # 发布包：skills+plugins+runtime
      src/
        index.ts               # OpenClaw 入口：registerSkills/registerPlugins
        config/                # config schema + loader
        skills/                # 12 skills
        plugins/               # 5 plugins
        integrations/           # connectors
        data/                  # db layer + migrations
        memory/                # vector index/search helpers
        security/              # rbac, pii, encryption, hitl
        utils/                 # logging, errors, tracing, rate-limit
      assets/                  # prompt templates, json schema, examples
      package.json
    cli/                       # propclaw CLI（可选拆包，也可放在 enterprise-pack/bin）
  docs/
  examples/
  tests/
  pnpm-workspace.yaml
```

### 2.3 技术选型（与 OpenClaw/PRD 匹配的“最小可行且可扩展”）

- **语言**：TypeScript（Node.js 22+，与 OpenClaw runtime 对齐）
- **DB**：
  - SQLite：`better-sqlite3`（嵌入式、简单、性能稳定）
  - PostgreSQL（可选）：`pg` + 相同 DAO 接口
  - 迁移：`umzug` 或自研轻量 migration runner（SQL 文件版本化）
- **HTTP**：`undici`（Node 原生 fetch 的高性能实现）
- **Schema**：`zod`（运行期参数校验）+ JSON Schema（对外技能参数契约）
- **加密**：Node `crypto`（AES-256-GCM）
- **PII 检测**：规则/正则（先实现），后续可替换为专用库/服务
- **浏览器抓取（LoopNet）**：Playwright（由 OpenClaw 环境/exec 支持）
- **财务模型（underwrite）**：
  - Node 调 Python：通过 `exec` 运行固定 Python 脚本，输出 xlsx + md
  - Python 依赖：`numpy/pandas/openpyxl`（环境已具备）

---

## 3. 配置与契约

### 3.1 配置入口

全部写入 `~/.openclaw/openclaw.json`，使用 `env:` 引用 secret：

- `skills.propclaw.*`：技能默认参数、阈值、外部 API 速率限制
- `plugins.*`：插件开关、轮询间隔、通知渠道等
- `integrations.*`：各连接器鉴权信息与 baseUrl
- `rbac.roles`：角色与技能许可
- `security.*`：加密 key 来源、审计路径、PII 策略、HITL 规则

### 3.2 配置加载与验证

实现 `ConfigLoader`：

- 读取 OpenClaw 注入的 config（或直接读取 `~/.openclaw/openclaw.json`，取决于 OpenClaw SDK 形态）
- `zod` 校验并给出友好报错
- `env:` 自动解析为环境变量
- 支持 `propclaw init` 生成模板配置 + `propclaw doctor` 检查缺失项

### 3.3 技能参数契约（JSON Schema）

- 每个 skill：
  - `name/description/userInvocable/parameters(JSON Schema)`
  - 参数同时用 `zod` 做运行期校验（防止 LLM 构造无效输入）
- 将“PRD 的 Appendix A/B/C”落实为：
  - `assets/skills/*.schema.json`
  - `assets/config/propclaw.schema.json`

---

## 4. 模块拆分与实现细节（Skills）

### 4.1 Skills 通用执行框架

所有 skills 复用一套 `SkillHandler` 基类：

- 输入：OpenClaw context + validated params
- 输出：标准化 `SkillResult`
  - `message`（给用户/LLM 的可读摘要）
  - `artifacts[]`（文件、表格、链接、数据对象）
  - `metadata`（tokens、cost、confidence、hitlRequired 等）
- 内置：
  - `rateLimit`（按 integration 维度）
  - `cache`（SQLite/内存）
  - `audit`（自动 emit 审计事件，供 Audit Logger plugin 落盘）
  - `rbac`（执行前鉴权）
  - `piiFilter`（必要时对输出再清洗）

### 4.2 12 个 Skills 的实现分层

按领域拆 6 个子域：

- Deal Sourcing：`deal-search / deal-fetch / deal-score`
- Underwriting：`underwrite / comps-pull`
- Portfolio：`portfolio-status / covenant-check`
- LP：`lp-draft / lp-query`
- Market Intel：`market-pulse / alert-subscribe`
- Doc Intel：`doc-search / doc-extract`

每个 skill 主要依赖：

- `integrations/*`：对外数据
- `data/*`：SQLite DAO
- `memory/*`：向量检索/索引
- `security/*`：RBAC、PII、HITL

### 4.3 关键 Skills 的落地方案（重点说明）

#### 4.3.1 `/deal-search`

- 输入：location、asset_class、价格/cap rate 过滤
- 数据源策略（可配置优先级）：
  1) 内部缓存（`deals` 表，且未过期）
  2) CoStar API（如果有 key）
  3) LoopNet（若启用抓取）
- 实现：
  - `DealSearchService.search(criteria)` 返回统一 `DealSummary[]`
  - 将结果 upsert 到 `deals`（含 `source`, `fetched_at`, `raw_json`）

#### 4.3.2 `/deal-fetch`

- 先查 `deals` cache；若 cache 过期或 missing → 拉远端
- 支持 `include_comps`：
  - 并发触发 `comps-pull` 内部方法（不是直接调用 skill，以免 recursion）

#### 4.3.3 `/deal-score`

- 评分模型：
  - MVP：规则 + 轻量 LLM 辅助解释
  - 未来：加载客户自定义权重/特征
- 输出：
  - `score`（0-100）
  - `reasons[]`（解释）
  - `confidence`（0-1：基于数据覆盖度 + LLM 自评 + 规则一致性）

#### 4.3.4 `/underwrite`（复杂输出）

- 目标：生成投资备忘录（md）+ Excel 模型（xlsx）+ 风险 flags
- 计算：通过 `exec` 运行固定 Python 脚本：
  - 输入：deal 数据 + 假设值（hold/exit cap/growth）
  - 输出：
    - `model.xlsx`
    - `model.json`（关键指标：IRR、EM、DSCR、敏感性矩阵）
- 解释：`llm_task` 读取 `model.json`，生成 memo（markdown）
- 风险规则：
  - DSCR < config.thresholds.dscr 或 LTV > config.thresholds.ltv → 标记 `hitlRequired=true`（供 HITL Gate plugin 处理）

#### 4.3.5 `/portfolio-status` 与 `/covenant-check`

- 数据主要来自：
  - SQLite `properties`/`covenants`（本地事实库）
  - 可选 Yardi 同步（插件/定时任务把数据落库）
- 输出模式：
  - summary：markdown
  - detailed：markdown + tables
  - csv：生成 `portfolio.csv` artifact

#### 4.3.6 `/lp-draft` 与 `/lp-query`

- LP 数据：`limited_partners` 表（PII 加密列）
- `/lp-draft`：
  - 从 `funds/properties/underwriting_models` 汇总数据
  - `llm_task` 使用历史模板（memory_search）生成草稿
  - 输出保存到 `~/.openclaw/drafts/` 并写入 `documents` 索引（类型：draft）
  - 若 `send:true`（未来扩展参数）→ 触发 HITL gate
- `/lp-query`：
  - 必须先 `rbac` 验证调用者对该 `lp_id` 有访问权限（可基于 OpenClaw 的 identity/tenant + `limited_partners.access_scope`）
  - 返回时通过 PII Filter 再清洗（尤其是 SSN/email）

#### 4.3.7 `/market-pulse`

- 集成：FRED（宏观）、CoStar（cap rate/市场）
- 将结果写入 `documents`（类型：market_report）+ memory 索引，方便后续问答

#### 4.3.8 `/alert-subscribe`

- 解析自然语言 condition：
  - MVP：LLM 将 condition 结构化为 `metric/operator/value/market/asset_class`
  - 存入 `documents` 或单独表（建议新增 `subscriptions` 表；若严格按 PRD 8 表，可先放 `documents` type=subscription + json）
- 触发：由后台 plugin（可复用 Covenant Watcher/Deal Monitor 的 scheduler）周期评估并通知

#### 4.3.9 `/doc-search` 与 `/doc-extract`

- `/doc-search`：调用 OpenClaw `memory_search`（向量索引）+ SQLite 过滤（doc type/fund）
- `/doc-extract`：
  - 文档获取：从 `documents` 表拿到 `file_path` 或 `source_url`
  - 抽取：`llm_task` + 用户提供 JSON Schema（extract_schema）
  - 输出：结构化 JSON + 摘要

---

## 5. 模块拆分与实现细节（Plugins）

### 5.1 插件接口与运行方式

实现 `registerPlugins(openclaw)`：

- Middleware hooks：`onToolCall / onResponseGenerated / onMessageReceived ...`
- Background services：`registerService({ start, stop })`

所有插件应：

- 读取同一份 config
- 使用统一 logger（带 traceId/sessionId）
- emit 审计事件（供 Audit Logger 落盘）

### 5.2 5 个插件实现

#### 5.2.1 Deal Monitor（Background Service）

- 定时器：按 `pollInterval`（默认 4h）
- 流程：
  - 读取 `criteria[]`
  - 对每条 criteria 调用内部 `DealSearchService`
  - 对新 deal 进行 `DealScoreService`
  - 满足阈值：通过 OpenClaw 通知工具发送到 Slack channel
- 去重：
  - `deals` 表中记录 `first_seen_at`，新旧判定使用 `deal_id + fetched_at`

#### 5.2.2 Covenant Watcher（Background Service）

- 每日 9am：
  - 查询 `covenants` + 最新运营数据（properties）
  - 计算当前 DSCR/LTV/occupancy（如果缺则标记数据缺失）
  - 触发告警：写 `documents`（type=alert）+ Slack 通知

#### 5.2.3 Audit Logger（Middleware）

- hook：`onToolCall`（记录输入）、`onResponseGenerated`（记录输出摘要/成本）
- 输出：append-only `~/.openclaw/logs/propclaw-audit.jsonl`
- 兼容：
  - 日志轮转（按天/大小）
  - 可选同步写入 `audit_log` 表（便于查询）

#### 5.2.4 PII Filter（Middleware）

- hook：`onResponseGenerated`
- 对输出文本与结构化字段执行脱敏：
  - email、phone、SSN、credit card、bank account
- 策略：
  - 默认替换为 `[REDACTED]`
  - 支持 allowlist（例如内部员工邮箱可保留）

#### 5.2.5 HITL Gate（Middleware）

- hook：`onToolCall`
- 判定“高风险操作”并拦截：
  - `/lp-draft send:true`
  - capital call/distribution 执行（后续 skill 扩展）
  - underwriting 的风险阈值：DSCR < 1.1 或 LTV > 0.75（PRD）
- 流程：
  - 生成 Slack interactive message（Approve/Reject）
  - 挂起 tool call（OpenClaw 需支持 async approval；若不支持，则返回“等待审批”并在审批后触发重放）

---

## 6. 数据与存储设计

### 6.1 SQLite 数据库位置与初始化

- 默认路径：`~/.openclaw/propclaw/propclaw.db`
- `propclaw init`：创建目录、写模板 config、初始化 DB + migrations
- 备份：每日备份（PRD 风险建议）到 S3/MinIO（可选；MVP 可只做本地备份与文档说明）

### 6.2 表结构（按 PRD 的 8 张表）

> 下述为建议字段，实际以 migration SQL 为准。

1) `deals`
- `deal_id` (PK)
- `source` (costar/loopnet/internal)
- `address`, `city`, `state`, `zip`
- `asset_class`
- `price`, `noi`, `cap_rate`
- `raw_json` (TEXT)
- `first_seen_at`, `fetched_at`, `expires_at`

2) `underwriting_models`
- `model_id` (PK)
- `deal_id` (FK)
- `assumptions_json`
- `outputs_json`（IRR/EM/DSCR 等）
- `xlsx_path`, `memo_path`
- `created_by`, `created_at`

3) `properties`
- `property_id` (PK)
- `fund_id` (FK)
- `address/...`
- `occupancy`, `noi_ttm`, `valuation`
- `dscr_current`, `ltv_current`
- `rag_status`（green/amber/red）
- `updated_at`

4) `limited_partners`
- `lp_id` (PK)
- `fund_id` (FK)
- `name`
- `pii_encrypted_json`（email/SSN/phone/address 等）
- `access_scope_json`（哪些用户/角色/团队可访问）
- `created_at`, `updated_at`

5) `funds`
- `fund_id` (PK)
- `name`, `vintage_year`, `currency`
- `metadata_json`

6) `documents`
- `document_id` (PK)
- `type`（investment_memo/lease/appraisal/k1/ppm/draft/market_report/alert/...）
- `fund_id` (nullable)
- `property_id` (nullable)
- `title`
- `source_url` (nullable)
- `file_path` (nullable)
- `hash_sha256`
- `metadata_json`
- `created_at`, `updated_at`

7) `covenants`
- `covenant_id` (PK)
- `property_id` (FK)
- `loan_name`, `lender`, `loan_number`
- `metric`（dscr/ltv/occupancy/...）
- `operator`（>=, <=, between）
- `threshold_value_json`
- `current_value`（最近一次计算）
- `as_of_date`
- `status`（ok/violated/unknown）

8) `audit_log`
- `event_id` (PK)
- `timestamp`
- `user_id`
- `action_type`（tool_call/response_generated/service_event）
- `skill`
- `input_json`
- `output_summary`
- `tokens_used`, `cost_usd`
- `hitl_required`

### 6.3 向量检索（Memory）

- 索引对象：
  - investment memos、leases、market reports、drafts（可配置）
- embedding：`text-embedding-3-small`（默认），也允许在 config 指定本地模型
- 关键实现：
  - `MemoryIndexService.indexDocument(document_id, text, metadata)`
  - `MemorySearchService.search(query, filters)`
- SQLite 与 memory 的一致性：
  - `documents` 存主索引；memory 仅存向量与可检索 metadata（含 document_id）

---

## 7. 集成连接器设计

### 7.1 统一连接器接口

为每个外部系统实现：

- `Connector`：
  - `name`
  - `auth()`（读取 config/env 并验证）
  - `healthCheck()`
  - `rateLimitPolicy`

并提供各自的服务方法：

- CoStar：`searchDeals/getDealDetails/getComps`
- LoopNet：`searchDeals`（Playwright 抓取）
- Yardi：`syncPortfolio`（落库 properties/covenants）
- DealPath/Salesforce：`syncPipeline`（可后置）
- FRED：`getSeries`（利率/就业等）
- SMTP：`sendEmail`（必须走 HITL gate）

### 7.2 限流、重试与缓存

- 限流：基于 integration 维度 + key 维度（避免多租户互相影响）
- 重试：指数退避 + 熔断（连续失败停止一段时间）
- 缓存：
  - CoStar：deals/comps 结果落 `deals` 表，带过期时间
  - FRED：按 series + date 粒度缓存到 `documents`（type=market_data）

---

## 8. 安全、合规与可观测性

### 8.1 RBAC

- 执行点：每个 skill handler 执行前
- 判定：`context.user.roles` 与 config 中 `rbac.roles[role].skills`
- 失败输出：标准错误码 + 可读解释（不泄露敏感信息）

### 8.2 加密与密钥

- LP PII：AES-256-GCM
- key 来源：
  - MVP：`env:PROPCLAW_PII_KEY`
  - Enterprise：对接 Vault（留接口）

### 8.3 审计

- 强制：所有 skill 调用与后台事件都 emit audit
- 落盘：jsonl（append-only）+ 可选入库

### 8.4 PII 过滤

- 出口：`onResponseGenerated`
- 输入侧：对用户输入也可做一次扫描（防止写入日志/记忆）

### 8.5 HITL

- 作为“策略层”：
  - 规则配置化（skills + conditions）
  - 审批人/渠道配置化

### 8.6 可观测性

- 日志：结构化 JSON log（traceId、sessionId、skill、latency）
- 指标：
  - skill success rate、latency、外部 API error rate、token/cost
- MVP：先记录到日志；后续可对接 Prometheus/OTel

---

## 9. 测试策略

### 9.1 单元测试

- 参数校验（JSON schema + zod）
- PII Filter（正则覆盖率）
- 加密/解密
- DAO（SQLite）

### 9.2 集成测试

- SQLite migrations + CRUD
- 模拟连接器（mock server）
- underwrite：用固定输入验证 `model.json` 指标范围 + xlsx 生成

### 9.3 端到端（E2E）

- 在本地 OpenClaw runtime（CI 可容器化）跑：
  - `/deal-search`（用 mock CoStar）
  - `/underwrite`（sandbox exec python）
  - `/portfolio-status`（种子数据）

---

## 10. 里程碑与工作量拆解（建议）

> 与 PRD Roadmap 保持一致，但落到工程任务颗粒度。

### Phase 1（第 1-2 个月）：MVP

- 工程骨架：monorepo、构建、发布、配置 loader、DB/migrations
- Skills：deal-search、underwrite、portfolio-status
- Plugin：Audit Logger
- Integration：CoStar（最小）、FRED（可选）
- 试点：1-2 个用户用例走通

**验收标准**：
- `openclaw skill list` 显示至少 3 个技能
- `/underwrite` 输出 memo + xlsx + 风险 flags
- 审计日志文件生成且内容完整

### Phase 2（第 3-4 个月）：Portfolio + LP

- Skills：lp-draft、lp-query、covenant-check
- Plugins：HITL Gate、Covenant Watcher
- Integration：Yardi 同步（最小可用）+ SMTP（发送必须 HITL）

**验收标准**：
- LP 草稿生成落到 drafts + 文档索引
- covenant watcher 每日告警可触发
- HITL 审批流可用（至少 Slack）

### Phase 3（第 5-6 个月）：Intelligence & Scale

- Plugins：Deal Monitor
- Skills：market-pulse、doc-search、doc-extract、deal-fetch、deal-score、comps-pull、alert-subscribe（补齐 12 个）
- 文档索引与性能优化

**验收标准**：
- proactive deal alerts 跑通
- 文档可语义检索 + 结构化抽取
- <500ms 的目标：先定义测量口径（不含外部 API 时间/或分层指标）

---

## 10.4 工期与人力预估（粗略）

> 说明：以下为“1 个核心工程师 + 1 个辅助工程师（部分时间）”的保守估算；若 3-4 人并行可显著压缩总周期。

|工作项|主要产出|预估人周|
|---|---|---:|
|工程骨架/发布/CI|monorepo、构建、发布到 npm、版本管理|1.5|
|配置系统|schema、loader、init/doctor|1.0|
|数据层|SQLite/WAL、migrations、DAO、种子数据|2.0|
|技能框架|统一 handler、错误码、审计/鉴权接入|1.5|
|Deal Sourcing(3 skills)|deal-search/fetch/score + CoStar + LoopNet(可选)|3.0|
|Underwriting|Python 模型、xlsx/memo artifacts、风险标记|3.0|
|Portfolio/Covenants|portfolio-status/covenant-check + watcher|2.5|
|LP 模块|lp-draft/lp-query + PII + HITL + SMTP(可选)|3.5|
|Doc Intelligence|index/search/extract + memory 封装|3.0|
|Deal Monitor/Alert Subscribe|订阅/定时评估/通知链路|2.0|
|测试与E2E|mock connectors、集成测试、回归|2.5|
|文档与示例|README、runbook、examples、配置样例|1.5|

**合计（粗略）**：约 **27 人周**。对应 PRD 的 6 个月路线图，在 2-3 人团队下是合理的（并行后可压缩）。

---

## 11. 风险与应对（工程落地视角）

1) **外部 API 不稳定 / 限流**
- 实现：限流、缓存、退避、熔断；所有 skill 返回“数据覆盖度/置信度”

2) **LLM 幻觉（尤其 underwrite/memo）**
- 所有关键数字来自 `model.json`（计算产物），LLM 只负责叙述
- memo 内明确标注“假设值/来源/更新时间”
- 风险阈值触发 HITL

3) **SQLite 数据损坏 / 并发写入**
- 使用 WAL 模式 + 事务
- 后台任务与交互任务分连接池
- 文档化备份策略；可选自动备份

4) **PII 泄露**
- 入口/出口双向扫描
- 审计日志避免明文 PII（仅记录字段存在性/哈希）
- LP 表加密列 + key 管理

5) **OpenClaw hook 能力差异**
- HITL gate 需要 OpenClaw 支持“挂起与恢复”，若不支持：采用“返回 pending + 审批后重放”实现

---

## 12. 开发清单（可直接进 Jira 的 Epics）

- E1：工程初始化与发布流水线
- E2：配置系统（schema/loader/init/doctor）
- E3：数据层（SQLite + migrations + DAO）
- E4：技能框架（统一 handler + errors + audit + rbac）
- E5：Deal Sourcing（3 skills + CoStar/LoopNet 适配）
- E6：Underwriting（Python 模型 + artifacts + HITL flag）
- E7：Portfolio（status + covenant）+ Yardi 同步
- E8：LP（draft + query）+ SMTP + PII
- E9：Document Intel（index/search/extract）
- E10：Plugins（5 个）
- E11：测试/CI/E2E
- E12：文档与示例（README、runbook、examples）

---

## 13. 附：建议的“标准返回格式”（便于各渠道展示）

所有 skills 输出建议统一为：

- 顶部：摘要（1-5 行）
- 中段：表格/列表（关键指标）
- 底部：
  - 数据来源（CoStar/FRED/内部）
  - 置信度/覆盖度
  - HITL 状态（若需要）
  - artifacts（memo/xlsx/csv）的路径或附件

---

**本文档基于：** `PropClaw Enterprise Skill Pack - PRD.md`（Version 1.0, March 11, 2026）
