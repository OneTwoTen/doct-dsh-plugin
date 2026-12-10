# Nghiên cứu — tối ưu số worktree mà chat qua MCP tạo ra

> **Trạng thái:** đã khảo sát, đã triển khai hai bản sửa kèm test (xem §5, §6, §8); phần còn lại là
> khuyến nghị (§7).
> **Môi trường khảo sát:** DSH `0.2.2-rc.5`, profile `desktop`, `DSH_HOME=~/.dsh`,
> plugin `@onetwoten/doct-dsh-plugin` **0.16.0** (đang cài trong profile), mã nguồn nhánh
> `dsh-29524e63-a7af` (commit gốc `801eb52`, cùng nội dung `origin/main`), macOS.
> **Phát hành:** bản sửa này tăng version gói lên **0.17.0**; tag phát hành là `v0.17.0` (CI
> [publish](../.github/workflows/publish.yml) kiểm tra tag khớp `package.json` trước khi đẩy npm).
> Đo lúc 2026-12-09 09:30–10:00 (Asia/Saigon).

## 0. Tóm tắt điều hành

Hiện tượng: các chat do agent bên ngoài giao việc qua **MCP server của plugin** để lại rất nhiều
worktree. Số đo: `git.json` giữ **36 bản ghi** checkout, **~21 worktree** còn trên đĩa ở 9 kho,
tổng **~3,2 GB** trong các pool `.agents/worktrees/`; trong khi pool worktree của T3 Code trên cùng
máy đã là **16 GB**.

Nguyên nhân gốc **không** phải "cứ mỗi task MCP lại tạo một worktree". Nguyên nhân là: mọi task MCP
đều do một agent điều phối (T3 Code, Codex, Antigravity…) **đã tạo checkout cách ly sẵn** rồi mới
giao việc, và plugin **không nhận ra** chat đã đứng trong checkout liên kết đó nên tạo **thêm một
worktree thứ hai** của cùng kho. Bằng chứng: **7/7** chat MCP có `cwd` nằm sẵn trong một checkout
liên kết đều sinh thêm một checkout DSH; chat còn lại (`cwd` là thư mục workspace nhiều kho) thì
context được tạo là đúng thiết kế.

Bản sửa: khi tin nhắn đầu tiên chuẩn bị checkout mà chat **đã** đứng trong một linked worktree
không do plugin tạo, plugin **dùng luôn checkout đó** — không tạo thư mục, không tạo nhánh, không
fetch, không đổi thư mục phiên. Đồng thời sửa luôn phép kiểm tra `linked worktree` trước đây chạy
trên sai đường dẫn (luôn trả về "không liên kết"), nên hàng **Worktree** trên màn hình New Session
nay ẩn đúng như README đã hứa.

Chat cũ đã tạo checkout thừa từ trước cũng được xử lý: `mcp.cleanup` (1 giờ) và auto-archive đã dọn
phần lớn; thêm một **quy tắc checkout trùng** trong `git.worktree.cleanup` nhận ra chat vốn đã có
checkout sẵn và xoá checkout thừa **ngay khi nó sạch**, không cần chờ tuổi — còn việc thì được báo
lại (`redundant-work`, `redundant-commits`) để người dùng quyết định (§5, §7.6).

## 1. Số đo hiện trạng

### 1.1 Nguồn dữ liệu

| Nguồn | Nội dung |
|---|---|
| `~/.dsh/personal-hub/git.json` | sổ bền vững của plugin: `worktrees` (bản ghi checkout), `worktreeRequests`, `cleanup` (báo cáo dọn dẹp) |
| `~/.dsh/personal-hub/mcp/sessions.json` | sổ các chat do MCP server tạo: `sessionId`, `taskId`, `cwd`, `status`, `cleanup` |
| `~/.dsh/storages/workspace.json` | `archivedSessionIds` (152 chat đã lưu trữ) |
| `git worktree list --porcelain` trong từng kho | checkout thật trên đĩa |
| `du -sk <kho>/.agents/worktrees`, `du -sh ~/.t3/worktrees` | dung lượng |

### 1.2 Checkout theo kho (snapshot)

