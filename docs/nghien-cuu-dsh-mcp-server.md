# Nghiên cứu — biến DSH thành MCP server cho các agent coding khác

> **Trạng thái:** nghiên cứu khả thi + thiết kế đề xuất (chưa triển khai).
> **Môi trường khảo sát:** DSH `0.2.2-rc.5`, profile `desktop`, `DSH_HOME=C:\Users\caodo\.dsh`,
> GUI web `http://127.0.0.1:50710`; repo plugin `doct-dsh-plugin` nhánh worktree hiện tại.
> **Chuẩn đối chiếu:** MCP revision `2026-07-28` (Current) và `2025-11-25` (legacy, phần lớn
> client đang dùng). Ngày khảo sát: 2026-12-05.

## 0. Tóm tắt điều hành

Mục tiêu: DSH trở thành **MCP server** để Claude Code, Codex, Cursor, Gemini CLI, Cline, VS Code…
gọi vào. Thiết kế gốc gồm 9 tool `dsh_list_models`, `dsh_get_model_info`, `dsh_execute`,
`dsh_submit_task`, `dsh_get_status`, `dsh_get_result`, `dsh_wait_tasks`, `dsh_list_tasks`,
`dsh_cancel_task`; bản triển khai bổ sung `dsh_cleanup` (lưu trữ chat, xoá worktree/nhánh do task
MCP tạo) — xem mục 5.5.

Kết luận khả thi: **làm được, và phần lớn nguyên liệu đã có trong DSH**. Cụ thể:

1. DSH **chưa** có MCP server (chỉ có MCP client: `dsh-mcp-client`, `dsh-mcp-manager`,
   `dsh-mcp-resources`), nhưng **đã có** một server JSON-RPC chuẩn khác cho automation là
   **ACP** (`dsh-acp`, `dsh --profile acp`) — đây là tiền lệ kiến trúc đúng nghĩa "DSH bị điều
   khiển từ ngoài".
2. Toàn bộ năng lực cần cho 9 tool nằm trong Host service `sessionController`: tạo phiên, gửi
   prompt, chờ lượt xong, đọc trạng thái, huỷ, đọc lịch sử, catalog model, chọn model
   (`dsh-api-session-controller`). Plugin này **đã dùng chính các API đó** cho Telegram và Web
   Remote, nên không phải phát minh lại đường đi.
3. Thiếu đúng ba thứ: **transport MCP**, **sổ nhiệm vụ bất đồng bộ** (task registry), và **cổng
   xác thực cho tiến trình ngoài**. Cả ba đều gói gọn trong một feature mới của plugin.

Đề xuất (chi tiết ở §5): thêm feature `mcpServer` vào bundle `@onetwoten/doct-dsh-plugin`, chạy một
**MCP server dual-era** (legacy `initialize` + modern stateless) trên loopback, gọi thẳng service
Host trong tiến trình (không qua RPC/peer), kèm **stdio shim** nhỏ để mọi client đều cắm được.
Mỗi task = một Session DSH, nên task hiện trong GUI, xem/sửa/huỷ được bằng tay.

Không chọn: MCP server đứng riêng gọi HTTP API của DSH (phụ thuộc token/cookie nội bộ, dễ vỡ khi
nâng cấp) — trừ khi cần chạy khi DSH không mở; và không dựa vào MCP *tasks extension* (thực tế
chưa client coding-agent nào hỗ trợ).

---

## 1. Mục tiêu, phạm vi, phi mục tiêu

### 1.1 Ai gọi ai

```
┌──────────────────────────┐   MCP (stdio hoặc Streamable HTTP)   ┌───────────────────────────┐
│ Agent coding bên ngoài   │ ───────────────────────────────────► │  DSH (Host + GUI)         │
│ Claude Code / Codex /    │ ◄─────────────────────────────────── │  MCP server feature       │
│ Cursor / Gemini / Cline  │        tool result + trạng thái       │  sessionController …      │
└──────────────────────────┘                                      └───────────────────────────┘
```

DSH ở đây là **bên thực thi** (worker): nhận nhiệm vụ, chạy bằng model + tool + sandbox + subagent
của chính nó, trả kết quả. Agent gọi vào vẫn giữ vai trò điều phối.

### 1.2 Hợp đồng 9 tool gốc (bản triển khai thêm `dsh_cleanup`)

| Tool | Chức năng | Đồng bộ? |
|---|---|---|
| `dsh_list_models` | Liệt kê model khả dụng theo provider | sync |
| `dsh_get_model_info` | Năng lực một model: context, max output, reasoning effort, modality | sync |
| `dsh_execute` | Giao việc và **chờ** tới khi xong (có trần thời gian) | sync |
| `dsh_submit_task` | Giao việc **bất đồng bộ**, trả `task_id` ngay | async |
| `dsh_get_status` | Trạng thái một task + tiến độ | sync |
| `dsh_get_result` | Lấy kết quả (kể cả transcript phân trang) | sync |
| `dsh_wait_tasks` | Chờ một/nhiều task, long-poll có trần | sync |
| `dsh_list_tasks` | Liệt kê task đã giao | sync |
| `dsh_cancel_task` | Huỷ task | sync |
| `dsh_cleanup` | Lưu trữ chat + xoá worktree/nhánh do task MCP tạo (bổ sung khi triển khai) | sync |

Tên thoả giới hạn MCP: ≤ 128 ký tự, chỉ `[A-Za-z0-9_-]`; thực tế nên giữ ≤ 64 để an toàn với
Claude Code (`mcp__<server>__<tool>`) và Gemini CLI (cắt tên ở 63 ký tự).

### 1.3 Phi mục tiêu của v1

- Không mở MCP server ra LAN/WAN (chỉ loopback; xem §5.3).
- Không expose MCP `resources`/`prompts`/sampling/elicitation.
- Không tự trả lời approval/question thay người dùng (v1 chỉ báo `needs_input`).
- Không streaming từng token qua MCP (v2 mới thêm `notifications/progress` qua SSE).
- Không thay thế MCP client của DSH (DSH gọi ra ngoài vẫn như cũ).

---

## 2. DSH hiện có gì (bằng chứng)

### 2.1 DSH là MCP **client**, không phải MCP **server**

| Gói | Vai trò |
|---|---|
| `@deepseek-ai/dsh-mcp-client` | Cầu nối client: kết nối tới MCP server ngoài, đăng ký tool thành `mcp__<server>__<tool>` trên `ctx.tools` |
| `@deepseek-ai/dsh-mcp-manager` | Quản lý "đội" MCP client theo settings: trạng thái, restart, probe |
| `@deepseek-ai/dsh-mcp-resources` | 3 tool dùng chung để đọc resource của MCP server đã cấu hình |

Không có gói `dsh-mcp-server` nào; `@modelcontextprotocol/server*` chỉ nằm trong `devDependencies`
của `dsh-mcp-client` (fixture test). Grep toàn bộ thư mục CLI không thấy lệnh `mcp`/`serve`/`--port`
nào của `dsh` — chỉ có `--profile`, `--from-default-profile`, `--patch`, `--dump-config*`, và
subcommand duy nhất `plugin` (chuyển tiếp sang pnpm).

Hệ quả: **phải tự viết MCP server**. Nhưng không phải viết từ số 0 — xem 2.2 và 2.3.

### 2.2 Tiền lệ: DSH đã có server automation (ACP) chạy stdio

`@deepseek-ai/dsh-acp` (`dsh-acp/README.md:2,12,64-78`) là "Automation-only ACP (Agent Client
Protocol) server … over JSON-RPC stdio", chạy bằng `dsh --profile acp`. Nó:

- mở nhiều session độc lập trên một kết nối,
- `session/new`, `session/prompt`, `session/cancel`, `session/close`, `session/set_config_option`,
- phát `session/update` (assistant message/thought, tool lifecycle, context usage),
- có **answerer permission một lần** cho agent của chính nó,
- teardown "quiescent" (cancel → drain update → dispose descendant → flush persistence).

`dsh-acp-app/cordis.patch.yml` chỉ là `dsh-base` + 2 row (`acp-app-startup`, `acp`) — tức **một app
DSH hoàn chỉnh có thể được compose quanh một server JSON-RPC** rất gọn. Đây chính là bản thiết kế
mẫu cho MCP: cùng bài toán (client ngoài điều khiển agent trong DSH), khác giao thức.

Ngoài ra còn `dsh-sdk-jsonrpc-server` (SDK wire protocol trên stdio) và `dsh-headless` (một task,
in kết quả, thoát). Cả ba đều xác nhận: DSH được thiết kế để có thêm "mặt tiền" giao thức.

### 2.3 `sessionController` — trái tim của 9 tool

Service Host `ctx.sessionController` (gói `dsh-api-session-controller`) là hợp đồng đầy đủ. Các
method và kiểu dữ liệu **lấy nguyên văn** từ `src/types.ts` của gói này:

```ts
// tạo phiên — SessionCreateRequest / Value (types.ts:267-285)
interface SessionCreateRequest {
  readonly workspaceId?: WorkspaceId   // workspace mà Session tham gia; loại trừ với cwd
  readonly cwd?: string                // thư mục Session sở hữu khi không có workspace
  readonly sessionId?: SessionId        // tái dùng Session còn trống, hoặc đặt id cho Session mới
  readonly agentPreset?: string         // preset; mặc định của profile khi bỏ trống
}
interface SessionCreateValue { readonly sessionId: SessionId; readonly agentPreset?: string }

// gửi prompt — CHỈ là "đã nhận", không phải "đã xong" (types.ts:323-337)
interface SessionPromptRequest {
  readonly requestId: SessionRequestId
  readonly sessionId: SessionId
  readonly mode: 'queue' | 'steer'
  readonly content: readonly PromptContentPart[]   // text | image | file(receiptId)
  readonly clientTimeZone?: string
}
interface SessionPromptValue { readonly accepted: true }

// trạng thái thụ động (types.ts:610-626)
interface SessionState {
  readonly cursor: number
  readonly active: boolean
  readonly running: boolean
  readonly queue: readonly SessionQueuedItem[] | null   // null khi không có Agent sống
  readonly pendingInput: readonly ('approval' | 'question' | 'other')[]
}

// chờ tới trạng thái dừng (types.ts:628-649)
interface SessionWaitRequest { readonly sessionId: SessionId; readonly timeoutMs?: number; readonly afterSeq?: number; readonly maxMessages?: number }
interface SessionWaitValue {
  readonly reason: 'idle' | 'input-required' | 'timeout'
  readonly state: SessionState
  readonly output: { readonly records: readonly SessionHistoryRecord[]; readonly truncated: boolean }
}

// huỷ lượt đang chạy (types.ts:365-373) — chỉ nhận, Agent tự dừng
interface SessionCancelValue { readonly accepted: true }

// lịch sử (types.ts:472-489, 552-667)
interface SessionPageRequest { readonly address: SessionAddress; readonly throughSeq?: number; readonly beforeSeq?: number; readonly maxMessages?: number }
interface SessionEventsPage { readonly records: readonly SessionHistoryRecord[]; readonly hasMore: boolean; readonly cursor: number }
```

Kèm `selectModel({sessionId, provider, model, reasoningEffort?}) → {selected}`,
`modelCatalog() → ModelCatalog`, `list()`, `search()`, `rename()`, `fork()`, và hai stream
`follow(request, signal)` / `observeEvent(...)` / `control(signal)`.

Điểm cốt lõi về mặt thiết kế: **DSH không có "prompt rồi trả lời"**. Muốn đồng bộ thì phải tự
dựng vòng `prompt → wait(afterSeq) → wait → … tới reason === 'idle'`. Vòng này **đã được viết và
kiểm thử** trong repo, ở `plugin/src/features/telegram-remote.ts` (`runPrompt` + `pump`, dòng
985-1150) và bộ đọc event `plugin/src/lib/turn-report.ts` (`finish()` trả lời cuối, `tool/call`,
`tool/result`, `workspace/changes`). MCP runner chỉ cần tái dùng — không cần viết mới.

### 2.4 Model catalog và năng lực model

`sessionController.modelCatalog()` trả về (types.ts:90-141):

```ts
interface ModelCatalog {
  readonly default: ModelSelection                 // provider + model (+ reasoningEffort?)
  readonly routableProviders: readonly string[]
  readonly groups: readonly { id; name; models: readonly {
    id; name; description?; reasoning?: { efforts: {id,name,description?}[]; defaultEffort?: string }; badge?
  }[] }[]
  readonly failures: readonly { id; name; message }[]
}
```

Nhưng **catalog KHÔNG có context window / max tokens / giá**. Những thứ đó chỉ có ở
`ctx.llm.resolveModelInfo(provider, model)` (`dsh-llm/src/types.ts:368-465`):

```ts
interface LlmResolvedModelInfo extends LlmModelInfo {   // LlmModelInfo: provider,id,name,description?,inputModalities?,badge?
  context?: { contextWindow: number }
  defaultMaxTokens?: number
  reasoning?: { efforts: {id,name,description?}[]; defaultEffort? }
  systemPromptUpdate?: 'in-history'
  toolUpdate?: 'in-history' | 'addition-only'
}
```

Đây là cơ sở tách `dsh_list_models` (catalog, nhanh, đã cache trong Host) khỏi
`dsh_get_model_info` (resolve chính xác một route, có thể chậm hơn). **Không có giá token text**
trong bất kỳ type nào của `dsh-llm` — chỉ có pricing cho image request; nên đừng hứa "giá" trong
tool info, cùng lắm trả `contextWindow`, `defaultMaxTokens`, `inputModalities`, reasoning efforts.

### 2.5 Hạ tầng HTTP, quyền, approval

- **Web server**: `ctx.webServer` là một `node:http` server thật (`dsh-host-webserver`), plugin
  đăng ký route bằng `webServer.register({kind:'exact'|'prefix', path, handler(req,res)})`, handler
  sở hữu toàn bộ vòng đời response (giữ được response mở → làm SSE được). Đăng ký trùng `(kind,path)`
  ném lỗi; thứ tự khớp: exact → prefix dài nhất → fallback.
- **Carrier KHÔNG tự xác thực**: "The carrier owns no authentication or Origin policy"
  (`docs/subsystems/web-server.md:102`). Nghĩa là route của plugin mặc định **ai gọi cũng được**
  nếu tới được cổng → MCP endpoint **bắt buộc tự xác thực**.
- **`ctx.connection`** (`dsh-client-connection`) mới là lớp trust của GUI: mỗi tiến trình sinh một
  launch token, in ra URL `?token=…`, đổi token thành cookie ký; `/connect?token=…&interactions=…`
  cấp Peer principal `owner`, sau đó mới gọi `POST /api/<ns>/<method>`. **Route Fetch "exact" của
  plugin trả 403 cho Peer không phải owner** (`dsh-client-connection/README.md:49`) — nên đường
  `/api` không phải cửa cho tiến trình lạ.
- **Approval**: `ApprovalPolicy = 'ask' | 'never'`; `never` trả `rejected` tất định, không hỏi ai.
  `ctx.approval.setPolicy(agent, policy)` đổi policy của một Agent sống; ACP dùng đúng cơ chế này
  để tự quyết. **Permission preset** (`ctx.permissionPresets`) gói `sandbox/mode` + `approval/policy`
  thành tên: profile `desktop` hiện cấu hình `read-only`, `workspace-write`
  (workspace-write + ask), `danger-full-access` (danger-full-access + never), mặc định
  `danger-full-access`. `permissionPresets.set(session, name)` đổi preset cho một session.
- **Sự kiện**: `ctx.on('session/event', (session, event))` cho event đã commit; thêm
  `api-session/added|removed|status|activity|error`. Đủ để chạy task không cần poll dày.

### 2.6 Primitive nền: `jobs` và `subagents` — dùng được không?

- `ctx.jobs` (`dsh-jobs` + `dsh-jobs-local`) là registry job **trong tiến trình**: `start(spec)`
  nhận một hàm `run(job) → JobHooks` chạy ngay trong Host, `owner?: SessionId` tuỳ chọn, nhưng job
  có owner thì **bắt buộc Agent còn sống**, và `start` cần một *job controller* được mount. Remote
  `job.*` lại session-addressed. Job còn ghi `job/registered`/`job/settled` vào log của owner.
- `ctx.subagents` khoá theo Agent/Session, dùng cho delegation nội bộ giữa các agent của DSH.

Kết luận: **không mô hình hoá task MCP lên `jobs`**. Nó là job *process*, không phải "nhiệm vụ agent
có thể poll từ ngoài"; dùng lại chỉ tạo ràng buộc owner/controller và làm bẩn log Session. Ta tự
viết task registry nhỏ (mục 5.5), học cách đặt tên/trạng thái từ `JobView` cho quen mắt.

### 2.7 Bảng: DSH có sẵn gì cho từng tool

| Tool MCP | Nguyên liệu DSH | Đã có trong repo? |
|---|---|---|
| `dsh_list_models` | `sessionController.modelCatalog()` + `llm.listProviders()` | Telegram `/models` đã dùng |
| `dsh_get_model_info` | `llm.resolveModelInfo(provider, model, signal)` (+ entry catalog) | dùng một phần trong git/commit draft |
| `dsh_execute` | `create → selectModel → preset/approval → prompt → wait…` | vòng `runPrompt`/`pump` của Telegram |
| `dsh_submit_task` | như trên nhưng không chờ; cần registry | **chưa có** |
| `dsh_get_status` | registry + `sessionController.state()` | **chưa có** |
| `dsh_get_result` | `turn-report.finish()` + `sessionController.events()` + `workspaceChanges.summary()` | `turn-report.ts` đã có |
| `dsh_wait_tasks` | registry waiters + `wait()` | **chưa có** |
| `dsh_list_tasks` | registry | **chưa có** |
| `dsh_cancel_task` | `sessionController.cancel({sessionId})` | Telegram `/cancel` đã dùng |

---

## 3. Phía MCP: chuẩn, client, và những cái bẫy

### 3.1 Hai "kỷ nguyên" giao thức — phải phục vụ cả hai

