# Personal hub — plugin cá nhân cho DeepSeek Harness

Một bundle duy nhất, nhiều tính năng: **điều khiển DSH từ xa qua Telegram**, và **bảng Git** ở
thanh bên phải với trải nghiệm theo T3 Code: một nút thao tác thông minh (commit, push, pull, tạo
PR, publish), hộp commit chọn tệp với thông điệp do model viết, diff xếp chồng có header dính,
đổi nhánh, lịch sử commit, pull request kèm trạng thái, và issue.
Bảng Git còn **tạo pull request bằng model của phiên** (effort thấp nhất), **worktree riêng cho
phiên mới — tự tạo khi bạn gửi tin nhắn đầu tiên, bắt đầu từ nhánh remote mới nhất** (không cần bấm
gì), và **dọn dẹp sau khi PR được gộp**.

Bundle cũng **tự động lưu trữ chat không tương tác**: chat không có tin nhắn mới trong một số ngày
(mặc định 2) rời khỏi danh sách phiên nhưng vẫn khôi phục được; thẻ cấu hình có công tắc, số ngày,
chế độ chạy thử và nút chạy ngay.

Bundle cũng **bổ sung tiếng Việt cho toàn bộ giao diện DSH**: ngôn ngữ `vi` xuất hiện trong
Settings → General → Language, và 88 namespace giao diện (5.492 chuỗi của DSH `0.4.0-rc.1`) được dịch sẵn.

Toàn bộ mã là TypeScript trong `src/`; `npm run build` tạo `dist/` mà Host và trình duyệt nạp.

## 0. Cài đặt và cập nhật

Bundle phát hành trên npm với tên **`@onetwoten/doct-dsh-plugin`**, gói đã kèm `dist/` nên máy cài không
cần build:

- **Tương thích** — bản `0.22.0` dành cho DSH `>=0.3.0-rc.4 <0.5.0`, hỗ trợ cả DSH `0.3.x` lẫn
  `0.4.0-rc.1` (thư mục workspace trên `0.4` đọc qua `workspaceRegistry.environments.mainDirectory`).
  Bản `0.19.0`–`0.20.0` chỉ dành cho DSH `0.3.x`; bản `0.18.0` trở về trước chỉ dành cho DSH `0.2.x`.
  Khi nâng cấp lên DSH `0.4`, DSH ghi lại `workspace.json` và `schedule.json` sang phiên bản `3`;
  nếu có thể quay lại `0.3`, hãy sao lưu hai tệp này trước lần khởi động đầu tiên trên `0.4`.
- **Cài** — **Plugins → Thêm plugin** → dán `@onetwoten/doct-dsh-plugin`, hoặc
  `plugin_manager` với target `@onetwoten/doct-dsh-plugin@0.22.0`.
- **Cập nhật** — khi npm có bản mới, hàng `personal-hub` trong **Plugins** hiện **Có bản cập nhật**;
  bấm **Cập nhật** là DSH tải, cài và nạp lại, không cần `git pull`/`npm run build`.
- **Phát hành** — gộp PR vào `main`, tăng `package.json` version, đẩy tag `vX.Y.Z`;
  [CI publish](../.github/workflows/publish.yml) tự chạy `npm run check` rồi `npm publish`
  (token npm đặt trong environment/secret `NPM_TOKEN` của repo).
- **Phát triển plugin** — cài bằng đường dẫn tới thư mục này để profile `link:` vào đây, rồi
  `npm run build` sau mỗi lần sửa (xem §10).

Gửi tin nhắn trong chat Telegram đã ghép nối → tin nhắn thành prompt cho một phiên DSH →
câu trả lời được đẩy về chat thành các tin riêng: phản hồi trung gian, tóm tắt thay đổi chính,
rồi phản hồi cuối.

## 1. Tạo bot Telegram