| Kho | Worktree của plugin | Worktree của công cụ khác (cùng kho) |
|---|---:|---|
| `~/Desktop/doct/doct-dsh-plugin` | 2 | — |
| `~/Desktop/doct/your-invitations` | 3 | **10 T3 + 7 Codex + 2 Antigravity** |
| `~/Desktop/workspace/core/sapo-frontend-v3` | 3 | — |
| `~/Desktop/workspace/core/sapo-shipping-service` | 4 | — |
| `~/Desktop/workspace/omni/sapo-omni-services` | 4 | 1 (`…-se-two-level`, linked worktree) |
| `~/Desktop/workspace/scs/social-omni-common` | 2 | — |
| `~/Desktop/workspace/scs/social-frontend` | 1 | — |
| `~/Desktop/workspace/scs/social-order` | 1 | — |
| `~/Desktop/workspace/core/core-workspace-docs` | 1 | — |

Điểm đáng chú ý: kho `your-invitations` đang có **22 checkout liên kết** cho cùng một kho — 10 của
T3, 7 của Codex, 2 của Antigravity và 3 của plugin. Đây là bức tranh "mỗi công cụ một lớp cách ly"
chứ không riêng DSH.

### 1.3 Chat qua MCP

`mcp/sessions.json` ghi 8 chat (2 `completed`, 5 `cancelled`, 1 `running`). Đối chiếu `cwd` với bản
ghi checkout:

| Session | `cwd` do agent gọi truyền vào | Checkout DSH được tạo thêm |
|---|---|---|
| `session-e51753a4-…` | `~/.t3/worktrees/your-invitations/t3-f58bf838-…` | `dsh-e51753a4-7c04` (còn, vì còn thay đổi chưa commit) |
| `session-e57dc1c9-…` | cùng T3 worktree trên | `dsh-e57dc1c9-35fb` (còn, cùng lý do) |
| `session-4ce01630-…` | cùng T3 worktree trên | đã tạo rồi bị `mcp.cleanup` xoá |
| `session-f5d8e012-…` | `~/Desktop/workspace/omni` (workspace nhiều kho) | context rỗng — **đúng thiết kế** |
| `session-2ff7ade4-…` | `~/Desktop/workspace/omni/mobile-omniai-se-two-level` (linked worktree) | đã tạo rồi bị dọn |
| `session-5750e90a-…` | `…/sapo-omni-frontend-se-two-level` (linked worktree) | đã tạo rồi bị dọn |
| `session-1d859888-…` | `…/sapo-omni-services-se-two-level` (linked worktree) | đã tạo rồi bị dọn |
| `session-89322304-…` (đang chạy lúc khảo sát) | `…/sapo-omni-services-se-two-level` (linked worktree) | `dsh-89322304-9d2d`, tạo lúc 09:52 |

Tức **7/7** chat MCP đứng sẵn trong checkout liên kết (3 của T3, 4 linked worktree trong workspace
`omni`) đều bị tạo thêm một checkout DSH — đúng hiện tượng người dùng báo. Chat `session-89322304`
là **tái hiện sống**: `git worktree list` của `sapo-omni-services` cho thấy checkout chính,
`…-se-two-level` (nhánh `shipping/sapo-express-two-level-address`) và 4 checkout `dsh-*`, trong đó
`dsh-89322304-9d2d` vừa được tạo cho chính chat đang chạy.

Ngoài ra 11/36 bản ghi checkout thuộc về chat **đã lưu trữ** (auto-archive); các bản ghi này chỉ
biến mất khi lượt dọn dẹp `git.worktree.cleanup` hoặc `mcp.cleanup` xử lý tới.

### 1.4 Dọn dẹp đã có trong 0.16.0 (không đủ)

- `mcp.cleanup` (bật, `afterHours: 1` theo profile): lưu trữ chat MCP, xoá checkout, xoá nhánh local
  khi không còn commit chưa gộp. Báo cáo `mcp/sessions.json` cho thấy nó đã dọn 4 chat; **giữ lại 2
  checkout vì còn thay đổi chưa commit** — đúng nguyên tắc an toàn, nhưng nghĩa là checkout dư vẫn
  tồn tại khi task MCP có sửa dở.
