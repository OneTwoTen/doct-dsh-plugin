# doct-dsh-plugin

[![CI](https://github.com/OneTwoTen/doct-dsh-plugin/actions/workflows/ci.yml/badge.svg)](https://github.com/OneTwoTen/doct-dsh-plugin/actions/workflows/ci.yml)

Plugin cá nhân cho **DeepSeek Harness**: một bundle, nhiều tính năng.

- **Telegram** — điều khiển DSH từ xa: tin nhắn trong chat đã ghép nối trở thành prompt cho một
  phiên, câu trả lời được gửi ngược về chat.
- **Git** — bảng Git ở thanh bên phải theo mô hình T3 Code: một nút thao tác thông minh (commit,
  push, pull, tạo PR, publish), hộp commit chọn tệp với thông điệp do model viết, diff xếp chồng có
  stage/unstage/hủy thay đổi từng tệp, đổi nhánh, lịch sử commit, pull request kèm trạng thái kiểm tra/
  đánh giá, **duyệt / yêu cầu sửa / bình luận / chuyển draft sang sẵn sàng review**, **gộp PR
  (merge/squash/rebase)** ngay trong panel, và issue. Dải tab hiện số thật.
- **Quản lý worktree** — tab Worktree trong bảng Git: liệt kê mọi checkout, tạo worktree mới, chuyển
  chat sang checkout, mở chat trong checkout, **khôi phục checkout bị mất thư mục**, xóa và dọn đăng
  ký mồ côi.
- **Workspace nhiều kho** — mở workspace ở thư mục cha chứa nhiều repo: panel phát hiện từng repo
  (vai trò tùy chọn), chat có context dir rỗng và **chỉ tạo worktree cho repo bị sửa**; commit/push/PR
  vẫn độc lập từng repo.
- **Pull request bằng AI** — một bước trong chuỗi thao tác: model hiện tại của phiên (effort thấp nhất)
  viết tiêu đề/mô tả, bạn **xem và sửa trong hộp thoại** (hoặc bấm Viết lại) rồi mới đẩy nhánh và mở PR.
  Mô tả mơ hồ được hỏi lại một lần; ngôn ngữ bám theo UI (vi/en).
- **Worktree cho phiên mới** — không cần bấm: gửi tin nhắn đầu tiên là plugin fetch nhánh nền mới
  nhất rồi tạo checkout riêng cho chat; lượt chỉ chạy sau khi thư mục đã đổi. Ô **Worktree** trên màn
  hình New Session chỉ để tắt cho một chat cụ thể. Chat mở sẵn trong checkout liên kết của công cụ
  khác (T3 Code, Codex, Antigravity…) thì dùng luôn checkout đó, không tạo thêm lớp cách ly thứ hai.
  Khi DSH đang bật worktree chính thức và phiên đã có worktree/request của DSH, plugin tự nhường để
  tránh tạo hai lớp checkout.
- **Dọn dẹp sau khi gộp** — tùy chọn trong cấu hình: PR của phiên được gộp thì xóa worktree, ẩn phiên.
- **Tự động lưu trữ chat** — bật sẵn: chat không có tin nhắn mới trong 2 ngày tự ẩn khỏi danh sách
  phiên; chat ghim, chat đang mở và chat còn việc chạy được giữ lại, và mọi chat đã lưu trữ đều khôi
  phục được. Tùy chọn **xóa worktree + nhánh local** khi lưu trữ (tắt mặc định; worktree vẫn bị xóa
  dù còn thay đổi chưa commit, chỉ nhánh còn commit chưa gộp được giữ lại). Lưu trữ thủ công một
  chat (sidebar hoặc `/archive` bên Telegram) cũng xóa worktree và nhánh local của chat đó. Đổi số
  ngày, tắt, hoặc chạy thử ngay trong thẻ cấu hình.
- **Web Remote** — điều khiển DSH từ điện thoại qua WebChat: plugin nối ra ngoài tới relay, không
  mở port trên máy. Phase 1 (bridge Host + giao thức v1 + thẻ cấu hình/ghép cặp trong DSH), dev
  relay và **relay production bằng Zig (`server/`)** đã có; web client SvelteKit là Phase 3.
- **MCP server** — agent coding khác (Claude Code, Codex, Cursor, Gemini CLI, Google Antigravity…)
  giao việc cho DSH qua 10 tool `dsh_*`: xem model và năng lực, chạy đồng bộ hoặc nộp task bất đồng
  bộ, theo dõi, lấy kết quả, hủy, và **dọn dẹp** chat/worktree/nhánh do MCP tạo. Mỗi task là một
  phiên DSH nên hiện và tiếp quản được trong GUI; server chỉ loopback, mặc định tắt, có token riêng.
  Thẻ cấu hình MCP có nút **Bật/Tắt MCP server** và ô hiển thị token cục bộ kèm nút sao chép.
  **Model mặc định cho task MCP** chọn được trong thẻ cấu hình của plugin (hoặc
  `mcp.provider`/`mcp.model` trong YAML); thẻ có nút dọn dẹp, công tắc **Tự động dọn dẹp** kèm số
  giờ, và YAML vẫn có `mcp.cleanup` cho cùng cấu hình. Nghiên cứu/thiết kế:
  [`docs/nghien-cuu-dsh-mcp-server.md`](docs/nghien-cuu-dsh-mcp-server.md); hướng dẫn Antigravity:
  [`docs/huong-dan-antigravity-mcp.md`](docs/huong-dan-antigravity-mcp.md).
- **Tiếng Việt cho giao diện DSH** — thêm ngôn ngữ `vi` vào Settings → General → Language và đăng
  ký bản dịch cho 88 namespace giao diện (5.492 chuỗi của DSH `0.4.0-rc.1`). Chọn **Tiếng Việt** là toàn bộ DSH đổi
  ngôn ngữ ngay; khóa chưa dịch tự rơi về tiếng Anh.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| [`plugin/`](plugin/) | Package cài được: `@onetwoten/doct-dsh-plugin` (Host + Client + bundle patch + locale + icon + test); mã TypeScript trong `src/`, sản phẩm build trong `dist/` |
| [`protocol/`](protocol/) | Giao thức Web Remote v1: schema, fixture dùng chung, đặc tả frame/thao tác/lỗi |
| [`tools/`](tools/) | Hai script đọc thông tin nội bộ của DSH, **dev relay** Web Remote (`tools/dev-relay/`), và **công cụ gói tiếng Việt** (`tools/vi-locale/`) |
| [`docs/`](docs/) | Nghiên cứu kiến trúc, đặc tả ghép cặp/xác thực, ADR bố trí repo |
| [`server/`](server/) | **Relay Web Remote bằng Zig 0.17.1** (Phase 2): SQLite, pairing, token, WebSocket, test e2e |
| [`deploy/`](deploy/) | Mẫu Caddyfile và systemd unit cho relay — xem [ADR-001](docs/adr-001-repo-layout.md) |
| `web/` | Kế hoạch Web client SvelteKit (Phase 3, chưa scaffold) |

`plugin/` là thư mục cài đặt; `tools/` và `docs/` không nằm trong package.

## Web Remote

Mục tiêu: điều khiển DSH từ điện thoại qua WebChat, không mở port trên máy cá nhân.

- Kiến trúc và so sánh phương án: [`docs/nghien-cuu-remote-webchat.md`](docs/nghien-cuu-remote-webchat.md)
- Ghép cặp thiết bị, Clerk, API, schema: [`docs/dac-ta-v1-pairing-va-xac-thuc.md`](docs/dac-ta-v1-pairing-va-xac-thuc.md)
- Bố trí repo (monorepo giai đoạn đầu): [`docs/adr-001-repo-layout.md`](docs/adr-001-repo-layout.md)
- Giao thức v1: [`protocol/README.md`](protocol/README.md)

| Hạng mục | Trạng thái |
|---|---|
| Bridge Host (`src/features/web-remote.ts`) | đã có: identity Ed25519, pairing luồng B, transport WS, 9 thao tác phiên, 2 stream, approval/question |
| Thẻ Web Remote (`src/client/web-remote.tsx`) | đã có: trạng thái, mã ghép cặp kèm đếm ngược, ghép cặp lại, ngắt ghép nối, sửa relay/tên thiết bị |
| Giao thức v1 + fixture | đã có: schema, golden frame, test codec |
| Relay phát triển (Node) | đã có trong [`tools/dev-relay/`](tools/dev-relay/) — chạy thử end-to-end, không dùng production |
| Relay (Zig) | **đã có** trong [`server/`](server/) — Phase 2: SQLite WAL, pairing luồng B, token xoay vòng, WebSocket, rate limit, Caddy/systemd mẫu |
| Web client (SvelteKit) | chưa có — Phase 3; dev relay có WebChat tối giản để thử |

Cấu hình, trạng thái và giới hạn: [`plugin/README.md#8-web-remote-phase-1--bridge`](plugin/README.md#8-web-remote-phase-1--bridge).

### Chạy thử nhanh

```powershell
# 1. Relay + WebChat (in ra URL có token)
node tools/dev-relay/index.mjs --port 8787

# 2. Plugins → hàng personal-hub → thẻ Web Remote: tick "Bật Web Remote",
#    nhập relayUrl 'http://127.0.0.1:8787' rồi Lưu

# 3. Mã ghép cặp hiện ngay trong thẻ đó; bấm liên kết trang duyệt, nhập mã, bấm Duyệt
# 4. Mở link WebChat trên điện thoại (cùng LAN thì chạy relay với --host 0.0.0.0)
```

Chi tiết dev relay: [`tools/dev-relay/README.md`](tools/dev-relay/README.md).

## Cài đặt

Bundle được phát hành lên npm với tên **`@onetwoten/doct-dsh-plugin`**. Cài một lần, sau đó mỗi bản mới
chỉ cần bấm cập nhật trong DSH:

```text
plugin_manager install_bundle  →  @onetwoten/doct-dsh-plugin@0.22.0
```

Hoặc trong giao diện: **Plugins → Thêm plugin → dán `@onetwoten/doct-dsh-plugin` → Cài**.

Khi npm có bản mới, hàng `personal-hub` trong **Plugins** hiện **Có bản cập nhật**; bấm **Cập nhật** là
xong — không phải `git pull`, `npm run build` hay cài lại trên máy. Máy khác cũng cài được bằng tên gói,
không cần repo này.

Cài từ mã nguồn vẫn dùng được khi phát triển plugin: `cd plugin && npm install && npm run build` rồi
cài đường dẫn tuyệt đối tới `plugin/`; profile sẽ `link:` tới thư mục đó thay vì tải từ npm.

Cài xong, hàng `personal-hub` xuất hiện trong profile và các tính năng tự chạy
(Telegram ở trạng thái chờ token cho tới khi bạn cấu hình; bảng Git đọc kho mã của phiên đang mở;
Web Remote chờ `relayUrl`).

> **Nâng cấp từ tên gói cũ:** gói từng có tên `@onetwoten/personal-hub`. Nếu `cordis.patch.yml` của
> profile còn khối `- id: personal-hub` với `name: "@onetwoten/personal-hub"`, Harness coi tên đó là
> sai và bỏ qua cả khối (có cảnh báo `name mismatch`), nên cấu hình bạn đã lưu không được áp dụng.
> Đổi đúng thành `name: "@onetwoten/doct-dsh-plugin"` rồi mở lại Harness.

Bật tiếng Việt: **Settings → General → Language → Tiếng Việt**. Ngôn ngữ đổi ngay và được lưu cho
lần mở sau; không cần cấu hình gì thêm. Chi tiết và cách cập nhật bản dịch sau khi nâng cấp DSH:
[`plugin/README.md`](plugin/README.md#11-tiếng-việt-cho-giao-diện-dsh) và
[`tools/vi-locale/README.md`](tools/vi-locale/README.md).

## Cấu hình token

1. Tạo bot với [@BotFather](https://t.me/BotFather), lấy token `123456789:AA…`.
2. Trong DSH: **Plugins** → **Personal hub** → nút cấu hình hàng `personal-hub` → dán token → **Lưu token**.

Token lưu trong credential store của DSH (không ghi vào tệp cấu hình, không nằm trong repo này).

Hai cách khác nếu cần: tệp `%USERPROFILE%\.dsh\personal-hub\telegram-remote\token`,
hoặc biến môi trường `DSH_TELEGRAM_BOT_TOKEN`.
Thứ tự ưu tiên: `telegram.token` → credential `DSH_TELEGRAM_BOT_TOKEN` → biến môi trường → tệp token.

## Dùng trong Telegram

| Lệnh | Tác dụng |
|---|---|
| `/start` | Ghép nối chat đầu tiên (các chat khác bị từ chối) |
| `/new [thư-mục]` | Tạo phiên DSH mới và gắn với chat |
| `/sessions [trang]` | Liệt kê phiên gần đây; chạm số để gắn, chạm 📦 để lưu trữ |
| `/session <số\|sessionId>` | Gắn chat với một phiên có sẵn |
| `/archived [trang]` | Liệt kê phiên đã lưu trữ; chạm để khôi phục |
| `/archive [số\|sessionId]` | Lưu trữ phiên (mặc định phiên đang gắn) |
| `/restore <số\|sessionId>` | Khôi phục phiên đã lưu trữ |
| `/workspaces` | Liệt kê workspace, kèm nút bấm để chọn |
| `/workspace <số\|id\|đường-dẫn>` | Chọn workspace cho phiên mới |
| `/models` | Liệt kê provider và model, kèm nút bấm để chọn |
| `/model <số\|provider/model[@effort]>` | Đổi model cho phiên hiện tại |
| `/status` | Phiên đang gắn, workspace, model, đang chạy, hàng đợi, chờ phê duyệt |
| `/cancel` | Dừng lượt đang chạy |
| `/unbind` | Bỏ gắn phiên |
| `/use <sessionId>` | Gắn chat với phiên có sẵn |
| `/whoami` | Chat id của bạn |
| `/help` | Danh sách lệnh |

Một lượt trả lời được đẩy về chat thành nhiều tin:

| Tin | Nội dung |
|---|---|
| 💬 | từng phản hồi trung gian của trợ lý (phần nó nói trước khi gọi công cụ) |
| 🔧 Thay đổi chính | các tệp đã đổi trong lượt, kèm số dòng thêm/xóa — đọc từ `workspaceChanges` của DSH; nếu profile không có dịch vụ này thì tóm tắt từ công cụ sửa tệp và lệnh đã chạy |
| ✅ | phản hồi cuối cùng |

Tin `⏳ Đang xử lý…` hiển thị tiến độ và được xóa khi lượt xong. Câu trả lời dài được chia thành nhiều tin ≤ 4096 ký tự.
Tắt bớt bằng `telegram.pushResponses: false` hoặc `telegram.pushChanges: false` trong cấu hình.

Trạng thái runtime: `%USERPROFILE%\.dsh\personal-hub\telegram-remote\status.json`
(`waiting-token`, `polling`, `invalid-token`, `error`, `stopped` + lỗi gần nhất).

## Bảng Git

Tab **Git** trong thanh bên phải (cạnh Files/Browser/Terminal), mở bằng nút Git ở tiêu đề phiên,
thẻ Git ở trang bắt đầu của thanh bên phải, hoặc dấu **+** trong dải tab. Bảng đọc kho mã của thư
mục làm việc của phiên đang xem và tự làm mới mỗi 30 giây.

Trải nghiệm theo **T3 Code**: một cụm nút thao tác thông minh ở đầu bảng, hộp commit chọn tệp,
diff xếp chồng, và đổi nhánh ngay trong bảng.

| Phần | Nội dung |
|---|---|
| Thao tác | nút chính nêu việc kế tiếp — Commit / Commit & push / Commit, push & PR / Push / Push & PR / Pull / Publish — kèm menu Commit, Push, Tạo PR, Publish; chạy có tiến trình, đồng hồ, output, dòng thành công 10 giây và toast lỗi |
| Commit | checkbox từng tệp quyết định phạm vi commit; thông điệp để trống thì model của phiên tự viết; **Commit** hoặc **Commit trên nhánh mới** |
| Diff | mọi tệp trong một khối cuộn, header dính, mở/thu từng tệp, một cột/hai cột, xuống dòng, ẩn thay đổi khoảng trắng, phạm vi Chưa commit hoặc Nhánh, sao chép đường dẫn |
| Worktree | tab quản lý mọi checkout: danh sách kèm trạng thái, tạo worktree mới (tên + nhánh nền local/remote), chuyển chat sang checkout, mở chat trong checkout, khôi phục checkout bị mất thư mục (nhánh còn thì dùng lại, nhánh mất thì tạo lại từ mốc đã ghi), xóa (kèm nhánh hoặc buộc xóa), dọn đăng ký mồ côi |
| Nhánh | danh sách tìm kiếm local + remote, đánh dấu nhánh hiện tại/mặc định, tạo nhánh mới bằng cách gõ tên |
| Pull request | lọc Đang mở / Đã gộp / Đã đóng / Tất cả; trạng thái kiểm tra, đánh giá; chi tiết có checks, reviews, tệp, bình luận; **duyệt**, **yêu cầu sửa** (GitHub), **bình luận**, **chuyển draft sang sẵn sàng review**; **gộp PR** kiểu Merge / Squash / Rebase kèm tùy chọn xóa nhánh nguồn |
| Issue | lọc Đang mở / Đã đóng / Tất cả; chi tiết có nhãn, mô tả, bình luận |
| Commit | lịch sử gần nhất; bấm để xem mô tả, tệp và patch |

Ở **nhánh mặc định**, push và tạo PR hỏi xác nhận: tiếp tục trên nhánh mặc định, hoặc checkout nhánh
feature rồi chạy tiếp cùng thao tác. Kho chưa có remote thì nút chính là **Publish repository**.

Git chạy qua `subprocess` của DSH; PR/issue đọc qua **GitHub CLI** (`gh`) — hoặc `glab` cho GitLab —
nên dùng đúng phiên đăng nhập sẵn có. GitLab.com được nhận diện tự động; GitLab tự host chỉ cần thêm
hostname vào `git.gitlabHosts` (hoặc chọn GitLab trong thẻ cấu hình plugin). Không có `glab` thì GitLab
vẫn đọc được bằng REST khi có token `GITLAB_TOKEN`/`DSH_GITLAB_TOKEN`. GitHub không có CLI thì vẫn đọc
được bằng REST công khai (không có chi tiết checks). Cấu hình chi tiết ở
[`plugin/README.md`](plugin/README.md#6-bảng-git-thanh-bên-phải).

## Phát triển

Mã plugin là TypeScript trong `plugin/src/`; `plugin/dist/` là sản phẩm build mà DSH nạp.

```powershell
cd plugin
npm install        # lần đầu: typescript, esbuild, @types/node
npm run build      # dist/index.js + dist/client.js
npm run typecheck  # tsc cho src/ và test/
npm test           # build rồi chạy toàn bộ test (Node 24 strip types)
```

Test Web Remote đọc fixture trong `protocol/fixtures/` và dùng WebSocket giả, nên không cần relay
hay mạng thật. Khi đổi frame, sửa đồng thời `protocol/schema`, `protocol/fixtures` và
`plugin/src/lib/remote-protocol.ts` (xem [`protocol/README.md`](protocol/README.md)).

Thêm tính năng mới: tạo `plugin/src/features/<tên>.ts` export `mount(ctx, config, deps)` trả về hàm
dọn dẹp, thêm một mục vào `FEATURES` trong `plugin/src/index.ts` và khóa cấu hình tương ứng trong
`plugin/src/lib/config.ts`. Nhớ chạy `npm run build` trước khi cài lại bundle.

### Phát hành bản mới

Bản cài trên mọi máy lấy từ npm, nên chỉ cần một tag — không publish tay:

1. Gộp PR vào `main`.
2. Tăng `plugin/package.json` version và đồng bộ lockfile: `cd plugin && npm install --package-lock-only`.
3. Đẩy tag: `git tag v0.12.1 && git push origin v0.12.1`.

[`publish.yml`](.github/workflows/publish.yml) kiểm tra tag khớp version, chạy `npm run check` rồi
`npm publish`. Workflow dùng environment **`NPM_TOKEN`**; token npm (automation token có quyền publish
scope `@onetwoten`) đặt làm secret cùng tên trong **Settings → Environments → NPM_TOKEN**, hoặc ở
**Settings → Secrets and variables → Actions** của repo. Không có token thì workflow dừng ở bước publish
và không đẩy gói nào.

Đã cài từ npm rồi thì bản mới hiện trong **Plugins** dưới dạng **Có bản cập nhật**; bấm là DSH
tự tải, cài và nạp lại plugin.

### `tools/`

Hai script chỉ dùng khi phát triển, cần đường dẫn tới `app.asar` của bản cài DSH:

- `asar-extract.mjs` — trích package trong `app.asar` ra thư mục để đọc mã và README.
- `schema.mjs` — in JSON Schema của một endpoint Remote trong `lib/typert.host.js`.

Và [`tools/dev-relay/`](tools/dev-relay/) — relay + WebChat tối giản để thử Web Remote:

```powershell
node tools/dev-relay/index.mjs --port 8787
cd tools/dev-relay; node --test
```

Ví dụ:

```powershell
node tools/asar-extract.mjs "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\app.asar" C:\tmp\dsh-asar dsh-api-session-controller
node tools/schema.mjs C:\tmp\dsh-asar\dsh\node_modules\@deepseek-ai\dsh-api-session-controller\lib\typert.host.js session/prompt
```

## Giới hạn hiện tại

- Chỉ nhận tin nhắn văn bản; ảnh/tệp chưa chuyển vào DSH.
- Chỉ chat riêng (private).
- Phê duyệt và câu hỏi của DSH được báo về chat nhưng chưa trả lời được từ Telegram.
- DSH chưa có API xóa phiên; plugin chỉ **lưu trữ** (ẩn khỏi danh sách, dữ liệu vẫn còn) và **khôi phục**.
  Chat đang chạy chỉ được lưu trữ từ thẻ tự động lưu trữ khi bật `archiveRunning: true` (dừng việc đó);
  còn lệnh `/archive` trong Telegram cần `/cancel` hoặc đợi lượt xong.
- Tự động lưu trữ chỉ chạy khi DSH đang mở, và một lượt chạy bù khi mở lại. Chat được ghim không bao giờ
  bị lưu trữ; bật `archiveRunning` sẽ dừng lượt, job, subagent và nhắc đã lên lịch của chat bị lưu trữ.
  Bật `autoArchive.deleteBranch` thì chat bị lưu trữ mất luôn worktree và nhánh local, kể cả khi
  worktree còn thay đổi chưa commit; chỉ nhánh còn commit mà nhánh nền chưa có được giữ lại và ghi
  trong báo cáo.
- Lưu trữ **thủ công** một chat (sidebar hoặc `/archive` bên Telegram) cũng xóa worktree và nhánh
  local của chat đó, không phụ thuộc cấu hình tự động lưu trữ.
- Bảng Git giờ **đọc và ghi**: commit (chọn tệp), stage/unstage/hủy thay đổi từng tệp, push, pull,
  đổi/tạo nhánh, tạo PR, duyệt/yêu cầu sửa/bình luận PR, chuyển draft sang sẵn sàng review, gộp PR
  (merge/squash/rebase), publish; diff dừng sau 4000 dòng mỗi tệp. Chưa có amend, rebase tương tác,
  stage từng hunk, bình luận theo dòng/thread, rerun check, auto-merge hay cập nhật nhánh.
  PR/issue cần remote GitHub/GitLab; thiếu CLI thì GitHub vẫn xem được (không có chi tiết checks), còn
  GitLab cần `glab` hoặc token `GITLAB_TOKEN`/`DSH_GITLAB_TOKEN` để dùng REST. GitLab tự host phải khai
  báo host trong `git.gitlabHosts`. GitLab không hỗ trợ rebase-merge nên nút đó không hiện.
- Web Remote có bridge Host, giao thức v1, thẻ cấu hình/ghép cặp trong DSH UI và **relay production
  bằng Zig** (`server/`); web client SvelteKit chưa có (dev relay có WebChat tối giản). Chỉ nhận prompt
  văn bản; relay thấy plaintext nên production cần TLS và relay tự quản.
- MCP server đã có đủ 10 tool, record `sessions.json` bền vững cho dọn dẹp, và task registry
  in-memory ([`plugin/README.md#13`](plugin/README.md#13-mcp-server--agent-khác-gọi-vào-dsh)); task
  chưa persist qua lần khởi động lại, chưa có stdio shim hay tool trả lời approval.

## Giấy phép

MIT — xem [LICENSE](LICENSE).