1. Mở Telegram, chat với [@BotFather](https://t.me/BotFather).
2. Gửi `/newbot`, đặt tên và username cho bot.
3. BotFather trả về token dạng `123456789:AA...`.

## 2. Đưa token cho plugin

Cách 1 — trong giao diện DSH (khuyến nghị): mở **Plugins** ở thanh bên → **Personal hub** →
nút cấu hình của hàng `personal-hub` → dán token vào ô **Token bot** → **Lưu token**.
Token được lưu trong kho bí mật của DSH (credential store), không ghi vào tệp cấu hình.
Nếu vừa cài plugin, tải lại trang một lần (F5) để giao diện cấu hình xuất hiện.

Cách 2 — tệp token: tạo `%USERPROFILE%\.dsh\personal-hub\telegram-remote\token` với nội dung
duy nhất là token. Cách 3 — biến môi trường `DSH_TELEGRAM_BOT_TOKEN` rồi khởi động lại DSH.

Thứ tự ưu tiên: `telegram.token` trong cấu hình → credential `DSH_TELEGRAM_BOT_TOKEN` →
biến môi trường `telegram.tokenEnv` → tệp token.

Tệp token và credential được đọc lại mỗi vòng poll, nên token mới có hiệu lực trong vài giây.
Nếu token sai, trạng thái là `invalid-token` và plugin thử lại mỗi 15 giây.

## 3. Ghép nối chat đầu tiên

Nhắn `/start` cho bot. Chat đầu tiên gửi `/start` sẽ được ghép nối và ghi vào
`state.json`; mọi chat khác bị từ chối. Muốn đổi chủ, sửa `allowedChatIds` trong cấu hình
hoặc xóa `allowedChatIds` trong `state.json`.

## 4. Cấu hình

Cấu hình nằm ở hàng `personal-hub` trong bundle patch của profile:

```yaml
telegram:
  enabled: true          # tắt tính năng mà không cần gỡ bundle
  token: ''              # token trực tiếp (không khuyến nghị)
  tokenEnv: DSH_TELEGRAM_BOT_TOKEN
  tokenFile: ''          # mặc định <DSH_HOME>/personal-hub/telegram-remote/token
  allowedChatIds: []     # rỗng = cho phép chat đầu tiên ghép nối
  cwd: ''                # thư mục cho phiên mới; rỗng = thư mục làm việc mặc định của DSH
  pollTimeoutSec: 25     # thời gian long-poll mỗi vòng
  requestTimeoutMs: 900000
  progressIntervalMs: 1500
  pushResponses: true    # đẩy từng phản hồi trung gian vào chat
  pushChanges: true      # đẩy tóm tắt thay đổi chính của lượt
```

### Phản hồi trong chat

Mỗi lượt trả lời được đẩy về chat thành nhiều tin:

- 💬 từng phản hồi trung gian (phần trợ lý nói trước khi gọi công cụ);
- 🔧 **Thay đổi chính** — các tệp đã đổi trong lượt kèm số dòng thêm/xóa, đọc từ dịch vụ
  `workspaceChanges` của DSH; nếu profile không mount dịch vụ này thì plugin tóm tắt từ
  công cụ sửa tệp và lệnh đã chạy;
- ✅ phản hồi cuối cùng.

Tin `⏳ Đang xử lý…` hiển thị tiến độ (số phản hồi, số tệp) và bị xóa khi lượt xong.
Đặt `pushResponses: false` hoặc `pushChanges: false` để tắt từng loại tin.

## 5. Lệnh trong chat

| Lệnh | Tác dụng |
|---|---|
| `/new [thư-mục]` | Tạo phiên mới và gắn với chat |
| `/sessions [trang]` | Liệt kê phiên gần đây; chạm số để gắn, chạm 📦 để lưu trữ |
| `/session <số\|sessionId>` | Gắn chat với một phiên có sẵn |
| `/archived [trang]` | Liệt kê phiên đã lưu trữ; chạm để khôi phục |
| `/archive [số\|sessionId]` | Lưu trữ phiên (mặc định phiên đang gắn) |
| `/restore <số\|sessionId>` | Khôi phục phiên đã lưu trữ |
| `/workspaces` | Liệt kê workspace của DSH, kèm nút bấm để chọn |
| `/workspace <số\|id\|đường-dẫn>` | Chọn workspace cho phiên mới (dùng khi không bấm nút) |
| `/models` | Liệt kê provider và model đang dùng được, kèm nút bấm để chọn |
| `/model <số\|provider/model[@effort]>` | Đổi model cho phiên hiện tại (dùng khi không bấm nút) |
| `/status` | Phiên đang gắn, thư mục/workspace, model, đang chạy, hàng đợi, chờ phê duyệt |
| `/cancel` | Dừng lượt đang chạy |
| `/unbind` | Bỏ gắn phiên (giữ workspace và model đã chọn) |
| `/use <sessionId>` | Gắn chat với phiên có sẵn |
| `/whoami` | Chat id của bạn |
| `/help` | Danh sách lệnh |

Workspace và model đã chọn được lưu theo chat trong `state.json` (`prefs`) và áp dụng cho mọi
phiên mới của chat đó; `/workspace` chỉ đổi phiên kế tiếp, không di chuyển phiên đang mở.
`/model` áp dụng ngay cho phiên đang gắn và đồng thời cập nhật model mặc định của DSH
giống như bộ chọn model trong giao diện.

`/sessions` đọc danh sách phiên từ `sessionController.list()` và hiển thị theo trang (8 phiên/trang).
Mỗi dòng có nút chọn phiên và nút 📦 để lưu trữ; lưu trữ là thao tác của `workspaceRegistry`
nên phiên vẫn giữ nguyên dữ liệu và có thể khôi phục bằng `/archived`. Lưu trữ phiên đang gắn sẽ
tự bỏ gắn chat; phiên đang chạy phải `/cancel` trước. DSH hiện chưa có API xóa phiên, nên plugin
không xóa tệp phiên.

Tin nhắn văn bản thường = prompt. Tin nhắn dài được chia thành nhiều tin ≤ 4096 ký tự.

## 6. Bảng Git (thanh bên phải)

Tab **Git** nằm trong thanh bên phải của DSH, cạnh Files/Browser/Terminal. Mở bằng một trong ba cách:

- nút **Git** ở góc phải tiêu đề phiên — mở tab cho phiên đang xem;
- trang bắt đầu của thanh bên phải → thẻ **Git**;
- dấu **+** trong dải tab của thanh bên phải.

Tab đọc kho mã của **thư mục làm việc của phiên**: Host tự tra từ phiên nên không cần cấu hình gì
thêm. Bảng tự làm mới theo `git.refreshMs` (mặc định 30 giây), khi bấm nút ⟳, và khi bạn quay lại
cửa sổ DSH.

### Thanh thao tác Git

Đầu bảng là **một cụm nút giống T3 Code**: nút chính nêu việc nên làm tiếp, mũi tên bên phải mở menu.
Phía trên là hai dòng gọn: tên kho (kèm chip worktree khi phiên đang ở checkout riêng) và nút ⟳, rồi
nút nhánh với số commit trước/sau upstream và chip pull request của nhánh; slug remote nằm trong
tooltip của tên kho thay vì chiếm một dòng. Dải tab hiện **số thật**: tệp đã đổi, số checkout, PR đang
mở, issue đang mở (một trang 50 mục, hiện `50+` khi trang đầy), và tổng commit.

| Nút chính | Khi nào |
|---|---|
| **Commit** | có thay đổi và nhánh đang chậm hơn upstream (hoặc kho chưa có remote) |
| **Commit & push** | có thay đổi và nhánh đã có PR đang mở |
| **Commit, push & pull request** | có thay đổi, chưa có PR — kể cả đang ở nhánh mặc định |
| **Push** / **Push & tạo pull request** | cây sạch, có commit local chưa đẩy |
| **Pull** | nhánh chậm hơn upstream |
| **Publish repository** | kho chưa có remote |
| **Sync branch** (khóa) | nhánh đã tách khỏi upstream — rebase/merge trước |

Bấm nút chính là chạy ngay; nếu ô thông điệp đang trống thì model của phiên tự viết. Menu liệt kê
**Commit**, **Push**, **Tạo pull request** và **Publish repository**; mục nào không dùng được thì có
lý do khi rê chuột. Commit trong menu mở hộp commit thay vì chạy ngay.

Dưới cụm nút là nút **Tạo pull request** thường trực (khi kho đã có remote): không phải mở menu ▾,
và khi chưa tạo được thì lý do hiện ngay bên dưới (đang chạy thao tác, HEAD rời, nhánh đang có PR mở,
chậm hơn upstream, chưa có commit). Cùng nút đó nằm ở đầu tab **Pull request**.

Trong lúc chạy, cả cụm nút đổi thành dòng tiến trình: nhãn pha (`Đang commit…`, `Đang push…`,
`Đang tạo pull request…`, `Đang chạy <hook>…`), đồng hồ đếm giây, và dòng output cuối của lệnh.
Xong thì dòng đó thành **dòng thành công 10 giây** (ví dụ `Đã push 1a2b3c4 lên origin/feat`) kèm nút
**Xem pull request**; lỗi hiện thành toast đỏ giữ tới khi bạn đóng.

Ở **nhánh mặc định**, push và tạo PR hỏi xác nhận trước: **checkout nhánh feature rồi chạy tiếp** là
lựa chọn mặc định (nút chính của hộp thoại), còn tiếp tục trên nhánh mặc định vẫn dùng được. Nhờ
vậy **Commit, push & pull request** và nút **Tạo pull request** vẫn là mặc định ngay cả khi bạn đang
đứng trên `main` — chỉ cần xác nhận tạo nhánh feature.

### Hộp commit

Cuối ngăn **Changes** là hộp commit:

- **Checkbox ở từng tệp** (và ở đầu danh sách) quyết định tệp nào vào commit. Chọn một phần tệp là
  commit đúng phần đó: plugin reset index rồi `git add` đúng các tệp đã chọn.
- **Ô thông điệp để trống** → model của phiên viết subject/body từ diff đã chọn (effort thấp nhất).
  Nút **Tự sinh** gọi lại bất cứ lúc nào; `Ctrl/Cmd+Enter` để commit.
- **Commit** chạy commit; **Commit trên nhánh mới** tạo nhánh `feature/…` từ thông điệp rồi commit
  trên đó (giống *Commit on new branch* của T3 Code).
- Khi đang merge, commit chọn tệp bị từ chối (`commit/merge-in-progress`) vì Git cần mọi tệp đã
  giải quyết xung đột.

### Diff

Ngăn Changes là **một khối cuộn gồm mọi tệp thay đổi**, mỗi tệp một mục:

- **Header dính** khi cuộn: checkbox chọn commit, mũi tên mở/thu, nhãn A/M/D/R/C/!/U, đường dẫn
  (thư mục mờ, tên tệp sáng), `+n −m`, nút sao chép đường dẫn.
- **Thao tác từng tệp** ngay trên header: `+` **Stage**, `×` **Bỏ stage** (khi tệp đã nằm trong index),
  và **Hủy thay đổi** (hỏi xác nhận; tệp chưa theo dõi bị xóa, tệp đã stage được bỏ stage trước).
  Thao tác chạy xong thì bảng đọc lại cả overview lẫn diff để trạng thái index và diff không lệch nhau.
- **Một cột / Hai cột** (unified/split), **xuống dòng**, **ẩn thay đổi khoảng trắng**, **mở tất cả**,
  **thu gọn tất cả**. Lựa chọn được nhớ trong trình duyệt.
- **Phạm vi**: **Chưa commit** (`git diff HEAD` cộng tệp chưa theo dõi) hoặc **Nhánh** (so với
  merge-base của nhánh mặc định) — giống hai chế độ *Uncommitted* và *Changes* của T3 Code.
- Tệp nhị phân, tệp quá lớn, và diff dài hơn 4000 dòng đều có ghi chú riêng thay vì làm treo bảng.

### Đổi nhánh

Nút nhánh cạnh tên kho mở danh sách tìm kiếm gồm **nhánh local và nhánh remote**:

- nhánh hiện tại, nhánh mặc định và nhánh remote được đánh dấu;
- chọn một nhánh remote sẽ tạo nhánh local tracking rồi checkout;
- gõ tên chưa có trong danh sách → dòng **Tạo nhánh "<tên>"**.

Lỗi checkout (cây bẩn, nhánh đã bị checkout ở worktree khác) hiện nguyên văn trong hộp thoại.

### Pull request và issue

- Danh sách PR lọc theo Đang mở / Đã gộp / Đã đóng / Tất cả, kèm trạng thái kiểm tra
  (`x lỗi`, `x đang chạy`, `x đạt`), quyết định đánh giá, và nhánh nguồn.
- Trang chi tiết PR: mô tả, danh sách kiểm tra có thời lượng và liên kết, đánh giá, danh sách tệp,
  bình luận, và nút mở trên web.
- Issue: danh sách lọc Đang mở / Đã đóng / Tất cả; chi tiết có nhãn, mô tả và bình luận.
- **Mô tả và bình luận được render Markdown** như trên web của code host: tiêu đề, danh sách
  (kể cả `- [ ]`), bảng có căn cột, khối mã có nhãn ngôn ngữ, trích dẫn, đậm/nghiêng/gạch ngang,
  liên kết, ảnh và URL trần. Renderer tự viết trong `src/client/git/markdown.tsx` (không thêm phụ
  thuộc), dựng phần tử React chứ không dựng chuỗi HTML, và chỉ mở liên kết `http`/`https`/`mailto`.
- Tab **Commit**: lịch sử gần nhất; bấm một commit để xem mô tả, tệp thay đổi và toàn bộ patch.

### Gộp pull request

Trang chi tiết pull request đang mở có thẻ **Gộp pull request** với ba cách: **Gộp** (merge commit),
**Squash & gộp**, và **Rebase & gộp** (GitLab không hỗ trợ rebase-merge nên chỉ hiện hai nút đầu).
Hộp xác nhận nêu nhánh nguồn → nhánh đích, cho chọn **xóa nhánh nguồn sau khi gộp**, và liệt kê lại
ba cách gộp để đổi ngay tại chỗ.

Plugin không ép gộp: kiểm tra CI, review và quy tắc bảo vệ nhánh vẫn do máy chủ quyết định, nên lỗi
trả về thành mã `merge/blocked` (điều kiện chưa đạt), `merge/conflict` (nhánh đã đổi/xung đột), hoặc
`merge/unsupported` (GitLab + rebase). Khi máy chủ chỉ bật auto-merge hoặc đưa PR vào hàng đợi merge,
kết quả hiện **đã gửi yêu cầu gộp** chứ không giả báo đã gộp. Nếu xóa nhánh nguồn thất bại sau khi gộp
thành công, dòng kết quả ghi rõ merge đã xong nhưng nhánh còn lại. Gộp xong, bảng tự làm mới và cơ chế
dọn worktree sau khi PR được gộp vẫn chạy như cũ.

### Đánh giá pull request

PR/MR đang mở có thêm thẻ **Đánh giá pull request này**:

- **Duyệt** — GitHub dùng `gh pr review --approve` hoặc REST review event `APPROVE`; GitLab gọi API
  approve của merge request. Nội dung bình luận là tùy chọn; với GitLab, nội dung đi kèm được gửi
  thành note trước rồi mới approve.
- **Yêu cầu sửa** — chỉ hiện với GitHub (`gh pr review --request-changes` hoặc REST event
  `REQUEST_CHANGES`); GitLab không có API tương đương nên nút này ẩn.
- **Bình luận** — gửi bình luận hội thoại qua `gh pr comment`/GitHub issue comments hoặc GitLab notes.
- **Chuyển sang sẵn sàng review** — với PR nháp: GitHub dùng `gh pr ready` hoặc GraphQL
  `markPullRequestReadyForReview`; GitLab bỏ tiền tố `Draft:`/`WIP:` khỏi tiêu đề rồi đọc lại để xác
  nhận. PR đã sẵn sàng thì không gửi yêu cầu ghi nào.

Máy chủ mã nguồn vẫn quyết định quyền đánh giá và quy tắc bảo vệ nhánh; lỗi từ máy chủ hiện nguyên
văn. Các thao tác này không tự thử lại, không thay đổi nhánh local, và làm mới lại chi tiết PR/MR sau
khi ghi thành công. Chưa có bình luận theo dòng/thread, rerun check, auto-merge hay cập nhật nhánh.

### GitHub, GitLab và GitLab tự host

Plugin nhận diện máy chủ từ remote:

- `github.com` → GitHub; `gitlab.com` → GitLab.
- Host có chữ `gitlab` (ví dụ `gitlab.company.com`) → GitLab.
- Host tự host không có chữ `gitlab` (ví dụ `code.company.com`) → thêm vào **GitLab hosts** trong thẻ
  cấu hình plugin, hoặc đặt `git.gitlabHosts` trong `cordis.patch.yml`. Có thể nhập hostname
  (`gitlab.company.com`) hoặc URL đầy đủ (`https://gitlab.company.com`).
- Ép một máy chủ bằng `git.forge: github|gitlab` nếu muốn bỏ qua bước nhận diện.

GitLab đọc qua `glab` khi CLI đã cài và đăng nhập; lệnh dùng `glab api --hostname <host>` nên hỗ trợ
cả instance tự host. Khi không có `glab`, plugin dùng REST API v4 với token đọc từ `GITLAB_TOKEN`
(hoặc `GLAB_TOKEN`, credential `DSH_GITLAB_TOKEN`); đặt `git.gitlabTokenEnv` nếu muốn dùng tên biến
khác. GitLab.com cũng dùng được cách này. Với GitLab tự host, cần thêm host vào `gitlabHosts` để plugin
biết dùng API GitLab thay vì coi remote là máy chủ lạ.

Thẻ cấu hình plugin có mục **Code host** để chọn `Tự nhận diện` / GitHub / GitLab / Tắt, nhập GitLab
tự host và đường dẫn CLI. Cấu hình được lưu vào profile qua Config Editor, không cần sửa tay YAML.

### Tạo pull request bằng AI

Tạo PR là một bước trong chuỗi thao tác (`commit_push_pr`, `create_pr`): bấm nút chính, nút **Tạo pull
request**, hoặc mục trong menu là plugin chạy luôn — không mở hộp soạn nháp để bạn duyệt trước.

1. Model **đang dùng cho phiên này** viết tiêu đề và mô tả từ commit cùng diff của nhánh, với **effort
   suy luận thấp nhất** mà route đó hỗ trợ (`reasoning.efforts[0]`). Có thể ghim route khác bằng
   `git.pull.provider` + `git.pull.model`.
2. Tiếp đó nhánh được đẩy lên (`git push --set-upstream`; đặt `git.pull.push: false` nếu bạn tự đẩy
   trước) rồi mở PR bằng `gh pr create`; GitLab dùng `glab api` (hoặc REST API v4 khi có token).
3. Nếu nhánh đã có PR đang mở, plugin dùng lại PR đó (`opened_existing`) thay vì tạo trùng.
4. PR vừa tạo được **gắn với phiên** để theo dõi việc gộp; dòng thành công kèm nút **Xem pull request**.

Mô tả do model viết phải có **ba phần**: đoạn tóm tắt, danh sách thay đổi theo tệp/hành vi, và phần
kiểm thử (hoặc nói rõ là chưa chạy). Câu trả lời mơ hồ — tiêu đề chung chung như "Update files", thân
bài một dòng, thiếu phần — sẽ được **hỏi lại một lần** với chỉ dẫn cụ thể; nếu vẫn không đạt thì plugin
dựng bản nháp từ commit và ghi lý do, chứ không mở PR với mô tả rỗng. Tiêu đề không bao giờ lấy nguyên
văn subject của commit: commit merge và commit chỉ ghi nhận "không có thay đổi"/bookkeeping bị bỏ qua;
bản dựng từ commit lấy tên nhánh có nghĩa, rồi tên tệp thay đổi nhiều nhất, trước khi lùi về cặp
nhánh/nhánh nền. Ngôn ngữ bám theo ngôn ngữ UI (`vi` → tiếng Việt, còn lại → tiếng Anh), kể cả bản dựng
từ commit.

Nếu không gọi được model (chưa có LLM, model lỗi, timeout) thì plugin vẫn dựng bản nháp từ commit và
tên tệp (ghi lý do vào kết quả) — không chặn thao tác. Nhánh chưa có commit mới so với nhánh nền sẽ bị
từ chối với `pr/no-commits`, và nút **Tạo pull request** bị khóa kèm lý do.

### Publish repository

Kho chưa có remote thì nút chính là **Publish repository**. Hộp thoại hỏi máy chủ (GitHub/GitLab,
chỉ bật khi CLI tương ứng đã đăng nhập), tên `owner/repo`, và chế độ **Riêng tư** / **Công khai**.
Plugin chạy `gh repo create --source . --remote origin --push` (GitLab: `glab repo create` rồi push),
sau đó bảng tự làm mới và remote mới xuất hiện ở header.

### Quản lý worktree (tab Worktree)

Tab **Worktree** trong bảng Git là nơi quản lý mọi checkout của kho mã, không chỉ checkout do
phiên tạo:

- **Danh sách** gồm checkout chính, các worktree trong pool `.agents/worktrees/`, và cả worktree
  liên kết bên ngoài. Mỗi dòng có nhánh, đường dẫn, chip `hiện tại` / `chính` / `HEAD rời` /
  `đang khóa` / `mất thư mục`, số tệp đang thay đổi, chat đang dùng, và thời điểm tạo.
- **Worktree mới**: đặt tên nhánh (để trống thì tự sinh `dsh-…`), chọn nhánh nền từ local hoặc
  remote đã fetch, và tùy chọn **Chuyển chat này sang đây**. Checkout có nhánh riêng nên không đụng
  checkout chính.
- **Khôi phục**: checkout do plugin tạo mà thư mục đã mất vẫn hiện thành hàng **mất thư mục** kèm
  nút **Khôi phục**, kể cả sau khi đăng ký Git đã bị dọn. Plugin tạo lại checkout đúng đường dẫn đã
  ghi, dùng lại nhánh nếu nhánh còn; nếu nhánh cũng mất thì tạo lại từ mốc bắt đầu đã ghi. Thư mục
  đang tồn tại không bị ghi đè, và thao tác không tự chuyển chat sang checkout đó.
- **Làm việc ở đây**: chuyển thư mục làm việc của chat hiện tại sang checkout đó (kể cả quay về
  checkout chính).
- **Mở chat**: tạo một chat mới ngay trong checkout đó, để hai chat cùng làm một nhánh.
- **Xóa**: xóa checkout (kèm tùy chọn xóa nhánh). Checkout còn thay đổi chưa commit sẽ bị Git giữ
  lại; bật **Vẫn xóa** để buộc. Checkout chính không bao giờ bị xóa.
- **Dọn đăng ký** (`prune`): quên những worktree có thư mục đã biến mất.

Khi chat đang làm ngoài checkout chính, header hiện thêm chip thư mục; bấm vào là mở tab Worktree.
Xóa checkout đang dùng sẽ đưa chat về checkout chính trước, nên không có phiên nào trỏ vào thư mục
đã mất.

### Worktree cho phiên mới

Chat mới **không cần bấm tạo worktree**. Hàng **Worktree** trên màn hình **New Session** chỉ ghi lại
điều bạn muốn; checkout thật sự được tạo **lúc bạn gửi tin nhắn đầu tiên**, giống trải nghiệm của
T3 Code.

Hàng này gồm ô chọn **Worktree** (bật sẵn theo `git.worktree.auto`), ô **nhánh nền** (mặc định là
nhánh mặc định của kho, hoặc `git.worktree.base`), và hai nút **Nhánh local** / **Nhánh remote**
(mặc định remote qua `git.worktree.source`). Kho chưa có nhánh remote nào thì hàng tự chuyển về
**Nhánh local** để ô chọn không bị khóa.

- **Gửi tin nhắn đầu tiên** là Host giữ lượt của tin đó (`agent.runMaintenance`), chạy
  `git fetch <remote> <nhánh>` rồi `git worktree add` tại `<kho>/.agents/worktrees/dsh-<8 ký tự
  id>-<4 ký tự>` trên nhánh mới cùng tên, sau đó chuyển **thư mục làm việc của phiên** sang đó.
  Lượt chỉ bắt đầu khi checkout xong, nên bước đầu tiên của model đã chạy trong thư mục mới.
- Với nguồn remote, `git fetch` chạy trước nên worktree bắt đầu từ đúng commit trên máy chủ mã
  nguồn ("main mới nhất"), không phải bản fetch cũ trên máy.
- Trong lúc chờ, một **thẻ trạng thái** hiện ngay trên ô soạn tin: đang tạo worktree (kèm nhánh nền
  và remote), rồi *Worktree ready*, hoặc lỗi kèm **Thử lại** / **Tiếp tục ở đây**.
- Tạo lỗi thì tin nhắn vẫn chạy tiếp trong thư mục dự án; lỗi được ghi lại nên các tin sau không bị
  giữ nữa, cho tới khi bạn bấm **Thử lại**.
- Tắt ô **Worktree** thì chat đó ở lại thư mục dự án; lựa chọn được nhớ theo phiên.
- Chat do **MCP server** của plugin tạo không đi qua quy tắc này: nó ở lại đúng `cwd` agent gọi
  truyền vào và không sinh checkout, trừ khi `mcp.worktree: true` (xem §13).
- Chat đã chạy lượt nào rồi thì không bị chuyển tự động nữa — chỉ lựa chọn rõ ràng của bạn mới áp
  dụng.
- Ngoài kho mã, hoặc khi chat **đã đứng sẵn trong một worktree liên kết** do công cụ khác tạo (T3
  Code, Codex, Antigravity…), hàng này ẩn đi và **không tạo thêm checkout**: checkout có sẵn chính là
  cách ly mà tin nhắn đầu tiên cần, nên plugin dùng luôn nó — không tạo thư mục, nhánh hay fetch.
  Yêu cầu tạo rõ ràng trong tình huống đó bị từ chối với mã `worktree/linked-project`.
- Khi DSH đang bật dịch vụ worktree chính thức (`Change requests & worktrees` / `Git worktrees`)
  và phiên đang có yêu cầu, đang tạo, hoặc đã có worktree do dịch vụ đó quản lý, plugin **tự nhường**:
  hàng **Worktree** trên màn hình New Session ẩn đi, plugin không giữ lượt và không tạo worktree ở
  tin nhắn đầu tiên; DSH tiếp tục tạo/restore worktree của nó. Tab **Worktree** vẫn mở để xem, khôi
  phục hoặc xóa thủ công. Dịch vụ chính thức có mặt nhưng phiên chưa có worktree thì plugin vẫn hoạt
  động bình thường. Không nên tick cả hai tùy chọn worktree cho cùng một chat.
- Thư mục `.agents/worktrees/` tự sinh `.gitignore` chứa `*` nên checkout không hiện trong
  `git status` của dự án.

Tính năng cần một git checkout thường (không phải worktree liên kết) và `git.worktree.enabled: true`.
Các lý do từ chối đều có mã riêng: `worktree/no-agent`, `worktree/already`, `worktree/linked-project`,
`worktree/unknown-base`, `worktree/fetch-failed`, `worktree/dirty` (xóa khi còn thay đổi chưa commit).

**Vì sao tạo lúc gửi, không phải lúc bật:** DSH lắp prompt của một bước trước khi plugin kịp chen
vào, nên muốn tạo checkout "đúng lúc gửi" thì phải giữ lượt của tin nhắn ngay khi nó vào inbox —
trước tín hiệu đánh thức Agent. Plugin làm đúng vậy: khi `agent/inbox/inserted` bắn ra, nó nhận
lượt bằng `agent.runMaintenance`, tạo checkout và đổi thư mục, rồi mới nhả cho lượt chạy. Nhờ thế
một chat bạn đóng mà không gửi gì sẽ không để lại nhánh hay thư mục thừa.

#### Đặt tên nhánh theo việc đang làm

`git.worktree.naming: semantic` đổi cách đặt tên nhánh: checkout vẫn bắt đầu bằng tên tạm
`dsh-<id phiên>`, nhưng khi tin nhắn đầu tiên vào phiên, model (model hiện tại của phiên, effort thấp
nhất) đọc tin nhắn đó và đổi nhánh thành `feat/<việc>`, `fix/<việc>`… (`feat/add-login-guard`).

- Thư mục checkout **giữ nguyên tên tạm** — chỉ nhánh đổi, khớp cách T3 Code làm.
- Nếu tên đã tồn tại thì thêm hậu tố 4 ký tự hex; nếu model lỗi hoặc trả lời không dùng được thì
  **giữ nguyên tên tạm** và ghi lý do vào `namingError` của bản ghi trong `git.json`.
- Tiền tố hợp lệ: `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `perf`, `build`, `ci`. Thêm
  `git.worktree.nameInstructions` để lái cách đặt tên (ví dụ bắt đầu bằng mã issue).
- Slug được chuyển sang ASCII không dấu, nên tin nhắn tiếng Việt vẫn ra nhánh đọc được
  (`sửa lỗi đăng nhập` → `fix/sua-loi-dang-nhap`).

#### Chat mới trong worktree hiện có

Khi phiên đang làm trong worktree của plugin, đầu bảng Git có nút **Chat mới trong worktree này**
(cạnh chip nhánh). Bấm là một phiên mới được tạo với cùng thư mục checkout — giống *New thread in
this worktree* của T3 Code — nên hai chat làm chung một nhánh; chat mới xuất hiện ở thanh bên.

#### Dọn worktree không dùng

Ngoài việc dọn khi PR được gộp, plugin có policy dọn riêng, mặc định tắt:

```yaml
git:
  worktree:
    cleanup:
      enabled: false
      inactiveDays: 7           # xóa sau N ngày không đụng tới; 0 = tắt quy tắc này
      whenNoCommits: true       # xóa khi nhánh chưa có commit nào mới so với nhánh nền
      noCommitsAfterHours: 6    # ân hạn cho checkout vừa tạo
      keepChanges: tracked      # tracked | any | none
      deleteBranch: false
      checkMs: 3600000
```

Chỉ xóa checkout do plugin tạo. Phiên đang mở luôn được giữ; `keepChanges: tracked` giữ khi còn
thay đổi chưa commit của tệp được theo dõi, `any` giữ cả khi chỉ có tệp chưa theo dõi, `none` bỏ qua
cả hai và xóa checkout dù còn tệp local (Git được gọi với `--force`). "Không hoạt động" đo bằng thời điểm tạo checkout và mtime thư mục. Kết quả mỗi lượt được ghi
vào `cleanup` trong `git.json`, và thẻ cấu hình có nút **Dọn ngay** cùng dòng tóm tắt lần gần nhất.

Ngoài các quy tắc theo tuổi, một **checkout trùng** bị xóa ngay khi sạch: chat vốn đã đứng sẵn trong
checkout liên kết của công cụ khác (T3 Code, Codex…) mà bản cũ vẫn tạo thêm checkout của plugin. Quy
tắc này chạy bất kể tuổi checkout — chỉ xóa khi không còn tệp local và không có commit chưa gộp; còn
việc thì được báo trong `cleanup.kept` với lý do `redundant-work` hoặc `redundant-commits` để người
dùng quyết định. Nhờ vậy các chat cũ đã tạo checkout thừa cũng được dọn dần, không cần thao tác tay.

### Workspace nhiều kho (multi-repo)

Mở workspace ở **thư mục cha** chứa các repo (workspace phải là thư mục thường, không nằm trong một
repo). Panel phát hiện repo, hiện chip theo repo; Git vẫn độc lập từng repo.

- Tin nhắn đầu tiên chỉ tạo **context dir rỗng** (`<workspace>/.agents/worktrees/<tên>`), **không**
  tạo worktree. Chat đọc mọi repo qua đường dẫn tuyệt đối (hoặc `grep`/`glob` với `path`).
- Khi agent sửa một repo, nó gọi tool `checkout_repo`; nếu quên, write guard chặn lần ghi đầu vào
  cây chính, tạo checkout trong context dir và trả đường dẫn để thử lại. **Chỉ repo bị sửa mới có
  worktree**; repo chỉ đọc không tốn checkout.
- Panel có chip `Tất cả` + từng repo, trạng thái `chưa checkout / đang tạo / đã checkout / lỗi`;
  repo chưa checkout có nút **Tạo checkout**. Với workspace nhiều repo, thanh chip có ô lọc/tìm
  theo tên, id, vai trò hoặc mô tả. Nút **Quét lại** bỏ qua cache 30 giây để thấy repo mới clone;
  cache cũng tự đổi khi sửa `.dsh-workspace.json`. Panel thăm dò `checkoutState` nên thấy cả
  checkout do agent gọi `checkout_repo` tạo. Commit/push/PR/diff vẫn theo repo đang chọn.
- Nếu thư mục context bị xóa mất (vẫn còn bản ghi trong `git.json`), panel báo **Context đã mất**
  và nút **Tạo lại** dựng lại context rỗng từ workspace gốc; tin nhắn kế tiếp cũng tự phục hồi.
- Chip `Tất cả` mở **change set** xuyên repo: nhóm tệp đã đổi của từng repo đã checkout (chỉ đọc,
  không commit/push gộp); repo chưa checkout hiện trạng thái riêng.
- Tab **Worktree** có mục checkout của chat: tạo/xóa từng repo, xóa cả context, và dọn dẹp từng
  checkout theo tuổi/quy tắc.
- Agent có thêm tool `workspace_repos` (chỉ đọc) để liệt kê repo, vai trò và trạng thái checkout.
- Context dir có `AGENTS.md` sinh tự động liệt kê repo và đường dẫn tài liệu hướng dẫn của từng repo;
  file này không bị ghi đè nếu bạn sửa tay.
- Auto-archive theo PR chạy theo **từng repo**: khi một PR gộp, plugin chỉ ghi nhận repo đó; chat chỉ
  được lưu trữ và dọn checkout khi **mọi repo đã checkout đều có PR đã gộp**. Repo đã checkout mà
  chưa có PR luôn chặn archive (không bao giờ ẩn việc còn dang dở).
- Mặc định `lazy`. Cấu hình: `git.checkout.mode` (`lazy`/`eager`/`off`), `dirtyMain` (`warn`/`abort`),
  `enforceIsolation`; `git.workspace.scanDepth`. Ô **Cách ly theo nhu cầu** ở New Session cho chọn
  `lazy` (tạo khi sửa) hoặc `eager` (tạo sẵn checkout cho mọi repo `core` ở tin nhắn đầu).
- Manifest tùy chọn `<workspace>/.dsh-workspace.json`: `core`, `exclude`, `roles`, `description`,
  `base`, `remote`, `checkout`. `checkout.mode` trong manifest được ưu tiên over cấu hình plugin.
  Không có manifest plugin vẫn khám phá và chạy.

Giới hạn: guard chỉ phủ file tool (`write`, `edit`, `apply_patch`…); bash có thể lách. Checkout tạo
từ base đã fetch, **không mang thay đổi chưa commit** ở cây chính (`dirtyMain` cảnh báo/buộc dừng).
Nội dung `AGENTS.md` của từng repo không được nạp sẵn — chỉ đường dẫn được liệt kê; skills vẫn cần
`customSkillDirs`. Xem thêm
[`docs/nghien-cuu-workspace-nhieu-repo.md`](../docs/nghien-cuu-workspace-nhieu-repo.md).

### Dọn dẹp sau khi PR được gộp

Bật trong cấu hình (hoặc trong thẻ cấu hình của plugin ở trang **Plugins**):

```yaml
git:
  merged:
    enabled: true          # mặc định tắt
    removeWorktree: true   # xóa worktree plugin đã tạo cho phiên
    deleteBranch: false    # xóa luôn nhánh đã gộp
    archiveSession: true   # ẩn phiên khỏi danh sách đang hoạt động
    checkMs: 60000         # nhịp kiểm tra trạng thái PR
```

Plugin giữ liên kết phiên ↔ pull request trong `git.json` và hỏi máy chủ mã nguồn theo
`checkMs`. Khi PR **đã gộp**: lưu trữ phiên trước (dừng lượt hoặc job còn chạy, đúng như thao tác
**Dừng và lưu trữ** trong giao diện), rồi xóa worktree (và nhánh nếu bật) — phiên biến khỏi danh sách
đang hoạt động nhưng vẫn khôi phục được; nếu phiên còn mở trong checkout thì nó được đưa về repo
chính trước khi thư mục bị xóa. PR **đã đóng** thì ngừng theo dõi mà không dọn. Một lượt lỗi (ví dụ
thư mục còn bị khóa trên Windows) được thử lại ở các lượt sau, tối đa 5 lần, thay vì bỏ luôn. Khi
PR đã gộp mà bản cũ từng không lưu trữ được phiên, lượt kiểm tra kế tiếp tự sửa lại. Nếu worktree còn
thay đổi chưa commit, plugin **không** xóa: nó ghi lý do vào `git.json` và để bạn quyết định.

Việc dọn chỉ áp dụng cho **PR đúng nhánh checkout của phiên**. Nếu bản DSH đang dùng không có
`workspaceRegistry.archiveSession` và phiên còn đứng trong checkout, plugin hoãn việc xóa cho tới
khi chat rời đi. Một PR đã gộp của nhánh khác (ví dụ nhánh của repo chính mà bảng Git đọc khi
phiên đang đóng) không bao giờ được gắn vào phiên, nên không thể xóa worktree hay lưu trữ phiên.

Ngoài liên kết do bảng Git tạo, plugin **đối soát** ngay khi nạp và mỗi 5 phút: với từng checkout đã
ghi, nó đọc nhánh Git thật đang checkout (sửa lại record nếu nhánh bị đổi tên tại chỗ), rồi hỏi máy
chủ mã nguồn các PR đã gộp trong 7 ngày gần nhất và gắn PR trùng đúng nhánh đó để dọn như trên. Nhờ
vậy PR mở ngoài bảng Git — hoặc PR mà bảng Git chưa từng thấy — vẫn được dọn sau khi gộp. Nếu
`git.json` ghi phiên đã lưu trữ nhưng danh sách lưu trữ của DSH không còn (một lần ghi bị mất),
plugin lưu trữ lại; khôi phục phiên bằng tay sẽ xóa dấu đã lưu trữ nên lần đối soát sau không ẩn lại.

### Nguồn dữ liệu

Git chạy qua dịch vụ `subprocess` của DSH (có dự phòng `child_process`), với timeout và giới hạn
kích thước đầu ra cho mỗi lệnh. Pull request và issue đọc qua **GitHub CLI** (`gh`) vì nó dùng đúng
phiên đăng nhập của bạn. Nếu `gh` không có hoặc chưa đăng nhập, plugin dùng REST API công khai của
GitHub (60 lượt/giờ khi không có token; đặt token ở `GITHUB_TOKEN`, `GH_TOKEN` hoặc credential
`DSH_GITHUB_TOKEN` để tăng hạn mức). Với GitLab, plugin gọi `glab` nếu có; thiếu `glab` thì dùng REST
với `GITLAB_TOKEN` / `DSH_GITLAB_TOKEN` (xem mục **GitHub, GitLab và GitLab tự host** ở trên).

Đọc GitHub được bảo vệ theo cơ chế của T3 Code: câu trả lời REST được nhớ kèm `ETag` và gửi lại bằng
`If-None-Match`, nên tài nguyên không đổi trả `304` mà không tốn hạn mức; tab PR/issue và bộ đếm dùng
cùng một trang 50 mục nên chỉ hỏi API một lần. Khi GitHub báo giới hạn (`403`/`429`, kể cả giới hạn
phụ), plugin tạm dừng các lượt đọc nền theo từng máy chủ và tài khoản cho đến mốc `Retry-After` /
`x-ratelimit-reset`, hoặc lùi dần 30 giây → 15 phút nếu máy chủ không nêu mốc. 10% hạn mức cuối được
giữ cho thao tác người dùng (bấm làm mới, tạo/merge PR). Trong lúc chờ, bảng dùng lại câu trả lời tốt
gần nhất còn dưới 10 phút thay vì báo lỗi; nếu chưa có dữ liệu, lỗi `forge/rate-limited` nêu rõ giờ
thử lại.

### Cầu nối với Host (lưu ý khi nâng cấp DSH)

Giao diện gọi Host qua **route Fetch chính xác** dưới kênh dùng chung của Connection:
`POST /api/personal-hub-git/<thao-tác>` cho các thao tác — đọc (`overview`, `diff`, `diffAll`,
`commits`, `commit`, `branches`, `forge`, `pulls`, `pullRequest`, `branchPull`, `issues`, `issue`,
`draftMessage`, `actionState`, `mergeSettings`, `cleanupState`), ghi (`stage`, `unstage`, `discard`,
`commitChanges`, `push`, `pull`, `switchBranch`, `createBranch`, `createPull`, `publish`,
`mergePull`, `reviewPull`, `markPullReady`, `mergeSettingsSet`, `cleanupRun`, `startAction`) và
worktree (`worktrees`, `worktreeState`, `worktreeRequest`, `worktreeAdd`, `worktreeSwitch`,
`worktreeCreate`, `worktreeRemovePath`, `worktreeRestore`, `worktreeRemove`, `worktreePrune`) — đăng ký
bằng `connection.fetch.register()`. Mọi route đi qua
hàng rào Host/Origin và bước xác thực Peer của Connection, nên chỉ trang loopback đã đăng nhập mới
đọc được kho mã trên máy này.

Một thao tác chuỗi (`startAction`) trả về `actionId` ngay rồi chạy nền; giao diện hỏi
`actionState` mỗi 300 ms để lấy pha, nhãn, output và kết quả. Nhờ vậy một commit + push + tạo PR
không bị cắt khi bạn đổi tab, và tiến trình vẫn hiện đúng như T3 Code.

Không dùng `connection.rpc.handle()` nữa: trên DSH 0.2.2-rc.1, hàm đăng ký đó đọc `ctx.webServer`
trong context của chính plugin Connection — context này không `inject` `webServer` — nên mọi lần
đăng ký kênh đều ném `cannot get property "webServer" without inject`; bảng Git khi đó báo
`connection/failed` kèm `HTTP 405` dù Host đã nạp. Nếu DSH sửa lỗi này ở bản sau, có thể quay lại
kênh RPC riêng, nhưng route Fetch vẫn hợp lệ và ổn định.

```yaml
git:
  enabled: true          # tắt bảng Git mà vẫn giữ tính năng Telegram
  forge: auto            # auto | github | gitlab | none  (none = ẩn PR/issue)
  gitlabHosts: []        # GitLab tự host: ['gitlab.example.com', 'https://code.example.com']
  remote: ''             # remote ưu tiên; rỗng = remote của upstream, rồi origin
  cliPath: ''            # đường dẫn gh/glab; rỗng = tự chọn theo máy chủ
  tokenEnv: GITHUB_TOKEN
  gitlabTokenEnv: GITLAB_TOKEN
  commandTimeoutMs: 15000
  worktreeTimeoutMs: 180000   # thời gian cho git fetch / git worktree
  maxDiffBytes: 393216   # bytes diff giữ cho mỗi tệp
  maxUntrackedBytes: 131072
  maxUntrackedFiles: 60
  logLimit: 20
  pullLimit: 20
  issueLimit: 20
  cacheMs: 20000         # thời gian dùng lại câu trả lời của máy chủ mã nguồn
  refreshMs: 30000       # nhịp làm mới gợi ý cho bảng

  pull:                  # tạo pull request bằng AI
    enabled: true
    base: ''             # nhánh nền mặc định; rỗng = nhánh mặc định của kho
    provider: ''         # ghim route; rỗng = model hiện tại của phiên
    model: ''
    push: true           # đẩy nhánh trước khi tạo PR
    timeoutMs: 90000
    maxOutputTokens: 4096
    contextBytes: 60000  # bytes diff đưa vào prompt
    commitLimit: 40

  commit:                # viết thông điệp commit bằng AI
    enabled: true
    provider: ''         # ghim route; rỗng = model hiện tại của phiên
    model: ''
    timeoutMs: 60000
    maxOutputTokens: 512
    contextBytes: 50000  # bytes diff đưa vào prompt
    styleLimit: 12       # số commit gần nhất làm mẫu giọng văn
    maxSubjectLength: 72

  worktree:              # worktree cho phiên mới
    enabled: true
    auto: true           # tạo checkout ngay khi gửi tin nhắn đầu tiên, không cần bấm
    directory: .agents/worktrees
    namePrefix: dsh
    base: ''             # nhánh bắt đầu; rỗng = nhánh mặc định của kho
    naming: id           # id | semantic (đổi nhánh theo tin nhắn đầu)
    nameInstructions: '' # dặn thêm cho model đặt tên nhánh
    source: remote       # local | remote  (lựa chọn ban đầu trên giao diện; mặc định remote)
    remote: ''           # remote dùng cho nguồn remote; rỗng = remote của bảng, rồi origin
    cleanup:             # dọn checkout không dùng (mặc định tắt)
      enabled: false
      checkMs: 3600000
      inactiveDays: 7
      whenNoCommits: true
      noCommitsAfterHours: 6
      keepChanges: tracked   # tracked | any | none
      deleteBranch: false

  merged:                # dọn dẹp sau khi PR của phiên được gộp
    enabled: false
    removeWorktree: true
    deleteBranch: false
    archiveSession: true
    checkMs: 60000
```

Các mục `pull`, `worktree`, `merged` có thể đổi ngay trong giao diện: trang **Plugins** → thẻ cấu
hình của hàng `personal-hub` → phần **Worktree và pull request đã gộp** → **Lưu**. Thao tác này ghi
vào `cordis.patch.yml` của profile qua `configEditor`, nên giá trị còn sau khi khởi động lại DSH.

## 7. Tự động lưu trữ chat không tương tác

Chat không có tin nhắn mới trong một số ngày sẽ tự được **lưu trữ**: nó rời khỏi danh sách phiên đang
hoạt động nhưng hội thoại vẫn còn nguyên và khôi phục được bằng bộ lọc lưu trữ ở thanh bên. Tính năng
mặc định **bật** với 2 ngày; tắt hoặc đổi số ngày trong cấu hình hay trong thẻ cấu hình của plugin ở
trang **Plugins**.

```yaml
autoArchive:
  enabled: true          # mặc định bật; tắt trong thẻ cấu hình cũng được
  inactiveDays: 2        # số ngày không có tin nhắn mới thì lưu trữ; 0 = tắt quy tắc tuổi
  checkMs: 3600000       # nhịp kiểm tra; tối thiểu 60 giây
  startupDelayMs: 60000  # chờ sau khi mở DSH rồi mới kiểm tra lượt đầu
  skipActive: true       # giữ chat đang mở trong cửa sổ này (agent còn nạp trong bộ nhớ)
  archiveRunning: false  # false = bỏ qua chat còn việc chạy; true = dừng việc đó rồi lưu trữ
  archiveBlank: true     # lưu trữ cả chat chưa từng có tin nhắn
  deleteBranch: false    # xóa worktree + nhánh local của chat khi lưu trữ; tắt mặc định
  dryRun: false          # chỉ báo cáo, không lưu trữ thật
  maxPerPass: 50         # số chat lưu trữ tối đa mỗi lượt; 0 = không giới hạn
```

Thời điểm "không tương tác" là **tin nhắn người dùng gần nhất** (`updatedAt` của
`sessionController.list()`, tức `lastPromptAt` bền vững), không phải lần cuối trợ lý trả lời. Một chat
vì thế không bị lưu trữ chỉ vì trợ lý im lặng, và chat mở ra xem mà không nhắn gì vẫn tính là không
tương tác.

Các lớp bảo vệ, theo thứ tự:

- **Đã lưu trữ** — không làm gì lại.
- **Đã ghim** (`workspaceRegistry.pinnedSessionIds`) — không bao giờ lưu trữ; ghim là ý định giữ của bạn.
- **Phiên con của subagent** — bỏ qua.
- **Đang mở trong cửa sổ này** (còn agent nạp trong bộ nhớ) — giữ khi `skipActive: true`.
- **Đang chạy** (lượt, job, subagent, nhắc đã lên lịch) — giữ khi `archiveRunning: false`. Đây cũng là
  lớp bảo vệ của chính `workspaceRegistry.archiveSession`: nó từ chối lưu trữ phiên còn việc và báo
  `WorkspaceActiveSessionError`; lượt kiểm tra ghi các phiên đó vào mục "còn việc chạy" của báo cáo
  thay vì coi là lỗi. Bật `archiveRunning: true` thì plugin gọi `archiveSession(id, { stopActivity:
  true })`: lưu trữ trước, rồi dừng lượt/job/subagent/nhắc giống thao tác **Dừng và lưu trữ** trong
  giao diện. Việc đang chạy không được chờ xong.
- **Chat trắng** (chưa từng nhắn) — giữ khi `archiveBlank: false`.

Lượt kiểm tra chạy lúc mở DSH (sau `startupDelayMs`) rồi mỗi `checkMs`, và chỉ khi DSH đang chạy. Mở lại
DSH sau nhiều ngày thì lượt đầu lưu trữ bù ngay các chat đã quá hạn. Mỗi lượt chỉ lưu trữ tối đa
`maxPerPass` chat; phần còn lại để lượt sau. `dryRun: true` chỉ ghi báo cáo "sẽ lưu trữ ai".

### Xóa nhánh khi lưu trữ

`deleteBranch: false` là mặc định vì xóa nhánh là thao tác phá hủy. Bật lên thì mỗi chat được lưu trữ
có thêm bước thứ hai: bỏ checkout mà chat sở hữu (ghi trong `git.json` của plugin, do tính năng
worktree tạo ra) rồi xóa nhánh local của nó. Git không cho xóa nhánh đang được checkout, nên phải bỏ
checkout trước. Chat nhiều repo thì xóa từng checkout của nó; thư mục context được giữ lại.

Worktree của chat bị lưu trữ luôn bị xóa, kể cả khi còn thay đổi chưa commit: chat đã không được
nhắn tới nhiều ngày và bạn đã bật `deleteBranch`, nên giữ lại checkout chỉ để dồn thêm rác. Nhánh chỉ bị
xóa khi **không còn gì để mất**:

- nhánh còn commit mà ref nền (`start` trong bản ghi) chưa nhận → giữ cả checkout lẫn nhánh (nhánh là
  bản sao duy nhất của công việc đó);
- chat không có bản ghi checkout (chưa từng mở worktree) → chỉ lưu trữ như cũ.

Chat vẫn được lưu trữ trong cả hai trường hợp trên; báo cáo của lượt chạy ghi số nhánh đã xóa, số nhánh
bị giữ và lý do. `dryRun` không xóa nhánh. Vì checkout đã mất, khôi phục chat đó sẽ mở ở thư mục gốc
của repo, và lần sửa đầu tiên có thể tạo checkout mới. Bản ghi `git.json` của chat được dọn theo, nên
bảng Worktree không còn dòng mồ côi.

### Lưu trữ thủ công

Lưu trữ một chat bằng nút trong sidebar (hoặc `/archive` bên Telegram) cũng dọn checkout của chat đó:
plugin nghe sự kiện `workspace/session-archived`, nên không cần bật tự động lưu trữ. Worktree bị
xóa kể cả khi còn thay đổi chưa commit, nhánh local bị xóa khi không còn commit mà ref nền chưa
nhận, và bản ghi trong `git.json` được dọn theo nên bảng Worktree không còn dòng mồ côi. Ba đường
lưu trữ tự động của plugin (tự động lưu trữ, dọn sau khi gộp, dọn MCP) đánh dấu chat trong lúc gọi
archive để listener không giành mất việc của chúng. Hủy lưu trữ ngay sau đó sẽ hủy luôn lượt dọn
còn đang chạy.

Thẻ cấu hình trong **Plugins** có đủ công tắc, số ngày, nhịp kiểm tra, nút **Lưu** và **Chạy ngay**,
kèm báo cáo lượt gần nhất (quét bao nhiêu, đã lưu trữ, còn việc chạy, lỗi; khi bật `deleteBranch` thì
thêm số nhánh đã xóa và số nhánh bị giữ kèm lý do). Báo cáo và giờ chạy nằm ở
`<DSH_HOME>/personal-hub/auto-archive/state.json`. Thẻ gọi ba route POST
`/api/personal-hub-auto-archive/{state,settingsSet,runNow}`, nên bật/tắt và chạy thử không cần sửa tay
`cordis.patch.yml` hay khởi động lại DSH.

## 8. Web Remote (Phase 1 — bridge)

Điều khiển DSH từ điện thoại qua một relay WebSocket. Plugin là bên **chủ động nối ra ngoài**;
máy chạy DSH không mở port nào. Phần đã xong là **bridge Host**, **giao thức v1**
([`protocol/`](../protocol/README.md)), **thẻ Web Remote** trong hàng plugin (trạng thái, mã ghép
cặp, ngắt ghép nối) và **relay production bằng Zig** ([`server/`](../server/README.md)). Web client
SvelteKit là Phase 3; để chạy thử ngay, repo có relay phát triển bằng Node tại
[`tools/dev-relay/`](../tools/dev-relay/).

```powershell
node tools/dev-relay/index.mjs --port 8787
# rồi bật Web Remote trong thẻ của hàng personal-hub và đặt relayUrl: 'http://127.0.0.1:8787'
```

### Cấu hình

```yaml
webRemote:
  enabled: false         # bật tính năng; cần relayUrl hợp lệ
  relayUrl: ''           # https://chat.example.com hoặc wss://host/ws
  deviceName: ''         # tên hiện trên màn hình duyệt; rỗng = hostname máy
  dataDir: ''            # mặc định <DSH_HOME>/personal-hub/web-remote
  autoPair: true         # chưa có token thì tự chạy luồng ghép cặp
  scopes: [chat, approval]
  approvalTimeoutMs: 300000
  questionTimeoutMs: 300000
  requestTimeoutMs: 60000
  heartbeatMs: 25000
  reconnectMinMs: 1000
  reconnectMaxMs: 30000
```

Bật bằng **Plugins** → thẻ cấu hình hàng `personal-hub` → **Web Remote** → tick **Bật Web Remote** →
**Lưu** (hoặc sửa `cordis.patch.yml` của profile). Sửa `relayUrl` của một thiết bị đã ghép cặp sẽ xóa
credential cũ: thiết bị phải ghép cặp lại với relay mới.

### Thẻ Web Remote trong DSH

Hàng `personal-hub` trong **Plugins** có thẻ **Web Remote** nằm giữa thẻ Telegram và phần thiết lập
Git; thẻ này là chỗ duy nhất thấy mã ghép cặp mà không phải đọc log.

- **Bật/tắt Web Remote** — `webRemote.enabled`. Khi tắt, feature không mở socket và không đọc/tạo khóa
  thiết bị, nhưng thẻ vẫn sống để bật lại; bật lên thì Harness tải lại hàng plugin và tự ghép cặp nếu
  chưa có credential.
- **Thiết lập relay** — địa chỉ relay, tên thiết bị, tự ghép cặp. Lưu bằng configuration editor của
  profile, nên Harness tải lại hàng plugin và thay đổi áp dụng ngay; đổi relay xóa credential cũ.
- **Trạng thái** — cùng các giá trị `state` trong bảng dưới, tự làm mới mỗi 2 giây khi thẻ đang mở.
- **Mã ghép cặp** — hiện to, kèm liên kết tới trang duyệt, nút sao chép và đếm ngược hết hạn;
  **Hủy ghép cặp** dừng lượt đang chờ mà không cần khởi động lại DSH.
- **Thiết bị** — tên, fingerprint `SHA256:…`, số phiên web đang theo dõi, lỗi gần nhất.
- **Ghép cặp ngay / Ghép cặp lại** và **Ngắt ghép nối** (xóa credential đã lưu rồi đóng socket).

Thẻ gọi các route POST `/api/personal-hub-web-remote/{state,settingsSet,pair,pairCancel,unpair}` trên
Connection service; không route nào mở thêm cổng. Mã và trạng thái vẫn được ghi ra `status.json` cho
script đọc.

### Ghép cặp (luồng B)

1. Plugin tạo (hoặc đọc) khóa Ed25519 tại `<dataDir>/device.key`, quyền `0600`.
2. Nó gọi `POST /v1/device/authorize` và nhận `user_code` + `verification_uri`.
3. Mã và URL được ghi vào `status.json` và log Host:
   `web-remote: open https://…/pair and enter code ABCD-EFGH (expires in 10 minutes)`.
4. Người dùng đăng nhập WebChat, nhập mã, xem tên máy + fingerprint rồi bấm **Duyệt**.
5. Plugin poll `POST /v1/device/token`, lưu refresh token vào credential store
   (`DSH_WEB_REMOTE_REFRESH_TOKEN`; fallback `<dataDir>/refresh-token.json`), rồi mở WebSocket.
6. Mọi lần kết nối lại đều ký `hello` bằng khóa riêng (nonce + timestamp), không dùng Bearer trần.

Token được gửi qua **subprotocol** (`dsh-remote.v1`, `bearer.<access>`, `device.<id>`), không nằm
trong query string.

### Trạng thái và lỗi

`<dataDir>/status.json` (mặc định `%USERPROFILE%\.dsh\personal-hub\web-remote\status.json`):

| `state` | Nghĩa |
|---|---|
| `disabled` | `webRemote.enabled: false`; không mở socket, không đọc/tạo khóa (thẻ vẫn bật được) |
| `waiting-relay` | chưa cấu hình `relayUrl` |
| `pairing` | đang chờ duyệt; `pairing.code`/`pairing.uri` để nhập |
| `pairing-required` | chưa có credential và `autoPair: false`, hoặc ghép cặp thất bại/bị hủy/đã ngắt |
| `connecting` / `reconnecting` | đang mở hoặc mở lại WebSocket (backoff 1→30 giây, full jitter) |
| `connected` | đã `hello.ok`; `watching` là các phiên đang được web theo dõi |
| `auth-required` | relay từ chối token; plugin xóa credential và ghép cặp lại (tối đa 2 lần) |
| `revoked` | thiết bị bị thu hồi từ web; dừng kết nối |
| `error` | lỗi gần nhất nằm ở `lastError` |

### Phê duyệt và câu hỏi

- Plugin đăng ký answerer cho `approval/request` và `user-questions/request`.
- Chỉ chuyển tiếp khi **có web client đang `session.follow` đúng phiên đó**; phiên không được theo
  dõi vẫn do giao diện desktop trả lời.
- Web trả lời qua `approval.ask` / `question.ask`; bind `(approvalId, sessionId, callId)`.
- Quá hạn, mất kết nối, hoặc câu trả lời sai bind → plugin gọi `next()` để answerer desktop xử lý;
  **không bao giờ tự cho phép**. Câu trả lời hợp lệ duy nhất cho một lần duyệt là `allowed-once`.
- Vì waterfall chạy tuần tự, trong lúc chờ web (tối đa `approvalTimeoutMs`), hộp thoại desktop của
  phiên đó không được hỏi. Đặt timeout ngắn hơn nếu muốn desktop làm dự phòng nhanh.

### Thao tác đã hỗ trợ

`session.list`, `session.state`, `session.create`, `session.rename`, `session.prompt`,
`session.cancel`, `session.events`, `session.modelCatalog`, `session.selectModel`;
stream `session.follow` (snapshot → event → assistant-stream) và `session.control`.
Chi tiết frame: [`protocol/README.md`](../protocol/README.md).

### Giới hạn Phase 1

- Relay Node trong `tools/dev-relay/` chỉ để phát triển (RAM, một người dùng, không TLS); relay
  production bằng Zig nằm trong [`server/`](../server/README.md) — cùng giao thức, có SQLite, rate
  limit và test e2e với bridge này.
- Chỉ prompt văn bản; ảnh/tệp, xóa phiên, đổi workspace chưa có trong giao thức.
- Chưa có E2E: relay thấy plaintext. Chỉ dùng TLS và relay do bạn kiểm soát.

## 9. Tệp dữ liệu

`%USERPROFILE%\.dsh\personal-hub\telegram-remote\` (hoặc `$DSH_HOME/personal-hub/telegram-remote/`):

- `token` — token bot, nếu bạn dùng cách tệp.
- `state.json` — `offset` của getUpdates, chat đã ghép nối, phiên đang gắn.
- `status.json` — trạng thái chạy: `waiting-token`, `polling`, `invalid-token`, `error`, `stopped`,
  bot đã kết nối, lỗi gần nhất. Đây là nơi kiểm tra khi bot im lặng.

`%USERPROFILE%\.dsh\personal-hub\web-remote\` (hoặc `$DSH_HOME/personal-hub/web-remote/`):

- `device.key` — khóa riêng Ed25519, `0600`; **không** sao lưu lên relay.
- `state.json` — `deviceId`, `relayUrl`, `pairedAt`.
- `refresh-token.json` — chỉ dùng khi credential store không khả dụng.
- `status.json` — trạng thái kết nối/ghép cặp như bảng ở mục 8.

`%USERPROFILE%\.dsh\personal-hub\git.json` giữ trạng thái của bảng Git:

- `worktrees` — worktree plugin đã tạo cho từng phiên: `path`, `name` (tên thư mục), `branch`
  (đổi được khi bật `naming: semantic`), `base`, `source`, `repositoryRoot`, `createdAt`, và
  `namedAt`/`namingError` khi có đổi tên;
- `pulls` — pull request đang theo dõi của từng phiên: `number`, `url`, `state`, `done`, cùng kết
  quả dọn dẹp (`worktreeRemoved`, `archived`, `worktreeError`);
- `cleanup` — kết quả lượt dọn worktree gần nhất: `at`, `removed`, `kept` (kèm lý do);
- `probe` — lần cuối giao diện New Session hỏi trạng thái worktree (dùng để kiểm tra bridge).

`%USERPROFILE%\.dsh\personal-hub\auto-archive\state.json` (hoặc `$DSH_HOME/personal-hub/auto-archive/`):

- `last` — báo cáo lượt kiểm tra gần nhất: `at`, `dryRun`, số chat đã quét, số quá hạn, số còn việc
  chạy, và danh sách `archived`, `failed`, `active`, `deferred` (mỗi mục có `sessionId`, `title` khi
  DSH có đặt tên, và `idleDays`). Tệp này chỉ để xem/kiểm tra; xóa nó chỉ mất báo cáo, không mất chat.

## 10. Mã nguồn TypeScript và thêm tính năng mới

Toàn bộ mã nằm trong `src/` và viết bằng TypeScript:

| Đường dẫn | Nội dung |
|---|---|
| `src/index.ts` | Host entry: `name`, `inject`, `apply`, danh sách `FEATURES` |
| `src/features/git.ts` | 37 route `/api/personal-hub-git/*`, thao tác chuỗi, quản lý worktree |
| `src/features/telegram-remote.ts` | Bot Telegram, lệnh, đẩy phản hồi về chat |
| `src/features/web-remote.ts` | Bridge Web Remote: ghép cặp, transport, answerer |
| `src/features/auto-archive.ts` | Tự động lưu trữ: quét `sessionController.list()`, lịch kiểm tra, lớp bảo vệ |
| `src/features/auto-archive-routes.ts` | Ba route `/api/personal-hub-auto-archive/*` cho thẻ cấu hình |
| `src/lib/auto-archive.ts` | Quyết định thuần và runner lưu trữ, test được không cần Host |
| `src/lib/session-checkout.ts` | Bỏ checkout và xóa nhánh local của chat đã lưu trữ, test được không cần Host |
| `src/lib/remote-*.ts` | Giao thức v1, identity Ed25519, pairing, WebSocket transport |
| `src/lib/` | Phần thuần: đọc Git, forge, soạn PR/commit, worktree, text, state store |
| `src/shared/protocol.ts` | Kiểu dữ liệu dùng chung giữa Host và trình duyệt |
| `src/client/` | Giao diện: panel Git, hành động, diff, worktree, thẻ cấu hình |
| `src/client/git/markdown.tsx` | Renderer Markdown cho mô tả/bình luận PR và issue (không phụ thuộc) |
| `src/client/vi-language-pack.ts` | Gói tiếng Việt: thêm ngôn ngữ `vi` và đăng ký từ điển theo namespace |
| `src/client/vi-dictionaries.ts` | Từ điển tiếng Việt sinh tự động (88 namespace, 5.492 chuỗi) |
| `src/host/dsh.ts` | Kiểu structural của API Harness mà plugin gọi |
| `dist/index.js`, `dist/client.js` | Sản phẩm build (Host ESM và bundle trình duyệt) |
| `test/*.test.ts` | Test chạy bằng `node --test` (Node 24 strip types) |

Build bằng esbuild; `dist/` là thứ được cài, nên **build lại sau mỗi lần sửa**:

```powershell
cd plugin
npm install          # lần đầu: typescript, esbuild, @types/node
npm run build        # dist/index.js + dist/client.js
npm run typecheck    # tsc cho src/ và test/
npm test             # build rồi chạy toàn bộ test
```

Thêm tính năng mới: tạo `src/features/<tên>.ts` export `mount(ctx, config, deps)` trả về hàm dọn
dẹp, thêm một mục vào `FEATURES` trong `src/index.ts` và một khóa cấu hình trong `src/lib/config.ts`.
Đặt `mountWhenDisabled: true` cho mục đó khi thẻ cấu hình của nó là công tắc bật tính năng (như
`webRemote` và `autoArchive`): feature vẫn mount để phục vụ thẻ, nhưng không chạy việc gì khi tắt.

## 11. Tiếng Việt cho giao diện DSH

Gói ngôn ngữ nằm trong nửa Client của bundle: `src/client/vi-language-pack.ts` gọi
`ctx.locale.addLanguage({ id: 'vi', label: 'Tiếng Việt', fallback: 'en' })`, rồi đăng ký từng
namespace đã dịch bằng `ctx.locale.register(ns, 'vi', dict)`.

- **Bật**: Settings → General → Language → **Tiếng Việt**. Áp dụng ngay, không cần khởi động lại;
  lựa chọn được lưu vào `locale.preference` của profile và giữ cho lần mở sau.
- **Phạm vi**: 88 namespace giao diện, 5.492 chuỗi của DSH `0.4.0-rc.1` — gồm `common`,
  `conversation`, `chat`, `settings.*`, `pluginManager`, `workspace`, `sidebar*`, `forgePanel`,
  `connectors`, `timeline`, `worktreeUi`, `trajectory`, import/export, hộp thoại chọn thư mục, v.v.
- **Chuỗi chưa dịch** (DSH mới thêm khóa sau `0.4.0-rc.1`) tự rơi về tiếng Anh theo chuỗi fallback `vi → en`.
  Danh sách không cần cấu hình: gói luôn thụ động, chỉ có tác dụng sau khi bạn chọn tiếng Việt.
- **Chuỗi của chính bundle** (bảng Git, Web Remote, Telegram) đã có bản dịch riêng trong
  `src/client/i18n.ts` và đổi theo ngôn ngữ đang chọn.
- Gỡ bundle hoặc tắt nó thì ngôn ngữ và toàn bộ từ điển bị thu hồi; nếu đang chọn `vi`, giao diện
  quay về ngôn ngữ mặc định của trình duyệt.

Từ điển sinh ra từ bản cài DSH đang chạy: `src/client/vi-dictionaries.ts` là sản phẩm sinh tự động
của [`tools/vi-locale/`](../tools/vi-locale/README.md). Khi nâng cấp DSH, chạy lại công cụ đó để lấy
các khóa mới rồi dịch; xem hướng dẫn trong `tools/vi-locale/README.md`.

## 12. Kiểm thử

```powershell
cd plugin
npm test
```

Bộ test dùng một `fetch` giả lập Telegram và một `sessionController` giả, nên chạy được khi
không có token thật. Test của bảng Git tạo một kho mã tạm thật (cần `git` trên máy), mount Host
trên một Connection giả rồi gọi thẳng các route `/api/personal-hub-git/<thao-tác>`, kể cả
`startAction`/`actionState` với một remote `--bare` cục bộ. Test giao diện nạp `dist/client.js`
bằng một React giả nên kiểm được cây render mà không cần trình duyệt. Phần logic thuần (chọn hành
động, diff hai cột, ẩn khoảng trắng) có test riêng trong `test/action-logic.test.ts` và
`test/diff-model.test.ts`; renderer Markdown của mô tả PR/issue có test riêng trong
`test/markdown.test.ts` (đậm/nghiêng/mã/bảng/khối mã, liên kết `javascript:` bị từ chối, HTML thô
bị bỏ, danh sách lồng nhau).

Test Web Remote dùng fixture trong `protocol/fixtures/`: codec frame, chữ ký Ed25519, pairing qua
`fetch` giả, transport trên WebSocket giả (hello, heartbeat, backoff, stream), và bridge với
`sessionController` giả. Thẻ Web Remote có test riêng: mount Host trên Connection giả rồi gọi các
route `/api/personal-hub-web-remote/*` (trạng thái, lưu thiết lập, ghép cặp, hủy, ngắt) và render
thẻ bằng React giả. Không có test nào cần relay hay mạng thật.

Tự động lưu trữ có test riêng ở bốn lớp: `test/auto-archive.test.ts` cho quyết định thuần (tuổi, ghim,
đang mở, đang chạy, chat trắng, giới hạn mỗi lượt, chạy thử, lỗi từng chat, xóa nhánh) và việc chuẩn
hóa cấu hình; `test/auto-archive-routes.test.ts` cho ba route (đọc, lưu, chạy ngay, từ chối dữ liệu
sai); `test/session-checkout.test.ts` trên kho Git thật (xóa nhánh, worktree bẩn bị giữ, nhánh còn
commit chưa gộp bị giữ, dọn bản ghi context); `test/auto-archive-feature.test.ts` mount cả feature
trên `sessionController`/`workspaceRegistry` giả, chạy một lượt thật và đọc lại báo cáo trong
`state.json`.

Gói tiếng Việt có test riêng trong `test/vi-language-pack.test.ts`: ngôn ngữ được thêm đúng id/label/
fallback, mọi namespace đăng ký ở locale `vi`, placeholder giữ nguyên, không có ký tự zero-width,
và một đăng ký lỗi không làm hỏng phần còn lại của gói.

## 9. Đồng bộ model OpenCode Go cho subagent

Khi dùng `dsh-opencode-go` làm adapter, danh sách model của phiên chính được adapter làm mới trực tiếp
từ gateway `/models`. Subagent cần một allowlist gồm các route `provider/model` cụ thể. Từ DSH
`0.2.2-rc.3`, DSH đọc allowlist đó từ Host setting `subagent-model-selection-settings` qua
`ctx.subagentModelSelection.allowedRoutes()` ở mỗi lần gọi; event
`subagent/model-selection-policy` ghi trong từng phiên đã bị bỏ qua.

Tính năng `opencodeSubagent` (bật mặc định) giải quyết phần đó:

- Khi plugin nạp, khi gateway công bố catalog mới (`llm/models-updated`,
  `llm/adapters-updated`) hoặc khi một phiên gốc mới bắt đầu, plugin gọi
  `llm.listModels('dsh-opencode-go')` và cập nhật `allowedModels` của setting
  `subagent-model-selection-settings` kèm `enabled: true`.
- Ghi qua `ctx.settings.update(...)`: DSH lưu override vào profile đang dùng và áp dụng ngay cho lần
  gọi subagent kế tiếp của mọi phiên đang chạy, phiên khôi phục và phiên con. Plugin không ghi thêm
  event policy đã lỗi thời vào Session.
- Nếu catalog chưa kịp nạp hoặc lỗi mạng tạm thời, plugin dùng danh sách tốt nhất từng đọc được
  trong cùng tiến trình Host; khi chưa có gì thì giữ nguyên setting hiện tại.
- Tắt đồng bộ bằng `opencodeSubagent.enabled: false`; khi đó plugin không sửa setting và DSH dùng
  đúng allowlist bạn đã chọn trong Settings.

Cấu hình trong `cordis.patch.yml`:

```yaml
- id: personal-hub
  config:
    opencodeSubagent:
      enabled: true
      provider: dsh-opencode-go
```

Không cần tự thêm row `subagent-model-selection-settings` vào patch: tính năng tự đồng bộ setting
này. Muốn tự quản lý allowlist, tắt `opencodeSubagent.enabled` trước.

## 13. MCP server — agent khác gọi vào DSH

Plugin có thể phơi DSH thành một **MCP server** để Claude Code, Codex, Cursor, Gemini CLI, Cline,
Google Antigravity… giao việc cho DSH. Mỗi task là một Session DSH thật, nên bạn **thấy và tiếp
quản được trong GUI**. Server chỉ chạy trên loopback và **mặc định tắt**.

### Bật, tắt và lấy token

Mở **Plugins → hàng `personal-hub` → thẻ cấu hình → MCP server**. Thẻ có nút **Bật MCP server** /
**Tắt MCP server**: bấm là plugin ghi `mcp.enabled` vào hàng `personal-hub` trong
`$DSH_HOME/profiles/<profile>/cordis.patch.yml`, rồi Loader nạp lại hàng đó — bật thì mở listener
loopback, tắt thì đóng listener và gỡ `endpoint.json`. Không cần sửa YAML hay tải lại DSH cho thao
tác này. Khi server đang tắt, nút vẫn hiện (nếu profile sửa được từ giao diện) để bật lại; phần chọn
model và dọn dẹp vẫn dùng được như trước.

Khi server đã sinh token, ngay dưới nút là ô **Bearer token cục bộ** hiển thị nguyên token để chọn
hoặc bấm **Sao chép token**. Token chỉ có giá trị cho endpoint loopback `127.0.0.1` của máy này; đừng
chia sẻ hay commit nó. Nếu chưa từng bật server, thẻ ghi *Chưa có token cục bộ*; sau khi bật, token
sinh một lần và được đọc lại từ tệp `token`, nên vẫn xem/copy được sau khi tắt server hay khởi động
lại DSH.

URL và token cũng nằm trong cùng thư mục dữ liệu. Muốn đặt sẵn cấu hình từ đầu (ví dụ khi cài mới,
chưa có thẻ để bấm), thêm vào hàng `personal-hub` trong `cordis.patch.yml` rồi reload/khởi động lại
DSH:

```yaml
- id: personal-hub
  name: "@onetwoten/doct-dsh-plugin"
  config:
    mcp:
      enabled: true
      port: 0                 # 0 = OS cấp; URL thật nằm trong endpoint.json
      approval: never         # never | ask
      maxConcurrent: 3
      # Model mặc định cho mọi task MCP. Đặt cả hai, hoặc để trống cả hai để
      # task dùng model mặc định của phiên; caller vẫn ghi đè được từng task.
      provider: deepseek-official
      model: deepseek-v4-pro
      reasoningEffort: high   # để trống = mức mặc định của model
      worktree: false         # false = chat MCP ở đúng cwd caller truyền, không tạo checkout
      cleanup:                # dọn chat/worktree/nhánh do MCP tạo (mặc định tắt)
        enabled: false
        afterHours: 24        # dọn sau khi task xong N giờ; 0 = dọn ngay
        archiveSession: true  # lưu trữ chat (khôi phục được)
        removeWorktree: true  # xóa worktree của chat
        deleteBranch: true    # xóa nhánh local khi không còn commit chưa gộp
        stopActivity: false   # false = bỏ qua chat còn việc chạy
```

Model mặc định cũng chọn được trong GUI, không cần sửa YAML: **Plugins → hàng personal-hub →
thẻ cấu hình → MCP server**, chọn model và mức suy luận từ catalog của Host rồi **Lưu cấu hình MCP**.
Thẻ này hiện cả khi server đang tắt, để đặt model trước khi bật cổng loopback.

Khi task không truyền `provider`/`model`, MCP chạy model đã cấu hình. Nếu route đó không còn trong
catalog (provider bị gỡ, chưa đăng nhập…) hoặc `reasoningEffort` không được model hỗ trợ, task **vẫn
chạy** với model mặc định của phiên / effort mặc định của model và ghi cảnh báo vào log — việc đã
giao không bị gãy. Task nối tiếp một `session_id` cũ giữ model hiện có của phiên đó.

### Chat MCP không tạo worktree

Mỗi task MCP vẫn là một Session DSH thật, nhưng chat đó **không được cấp checkout riêng**: nó chạy
đúng thư mục `cwd` mà agent gọi truyền vào (không có `cwd` thì dùng `mcp.defaultCwd` hoặc thư mục
làm việc của DSH). Nhờ vậy giao 20 việc không còn để lại 20 checkout, 20 nhánh `dsh-*` và 20 mục
trong bảng Worktree; agent gọi đã tự cách ly cây làm việc của nó (T3 Code, Codex, Antigravity…),
cách ly lần nữa chỉ tạo thêm một lớp thừa và làm task lệch khỏi cây được giao.

Cơ chế: ngay sau khi tạo Session, MCP ghi một yêu cầu **"giữ thư mục này"** vào `git.json`
(`worktreeRequests[sessionId].enabled = false`) — cùng bản ghi mà ô **Worktree** trên màn hình New
Session dùng — rồi mới gửi prompt đầu tiên. Git panel đọc bản ghi đó trước khi quyết định tạo
checkout, nên tin nhắn đầu tiên chạy thẳng trong `cwd`, không giữ lượt, không fetch, không đổi thư
mục. Bản ghi sống qua lần khởi động lại, nên mở lại chat MCP cũ vẫn không sinh checkout.

Muốn quay lại hành vi cũ (mỗi chat MCP một worktree riêng, tạo từ nhánh nền cấu hình trong
`git.worktree`), đặt `mcp.worktree: true`. Bản ghi chỉ là **mặc định**: một yêu cầu rõ ràng của người
dùng (RPC `worktreeRequest` với `enabled: true`, như ô **Worktree** trên màn hình New Session) vẫn
ghi đè được cho riêng chat đó. Với workspace nhiều kho, chat MCP cũng không tạo context rỗng — nó
đứng nguyên ở `cwd`.

Khi chạy, feature ghi bốn tệp trong `%USERPROFILE%\.dsh\personal-hub\mcp\`:

| Tệp | Nội dung |
|---|---|
| `endpoint.json` | URL đầy đủ tới `/mcp`, transport (`web-server` khi mượn cổng GUI, `listener` khi mở cổng riêng), đường dẫn token |
| `token` | Bearer token sinh ở lần mount đầu (0600) |
| `status.json` | `state`, lỗi gần nhất, số task đang chạy |
| `sessions.json` | Chat do server tạo, trạng thái task, lần dọn gần nhất — để dọn dẹp sống qua lần khởi động lại |

### 10 tool

| Tool | Việc |
|---|---|
| `dsh_list_models` | Liệt kê provider/model từ `modelCatalog` của Host, kèm `default` hiệu lực (model đã cấu hình, không có thì model mặc định của phiên) |
| `dsh_get_model_info` | Context window, max output, reasoning effort, modality của một route |
| `dsh_execute` | Giao việc và chờ (trần `timeout_ms`); quá trần trả `status:"running"` + `task_id`, **không** kill task |
| `dsh_submit_task` | Giao việc bất đồng bộ, trả `task_id` ngay |
| `dsh_get_status` | Trạng thái + tiến độ (một hoặc nhiều task) |
| `dsh_get_result` | Câu trả lời cuối, kèm transcript phân trang `cursor` |
| `dsh_wait_tasks` | Chờ có trần, trả `timed_out` thay vì treo |
| `dsh_list_tasks` | Danh sách task, lọc theo status/cwd |
| `dsh_cancel_task` | Hủy task (idempotent) |
| `dsh_cleanup` | Dọn chat/worktree/nhánh do MCP tạo: lưu trữ chat, xóa worktree, xóa nhánh khi an toàn; nhận `task_ids`, `session_ids`, hoặc `all: true` |

Giao thức: JSON-RPC 2.0, phục vụ cả legacy `2025-11-25` (initialize) lẫn modern `2026-07-28`
(stateless + `server/discover`); response `application/json`, chưa có SSE.

### Dọn dẹp chat, worktree và nhánh do MCP tạo

Mỗi task là một Session DSH, nên giao 20 việc là để lại 20 chat — và, khi `mcp.worktree: true`
hoặc với những chat cũ tạo trước bản này, 20 checkout cùng 20 nhánh. Có ba cách dọn:

- **Agent gọi `dsh_cleanup`** sau khi xong việc, với `task_ids` của nó (hoặc `session_ids`,
  hoặc `all: true`). `dry_run: true` để xem trước.
- **Thẻ cấu hình MCP** có mục *Dọn dẹp chat do MCP tạo*: đếm số chat đã xong, công tắc **Tự động
  dọn dẹp** kèm số giờ, nút **Lưu dọn dẹp**, nút **Dọn dẹp ngay**, và dòng tóm tắt lần gần nhất.
- **Tự động**: bật công tắc đó trong thẻ (hoặc `mcp.cleanup.enabled` trong YAML); mỗi `checkMs`
  plugin dọn những chat đã xong từ `afterHours` giờ trở lên.

Quy tắc an toàn:

- DSH **chưa có API xóa Session**, nên "dọn chat" = **lưu trữ**: chat biến khỏi danh sách phiên
  nhưng vẫn khôi phục được từ Archive.
- Worktree bị xóa, nhưng checkout còn thay đổi chưa commit thì **giữ nguyên** (trừ khi
  `force: true`).
- Nhánh local chỉ bị xóa khi không còn commit mà nhánh nền chưa nhận; nhánh còn commit chưa gộp
  được **giữ lại** và báo lý do trong kết quả.
- Task chưa kết thúc bị bỏ qua; `force: true` cho phép dừng việc đang chạy rồi lưu trữ.
- Chỉ Session do chính server tạo mới được ghi vào `sessions.json`; `session_id` do caller truyền
  vào (chat có sẵn của người dùng) **không** bị dọn.
- Bản ghi "giữ thư mục" của chat MCP bị xóa khi chat được dọn, nên `git.json` không phình theo số
  task đã giao.

### Nối client

Lấy `url` và `token` từ thẻ MCP server (hoặc đọc `endpoint.json` và `token`), rồi đưa vào client:

```jsonc
// Claude Code — .mcp.json (HTTP)
{ "mcpServers": { "dsh": {
  "type": "http",
  "url": "http://127.0.0.1:<cổng>/mcp",
  "headers": { "Authorization": "Bearer <token>" }
} } }
```

Codex CLI: `[mcp_servers.dsh]` với `url` + `bearer_token_env_var`; Cursor/VS Code: `mcpServers`
với `url` + `headers`. Kiểm nhanh:

```powershell
$endpoint = Get-Content "$env:USERPROFILE\.dsh\personal-hub\mcp\endpoint.json" | ConvertFrom-Json
$token = (Get-Content "$env:USERPROFILE\.dsh\personal-hub\mcp\token").Trim()
Invoke-RestMethod -Uri $endpoint.url -Method Post -Headers @{ Authorization = "Bearer $token" } `
  -ContentType 'application/json' -Body '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

#### Google Antigravity

Antigravity nhận MCP server **Streamable HTTP** qua `serverUrl` (không dùng `httpUrl`/`sseUrl`), cấu
hình ở `~/.gemini/config/mcp_config.json` (toàn cục) hoặc `<workspace>/.agents/mcp_config.json`:

```jsonc
{ "mcpServers": { "dsh": {
  "serverUrl": "http://127.0.0.1:<cổng>/mcp",
  "headers": { "Authorization": "Bearer <token>" },
  "timeoutSeconds": 600      // mặc định 180s mỗi tool call
} } }
```

Antigravity lazy-load tool và gọi qua `call_mcp_tool` với `ServerName: "dsh"`, nên cần nạp thêm bộ
quy tắc điều phối để agent chính giao việc cho DSH thay vì tự đọc/sửa code: dán
[`docs/antigravity-global-rules.md`](../docs/antigravity-global-rules.md) vào
`~/.gemini/AGENTS.md` (hoặc `~/.gemini/config/rules/*.md` kèm frontmatter `trigger: always_on`).
Hướng dẫn đầy đủ — cấu hình, nạp quy tắc, kiểm tra và lỗi thường gặp:
[`docs/huong-dan-antigravity-mcp.md`](../docs/huong-dan-antigravity-mcp.md).

### An toàn

- Chỉ bind `127.0.0.1`; `host` khác loopback thì feature không mount.
- Mọi request cần `Authorization: Bearer <token>`; `Origin` lạ bị từ chối 403.
- Task **kế thừa quyền của profile**; caller có thể truyền `permission_preset` nếu muốn chặt hơn.
- `approval: never` (mặc định) fail-closed, không treo chờ người; `approval: ask` dừng ở
  `needs_input` và phải trả lời trong GUI.
- Nghiên cứu/thiết kế đầy đủ: [`docs/nghien-cuu-dsh-mcp-server.md`](../docs/nghien-cuu-dsh-mcp-server.md).

### Giới hạn bản này

- Registry task **in-memory**: khởi động lại DSH thì `dsh_get_status` không còn task cũ (Session vẫn
  nằm trong lịch sử GUI). Riêng **record để dọn dẹp** (`sessions.json`) là bền vững, nên chat cũ vẫn
  dọn được sau restart.
- Chưa có stdio shim: client chỉ biết stdio cần transport HTTP hoặc chờ bản sau.
- Chưa có tool trả lời approval/question từ phía MCP; thẻ cấu hình trong GUI có model mặc định và
  nút dọn dẹp (bật/tắt, cổng, approval, luật dọn tự động… vẫn sửa trong `cordis.patch.yml`).
- Transcript lấy từ digest trong bộ nhớ, trang theo `cursor`; không đọc lại toàn bộ log sau restart.

## Giới hạn hiện tại

- Chỉ nhận tin nhắn văn bản; ảnh/tệp chưa được chuyển vào DSH.
- Chỉ chat riêng (private); nhóm bị từ chối.
- Phê duyệt và câu hỏi của DSH chỉ được báo về chat, chưa trả lời được từ Telegram.
- Chưa có API xóa phiên: chỉ lưu trữ/khôi phục, không xóa tệp phiên.
- Phiên đang chạy phải dừng (`/cancel`) trước khi lưu trữ.
- Bảng Git giờ **đọc và ghi**: commit (chọn tệp), push, pull, đổi/tạo nhánh, tạo PR, publish. Chưa
  có amend, rebase tương tác, hay stage từng hunk; discard chỉ hoàn tác tệp đã theo dõi (và xóa tệp
  chưa theo dõi khi bật `includeUntracked`). Đánh giá PR/MR có duyệt, yêu cầu sửa (GitHub), bình luận
  hội thoại và chuyển draft sang sẵn sàng review; chưa có bình luận theo dòng/thread, rerun check,
  auto-merge hay cập nhật nhánh.
- Worktree được tạo **ngay khi bấm Tạo**, trước tin nhắn đầu tiên, nên phiên chưa mở hoặc kho mã là
  worktree liên kết sẽ bị từ chối thay vì chờ. Worktree đã tạo không tự xóa khi bạn đổi ý: dùng nút ✕.
- Tạo pull request cần đẩy được nhánh lên remote và `gh`/`glab` đã đăng nhập (GitHub/GitLab không có
  CLI vẫn tạo được bằng REST nếu có token, nhưng không đọc được chi tiết kiểm tra của GitHub).
- Dọn dẹp sau khi gộp chỉ chạy khi PR đó đã được plugin nhìn thấy (do chính nó tạo, hoặc đọc được ở
  chip PR của nhánh lúc bảng làm mới) và khi `git.merged.enabled` bật.
- Tự động lưu trữ chỉ chạy **khi DSH đang mở**: lịch kiểm tra nằm trong tiến trình Host, và một lượt
  đầu chạy bù sau `startupDelayMs` khi mở lại. Nó lưu trữ hội thoại (không xóa phiên) nên luôn khôi
  phục được; bật `deleteBranch` thì worktree của chat bị xóa kèm, kể cả khi còn thay đổi chưa commit
  (nhánh còn commit chưa gộp thì giữ lại), nên chat khôi phục sẽ mở ở thư mục gốc của repo. Lưu trữ
  **thủ công** (sidebar hoặc `/archive` bên Telegram) cũng xóa worktree và nhánh local như vậy,
  không cần bật tự động lưu trữ. Chat được ghim thì không bao giờ bị lưu trữ.
  Bật `archiveRunning: true` sẽ **dừng** lượt, job, subagent và nhắc đã lên lịch của chat đó, đúng như
  thao tác **Dừng và lưu trữ** trong giao diện.
- Diff dừng sau 4000 dòng và bị cắt theo `maxDiffBytes` để giao diện giữ được nhịp.
- Renderer Markdown là tập con GFM: chưa có setext heading, HTML thô (bị bỏ thay vì chạy), link
  dạng tham chiếu `[x][ref]`, chú thích chân trang hay tô màu cú pháp trong khối mã; tiêu đề mục
  không có neo để cuộn tới.
- PR/issue cần remote GitHub/GitLab và `gh` (hoặc `glab`); thiếu CLI thì GitHub đọc được bằng REST
  công khai (không có chi tiết kiểm tra), còn GitLab đọc được bằng REST khi có token. GitLab tự host
  phải có host trong `git.gitlabHosts` (hoặc `git.forge: gitlab`) và `glab` đăng nhập đúng host, hoặc
  `GITLAB_TOKEN` / `DSH_GITLAB_TOKEN` cho REST.
- Web Remote có bridge, thẻ cấu hình/ghép cặp trong DSH UI, relay phát triển và **relay production
  bằng Zig** (`server/`); web client SvelteKit chưa có, chỉ nhận prompt văn bản. Xem mục 8.