- `git.worktree.cleanup` (bật, `inactiveDays: 2`, `whenNoCommits: true`, `noCommitsAfterHours: 6`,
  `keepChanges: none`): chỉ xoá checkout **không có commit** quá 6 giờ, hoặc không ai chạm 2 ngày.
- Auto-archive: khi lưu trữ chat thì xoá checkout theo bản ghi (nếu cấu hình cho phép).

Cả ba đều dọn **sau khi** worktree đã được tạo. Không cái nào ngăn việc tạo thừa ngay từ đầu — mà
mỗi lần tạo là một lần checkout toàn bộ working tree (kho `your-invitations` ~700 MB) cộng thêm
nhánh mới, đăng ký Git và một mục trong bảng Worktree.

## 2. Cơ chế hiện tại: đường đi của code

Trích theo commit gốc `801eb52` (`plugin/src/features/git.ts`).

1. **Quyết định**: `worktreeIntent()` (`git.ts:704`) trả `'auto'` cho tin nhắn đầu tiên khi
   `git.worktree.auto: true`, trừ chat con của subagent (`header.origin === 'subagent'`).
2. **Giữ lượt**: `holdForWorktree()` (`git.ts:816`) gọi `agent.runMaintenance()` để chặn lượt cho
   tới khi checkout xong; nếu không giữ được thì tin nhắn chạy bình thường.
3. **Tạo checkout**: `createCheckoutForMessage()` (`git.ts:855`):
   - `directory` = thư mục làm việc hiện tại của phiên (qua `workingDirectory.get`);
   - multi-repo → tạo context rỗng (đúng thiết kế);
   - single-repo → `locateRepository(directory)` → `root`; `mainWorktreeRoot(root)` → checkout chính;
   - nếu `directory` nằm trong pool của plugin → bỏ qua;
   - **kiểm tra linked worktree** (`git.ts:951`): `readCheckoutKind(runner, { path: mainRoot })`;
   - tạo `git worktree add` từ `mainRoot`, rồi `workingDirectory.set(agent, checkout.path)`.
4. **MCP**: mỗi task là một Session mới, `cwd` do agent gọi truyền vào (xem §1.3). Vì `cwd` chính là
   checkout cách ly của agent gọi, bước 3 nhìn thấy `mainRoot` của kho đó và tạo thêm checkout của
   plugin.

### 2.1 Lỗi cốt lõi: phép kiểm tra "linked worktree" chạy trên sai thư mục

`readCheckoutKind(path)` so `git rev-parse --git-dir` với `--git-common-dir` để biết một thư mục có
phải linked worktree (`plugin/src/lib/worktree.ts:712-729`). Nhưng ở cả bốn chỗ gọi, `path` được
truyền là **`mainRoot`** — mà `mainRoot` chính là checkout chính (phần tử đầu của
`git worktree list`), nên **luôn** trả `linked: false`:

| Vị trí (baseline `801eb52`) | Hàm | Ý định | Thực tế |
|---|---|---|---|
| `git.ts:951` | `createCheckoutForMessage` | không tạo thêm khi dự án đã là linked worktree | luôn tạo |
| `git.ts:2442` | `worktreeState` | hàng New Session ẩn khi dự án liên kết | luôn hiện |
| `git.ts:2569` | `worktreeAdd` (quản lý worktree) | từ chối tạo trên dự án liên kết | luôn tạo |
| `git.ts:2764` | `worktreeCreate` (nút tạo checkout) | từ chối tạo trên dự án liên kết | luôn tạo |

Điều này cũng trái với README gói (`plugin/README.md`, mục *Worktree cho phiên mới*): "Ngoài kho mã,
hoặc khi dự án đã là một worktree liên kết, hàng này ẩn đi" và "Tính năng cần một git checkout thường
(không phải worktree liên kết)".

### 2.2 Phía DSH không có cờ nào để phân biệt chat MCP

Đã kiểm trong bản cài `0.2.2-rc.5`:

- `sessionController.create` chỉ nhận `{ workspaceId?, cwd?, sessionId?, agentPreset? }`
  (`@deepseek-ai/dsh-api-session-controller/src/types.ts:267-285`). Không có `origin`, `source`,
  `channel`, `parentSession` hay bất kỳ trường nào ghi ai tạo phiên.
- `SessionHeader.origin` chỉ có **một** giá trị hợp lệ là `'subagent'`, và được validate cứng
  (`@deepseek-ai/dsh-session/src/types.ts:95-136`, `dsh-session/src/index.ts:129-131`). Phiên tạo qua
  API có header `{ version, id, createdAt, cwd, isSeeded: false, agentPreset? }` — không `origin`.
- `header.cwd` là **bất biến**; thư mục hiệu lực là projection `workingDirectory`
  (`@deepseek-ai/dsh-working-directory/src/index.ts:52-59, 101-108`), và `list` vẫn báo `header.cwd`
  gốc.
- MCP trong lõi DSH chỉ là **client**; không có server, không tạo phiên, không đóng góp `origin`.

Hệ quả thiết kế: plugin **không thể** hỏi DSH "phiên này do MCP tạo hay do người dùng mở". Cách duy
nhất phân biệt là **suy từ filesystem**: chat đã đứng trong checkout cách ly do công cụ khác tạo
hay chưa. Đó cũng chính là điều kiện đúng để tối ưu.

### 2.3 Ghi chú: lõi DSH cũng có worktree thử nghiệm cùng quy ước

`@deepseek-ai/dsh-experimental-worktree` (bundle `@deepseek-ai/dsh-experimental-forge-bundle`) dùng
đúng thư mục `.agents/worktrees` và tiền tố `dsh-` (`src/index.ts:89-98`, `src/name.ts:16-21`). Profile
`desktop` hiện **không** bật bundle này, nên không có xung đột thực tế — nhưng nếu sau này bật, cần
phân biệt checkout của lõi với checkout của plugin (xem §7.5).

## 3. Nguyên nhân gốc

- **R1 — Cách ly lồng nhau (chính).** Chat MCP đã nằm trong linked worktree của agent gọi; plugin
  không nhận ra (lỗi §2.1) nên tạo worktree thứ hai của cùng kho. Đây là toàn bộ 7/7 ca đo được.
  Hệ quả kèm theo: task DSH làm việc trên **nhánh mới từ `main` remote**, không thấy thay đổi chưa
  commit của agent gọi; kết quả nằm ở nhánh khác nên agent gọi phải tự gom.
- **R2 — Phát hiện repo trong workspace đếm cả linked worktree.** `resolveRepoSet`
  (`plugin/src/lib/repo-set.ts:218-380`) coi mỗi thư mục con có `.git` là một kho riêng, nên
  `omni` liệt kê cả `mobile-omniai` (chính) lẫn `mobile-omniai-se-two-level` (linked worktree của
  chính nó). Hệ quả: bảng Git hiện repo trùng, và nếu agent sửa "repo" linked đó thì
  `materializeRepo` tạo thêm checkout thứ ba. Không phải nguyên nhân chính của số worktree MCP,
  nhưng cùng bản chất "không nhận ra checkout có sẵn".
- **R3 — Một task một Session, dọn dẹp chỉ sau khi tạo.** `maxConcurrent: 3` nhưng số task không
  giới hạn; mỗi task = một Session = một checkout. `mcp.cleanup` (1 giờ) và `worktree.cleanup` dọn
  sau, và **giữ lại checkout còn thay đổi chưa commit** — đúng an toàn nhưng làm checkout dư tồn tại
  lâu. T3 Code bên ngoài cũng tích pool riêng (16 GB) mà plugin không kiểm soát.

## 4. Phương án và quyết định

