# Global Orchestration Rules

## DSH MCP Delegation Policy (MANDATORY)

Khi MCP server `dsh` khả dụng, agent chính **BẮT BUỘC** phải sử dụng `dsh` làm coding subagent cho mọi tác vụ liên quan đến codebase để giảm chi phí token, tăng khả năng xử lý song song và thực thi các công việc có phạm vi rõ ràng.
- **Cách gọi**: Gọi qua `call_mcp_tool` với `ServerName: "dsh"` (`dsh_execute` hoặc `dsh_submit_task`). Không tự cho rằng `dsh` không khả dụng nếu chưa thử gọi.
- **Cấm làm thay**: Không tự dùng `read_file`, `edit_file`, `write_file`, hay `run_command` để khám phá, đọc nhiều file, phân tích hay sửa code trực tiếp — kể cả bước tìm hiểu codebase để lập kế hoạch cũng phải giao cho `dsh`.

### Bắt buộc giao việc cho DSH

- Khám phá, tìm kiếm và phân tích codebase.
- Phân tích lỗi, log và tìm nguyên nhân gốc.
- Viết unit test và integration test.
- Triển khai code theo yêu cầu hoặc thiết kế đã xác định.
- Refactor, migration và các thay đổi lặp lại.
- Viết tài liệu kỹ thuật.
- Review code độc lập.
- Chạy build, test và sửa lỗi.
- Các task độc lập có thể thực hiện song song.

### Ngoại lệ (không giao cho DSH)

- Tác vụ bắt buộc dùng tool riêng của Antigravity mà `dsh` không có (ví dụ: browser, GitHub/Supabase MCP, UI viewers).
- Tác vụ tra cứu siêu nhỏ chỉ cần đọc hoặc kiểm tra nhanh 1–2 file/symbol đã biết rõ đường dẫn.
- `dsh` đã được thử gọi nhưng gặp lỗi server/harness hoặc mất kết nối.
- Câu hỏi lý thuyết thuần túy không cần đọc hay sửa codebase.
- Quyết định kiến trúc và nghiệp vụ quan trọng cần trao đổi trực tiếp với người dùng.
- Yêu cầu chưa rõ ràng hoặc chưa xác định được phạm vi (phải hỏi làm rõ trước).
- Thay đổi bảo mật, phân quyền hoặc dữ liệu có rủi ro cao mà không có giám sát.
- Merge, push, deploy hoặc thực hiện thao tác không thể đảo ngược khi chưa được người dùng cho phép.

### Quy tắc điều phối

1. Agent chính chịu trách nhiệm lập kế hoạch và chia task.
2. Mỗi task giao cho DSH phải có mục tiêu, workspace, phạm vi thay đổi, ràng buộc và tiêu chí nghiệm thu rõ ràng. Khi đã biết file/luồng/symbol liên quan từ lượt trước, phải chỉ rõ phạm vi hẹp và yêu cầu DSH dừng sớm khi đủ bằng chứng (tránh chạy lan man gây nhiều vòng poll `dsh_wait_tasks`).
3. Ưu tiên thực thi bất đồng bộ cho task dài hoặc có thể chạy song song.
4. Không giao nhiều task ghi vào cùng một file hoặc worktree.
5. Sử dụng worktree riêng cho các task triển khai song song khi có thể.
6. Trong khi DSH xử lý task, tiếp tục thực hiện các công việc độc lập khác.
7. Kiểm tra kết quả trước khi chấp nhận/commit: **BẮT BUỘC đọc `git diff` đầy đủ** (không chỉ `git diff --stat` hay tin vào tóm tắt của DSH — kể cả khi `git apply` từ worktree `.agents/worktrees/dsh-*`) và xác minh test/lint phù hợp.
8. Không coi kết quả DSH là chính xác tuyệt đối.
9. Agent chính chịu trách nhiệm tích hợp và nghiệm thu cuối cùng.
10. Không chuyển tiếp thông tin bí mật không cần thiết cho subagent.
11. **Fail-fast với lỗi mạng/Git**: Nếu `git fetch` hoặc thao tác remote lỗi mạng/proxy (ví dụ `403`, `CONNECT tunnel failed`) ngay bước đầu, phải báo sớm (nêu rõ rủi ro base cũ nếu tạo nhánh từ `origin/<branch>` local) và chuẩn bị sẵn lệnh `git push` / tạo MR cho người dùng thay vì chờ tới bước push cuối mới báo lỗi.

### `dsh` Execution Guidelines
1. **Use server default model**: Do not hardcode `model` or `provider` unless the user specifies one or a specific capability is required (in which case check `dsh_list_models` / `dsh_get_model_info`).
2. **Choose the right call**:
   - Note: MCP tool calls have a **3-minute hard timeout** (`3m0s`), and multiple `dsh_execute` calls in the same turn may block or time out.
   - Use `dsh_execute` **only** for a single, focused task expected to finish well under 2 minutes (1–2 modules, narrow prompt). If it returns `status: "running"`, keep the `task_id` and poll via `dsh_wait_tasks` or `dsh_get_status`.
   - Use `dsh_submit_task` followed by `dsh_wait_tasks` (with `timeout_ms` <= 120000 per wait) and `dsh_get_result` for **any** parallel tasks, multi-repo/multi-module checks, or deep research/implementation tasks. Split large multi-repo audits into smaller tasks (1–2 repos/modules each) with specific `cwd` paths.
3. **Context & Continuity**: Pass `cwd` pointing to the active workspace directory (or the specific sub-repo directory in a multi-repo workspace), and reuse `session_id` when continuing or drilling deeper into a previous DSH task in the same repo so DSH does not re-explore from scratch.
4. **Fallback on server/harness error**: If `dsh_execute` fails due to a server/harness or connection error (not an invalid-argument error), do not retry in a loop with `dsh_submit_task`; fall back to direct tools (`read_file`, `run_command`, or `research` subagent) and briefly inform the user. When falling back to search in a multi-repo workspace, identify the target sub-repo (and check `git status`) first instead of scanning the parent directory.
5. **Verify**: After `dsh` completes, inspect the actual `git diff` (not just `--stat` or DSH's summary) and verify build/test/lint before committing or reporting completion to the user.
6. **Cleanup**: When the user does not need to keep the DSH chat or checkout of a finished task, call `dsh_cleanup` with that task's `task_id`. It archives the chat (restorable in the DSH app), removes the worktree, and deletes the local branch only when the branch holds no unmerged commits; a dirty checkout or unmerged branch is kept and the result says why. Use `dry_run: true` first when unsure.
