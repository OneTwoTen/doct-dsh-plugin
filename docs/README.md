# Tài liệu

Bộ tài liệu thiết kế của plugin: workspace nhiều repo, Web Remote, MCP server, và các quyết định kiến trúc.

## MCP server (DSH cho agent khác gọi vào)

| Tài liệu | Nội dung | Trạng thái |
|---|---|---|
| [Nghiên cứu — DSH thành MCP server](nghien-cuu-dsh-mcp-server.md) | Đối chiếu DSH hiện có (MCP client, ACP, `sessionController`, approval, web server), MCP revision `2026-07-28` vs `2025-11-25`, 4 phương án kiến trúc, thiết kế 9 tool + task registry + xác thực, lộ trình P0–P3 | đã có P0/P1 in-memory và 10 tool (kèm `dsh_cleanup`, record `sessions.json`, token/loopback); còn persist task, stdio shim |
| [Hướng dẫn — Antigravity dùng DSH qua MCP](huong-dan-antigravity-mcp.md) | Cấu hình `mcp_config.json` (`serverUrl`, token, `timeoutSeconds`), lazy/eager loading, nạp quy tắc điều phối toàn cục, kiểm tra và lỗi thường gặp | đã có |
| [Quy tắc điều phối mẫu cho Antigravity](antigravity-global-rules.md) | Tệp Markdown dán vào `~/.gemini/AGENTS.md` hoặc `~/.gemini/config/rules/`: bắt buộc giao việc codebase cho `dsh`, ngoại lệ, quy trình và hướng dẫn gọi tool | đã có |

Nếu bạn dùng Google Antigravity, đọc [hướng dẫn nối MCP](huong-dan-antigravity-mcp.md) và dán
[quy tắc điều phối](antigravity-global-rules.md) vào rules toàn cục.

## Workspace nhiều repo

| Tài liệu | Nội dung | Trạng thái |
|---|---|---|
| [Nghiên cứu — một workspace, nhiều git repo](nghien-cuu-workspace-nhieu-repo.md) | Hiện trạng một-repo của DSH/plugin, so sánh các phương án, thiết kế context dir + checkout theo nhu cầu, lộ trình P0–P3 | đã có P0–P3 (change set xuyên repo, `workspace_repos`, eager, marker AGENTS.md, archive theo PR từng repo) |

## Web Remote

Điều khiển DSH từ xa qua WebChat.

| Tài liệu | Nội dung | Trạng thái |
|---|---|---|
| [Nghiên cứu kiến trúc](nghien-cuu-remote-webchat.md) | Đối chiếu DSH hiện có, đánh giá Zig 0.17.1 / SvelteKit 3, so sánh 4 phương án, protocol v2, lộ trình | hoàn tất |
| [Đặc tả v1 — Ghép cặp & xác thực](dac-ta-v1-pairing-va-xac-thuc.md) | Hai luồng pairing, Clerk, API `/v1`, schema SQLite, rate limit, UX, phụ lục code | draft |
| [ADR-001 — Bố trí repo](adr-001-repo-layout.md) | Monorepo giai đoạn đầu, cấu trúc thư mục, CI, điều kiện tách repo | đã chấp nhận |
| [`protocol/README.md`](../protocol/README.md) | Giao thức v1: frame, thao tác, mã lỗi, giới hạn, fixture | đã có (Phase 1) |

Triển khai hiện tại: bridge Host trong `plugin/src/features/web-remote.ts` + `plugin/src/lib/remote-*.ts`
theo Phase 1, thẻ **Web Remote** trong hàng plugin (`plugin/src/client/web-remote.tsx` +
`plugin/src/features/web-remote-routes.ts`) để xem mã ghép cặp và trạng thái, kèm **dev relay +
WebChat tối giản** trong `tools/dev-relay/` để chạy thử end-to-end. **Relay production bằng Zig
0.17.1** đã có trong [`server/`](../server/README.md) (Phase 2: SQLite, pairing, token, WebSocket,
e2e với bridge thật). Web client SvelteKit (Phase 3) chưa viết. Trạng thái cấu hình/ghép cặp nằm
trong [`plugin/README.md`](../plugin/README.md#8-web-remote-phase-1--bridge).

## Thứ tự đọc

0. **Nghiên cứu DSH thành MCP server** — nếu bạn muốn agent khác (Claude Code, Codex, Cursor…)
   gọi vào DSH; tài liệu này tổng hợp luôn phần "DSH đã có gì" dùng chung với hai mục dưới.
1. **Nghiên cứu workspace nhiều repo** — nếu bạn dùng một thư mục chứa nhiều kho.
2. **Nghiên cứu Web Remote** — để biết vì sao chọn kiến trúc này và những gì DSH đã có sẵn.
3. **Đặc tả v1** — hợp đồng dữ liệu và luồng ghép cặp để ba thành phần triển khai song song.
4. **ADR-001** — nơi đặt code và khi nào tách repo.

## Quy ước

- Đường dẫn `packages/...` trong tài liệu trỏ tới checkout DSH, không phải repo này.
- Số liệu phiên bản (DSH, Zig, SvelteKit, Clerk, MCP revision) được kiểm tra ngày 2026-12-05;
  cập nhật khi nâng cấp.
- Tài liệu bằng tiếng Việt; thuật ngữ kỹ thuật giữ nguyên tiếng Anh khi cần.