| # | Phương án | Ưu | Nhược | Kết luận |
|---|---|---|---|---|
| A | **Nhận checkout có sẵn** (adopt) khi chat đã đứng trong linked worktree không do plugin tạo | Xoá đúng nguyên nhân R1; không tạo thư mục/nhánh/fetch; task làm đúng trên cây của agent gọi; 0 cấu hình mới; không đụng chat thường | Hành vi đổi: chat mở trong linked worktree không còn được cấp checkout riêng | **Chọn** |
| B | Không tạo worktree cho **mọi** chat MCP | Đơn giản về khái niệm | Cần cờ phân biệt — DSH không có (§2.2); phải ghép chéo feature MCP↔Git; chat MCP chạy trong checkout chính nếu agent gọi không cách ly → mất an toàn | Không chọn v1 |
| C | Dọn mạnh tay hơn (`afterHours: 0`, xoá cả checkout bẩn) | Giảm số ngay | Mất việc chưa commit của task; vẫn phí một lần checkout mỗi task | Không chọn |
| D | Gộp/dedupe repo trong workspace theo `--git-common-dir` | Sửa R2, bảng Git sạch | Đổi ngữ nghĩa workspace, cần quyết định hiển thị; không giải quyết R1 | Để sau (§7.1) |

Phương án A được chọn vì nó là **điều kiện đúng**: nếu chat đã được cách ly thì không cần cách ly
lần hai; và nó không cần DSH thay đổi API.

## 5. Thay đổi đã triển khai

Trong `plugin/src/features/git.ts`:

1. **Helper `isForeignCheckout(mainRoot, directory, root)`** (`git.ts:~360`): `root` là checkout mà
   thư mục phiên trỏ tới (`git rev-parse --show-toplevel`), `mainRoot` là checkout chính. Khác nhau
   ⇒ linked worktree; trừ khi `directory` nằm trong pool `.agents/worktrees` của chính plugin (checkout
   do plugin tạo thì không phải "của người khác").
2. **`createCheckoutForMessage(..., intent)`**: sau khi loại trường hợp đã ở trong pool, nếu
   `isForeignCheckout`:
   - `intent === 'auto'` → **adopt**: đánh dấu phiên đã có chỗ làm, xoá yêu cầu đang chờ, ghi log
     `keeps the existing checkout`, **không** tạo gì;
   - `intent === 'explicit'` → ghi lỗi `worktree/linked-project` thay vì lồng thêm checkout.
3. **`worktreeState`**: dùng `isForeignCheckout` cho cả nhánh `lite` (Hero poll) và nhánh đầy đủ →
   `supported: false`, `reason: 'linked-project'`, `project.linked: true`; bỏ 2 lệnh Git
   `readCheckoutKind` không cần thiết.
4. **`worktreeAdd` / `worktreeCreate`**: phép kiểm tra linked worktree chạy trên thư mục của phiên
   thay vì `mainRoot`, nên từ chối tạo lồng đúng như README mô tả.
5. **Quy tắc checkout trùng cho chat cũ** (`plugin/src/lib/worktree-cleanup.ts`):
   `isRedundantCheckout(runner, record, originalDirectory)` đối chiếu thư mục gốc của chat (header
   cwd bất biến, đọc qua `sessionController.list` một lần mỗi phút, hoặc agent đang sống) với
   checkout chính. Nếu thư mục gốc đã là linked worktree cùng kho và không nằm trong pool của
   plugin ⇒ checkout đã ghi là thừa. `cleanupDecision` thêm nhánh `redundant`: xoá ngay khi không
   còn tệp local và không có commit chưa gộp; ngược lại giữ và báo lý do. Kèm một dòng giải thích
   trong thẻ cấu hình Git (en/vi).

Test mới trong `plugin/test/git-worktree-rpc.test.ts`:

- *a chat already working in another tool's checkout adopts it instead of nesting a second one*:
  dựng kho + `git worktree add` một checkout liên kết, phiên đứng trong đó, gửi tin nhắn đầu tiên;
  khẳng định **không** thêm worktree, **không** nhánh `dsh-*`, **không** đổi thư mục phiên, panel báo
  `linked-project`, và tin nhắn sau không bị giữ lượt nữa.
- *an explicit request from another tool's checkout is refused instead of nested*: yêu cầu rõ ràng
  trong cùng tình huống trả lỗi `worktree/linked-project`, không tạo gì.

## 6. Kiểm chứng

```
cd plugin && npm run check
# tsc --noEmit + tsc -p tsconfig.test.json --noEmit
# build esbuild
# node --test "test/*.test.ts"
# → tests 468, pass 468, fail 0
```