| Revision | Trạng thái | Đặc trưng ảnh hưởng thiết kế |
|---|---|---|
| `2024-11-05` | legacy | HTTP+SSE hai endpoint (đã deprecated) |
| `2025-03-26` | legacy | Streamable HTTP ra đời, thay HTTP+SSE |
| `2025-06-18` | legacy | Siết bảo mật Streamable HTTP (Origin, session id) |
| `2025-11-25` | legacy | Thêm **tasks** (experimental), `Initialize` vẫn bắt buộc |
| `2026-07-28` | **Current** | **Bỏ `initialize`**, **bỏ `Mcp-Session-Id`**, bỏ GET stream, thêm `server/discover`, `_meta` version mỗi request, tasks chuyển sang extension |

Điểm quyết định: **phần lớn agent coding vẫn nói `2025-11-25`** (handshake). Nếu chỉ làm modern
`2026-07-28` thì client legacy chết ngay từ request mở màn. Ngược lại nếu chỉ làm legacy, client
modern vẫn thường chấp nhận vì "dual-era server MAY serve both". Vì vậy:

> **Chiến lược: legacy-first, modern-tolerant.** `initialize` → chế độ có handshake (cấp
> `Mcp-Session-Id`); request mang `_meta['io.modelcontextprotocol/protocolVersion']` mà chưa
> `initialize` → chế độ stateless, trả `server/discover` khi được hỏi, thêm `resultType:"complete"`
> và `_meta.serverInfo` vào result.

Chi tiết từng mục (theo spec `2026-07-28` và `2025-11-25`):

**Legacy (`2025-11-25`)**
- `initialize` → `{protocolVersion, capabilities, serverInfo, instructions?}`; client gửi
  `notifications/initialized` sau đó.
- Server chọn version: nếu hỗ trợ version client xin thì trả đúng version đó, không thì trả version
  mình hỗ trợ cao nhất; client không hỗ trợ thì tự ngắt.
- Streamable HTTP: `POST /mcp`, `Accept: application/json, text/event-stream`; server **có thể**
  trả `application/json` một object (đơn giản nhất) hoặc `text/event-stream`. `Mcp-Session-Id` do
  server cấp trong response `initialize`, client phải echo; `MCP-Protocol-Version` bắt buộc trên
  request sau (thiếu thì server *SHOULD* coi là `2025-03-26`). `GET` mở SSE stream server→client
  (hoặc `405`); `DELETE` kết thúc session (hoặc `405`).
- `notifications/cancelled` để huỷ request đang chạy (kèm `requestId`).
- Bảo mật: **phải** kiểm `Origin` (sai → 403), **nên** bind `127.0.0.1`, **nên** xác thực.

**Modern (`2026-07-28`)**
- Không còn `initialize`; mỗi request mang `_meta`: `protocolVersion` (bắt buộc),
  `clientCapabilities` (bắt buộc), `clientInfo` (nên có), `logLevel` (tuỳ chọn). Thiếu field bắt
  buộc → `-32602` + HTTP 400.
- Header bắt buộc trên mỗi POST: `MCP-Protocol-Version` (khớp `_meta`; lệch → 400 + `-32020`
  HeaderMismatch), `Mcp-Method`, `Mcp-Name`; sai method → 404 + `-32601`.
- Không session: không được mint/echo `Mcp-Session-Id`; `GET`/`DELETE` nên trả `405`.
- Kết quả phải có `resultType` (`"complete"` | `"input_required"`), nên có `_meta.serverInfo`.
- Version không hỗ trợ → `-32022` kèm `data.supported`/`data.requested`.
- Tasks là **extension** `io.modelcontextprotocol/tasks` (polling `tasks/get`, `tasks/update`,
  không còn `tasks/result` blocking).

Nguồn: `modelcontextprotocol.io/specification/2026-07-28/basic/{versioning,transports/streamable-http}`,
`/specification/2025-11-25/basic/{lifecycle,transports}`, `/specification/latest`.

### 3.2 Đừng xây trên tasks extension

Tasks extension tồn tại (từ `2025-11-25`), nhưng bảng hỗ trợ client của chính MCP cho thấy **cột
Tasks trống ở mọi host** (Claude, VS Code, Cursor, ChatGPT…), dù tài liệu Claude Code có nhắc tới.
Kết luận thực dụng: **không** dựa vào `tasks/*`; tự mint handle và để client poll — đúng như 9 tool
người dùng đã liệt kê. Cách này còn được spec "bless" cho server không có tasks: trả handle opaque,
nhận lại làm tham số, mô tả chính sách lưu trữ trong description, lỗi handle → `isError:true`.

### 3.3 Ràng buộc thực tế của client (để thiết kế tham số)

| Client | Transport | Timeout mặc định | Ghi chú |
|---|---|---|---|
| Claude Code | stdio, http (streamable), sse (deprecated), ws | per-call `timeout` ms; mặc định rất lớn; call > 2 phút bị auto-background | description ≤ 4096 ký tự; tên tool `mcp__server__tool` |
| Codex CLI | stdio, streamable HTTP | `tool_timeout_sec` **60s** (mặc định), startup 10s | đọc `instructions` (512 ký tự đầu nên tự chứa) |
| Cursor/Grok Build | stdio, SSE, HTTP | — | `.cursor/mcp.json`, `mcpServers` |
| VS Code (Copilot) | stdio, http, sse (và `unix://`/`pipe://`) | — | `.mcp.json` portable hoặc `.vscode/mcp.json` legacy |
| Gemini CLI | stdio, SSE, Streamable HTTP | `timeout` **600000 ms** | `command`⇒stdio, `url`⇒SSE, `httpUrl`⇒HTTP; tên bị cắt 63 ký tự |
| Cline | stdio, Streamable HTTP, SSE | — | `cline_mcp_settings.json` |

Hệ quả thiết kế:
- `dsh_execute` **không** được giả định chạy lâu: mặc định trần 120–180s, cấu hình được, và khi
  quá trần thì **không kill task** mà trả `{status:'running', task_id}` để client chuyển sang poll.
  Đây là điểm quan trọng nhất về UX: Codex sẽ bỏ cuộc sau 60s, nên nó phải có đường lui.
- Description tool viết ngắn (≤ ~1.5 KB), đặt hướng dẫn "dùng `dsh_submit_task` cho việc dài" ngay
  trong description của `dsh_execute`.
- `dsh_wait_tasks` có trần cứng (mặc định 30s, tối đa 240s) và trả `timeout:true` thay vì treo.

### 3.4 JSON-RPC và schema

- JSON-RPC 2.0; stdio: mỗi message một dòng JSON, không newline bên trong, stdout **chỉ** protocol,
  log ra stderr; HTTP: POST body là một request/notification.
- `inputSchema` là JSON Schema (mặc định 2020-12), root nên `{"type":"object","additionalProperties":false}`.
- Lỗi: lỗi giao thức → `error` (`-32602` unknown tool…); lỗi nghiệp vụ → result bình thường với
  `isError: true` + text hướng dẫn model. `structuredContent` là JSON tuỳ ý (v1 nên là object).
- `content` các loại: `text`, `image`, `audio`, `resource_link`, `resource`. Ta chỉ cần `text`
  (và có thể `resource_link` cho file đã sửa).

---

## 4. Các phương án kiến trúc

### Phương án A — MCP server **trong Host plugin** (in-process)

Feature mới của bundle, chạy trong tiến trình DSH đang mở, gọi thẳng `ctx.sessionController`,
`ctx.llm`, `ctx.approval`, `ctx.permissionPresets`. Transport HTTP do plugin sở hữu.

- ✅ Không thêm tiến trình; độ trễ thấp; dùng đúng credential/model/workspace của người dùng.
- ✅ Task = Session DSH → hiện trong GUI, mở xem, phê duyệt, huỷ bằng tay; "quan sát được" là
  tính năng lớn so với một server đen.
- ✅ Tái dùng gần như toàn bộ hạ tầng plugin: config slice, route Host, credential store, state
  store, logger, test harness, UI card.
- ✅ Không phụ thuộc giao thức RPC/peer nội bộ → ít vỡ khi DSH nâng cấp.
- ⚠️ Phải tự mở cổng (hoặc mượn `webServer`), tự xác thực, tự viết MCP protocol.
- ⚠️ Chỉ chạy khi DSH đang mở (với Desktop: đúng là điều kiện thường trực).

### Phương án B — MCP server **đứng riêng** gọi `/api` của DSH

Tiến trình Node độc lập, `GET /connect?token=…` lấy cookie owner, rồi `POST /api/session/<method>`.

- ✅ Không sửa plugin; có thể là "zero-install".
- ❌ Phụ thuộc launch token/cookie nội bộ, đường dẫn RPC generated (`typert`) — hợp đồng không công
  khai cho bên thứ ba; rất dễ vỡ khi nâng cấp DSH.
- ❌ Trong Desktop/Electron, renderer đi qua IPC chứ không qua HTTP (theo `web-server.md:5`), nên
  không chắc cổng HTTP phục vụ `/api` với token; `DSH_WEB_URL` hiện tại **không** chứa token.
- ❌ Không có chỗ đặt registry task (task sống chết theo tiến trình shim); không hiện trong GUI.
- Kết luận: chỉ dùng làm **thử nghiệm nhanh** hoặc phương án dự phòng, không phải kiến trúc chính.

