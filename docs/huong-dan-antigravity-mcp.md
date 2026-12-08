# Hướng dẫn — dùng DSH làm subagent cho Antigravity qua MCP

Google Antigravity gọi được MCP server `dsh` của plugin, nên agent chính có thể giao việc khám phá
codebase, sửa code, chạy test… cho DSH thay vì tự đọc/ghi file. Mỗi task DSH là một Session thật
trong GUI, nên bạn theo dõi và tiếp quản được.

Trang này gồm: cấu hình MCP cho Antigravity, cách nạp bộ **quy tắc điều phối** bắt buộc giao việc
cho DSH, và các lỗi thường gặp. Bộ quy tắc sẵn dán nằm ở
[`antigravity-global-rules.md`](antigravity-global-rules.md).

## 0. Điều kiện

- Plugin đã bật MCP server (xem
  [`plugin/README.md` §13](../plugin/README.md#13-mcp-server--agent-khác-gọi-vào-dsh)).
  Server chỉ bind `127.0.0.1`, mặc định tắt, có bearer token riêng.
- Antigravity bản có MCP (App, CLI hoặc IDE). Remote MCP server của Antigravity **chỉ nhận
  Streamable HTTP**; HTTP+SSE cũ và các trường `httpUrl`/`sseUrl` không dùng được.
- **Remote Agents** của Antigravity chạy ngoài máy nên không gọi được `127.0.0.1`. Dùng App/CLI/IDE
  chạy cục bộ; chưa có stdio shim để đi qua môi trường khác.

## 1. Lấy URL và token

Khi server chạy, plugin ghi bốn tệp vào `$DSH_HOME/personal-hub/mcp/` (mặc định `~/.dsh/...`,
Windows là `%USERPROFILE%\.dsh\...`):

| Tệp | Nội dung |
|---|---|
| `endpoint.json` | `url` đầy đủ tới `/mcp`, `transport` (`web-server` hoặc `listener`), `tokenFile`, phiên bản giao thức |
| `token` | Bearer token sinh ở lần mount đầu (quyền `0600`) |
| `status.json` | `state`, lỗi gần nhất, số task đang chạy |
| `sessions.json` | Chat do server tạo, trạng thái task, lần dọn gần nhất — dùng cho `dsh_cleanup` |

```bash
# macOS / Linux
cat ~/.dsh/personal-hub/mcp/endpoint.json
cat ~/.dsh/personal-hub/mcp/token
```

```powershell
# Windows
Get-Content "$env:USERPROFILE\.dsh\personal-hub\mcp\endpoint.json"
Get-Content "$env:USERPROFILE\.dsh\personal-hub\mcp\token"
```

Cổng có thể đổi sau mỗi lần khởi động DSH (nhất là khi `transport` là `web-server` và DSH dùng cổng
GUI ngẫu nhiên). Muốn cấu hình Antigravity ổn định, ghim cổng riêng trong `cordis.patch.yml`:

```yaml
- id: personal-hub
  name: "@onetwoten/doct-dsh-plugin"
  config:
    mcp:
      enabled: true
      transport: listener   # cổng riêng, không mượn cổng GUI
      port: 50711           # cố định; bỏ trống/0 = OS cấp
```

## 2. Cấu hình MCP cho Antigravity

Đặt server vào một trong hai tệp (cùng schema):

- Toàn cục: `~/.gemini/config/mcp_config.json`
- Theo workspace: `<workspace>/.agents/mcp_config.json`

```json
{
  "mcpServers": {
    "dsh": {
      "serverUrl": "http://127.0.0.1:50711/mcp",
      "headers": {
        "Authorization": "Bearer <token>"
      },
      "timeoutSeconds": 600
    }
  }
}
```

Lưu ý:

- `serverUrl` (hoặc `url`) là trường đúng cho Streamable HTTP. **Không** dùng `httpUrl`.
- `timeoutSeconds` mặc định `180` cho mỗi tool call; `600` cho phép một lần chờ dài 10 phút.
  Antigravity vẫn báo lỗi `MCP tool call to server "dsh" timed out after ...` nếu vượt trần.
  Bộ quy tắc bên dưới giả định trần mặc định 3 phút; nâng trần không thay đổi lời khuyên chia task
  ngắn và dùng `dsh_submit_task` cho việc dài.
- Giữ token trong tệp cấu hình cục bộ, không commit. Nếu token đổi, sửa lại header.
- Giao diện quản lý: App có **Customizations → MCP Servers**, IDE có **… → MCP Servers** trong agent
  side panel (bật/tắt, restart, xem đường dẫn cấu hình). CLI thêm nhanh bằng:

  ```bash
  agy mcp add --type http -H "Authorization: Bearer <token>" dsh http://127.0.0.1:50711/mcp
  ```

  rồi sửa `timeoutSeconds` trong `mcp_config.json` (lệnh `agy mcp add` không có cờ timeout).

### Lazy và eager loading

Antigravity mặc định **lazy-load** tool: khi kết nối, nó ghi schema từng tool vào
`<app-data-dir>/mcp/dsh/*.json`, chỉ đưa tên tool vào system prompt, và agent gọi qua
`call_mcp_tool` với `ServerName`, `ToolName`, `Arguments`. Đây là chế độ khớp với bộ quy tắc bên
dưới (quy tắc gọi qua `call_mcp_tool`), và tiết kiệm token nhất — giữ nguyên.

Nếu muốn gọi trực tiếp `mcp_dsh_dsh_execute` mà không qua bước đọc schema, bật eager cho vài tool
dùng thường xuyên (đánh đổi token mỗi lượt):

```json
{
  "mcpServers": {
    "dsh": {
      "serverUrl": "http://127.0.0.1:50711/mcp",
      "headers": { "Authorization": "Bearer <token>" },
      "timeoutSeconds": 600,
      "tools": {
        "dsh_execute": { "eager": true },
        "dsh_submit_task": { "eager": true },
        "dsh_wait_tasks": { "eager": true }
      }
    }
  }
}
```

## 3. Nạp quy tắc điều phối

Bộ quy tắc ở [`antigravity-global-rules.md`](antigravity-global-rules.md) là Markdown thuần, không
frontmatter. Có ba cách nạp:

| Phạm vi | Đường dẫn | Ghi chú |
|---|---|---|
| Toàn cục, luôn bật | `~/.gemini/AGENTS.md` hoặc `~/.gemini/config/AGENTS.md` | Dán nguyên văn; `AGENTS.md`/`GEMINI.md` không dùng frontmatter |
| Toàn cục, module | `~/.gemini/config/rules/dsh-delegation.md` | **Bắt buộc** frontmatter YAML |
| Theo workspace | `<workspace>/AGENTS.md`, `<workspace>/.agents/AGENTS.md` hoặc `.agents/rules/*.md` | `.agents/rules/` cũng bắt buộc frontmatter |

Với `~/.gemini/config/rules/dsh-delegation.md`, thêm frontmatter lên đầu tệp:

```yaml
---
trigger: always_on
description: "Bắt buộc giao việc codebase cho MCP server dsh; cấm tự đọc/sửa code trực tiếp."
---
```

Sau đó dán toàn bộ nội dung quy tắc bên dưới. Nếu đặt trong `AGENTS.md` thì chỉ cần dán nội dung,
không thêm frontmatter.

Cảnh báo của Antigravity:

- Tệp trong thư mục `rules/` **thiếu frontmatter hoặc `trigger` sai sẽ bị bỏ qua âm thầm**.
- Chỉ quét `.md` con trực tiếp trong `.agents/rules/`, không quét thư mục con (trừ khi khai báo
  trong `.agents/rules.json`).
- Trần 24 KB mỗi tệp và ngân sách 20.000 token cho toàn bộ rules; quy tắc này không chạm trần.
- `always_on` hiệu lực trên mọi phiên; nếu chỉ muốn áp dụng khi liên quan, dùng
  `trigger: model_decision` kèm `description` rõ ràng.

## 4. Kiểm tra nhanh

1. Bật MCP trong plugin, xác nhận `status.json` có `"state": "listening"`.
2. Reload MCP server trong Antigravity (App/IDE: **MCP Servers → Restart**; CLI: `/mcp` → Restart).
3. Trong Antigravity, yêu cầu: *"Dùng `dsh_list_models` để xem model mặc định của server dsh."*
   Nếu tool chưa hiện, agent phải đọc schema trong `.../mcp/dsh/dsh_list_models.json` rồi gọi qua
   `call_mcp_tool`.
4. Giao một task nhỏ: *"Dùng dsh đọc cấu trúc thư mục plugin/ và tóm tắt."* Kiểm tra Session mới
   xuất hiện trong GUI DSH.
5. Thử luồng bất đồng bộ: `dsh_submit_task` → `dsh_wait_tasks` (`timeout_ms` ≤ 120000) →
   `dsh_get_result`.

## 5. Lỗi thường gặp

| Triệu chứng | Nguyên nhân thường gặp | Cách sửa |
|---|---|---|
| Antigravity báo không kết nối được, `ECONNREFUSED` | DSH chưa bật MCP, hoặc cổng đã đổi sau lần khởi động trước | Đọc lại `endpoint.json`, cập nhật `serverUrl`; ghim `port` + `transport: listener` |
| `401 Unauthorized` | Token sai/đã đổi, hoặc header thiếu chữ `Bearer ` | Chép lại token từ tệp `token`, đúng định dạng `Authorization: Bearer <token>` |
| `403 Forbidden` | Request có `Origin` lạ; `allowedOrigins` đang rỗng | Thêm origin vào `mcp.allowedOrigins`, hoặc dùng client không gửi `Origin` |
| `timed out after 3m0s` | Vượt trần mỗi tool call | Tăng `timeoutSeconds`; với task dài dùng `dsh_submit_task` + `dsh_wait_tasks` |
| Không thấy tool `dsh_*` | Lazy-load: schema chưa được đọc, hoặc server chưa restart | Bảo agent đọc schema trong thư mục `mcp/dsh/`; restart MCP server; kiểm tra `status.json` |
| Tool trả `status: "running"` | `dsh_execute` vượt `timeout_ms` nhưng task không bị kill | Giữ `task_id`, gọi `dsh_wait_tasks`/`dsh_get_status` tiếp |
| Quy tắc không có hiệu lực | Tệp trong `rules/` thiếu frontmatter/`trigger` sai | Thêm frontmatter đúng, hoặc chuyển nội dung sang `AGENTS.md` |
| Task dừng ở `needs_input` | `approval: ask` và cần người duyệt trong GUI | Trả lời trong GUI DSH, hoặc đặt `approval: never` (fail-closed) |

## 6. Liên quan

- Bật server, 10 tool (kèm `dsh_cleanup`), an toàn, giới hạn: [`plugin/README.md` §13](../plugin/README.md#13-mcp-server--agent-khác-gọi-vào-dsh).
- Thiết kế, giao thức, task registry: [`nghien-cuu-dsh-mcp-server.md`](nghien-cuu-dsh-mcp-server.md).
- Bộ quy tắc sẵn dán: [`antigravity-global-rules.md`](antigravity-global-rules.md).
- Tài liệu Antigravity: [MCP](https://antigravity.google/docs/mcp/),
  [Rules](https://antigravity.google/docs/rules/).