Hành vi trước/sau với chat MCP:

| Tình huống | Trước | Sau |
|---|---|---|
| `cwd` = T3/Codex/Antigravity worktree | tạo thêm `dsh-*` từ `main` remote | dùng checkout đó, không tạo gì |
| `cwd` = linked worktree trong workspace nhiều kho | tạo thêm checkout của chính kho đó | dùng checkout đó |
| `cwd` = workspace nhiều kho (không phải checkout) | context rỗng | không đổi (context rỗng) |
| `cwd` = checkout chính của kho | tạo `dsh-*` | không đổi |
| Người dùng bật **Worktree** rồi gửi tin trong checkout liên kết | tạo lồng (do lỗi §2.1) | từ chối rõ ràng `worktree/linked-project` |

Bản sửa **chưa** có hiệu lực trên profile đang chạy: profile cài bản publish 0.16.0; cần publish/PR
rồi cài lại (hoặc `plugin_manager` cài từ gói mới) để dùng.

## 7. Việc tiếp theo / khuyến nghị

### 7.1 R2 — dedupe linked worktree khi phát hiện repo trong workspace

`resolveRepoSet` nên bỏ qua thư mục con là linked worktree của một kho đã có trong tập, hoặc gộp
chúng vào kho chính kèm nhãn "có checkout sẵn". Cần quyết định hiển thị (ẩn hẳn hay hiện như trạng
thái của kho chính) trước khi sửa, vì nó đổi nội dung bảng Git của workspace `omni`.

### 7.2 Chính sách cách ly cho MCP (nếu vẫn còn nhu cầu)

Sau bản sửa, chat MCP chỉ tạo checkout khi `cwd` là checkout chính (agent gọi không cách ly). Nếu
muốn chặn cả trường hợp đó, thêm cấu hình `mcp.checkout: 'auto' | 'never'` — cần một kênh ghép
feature MCP với Git (ví dụ đăng ký id chat MCP vào một service nhỏ dùng chung) vì DSH không có
`origin` (§2.2). Chỉ nên làm khi có nhu cầu thật.

### 7.3 Dọn dẹp hiện tại (một lần)

- `mcp.cleanup` đang bật, 1 giờ; nên chạy một lượt `dsh_cleanup` cho các chat cũ hoặc để lượt định kỳ
  xử lý. Hai checkout bị giữ vì còn thay đổi chưa commit (`dsh-e51753a4-7c04`, `dsh-e57dc1c9-35fb`)
  cần người xem rồi quyết định.
- 11/36 bản ghi thuộc chat đã lưu trữ; `git.worktree.cleanup` (2 ngày) sẽ xoá dần.
- Pool T3 (`~/.t3/worktrees`, **16 GB**, 20 checkout) là của T3 Code, không phải plugin — nên dọn
  bằng chính T3 hoặc tay.

### 7.4 Ghi chú về worktree của lõi DSH

Nếu bật bundle `@deepseek-ai/dsh-experimental-forge-bundle`, lõi cũng tạo `.agents/worktrees/dsh-*`
với cùng quy ước tên. Khi đó `isForeignCheckout` đã tự coi mọi thứ trong `.agents/worktrees` là "của
nhà" (không adopt), nên không lồng nhau — nhưng hai sổ đăng ký (plugin `git.json` và projection
`worktree` của lõi) sẽ không biết nhau; cần một quyết định riêng nếu dùng cả hai.

### 7.5 Phía agent gọi

Nên khuyến khích agent gọi (T3 Code, Codex…) truyền `cwd` là checkout cách ly của nó — đó là tiền
đề để bản sửa phát huy tác dụng. Với `dsh_execute`, truyền `session_id` để **tiếp tục** một chat có
sẵn cũng tránh tạo thêm Session/checkout mới khi làm nhiều bước trên cùng một nhánh.

### 7.6 Chat cũ: đã xử lý tới đâu

Áp quy tắc mới lên chính sổ `git.json` lúc chạy mô phỏng (38 bản ghi; sổ tăng thêm vài bản ghi so với lúc khảo sát):