### Phương án C — App profile stdio, kiểu `dsh --profile mcp`

Đóng gói như `dsh-acp`: một bundle app + `cordis.patch.yml`, chạy `dsh --profile dsh-mcp`, nói MCP
trên stdio, dùng `agents`/`sessionController` của composition đó.

- ✅ UX chuẩn nhất cho MCP: `{"command":"dsh","args":["--profile","dsh-mcp"]}`; không cổng, không
  token; chạy được headless/CI; mỗi client một tiến trình riêng (cô lập tốt).
- ✅ Là bản sao tinh thần của ACP — đường đi đã được DSH chứng minh.
- ❌ Phải viết thêm một app bundle + profile (repo hiện chỉ phát hành UI bundle), cộng bộ tool
  layer thứ hai nếu không trừu tượng hoá driver.
- ❌ Không thấy/không can thiệp được các session đang mở trong GUI (writer lock, `session/writer-held`);
  người dùng mất khả năng "nhìn thấy task đang chạy" — đúng thứ A làm tốt.
- ❌ Chưa có profile `mcp` shipped; người dùng phải tạo profile + `dsh plugin add`.

### Phương án D — MCP server **trong plugin** + **stdio shim** proxy

A + một script Node ~200 dòng `tools/dsh-mcp/stdio.mjs`: nói MCP stdio với agent, chuyển tiếp
JSON-RPC sang endpoint HTTP của plugin (đọc `endpoint.json` để biết URL + đường dẫn token).

- ✅ Mọi client đều cắm được (kể cả client chỉ hỗ trợ stdio).
- ✅ Một cài đặt giao thức duy nhất (phía plugin); shim chỉ là ống dẫn.
- ✅ Vẫn giữ được toàn bộ lợi ích của A (task trong GUI, một registry).
- ⚠️ Vẫn cần DSH đang chạy.
- ⚠️ Shim phải xử lý framing stdio ↔ HTTP (không cần hiểu tool).

### Bảng so sánh

| Tiêu chí | A (plugin HTTP) | B (shim gọi /api) | C (profile stdio) | D (A + stdio shim) |
|---|---|---|---|---|
| Công sức | vừa | nhỏ (nhưng mong manh) | lớn | vừa + nhỏ |
| Ổn định khi nâng cấp DSH | cao | thấp | cao | cao |
| Chạy khi DSH không mở | ✗ | ✗ (cần web) | ✓ | ✗ |
| Task hiện trong GUI | ✓ | ✗ | ✗ | ✓ |
| Client chỉ biết stdio | ✗ (cần D) | ✓ | ✓ | ✓ |
| Bảo mật (token, loopback) | tự làm, rõ ràng | token nội bộ | không cần | như A |
| Tái dùng code hiện có | cao | thấp | trung bình | cao |
| Rủi ro kỹ thuật | cổng phụ, protocol | hợp đồng nội bộ | app bundle mới | như A |

**Khuyến nghị: A + D.** Làm engine trong plugin, phơi HTTP; thêm stdio shim cùng đợt. Giữ C như
lộ trình P3 nếu sau này cần "DSH không GUI" thật sự; loại B khỏi đường chính.

---

## 5. Thiết kế đề xuất (A + D)

### 5.1 Kiến trúc trong plugin

```
plugin/src/
  features/mcp-server.ts      mount(): config, token, transport, runner, wiring
  features/mcp-routes.ts      route cho card UI (state/token rotate/enable) — theo mẫu web-remote-routes.ts
  lib/mcp/protocol.ts         JSON-RPC 2.0 + version negotiation + framing (thuần, không phụ thuộc DSH)
  lib/mcp/tools.ts            schema + handler 9 tool, chạy trên interface McpServices (thuần, test được)
  lib/mcp/tasks.ts            TaskStore + state machine + hàng đợi (thuần, inject clock/services)
  lib/mcp/session-runner.ts   adapter thật: sessionController/llm/approval/permissionPresets/events
  lib/mcp/result.ts           đóng gói result, cắt gọt, phân trang transcript
  lib/mcp/http.ts             adapter node:http + map sang Request/Response + SSE (v2)
  client/mcp.tsx              card cấu hình: bật/tắt, cổng, URL, token, trạng thái (P2)
tools/dsh-mcp/stdio.mjs       shim stdio ↔ HTTP (~200 dòng, Node >= 20, không dependency)
plugin/test/mcp-protocol.test.ts, mcp-tools.test.ts, mcp-tasks.test.ts, mcp-http.test.ts
```

Nguyên tắc: **lõi thuần, vành mỏng**. `protocol.ts`, `tools.ts`, `tasks.ts` không import service
DSH — nhận vào interface `McpServices`, nhờ vậy test bằng fake (đúng kiểu
`plugin/test/web-remote-bridge.test.ts` đang làm với transport).

### 5.2 Transport

Hai carrier, một implement:

1. **HTTP (chính)**: ưu tiên `ctx.webServer.register({kind:'exact', path:'/mcp'})` nếu service có
   mặt (dùng chung cổng GUI, không mở cổng mới); nếu không (ví dụ composition không mount web
   server), tự `node:http.createServer` bind `127.0.0.1:<port>` (mặc định `0` = OS cấp, ghi vào
   `endpoint.json`). Cả hai cùng gọi một hàm `handleRequest(request: Request): Promise<Response>`.
2. **stdio (shim)**: `node tools/dsh-mcp/stdio.mjs` đọc `%USERPROFILE%\.dsh\personal-hub\mcp\endpoint.json`
   (`{url, pid, startedAt}`), đọc token từ file/`DSH_MCP_TOKEN`, đọc từng dòng JSON trên stdin, POST
   lên `/mcp`, in response ra stdout. Nếu endpoint chưa có, shim in lỗi ra **stderr** và thoát 1
   (không làm hỏng MCP stream).

HTTP semantics v1:
- `POST /mcp` → `application/json` (một object). Không SSE ở v1.
- Legacy: trả `Mcp-Session-Id` khi `initialize`; chấp nhận thiếu header ở request sau (lenient),
  nhưng nếu có thì phải khớp; `DELETE /mcp` → `204`; `GET /mcp` → `405`.
- Modern: request có `_meta` version, không cần session; `server/discover` trả
  `supportedVersions: ["2026-07-28","2025-11-25"]`, `capabilities.tools:{}`, `serverInfo`.
- `notifications/*` → `202` không body.
- Giới hạn body: 4 MiB (prompt), trả `-32600`/413 nếu vượt.

Đừng nhầm hai khái niệm "session": `Mcp-Session-Id` là **phiên giao thức MCP** (chỉ để giữ trạng
thái `initialize` ở legacy; modern bỏ hẳn), còn `session_id` trong tool là **phiên DSH** — thứ hiện
trong GUI và chứa lịch sử hội thoại. v1 có thể bỏ luôn `Mcp-Session-Id` (server stateless, mọi hồ
sơ nằm ở task registry + DSH session), cách này đơn giản hơn nhiều và vẫn qua được client legacy
miễn là client không bắt buộc header.

### 5.3 Xác thực và an toàn

Đây là server có quyền chạy lệnh trên máy người dùng — phải coi như RCE.

| Hạng mục | Quyết định |
|---|---|
| Bind | `127.0.0.1` cố định; từ chối `host` không phải loopback ở load (config sai → plugin không mount) |
| Token | Một token chung 32 byte, sinh ở lần mount đầu; lưu credential `DSH_MCP_TOKEN` (nếu ghi được) và luôn có bản file `<dataDir>/token` (0600) cho shim; xoay tay bằng cách xoá file rồi reload |
| Header | `Authorization: Bearer <token>`, so sánh constant-time; thiếu/sai → `401` + `WWW-Authenticate` |
| Origin | Có `Origin` mà không nằm trong allowlist → `403` (chống DNS rebinding); không có `Origin` (CLI) thì chấp nhận |
| Endpoint | `endpoint.json` chứa URL **đầy đủ tới route** + `tokenFile` + `pid`; không chứa token thô |
| Quyền | Kế thừa profile: task không tự đổi sandbox; chỉ đổi khi caller truyền `permission_preset`. Chưa có trần preset (quyết định: "kế thừa quyền của profile") |
| Workspace | `cwd` tự do vì chạy local; giới hạn `allowedRoots` để dành P2 nếu cần siết |
| Giới hạn | prompt ≤ 100 KB (đúng `PROMPT_TEXT_LIMIT` của bridge hiện có), result text ≤ 48 KB mặc định, `maxConcurrent` 3, `maxTasks` 200 |
| Audit | mỗi `tools/call` log: task_id, tool, session_id, thời lượng, kết quả (không log prompt đầy đủ) |

Ghi chú về `/connect`: đã khảo sát nhưng **không dùng** — nó cấp cookie owner cho `/api`, tức mở
toàn bộ Remote surface chứ không riêng MCP; token riêng của plugin cho phép thu hẹp quyền và log
theo từng client về sau.

### 5.4 Hợp đồng 9 tool

Quy ước chung: mọi tool trả `{ content: [{type:'text', text}], structuredContent: {...} }`; lỗi
nghiệp vụ → `isError: true` + text nêu cách sửa (retry/submit/cancel…). Không dùng JSON-RPC error
cho lỗi nghiệp vụ, trừ lỗi giao thức/không rõ tool.