| Phân loại | Số | Việc quy tắc làm |
|---|---:|---|
| Context của workspace nhiều kho | 18 | bỏ qua (không phải checkout thừa) |
| Chat bắt đầu trong checkout chính | 16 | không đụng, vẫn theo quy tắc tuổi |
| Chat bắt đầu trong checkout liên kết, checkout thừa **sạch** | 1 | xoá ngay khi chat không mở (`redundant-isolation`) |
| Chat bắt đầu trong checkout liên kết, checkout thừa **có việc** | 1 | giữ và báo (`redundant-work` / `redundant-commits`) |
| Chat có **thư mục gốc đã bị công cụ gọi xoá** | 2 | không phân loại được; giữ (còn thay đổi chưa commit), cần người xem |

Hai ca cuối là các chat MCP cũ trong `your-invitations`: T3 Code đã dọn worktree `t3-…` của nó, nên
không còn mốc để so; checkout DSH còn thay đổi chưa commit nên cả `mcp.cleanup` lẫn quy tắc tuổi đều
giữ — đúng nguyên tắc an toàn, và chúng nằm trong báo cáo để người dùng quyết định. Với 7 chat MCP
cũ, `mcp.cleanup` đã dọn 4 checkout; 1 checkout sạch còn lại (`dsh-89322304-9d2d`) sẽ bị quy tắc mới
xoá ở lượt dọn kế tiếp sau khi chat không mở, còn 1 checkout bẩn được báo là `redundant-work`.

Lưu ý thứ tự: bản đang chạy trong profile là 0.16.0 **chưa có** bản sửa, nên các task MCP mới vẫn
tạo checkout thừa cho tới khi cài bản mới (lúc khảo sát đã thấy thêm `dsh-7819ca64-afd9` cho một chat
mới). Sau khi cài, chạy **Dọn ngay** trong thẻ Git (hoặc chờ lượt định kỳ) để áp quy tắc mới.

Lưu ý: quy tắc chỉ chạy khi `git.worktree.cleanup.enabled: true` (mặc định tắt) và chỉ xoá checkout
**do plugin tạo** — chưa bao giờ chạm vào checkout của T3 Code/Codex/Antigravity. Nhánh
`dsh-*` chỉ bị xoá khi `deleteBranch: true`; với cấu hình hiện tại (`false`) nhánh ở lại và có thể
dọn bằng tab Worktree.

## 8. Bản sửa 2 (0.18.0) — chat MCP không tạo worktree nữa

Phương án A (§4) chỉ xoá các ca **lồng nhau**: chat đã đứng trong checkout liên kết thì dùng luôn
checkout đó. Nhưng agent gọi vẫn có thể truyền `cwd` là **checkout chính** của kho (rất phổ biến với
T3 Code/Codex khi task chỉ đọc, hoặc khi agent gọi làm việc ngay trên cây chính). Khi đó plugin vẫn
cấp cho chat MCP một checkout `dsh-*` riêng: một lần checkout toàn bộ working tree, một nhánh mới,
một mục trong bảng Worktree — cho một task mà người gọi **đã chọn thư mục** và không hề yêu cầu cách
ly.

Bản sửa 2 chọn **phương án B** (trước đây bị hoãn vì tưởng cần cờ từ DSH): plugin **tự biết** chat
nào do MCP server của chính nó tạo, vì chính nó gọi `sessionController.create`. Không cần DSH đổi
API, không cần đoán từ filesystem.

### 8.1 Cơ chế

1. **MCP ghi ý định trước prompt đầu tiên.** `McpTaskManager` có hook mới `onSessionCreated`, chạy
   sau khi tạo Session và **trước** `driver.prompt` (`plugin/src/lib/mcp/tasks.ts`). MCP server dùng
   hook đó gọi `keepSessionFolder()` (`plugin/src/lib/checkout-policy.ts`), ghi vào `git.json` của
   Git feature:
   `worktreeRequests[sessionId] = { enabled: false, explicit: false, error: null, … }`.
   Đây **đúng bản ghi** mà ô Worktree trên màn hình New Session và `worktreeRequest` RPC dùng, nên
   mọi đầu đọc đều hiểu giống nhau.