#### `dsh_list_models`

| Param | Kiểu | Mặc định | Ý nghĩa |
|---|---|---|---|
| `provider` | string? | — | lọc một provider |

Trả: `{ default, providers:[{id,name,models:[{id,name,description?,reasoning?:{efforts,default_effort},badge?}],failure?}], failures[] }`.
Gọi `sessionController.modelCatalog()`; `provider` chỉ lọc phía server (catalog vẫn là nguồn duy nhất).
Text render: bảng `provider/model (effort mặc định) — mô tả`.

#### `dsh_get_model_info`

| Param | Kiểu | Bắt buộc |
|---|---|---|
| `provider` | string | ✓ |
| `model` | string | ✓ |

Trả: `{ provider, model, name, description?, context_window?, default_max_tokens?, input_modalities?,
reasoning?:{efforts,default_effort}, system_prompt_update?, tool_update?, routable, badge? }`.
Nguồn: `llm.resolveModelInfo` (chậm hơn catalog nhưng đúng năng lực), fallback entry catalog khi
resolve lỗi. **Không** trả giá (không tồn tại trong DSH).

#### `dsh_execute`

| Param | Kiểu | Mặc định | Ghi chú |
|---|---|---|---|
| `prompt` | string | — | bắt buộc, ≤ 100 KB |
| `cwd` | string? | `defaultCwd` | kiểm `allowedRoots` |
| `provider`,`model`,`reasoning_effort` | string? | model mặc định của profile, hoặc route đã cấu hình ở `mcp.provider`/`mcp.model` | phải truyền đủ cặp provider+model |
| `agent_preset` | string? | preset mặc định | |
| `permission_preset` | string? | trần `maxPreset` | `read-only`… |
| `approval` | `'never'|'ask'` | `never` | ghi đè policy của session |
| `session_id` | string? | — | nối tiếp một session cũ (phải do server tạo) |
| `timeout_ms` | number | 120000 (max 600000) | trần của **call**, không phải của task |
| `title` | string? | cắt từ prompt | hiện trong GUI |

Hành vi: tạo session (hoặc resume) → `selectModel` → preset/approval → `prompt` → pump tới
`idle`/`input-required`/trần. Task không truyền route dùng model đã cấu hình cho MCP; route không
còn trong catalog hoặc effort không được model hỗ trợ thì cảnh báo rồi chạy model mặc định của
phiên/effort mặc định của model, không làm gãy task. Kết quả:

```json
{
  "task_id": "task_0f3c…",
  "session_id": "session-…",
  "status": "completed",
  "reason": "idle",
  "final_text": "Đã sửa 3 tệp…",
  "changed_files": [{ "path": "src/a.ts", "added": 12, "removed": 3 }],
  "tool_calls": 14,
  "duration_ms": 84211,
  "transcript_cursor": 731
}
```

Nếu hết `timeout_ms` mà task chưa xong: `status:"running"`, `task_id`, `hint:"dùng dsh_get_status /
dsh_wait_tasks"` (task **vẫn chạy**). Nếu `approval:'ask'` và có approval đang chờ:
`status:"needs_input"` kèm `pending_input`.

#### `dsh_submit_task`

Như `dsh_execute` (bỏ `timeout_ms`, thêm `queue: boolean` mặc định `true`). Trả ngay:
`{ task_id, session_id, status: "queued"|"running", queue_position? }`.

#### `dsh_get_status`

`{ task_id }` → `{ task_id, status, session_id, cwd, model, created_at, updated_at, finished_at?,
queue_position?, state:{running, active, cursor}, progress:{tool_calls, assistant_messages,
last_text_excerpt, changed_files_count}, pending_input[], error?, result_ready }`.
`status ∈ queued|running|needs_input|completed|failed|cancelled`. Gọi thêm
`sessionController.state()` khi task đang chạy để phản ánh sự thật (kể cả khi DSH vừa restart).
Chấp nhận `task_ids[]` để lấy nhiều trong một call (tối đa 20).

#### `dsh_get_result`

`{ task_id, cursor?, max_chars?, include_transcript? }`.
- Task chưa xong: `isError:true`, text hướng dẫn `dsh_wait_tasks`; kèm `status`.
- Task xong: text = `final_text` (cắt theo `max_chars`, mặc định 48 KB, cờ `truncated`), structured
  = `{ status, final_text, reason, changed_files[], tool_calls, duration_ms, usage?, transcript_cursor }`.
- `include_transcript:true` → trả một trang `records:[{seq, type, at, summary}]` (tối đa 100),
  `next_cursor` để lấy tiếp. Trang lấy từ digest của registry; nếu registry mất (restart) thì dựng
  lại từ `sessionController.events()` theo trang.

#### `dsh_wait_tasks`

`{ task_ids: string[], timeout_ms?: number (≤240000, mặc định 30000), until?: 'terminal'|'any_change',
include_results?: boolean }` → `{ timed_out, tasks: [{task_id, status, last_text_excerpt,
result?}] }`. Không bao giờ treo quá trần; khi `timed_out:true` client tự gọi lại.

#### `dsh_list_tasks`

`{ status?, cwd?, limit? (≤100, mặc định 20), offset?, since? }` →
`{ tasks:[{task_id, status, title, cwd, model, created_at, updated_at, duration_ms?}], total }`.
Sắp xếp `updated_at` giảm dần. Chỉ task do MCP tạo (không lẫn session của GUI).

#### `dsh_cancel_task`

`{ task_id, reason? }` → `{ task_id, status:'cancelled'|'already-terminal', session_id }`.
Gọi `sessionController.cancel({sessionId})` (nhận `accepted`), đánh dấu registry, chờ tới khi
`state.running === false` (tối đa 10s) rồi trả. Idempotent.

#### `instructions` và mẹo tương thích client

`initialize` (legacy) và `server/discover` (modern) nên trả `instructions` — Claude Code và Codex
đều đọc field này như hướng dẫn cấp server. Nội dung đề xuất (ngắn, tự chứa):

```text
DeepSeek Harness is a coding agent you can delegate to. Work happens in a DSH session that the
user can watch in the DSH app. dsh_list_models → pick a model → dsh_execute for short work.
For anything that may exceed ~60 seconds use dsh_submit_task, then dsh_wait_tasks (returns
timed_out instead of hanging) and dsh_get_result. Pass session_id to continue a previous
session. dsh_get_result with include_transcript pages long output; do not dump whole transcripts.
```

Thêm: thứ tự `tools/list` cố định (deterministic); description mỗi tool ≤ 1.5 KB; không dùng
`$ref` chéo trong `inputSchema` (Gemini CLI strip `$schema`/`additionalProperties`); `title` của
task gán qua `sessionController.rename({sessionId, title})` sau khi tạo để GUI dễ đọc.

### 5.5 Task registry & vòng đời

**Đơn vị:** 1 task = 1 Session DSH (mặc định) + 0..n lượt prompt (khi client truyền `session_id` để
nối tiếp, các lượt đó thuộc cùng task hoặc tạo task mới tuỳ chọn `continue_task`).

**State machine:**

```
queued ──► running ──► completed
              │  ▲
              │  └──── needs_input ──(người dùng trả lời trong GUI)──┐
              │                 │                                    │
              ├──► failed      └──(quá hạn chờ / bị huỷ)──► cancelled ◄┘
              └──► cancelled
```

- `needs_input` **không** terminal: task vẫn giữ session; `dsh_wait_tasks` trả tiếp khi người dùng
  phê duyệt/trả lời trong GUI (nếu `approval:'ask'`).
- Chỉ terminal mới có `finished_at` và `final_text`; `cancelled` giữ phần text đã có.

**Runner (mỗi task một "pump"):** bám đúng `runPrompt`/`pump` của Telegram:

```ts
const before = await sessionController.state({ sessionId })
const sink = beginTurn(sessionId, before.cursor)           // đăng ký nhận session/event
try {
  await sessionController.prompt({ requestId, sessionId, mode:'queue',
      content:[{type:'text', text}], clientTimeZone })
  while (!aborted) {
    const wait = await sessionController.wait({ sessionId, timeoutMs: 15_000,
        afterSeq, maxMessages: 50 })
    afterSeq = wait.state.cursor
    if (wait.reason === 'idle') return complete()
    if (wait.reason === 'input-required') markNeedsInput(wait.state.pendingInput)
    if (deadlinePassed) return stillRunning()               // KHÔNG kill task
  }
} finally { endTurn(sink) }
```

- Nguồn tiến độ: `ctx.on('session/event', …)` (như `turn-report.ts`) là chính; `wait.output.records`
  là lưới an toàn.
- Huỷ: `AbortController` của task + `sessionController.cancel`.
- **Giới hạn đồng thời**: `maxConcurrent` (mặc định 3); vượt → `queued` FIFO, `queue_position`.
- **Session đang bận**: nếu `state.running` hoặc đã có task khác giữ session → `queue:true` thì xếp
  hàng, ngược lại `isError` với `session-busy` + gợi ý `session_id` khác.
- **Dọn dẹp**: task terminal giữ registry (mặc định 24h hoặc 200 task gần nhất); session DSH vẫn còn
  trong lịch sử GUI (không xoá — DSH chưa có API xoá session). Bản triển khai lưu **record bền vững**
  (`sessions.json`) cho các chat server tự tạo, rồi `dsh_cleanup` / nút trong thẻ / lịch `mcp.cleanup`
  lưu trữ chat, xoá worktree và xoá nhánh local khi nhánh không còn commit chưa gộp. Không cần
  dispose Agent: để DSH tự quản theo vòng đời session; nếu API `AgentHandle.dispose` khả dụng qua
  `agents`/`agentLoop` thì thêm TTL "đóng agent sau N phút idle" ở P2.
- **Bền**: `tasks.json` qua `JsonStateStore` (đã có sẵn, ghi atomic chịu Windows EBUSY). Khi plugin
  load lại: task `running` được đánh dấu `interrupted` và được đối chiếu với `sessionController.state`
  để hoặc resume pump, hoặc kết thúc `failed` với `reason:'host-restart'`.

Hình dạng bản ghi (transcript chỉ là vòng đệm N dòng cuối; lịch sử đầy đủ nằm trong Session log của
DSH, đọc lại được bằng `sessionController.events`):

```jsonc
{
  "version": 1,
  "tasks": [{
    "task_id": "task_0f3c…",
    "session_id": "session-…",
    "status": "running",
    "title": "Fix failing tests in src/parser",
    "prompt_preview": "Inspect the repo and fix the failing tests…",  // ≤ 500 ký tự
    "cwd": "C:\\work\\repo",
    "provider": "deepseek-official",
    "model": "deepseek-v4-pro",
    "reasoning_effort": "high",
    "permission_preset": "workspace-write",
    "approval": "never",
    "created_at": 1793000000000,
    "updated_at": 1793000042000,
    "cursor": 412,
    "transcript": [
      { "seq": 407, "type": "tool/call", "at": 1793000039000, "summary": "edit src/parser.ts" }
    ],
    "changed_files": [{ "path": "src/parser.ts", "added": 12, "removed": 3 }],
    "error": null
  }]
}
```

### 5.6 Kết quả, cắt gọt, ngân sách context

- `final_text`: lấy từ `turn-report.finish()` (đã gộp assistant message cuối, bỏ phần narration).
- `changed_files`: `workspaceChanges.summary(sessionId, seq)` (đã dùng ở `turn-report.ts:196`);
  fallback: đếm từ event `tool/call` (`edit`/`write`/`bash`).
- `usage`: nếu có `tokenMeter.contextPressure(session)` thì trả `{pressure_tokens, context_window}`;
  không có thì bỏ (đừng bịa token).
- Transcript: **không** trả toàn bộ. Digest 1 dòng/sự kiện, phân trang bằng `cursor` (seq). Đây là
  cách duy nhất để không nổ context của agent gọi.
- Mọi field text dài đều có cờ `truncated: true` và `next_cursor`/`hint`.

### 5.7 Approval, question, và "needs_input"

- Mặc định `approval:'never'` (fail-closed, không treo) + `permission_preset` mặc định lấy từ
  config; profile hiện tại đặt default `danger-full-access` nên task chạy trơn — nhưng đây là lựa
  chọn của người dùng, phải ghi rõ trong README.
- `approval:'ask'`: task có thể dừng ở `needs_input`. Người dùng mở đúng session đó trong GUI để
  phê duyệt/trả lời; MCP client thấy `needs_input` và tiếp tục `dsh_wait_tasks`.
- **V2 (không nằm trong 9 tool):** thêm `dsh_pending_input`/`dsh_answer` để client ngoài trả lời
  trực tiếp — cần đăng ký answerer vào waterfall `approval/request`/`user-questions/request` giống
  `web-remote-bridge.ts` đang làm (nó forward sang relay khi có client theo dõi). Để dành, vì nó mở
  thêm bề mặt bảo mật.

### 5.8 Cấu hình plugin

Thêm slice `mcp` vào `HubConfig` (`plugin/src/lib/config.ts`), normalize không ném lỗi như các slice
khác:

```jsonc
{
  "mcp": {
    "enabled": true,                // mặc định false: mở cổng là hành động có chủ ý
    "transport": "auto",            // auto = mượn web server của DSH khi có, không thì listener riêng
    "host": "127.0.0.1",            // chỉ loopback; giá trị khác thì feature không mount
    "port": 0,                      // 0 = OS cấp (chỉ dùng cho listener)
    "path": "/mcp",
    "dataDir": "",                  // mặc định <DSH_HOME>/personal-hub/mcp
    "defaultCwd": "",               // mặc định workingDirectory.defaultDirectory
    "maxConcurrent": 3,
    "maxTasks": 200,
    "taskTtlHours": 24,
    "approval": "never",            // never | ask
    "executeTimeoutMs": 120000,
    "waitTimeoutMs": 30000,
    "maxResultChars": 49152,
    "allowedOrigins": []            // rỗng = chỉ nhận request không có Origin
  }
}
```

Feature tự mount khi `enabled` (giống Web Remote: card cấu hình là nơi bật lại), log URL + đường
dẫn `endpoint.json`, và ghi `status.json` (state, số task, lỗi gần nhất) để debug — cùng mẫu
`publishStatus` của Telegram/Web Remote.

### 5.9 Cấu hình phía client (mẫu)

```jsonc
// Claude Code — .mcp.json ở root dự án (HTTP)
{ "mcpServers": { "dsh": {
  "type": "http",
  "url": "http://127.0.0.1:50710/mcp",
  "headers": { "Authorization": "Bearer ${DSH_MCP_TOKEN}" }
} } }

// Claude Code — stdio qua shim
{ "mcpServers": { "dsh": {
  "command": "node",
  "args": ["C:/path/to/doct-dsh-plugin/tools/dsh-mcp/stdio.mjs"]
} } }
```

```toml
# Codex CLI — ~/.codex/config.toml
[mcp_servers.dsh]
command = "node"
args = ["C:/path/to/doct-dsh-plugin/tools/dsh-mcp/stdio.mjs"]
tool_timeout_sec = 120      # 60s mặc định là quá ngắn cho coding task
startup_timeout_sec = 20
```

```jsonc
// Cursor — .cursor/mcp.json
{ "mcpServers": { "dsh": { "type": "stdio", "command": "node",
  "args": ["C:/path/to/doct-dsh-plugin/tools/dsh-mcp/stdio.mjs"] } } }

// Gemini CLI — ~/.gemini/settings.json (httpUrl = Streamable HTTP, url = SSE)
{ "mcpServers": { "dsh": {
  "httpUrl": "http://127.0.0.1:50710/mcp",
  "headers": { "Authorization": "Bearer ${DSH_MCP_TOKEN}" },
  "timeout": 180000
} } }

// Google Antigravity — ~/.gemini/config/mcp_config.json (hoặc .agents/mcp_config.json)
{ "mcpServers": { "dsh": {
  "serverUrl": "http://127.0.0.1:50710/mcp",   // chỉ Streamable HTTP
  "headers": { "Authorization": "Bearer <token>" },
  "timeoutSeconds": 600                        // mặc định 180s mỗi tool call
} } }
```

Lưu ý: nếu dùng HTTP + Desktop, cổng có thể đổi mỗi lần mở (GUI hiện tại 50710, mặc định `dsh web`
là 3080). Vì vậy shim + `endpoint.json` là đường ổn định nhất; hoặc ghim `port` trong config. Riêng
Antigravity chỉ nhận Streamable HTTP (`serverUrl`, không phải `httpUrl`/`sseUrl`); hướng dẫn đầy đủ ở
[`huong-dan-antigravity-mcp.md`](huong-dan-antigravity-mcp.md).

### 5.10 Ánh xạ tool → lời gọi service (để code thẳng)

| Tool | Lời gọi |
|---|---|
| `dsh_list_models` | `sessionController.modelCatalog()`; lọc theo `provider` |
| `dsh_get_model_info` | `llm.resolveModelInfo(provider, model, signal)`; fallback catalog |
| `dsh_execute` / `dsh_submit_task` | `sessionController.create({cwd, agentPreset})` → `selectModel` → `permissionPresets.set(sessions.get(id), preset)` + `approval.setPolicy(agents.get(id), policy)` → `prompt` → `wait` loop; nghe `session/event` |
| `dsh_get_status` | registry + `sessionController.state({sessionId})` |
| `dsh_get_result` | `turn-report` digest + `sessionController.events({address:{kind:'session',sessionId}, maxMessages, beforeSeq})` + `workspaceChanges.summary(sessionId, seq)` |
| `dsh_wait_tasks` | registry waiters (event-driven), không poll dày |
| `dsh_list_tasks` | registry |
| `dsh_cancel_task` | `sessionController.cancel({sessionId})` + registry |

---

## 6. Kiểm thử

Triết lý hiện có của repo: **fake ở vành, thật ở lõi**. Giữ nguyên.