2. **Git đọc bản ghi bền vững.** `worktreeIntent()` trước đây chỉ đọc mirror trong bộ nhớ (nạp một
   lần lúc mount), nên một feature khác ghi `git.json` sau đó sẽ không thấy. Thêm `requestFor()`
   (`plugin/src/features/git.ts`): mirror trước, rồi tới `store.state.worktreeRequests`, đọc đồng bộ
   đúng hợp đồng "không chờ đĩa" của listener. `enabled: false` ⇒ `worktreeIntent()` trả `null` ⇒
   không giữ lượt, không fetch, không đổi thư mục.
3. **Cấu hình.** `mcp.worktree` (mặc định **`false`**): bật lại thì hook không ghi gì và chat MCP
   quay về quy tắc `git.worktree` như chat thường. Ghi bản ghi sống qua restart, nên mở lại chat MCP
   cũ vẫn không sinh checkout; một yêu cầu rõ ràng của người dùng (`worktreeRequest` với
   `enabled: true`) vẫn ghi đè được.
4. **Không đụng chat của caller.** `dsh_execute`/`dsh_submit_task` có `session_id` (nối tiếp chat có
   sẵn) thì hook **không chạy** — chat đó thuộc về người dùng, không phải do server tạo.
5. **Hỏng ghi không làm gãy task.** Hook lỗi chỉ ghi warning; task vẫn chạy trong `cwd` đã chọn.
6. **Dọn theo chat.** Lượt `mcp.cleanup` xoá luôn bản ghi "giữ thư mục" của chat vừa dọn, nên
   `git.json` không phình thêm một mục cho mỗi task đã giao.

### 8.2 Test

- `plugin/test/git-worktree-rpc.test.ts` — *a chat the MCP server created keeps the folder its caller
  chose*: mount Git trước, ghi bản ghi qua `keepSessionFolder()` (mô phỏng MCP ghi sau khi mount),
  gửi tin nhắn đầu tiên; khẳng định không giữ lượt, không đổi thư mục, không thêm worktree, không
  nhánh `dsh-*`, `git.json` có bản ghi `enabled: false` giữ `createdAt`, và `worktreeState` trả
  `request.enabled: false`.
- `plugin/test/mcp-tools.test.ts` — hook chạy **trước** prompt đầu tiên, chỉ cho Session do server
  tạo; hook ném lỗi thì task vẫn `completed`; `mcp.worktree` mặc định `false`, nhận `true`.

### 8.3 Hệ quả

| Tình huống | Trước 0.18.0 | Từ 0.18.0 |
|---|---|---|
| `cwd` = checkout chính của kho | tạo `dsh-*` | chạy ngay tại `cwd` |
| `cwd` = workspace nhiều kho | context rỗng `dsh-*` | chạy ngay tại `cwd`, không context |
| `cwd` = linked worktree (T3/Codex) | adopt (0.17.0) | adopt (không đổi) |
| `mcp.worktree: true` | — | như cũ: checkout riêng theo `git.worktree` |
| Chat do người dùng mở | theo `git.worktree` | không đổi |

Đổi lại, task MCP chạy chung cây với agent gọi: hai bên thấy thay đổi của nhau ngay, và không có
nhánh `dsh-*` để gom kết quả. Đó là lựa chọn có chủ đích — người gọi đã tự quyết định chỗ làm việc.

## Phụ lục — lệnh đo lại

```bash
# Bản ghi checkout của plugin
python3 - <<'PY'
import json,os
d=json.load(open(os.path.expanduser('~/.dsh/personal-hub/git.json')))
print(len(d['worktrees']))
PY

# Worktree thật của một kho
git -C <kho> worktree list --porcelain

# Chat do MCP tạo và cwd của chúng
python3 - <<'PY'
import json,os
d=json.load(open(os.path.expanduser('~/.dsh/personal-hub/mcp/sessions.json')))
for sid,e in d['sessions'].items(): print(sid, e['status'], e['cwd'])
PY

# Dung lượng pool
du -sh <kho>/.agents/worktrees ~/.t3/worktrees
```