| Tầng | Cách test | File |
|---|---|---|
| Protocol | `initialize` legacy/modern, version negotiation, header mismatch, unknown method, `notifications/cancelled`, body quá lớn | `mcp-protocol.test.ts` |
| Tools | gọi handler với `McpServices` giả; snapshot `tools/list` (schema ổn định); assert `isError` đúng chỗ | `mcp-tools.test.ts` |
| Task | state machine, FIFO, maxConcurrent, `needs_input` → resume, cancel idempotent, restart → `interrupted` | `mcp-tasks.test.ts` |
| HTTP | dựng handler trên `Request`/`Response` thuần (không mở cổng); auth/Origin/bearer; 202 cho notification | `mcp-http.test.ts` |
| Route card | theo mẫu `web-remote-routes.test.ts` với `connection.fetch` giả | `mcp-routes.test.ts` |
| E2E thủ công | `node tools/dsh-mcp/stdio.mjs` + một client thật (Claude Code/Codex), chạy 1 task sửa file nhỏ, kiểm tra task hiện trong GUI | checklist trong README |

Không cần SDK `@modelcontextprotocol/sdk`: gói này **có** trong `node_modules` của bản cài DSH
(`@modelcontextprotocol/client`, và `server` chỉ ở devDeps) nhưng plugin không được import gói của
DSH. MCP framing chỉ là JSON-RPC trên newline — tự viết ~200 dòng là rẻ hơn phụ thuộc.

---

## 7. Lộ trình

| Pha | Nội dung | Nghiệm thu | Trạng thái |
|---|---|---|---|
| **P0** | Protocol core + auth + HTTP route + `tools/list` + `dsh_list_models` + `dsh_get_model_info` + `dsh_execute` | Một client MCP thật gọi `dsh_execute` sửa 1 tệp; `dsh_list_models` khớp GUI | ✅ đã có (kèm test) |
| **P1** | Task registry + `submit/status/result/wait/list/cancel` + hàng đợi | 3 task song song, 1 task huỷ giữa chừng | ✅ đã có (in-memory); persist/restart recovery còn lại |
| **P2** | stdio shim + card UI + SSE progress | Claude Code (stdio) và Claude Code (http) đều chạy | ⬜ chưa |
| **P3** | (Tuỳ chọn) app profile `dsh --profile mcp`; answerer approval từ MCP; đa token | `dsh --profile dsh-mcp` phục vụ cùng 9 tool, không cần GUI | ⬜ chưa |

Ước lượng còn lại: persistence/restart recovery ~1 ngày; shim + card ~2 ngày; P3 ~3–5 ngày.

---

## 8. Rủi ro & câu hỏi mở

| Rủi ro | Ảnh hưởng | Xử lý |
|---|---|---|
| Cổng thay đổi mỗi lần mở (Desktop) | client HTTP cấu hình cứng sẽ hỏng | `endpoint.json` + shim stdio làm mặc định; hoặc ghim `port` |
| Client timeout ngắn (Codex 60s) | `dsh_execute` trả sớm, client tưởng lỗi | trả `status:'running'` + `task_id`; description nói rõ dùng `submit` |
| MCP revision trôi (2026-07-28 vs 2025-11-25) | client mới/cũ không nói chuyện được | dual-era ngay từ P0; test cả hai |
| Task chạy với `danger-full-access` | rủi ro ghi đè | `maxPreset` + `allowedRoots` + khuyến nghị `workspace-write` |
| Phiên bị GUI giữ (writer lock) | resume `session_id` lỗi `writer-held` | chỉ cho `session_id` do MCP tạo; lỗi rõ ràng |
| Agent DSH chết giữa task | task treo | watchdog `state.running` sai lệch + `api-session/error`; đánh `failed` |
| Nâng cấp DSH đổi `sessionController` | vỡ runner | đã có tiền lệ guard `SUPPORTED_METHODS` trong `web-remote.ts:173`; giữ cùng kiểu feature-detect |
| Token rò qua log/client config | RCE | token riêng, không log, xoay được, chỉ loopback |

Quyết định đã chốt (2026-12-05):

| Câu hỏi | Quyết định | Hệ quả trong code |
|---|---|---|
| Chạy ở đâu | **Desktop đang mở** (phương án A, in-process) | Feature mount trong bundle; mượn `ctx.webServer` khi có, fallback listener loopback |
| Quyền mặc định | **Kế thừa quyền của profile** | Không tự đổi preset; `approval` mặc định `never` theo cấu hình; caller có thể truyền `permission_preset` |
| Nhìn thấy task trong GUI | **Có** | 1 task = 1 Session DSH; task được đặt `title` để dễ nhận trong danh sách phiên |
| Nhiều client/token | **Không quan trọng** (local-only) | Một token chung; giới hạn loopback + Origin; đa token để P3 |

Câu hỏi còn lại cho P2/P3: có cần stdio shim ngay không (cho client chỉ hỗ trợ stdio), và có cần
persist task qua lần khởi động lại DSH không.

---

## 9. Phụ lục

### 9.1 Đường dẫn nguồn đã đọc

Thư mục cài (`$A`): `C:\Users\caodo\AppData\Local\Programs\DeepSeek Harness\resources\app.asar\dsh`

- `$A\node_modules\@deepseek-ai\dsh-api-session-controller\src\types.ts` — hợp đồng session.
- `$A\node_modules\@deepseek-ai\dsh-api-session-controller\README.md` — semantics create/prompt/
  cancel/wait, access control.
- `$A\node_modules\@deepseek-ai\dsh-llm\src\types.ts` — `LlmResolvedModelInfo`, catalog.
- `$A\node_modules\@deepseek-ai\dsh-acp\README.md`, `dsh-acp-app\cordis.patch.yml` — tiền lệ server
  JSON-RPC stdio.
- `$A\node_modules\@deepseek-ai\dsh-headless\README.md` — mô hình task một lần, `--json`, exit code.
- `$A\node_modules\@deepseek-ai\dsh\docs\subsystems\web-server.md` — `webServer.register`, bind,
  "carrier owns no authentication".
- `$A\node_modules\@deepseek-ai\dsh\docs\subsystems\approval.md`, `permission-presets.md` — policy
  và preset.
- `$A\node_modules\@deepseek-ai\dsh\docs\subsystems\jobs.md` — vì sao không dùng `jobs`.
- `$A\node_modules\@deepseek-ai\dsh\README.md` — CLI (`--profile`, `plugin`, `--dump-config`).
- `$A\node_modules\@deepseek-ai\dsh-client-connection\README.md` — launch token, `/connect`,
  cookie, Host/Origin fence, 403 cho exact route không owner.
- `$A\node_modules\@deepseek-ai\dsh-mcp-client\README.md` + `src/tools.ts` — chiều MCP client.

Trong repo này:
- `plugin/src/features/telegram-remote.ts:985-1150` — vòng prompt/wait chuẩn.
- `plugin/src/lib/turn-report.ts` — đọc event, `finish()`, `workspaceChanges.summary`.
- `plugin/src/lib/web-remote-bridge.ts` — wrapper `sessionController` + approval/question answerer.
- `plugin/src/features/web-remote-routes.ts` — mẫu route Host cho card.
- `plugin/src/lib/state-store.ts` — `JsonStateStore` ghi atomic cho Windows.

MCP:
- `https://modelcontextprotocol.io/specification/latest` (→ `2026-07-28`).
- `https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning`
- `https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http`
- `https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle`
- `https://modelcontextprotocol.io/specification/2025-11-25/basic/transports`
- `https://modelcontextprotocol.io/specification/2026-07-28/server/tools`
- `https://modelcontextprotocol.io/specification/2025-11-25/basic/utilities/tasks`
- `https://code.claude.com/docs/en/mcp`, `https://learn.chatgpt.com/docs/extend/mcp`,
  `https://code.visualstudio.com/docs/agents/reference/mcp-configuration`,
  `https://github.com/google-gemini/gemini-cli/blob/main/docs/tools/mcp-server.md`,
  `https://docs.cline.bot/mcp/mcp-overview`

### 9.2 Ví dụ `tools/list` (rút gọn, đúng tên người dùng yêu cầu)

```json
{
  "jsonrpc": "2.0", "id": 2,
  "result": {
    "tools": [
      { "name": "dsh_list_models",
        "description": "List models available to DeepSeek Harness, grouped by provider. Use dsh_get_model_info for context window and capabilities.",
        "inputSchema": { "type": "object", "additionalProperties": false,
          "properties": { "provider": { "type": "string", "description": "Only list this provider" } } } },
      { "name": "dsh_get_model_info",
        "description": "Capabilities of one provider/model: context window, default max output, reasoning efforts, input modalities.",
        "inputSchema": { "type": "object", "additionalProperties": false,
          "required": ["provider", "model"],
          "properties": { "provider": { "type": "string" }, "model": { "type": "string" } } } },
      { "name": "dsh_execute",
        "description": "Run a coding task in a DeepSeek Harness session and wait up to timeout_ms. For long work prefer dsh_submit_task then dsh_wait_tasks; if this returns status=running the task continues in the background.",
        "inputSchema": { "type": "object", "additionalProperties": false,
          "required": ["prompt"],
          "properties": {
            "prompt": { "type": "string" },
            "cwd": { "type": "string" },
            "provider": { "type": "string" }, "model": { "type": "string" },
            "reasoning_effort": { "type": "string" },
            "agent_preset": { "type": "string" },
            "permission_preset": { "type": "string", "enum": ["read-only", "workspace-write", "danger-full-access"] },
            "approval": { "type": "string", "enum": ["never", "ask"], "default": "never" },
            "session_id": { "type": "string" },
            "timeout_ms": { "type": "integer", "minimum": 1000, "maximum": 600000 },
            "title": { "type": "string" }
          } } },
      { "name": "dsh_submit_task",
        "description": "Start a coding task in DeepSeek Harness and return a task_id immediately. Use dsh_wait_tasks then dsh_get_result.",
        "inputSchema": { "type": "object", "additionalProperties": false,
          "required": ["prompt"],
          "properties": {
            "prompt": { "type": "string" }, "cwd": { "type": "string" },
            "provider": { "type": "string" }, "model": { "type": "string" },
            "reasoning_effort": { "type": "string" }, "agent_preset": { "type": "string" },
            "permission_preset": { "type": "string", "enum": ["read-only", "workspace-write", "danger-full-access"] },
            "approval": { "type": "string", "enum": ["never", "ask"], "default": "never" },
            "session_id": { "type": "string" }, "title": { "type": "string" },
            "queue": { "type": "boolean", "default": true }
          } } },
      { "name": "dsh_get_status",
        "description": "Status and progress of one or more tasks.",
        "inputSchema": { "type": "object", "additionalProperties": false,
          "properties": {
            "task_id": { "type": "string" },
            "task_ids": { "type": "array", "maxItems": 20, "items": { "type": "string" } }
          } } },
      { "name": "dsh_get_result",
        "description": "Final answer of a finished task, with cursor-paged transcript. Use dsh_wait_tasks first when the task is still running.",
        "inputSchema": { "type": "object", "additionalProperties": false,
          "required": ["task_id"],
          "properties": {
            "task_id": { "type": "string" }, "cursor": { "type": "integer", "minimum": 0 },
            "max_chars": { "type": "integer", "minimum": 1000, "maximum": 1048576 },
            "include_transcript": { "type": "boolean", "default": false }
          } } },
      { "name": "dsh_wait_tasks",
        "description": "Wait up to timeout_ms for tasks to finish or change. Returns timed_out=true instead of hanging; call again to keep waiting.",
        "inputSchema": { "type": "object", "additionalProperties": false,
          "required": ["task_ids"],
          "properties": {
            "task_ids": { "type": "array", "minItems": 1, "maxItems": 20, "items": { "type": "string" } },
            "timeout_ms": { "type": "integer", "minimum": 1000, "maximum": 240000, "default": 30000 },
            "until": { "type": "string", "enum": ["terminal", "any_change"], "default": "terminal" },
            "include_results": { "type": "boolean", "default": false }
          } } },
      { "name": "dsh_list_tasks",
        "description": "List tasks created through this MCP server, newest first.",
        "inputSchema": { "type": "object", "additionalProperties": false,
          "properties": {
            "status": { "type": "string", "enum": ["queued", "running", "needs_input", "completed", "failed", "cancelled"] },
            "cwd": { "type": "string" }, "limit": { "type": "integer", "minimum": 1, "maximum": 100, "default": 20 },
            "offset": { "type": "integer", "minimum": 0 }, "since": { "type": "integer" }
          } } },
      { "name": "dsh_cancel_task",
        "description": "Cancel a running task. Idempotent.",
        "inputSchema": { "type": "object", "additionalProperties": false,
          "required": ["task_id"],
          "properties": { "task_id": { "type": "string" }, "reason": { "type": "string" } } } }
    ]
  }
}
```

(Ghi chú: ví dụ rút gọn description; khi viết code thật mỗi tool khai báo schema đầy đủ tại chỗ.
Tránh `$ref` chéo vì Gemini CLI strip `$schema`/`additionalProperties` và nhiều client không deref.)

### 9.3 Bảng thuật ngữ nhanh

| Thuật ngữ | Nghĩa trong tài liệu này |
|---|---|
| Task | Một nhiệm vụ do agent ngoài giao, có `task_id`, ánh xạ 1-1 tới một Session DSH |
| Session | Đơn vị hội thoại/agent của DSH (`session-…`), có log bền, hiện trong GUI |
| Turn | Một lượt chạy của agent trong Session (prompt → tool/model → `turn/end`) |
| Pump | Vòng `wait` + đọc event để biết turn đã xong |
| needs_input | Task đang chờ người dùng phê duyệt/trả lời trong GUI |
| Dual-era | Server nói được cả MCP `2025-11-25` (handshake) và `2026-07-28` (stateless) |

---

## 10. Trạng thái triển khai (P0 + P1 in-memory)

Đã viết trong bundle `@onetwoten/doct-dsh-plugin`:

| Tệp | Nội dung |
|---|---|
| [`plugin/src/lib/mcp/protocol.ts`](../plugin/src/lib/mcp/protocol.ts) | JSON-RPC, dual-era (legacy `initialize` + modern `_meta`/`server/discover`), cancel, `tools/list`/`tools/call` |
| [`plugin/src/lib/mcp/http.ts`](../plugin/src/lib/mcp/http.ts) | Bearer + Origin + loopback gate, Fetch handler, adapter cho `webServer.register` và listener riêng, header modern |
| [`plugin/src/lib/mcp/tools.ts`](../plugin/src/lib/mcp/tools.ts) | 9 tool + schema + `instructions` |
| [`plugin/src/lib/mcp/tasks.ts`](../plugin/src/lib/mcp/tasks.ts) | Task registry, state machine, hàng đợi, digest transcript, kết quả |
| [`plugin/src/lib/mcp/driver.ts`](../plugin/src/lib/mcp/driver.ts) | Adapter `sessionController`/`llm`/`approval`/`permissionPresets`/`workspaceChanges` |
| [`plugin/src/features/mcp-server.ts`](../plugin/src/features/mcp-server.ts) | Mount: token, transport, endpoint/status file, event subscription, teardown |
| [`plugin/test/mcp-*.test.ts`](../plugin/test/) | Protocol, HTTP, tools/tasks, và smoke test trên `dist/index.js` |

Đã kiểm: `tsc` sạch, 393 test cũ vẫn chạy (một test Windows-only có sẵn `git-worktree-rpc` fail vì
regex dùng `/`), 34 test MCP mới pass, build `dist/index.js` thành công.

### Bật server

Thêm vào hàng `personal-hub` trong `$DSH_HOME/profiles/desktop/cordis.patch.yml` (hoặc qua cấu hình
plugin), rồi reload/khởi động lại DSH:

```yaml
- id: personal-hub
  name: "@onetwoten/doct-dsh-plugin"
  config:
    mcp:
      enabled: true
      port: 0        # bỏ trống để OS cấp cổng; URL thật nằm trong endpoint.json
```

Sau khi bật:

- `%USERPROFILE%\.dsh\personal-hub\mcp\endpoint.json` — URL đầy đủ tới `/mcp` + đường dẫn token.
- `%USERPROFILE%\.dsh\personal-hub\mcp\token` — bearer token.
- `%USERPROFILE%\.dsh\personal-hub\mcp\status.json` — trạng thái, lỗi gần nhất, số task.

Kiểm nhanh bằng PowerShell:

```powershell
$endpoint = Get-Content "$env:USERPROFILE\.dsh\personal-hub\mcp\endpoint.json" | ConvertFrom-Json
$token = (Get-Content "$env:USERPROFILE\.dsh\personal-hub\mcp\token").Trim()
Invoke-RestMethod -Uri $endpoint.url -Method Post `
  -Headers @{ Authorization = "Bearer $token" } -ContentType 'application/json' `
  -Body '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

### Cấu hình client (HTTP)

```jsonc
// Claude Code — .mcp.json
{ "mcpServers": { "dsh": {
  "type": "http",
  "url": "http://127.0.0.1:<cổng>/mcp",
  "headers": { "Authorization": "Bearer <token>" }
} } }
```

Codex CLI dùng `[mcp_servers.dsh]` + `url`/`bearer_token_env_var`; Cursor/VS Code dùng
`mcpServers` với `url` + `headers`; Google Antigravity dùng `serverUrl` + `headers` +
`timeoutSeconds` (xem [hướng dẫn Antigravity](huong-dan-antigravity-mcp.md)). Nếu `endpoint.json`
cho thấy `transport: "web-server"`, URL nằm trên chính cổng GUI (ví dụ
`http://127.0.0.1:50710/mcp`).

### Giới hạn còn lại của bản này

- Registry task **in-memory**: khởi động lại DSH thì `dsh_get_status` mất task (Session vẫn còn
  trong lịch sử GUI); persistence là việc của P2.
- Chưa có stdio shim: client chỉ hỗ trợ stdio phải chờ P2 (hoặc dùng transport HTTP nếu hỗ trợ).
- `approval: "ask"` dừng ở `needs_input` và phải trả lời trong GUI; chưa có tool trả lời approval.
- `dsh_get_result` trả `final_text` ở dạng snapshot; transcript lấy từ digest in-memory (trang theo
  `cursor`), không đọc lại toàn bộ Session log sau restart.
- Chưa có card UI riêng trong DSH; cấu hình qua file patch như trên.
