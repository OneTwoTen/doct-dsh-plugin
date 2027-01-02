// src/lib/config.ts
var MCP_DEFAULTS = Object.freeze({
  enabled: false,
  transport: "auto",
  host: "127.0.0.1",
  port: 0,
  path: "/mcp",
  dataDir: "",
  defaultCwd: "",
  worktree: false,
  provider: "",
  model: "",
  reasoningEffort: "",
  maxConcurrent: 3,
  maxTasks: 200,
  taskTtlHours: 24,
  approval: "never",
  executeTimeoutMs: 12e4,
  waitTimeoutMs: 3e4,
  maxResultChars: 49152,
  allowedOrigins: [],
  cleanup: Object.freeze({
    enabled: false,
    afterHours: 24,
    checkMs: 6e5,
    archiveSession: true,
    removeWorktree: true,
    deleteBranch: true,
    stopActivity: false
  })
});
var OPENCODE_SUBAGENT_DEFAULTS = Object.freeze({
  enabled: true,
  provider: "dsh-opencode-go"
});
var TELEGRAM_DEFAULTS = Object.freeze({
  enabled: true,
  token: "",
  tokenEnv: "DSH_TELEGRAM_BOT_TOKEN",
  tokenFile: "",
  allowedChatIds: [],
  cwd: "",
  pollTimeoutSec: 25,
  requestTimeoutMs: 9e5,
  progressIntervalMs: 1500,
  /** Push each intermediate assistant response into the chat. */
  pushResponses: true,
  /** Push the turn's changed-files summary into the chat. */
  pushChanges: true
});
var WEB_REMOTE_DEFAULTS = Object.freeze({
  enabled: false,
  /** Relay base URL, e.g. `https://chat.example.com` or `wss://host/ws`. */
  relayUrl: "",
  /** Machine name shown on the approval screen; empty uses the OS hostname. */
  deviceName: "",
  /** Data directory; empty uses `<DSH_HOME>/personal-hub/web-remote`. */
  dataDir: "",
  /** Start the device pairing flow automatically when no token is stored. */
  autoPair: true,
  /** Scopes requested during pairing. */
  scopes: ["chat", "approval"],
  approvalTimeoutMs: 3e5,
  questionTimeoutMs: 3e5,
  requestTimeoutMs: 6e4,
  heartbeatMs: 25e3,
  reconnectMinMs: 1e3,
  reconnectMaxMs: 3e4
});
var GIT_DEFAULTS = Object.freeze({
  enabled: true,
  /** `auto` detects the code host from the remote; `none` disables pull requests and issues. */
  forge: "auto",
  /** Self-hosted GitLab hosts, beyond gitlab.com. */
  gitlabHosts: [],
  /** Remote to prefer; empty means the branch's upstream remote, then `origin`. */
  remote: "",
  /** Code host CLI to run (`gh`, `glab`, or an absolute path); empty picks by provider. */
  cliPath: "",
  /** Environment variable holding a GitHub token for the REST fallback. */
  tokenEnv: "GITHUB_TOKEN",
  /** Environment variable holding a GitLab token for the REST fallback. */
  gitlabTokenEnv: "GITLAB_TOKEN",
  commandTimeoutMs: 15e3,
  /** Longest `git fetch` or worktree command; the default command limit is too short for a network fetch. */
  worktreeTimeoutMs: 18e4,
  /** Bytes of diff text kept per file. */
  maxDiffBytes: 393216,
  /** Bytes read from one untracked file when it has no diff. */
  maxUntrackedBytes: 131072,
  /** Untracked files sized on one refresh; the rest are listed without line counts. */
  maxUntrackedFiles: 60,
  logLimit: 20,
  pullLimit: 20,
  issueLimit: 20,
  /** Milliseconds a code-host answer is reused. */
  cacheMs: 2e4,
  /** Suggested client refresh interval. */
  refreshMs: 3e4,
  /** Creating a change request with a model. */
  pull: Object.freeze({
    enabled: true,
    /** Base branch a new change request targets; empty asks the repository for its default. */
    base: "",
    /**
     * Route used to draft the title and description. Empty uses the Session's
     * current model with the lowest reasoning effort that route supports.
     */
    provider: "",
    model: "",
    /** Push the branch before creating the change request. */
    push: true,
    /** End-to-end deadline for the drafting request. */
    timeoutMs: 9e4,
    /** Model output-token cap for the draft. */
    maxOutputTokens: 4096,
    /** Bytes of diff text the draft prompt may carry. */
    contextBytes: 6e4,
    /** Commits the draft prompt lists. */
    commitLimit: 40
  }),
  /** Drafting a commit message with a model. */
  commit: Object.freeze({
    enabled: true,
    provider: "",
    model: "",
    timeoutMs: 6e4,
    maxOutputTokens: 512,
    contextBytes: 5e4,
    styleLimit: 12,
    maxSubjectLength: 72
  }),
  /** New Session worktrees. */
  worktree: Object.freeze({
    enabled: true,
    /**
     * A checkout is created when the first message arrives, so a chat never
     * has to be told where to work first. The New Session row still lets one
     * chat opt out, and nothing happens outside a repository.
     */
    auto: true,
    /** Directory inside the repository that holds created checkouts. */
    directory: ".agents/worktrees",
    /** Branch and directory name prefix. */
    namePrefix: "dsh",
    /** `id` keeps `dsh-<session digits>`; `semantic` renames the branch from the first message. */
    naming: "id",
    /** Extra instruction for the naming model, appended to its prompt. */
    nameInstructions: "",
    /** Branch the picker starts on; empty asks the repository for its default branch. */
    base: "",
    /**
     * Where a new worktree starts: `local` (recent local branches) or `remote`
     * (fetched remote branches). `remote` is the default, so a new Session
     * starts from the code host's branch; a repository without remote branches
     * falls back to `local` on its own.
     */
    source: "remote",
    /** Remote used for `source: remote`; empty follows the selected remote, then `origin`. */
    remote: "",
    /** Removing checkouts nobody uses any more. */
    cleanup: Object.freeze({
      enabled: false,
      /** Milliseconds between cleanup passes. */
      checkMs: 36e5,
      /** Remove a checkout untouched for this many days; 0 turns the rule off. */
      inactiveDays: 7,
      /** Remove a checkout whose branch never gained a commit over its base. */
      whenNoCommits: true,
      /** Grace before the no-commit rule applies, so a fresh checkout survives its first hour. */
      noCommitsAfterHours: 6,
      /** `tracked` keeps a checkout with uncommitted tracked edits, `any` also keeps untracked files, `none` ignores both. */
      keepChanges: "tracked",
      /** Delete the branch together with its checkout. */
      deleteBranch: false
    })
  }),
  /** Lazy per-repository checkouts for a multi-repo workspace. */
  checkout: Object.freeze({
    mode: "lazy",
    enforceIsolation: true,
    dirtyMain: "warn",
    fetchOnCheckout: true
  }),
  /** Discovery of repositories in a plain workspace directory. */
  workspace: Object.freeze({
    scanDepth: 2
  }),
  /** What happens once a Session's change request is merged. */
  merged: Object.freeze({
    enabled: false,
    /** Remove the worktree this Session created once its change request is merged. */
    removeWorktree: true,
    /** Delete the merged worktree branch too. */
    deleteBranch: false,
    /** Archive the Session so it leaves the active list. */
    archiveSession: true,
    /** Milliseconds between merge checks. */
    checkMs: 6e4
  })
});
var AUTO_ARCHIVE_DEFAULTS = Object.freeze({
  enabled: true,
  /** Days without a prompt after which a chat is archived. */
  inactiveDays: 2,
  /** Milliseconds between passes. */
  checkMs: 36e5,
  /** Keep a chat with a loaded Agent, which usually means it is open on screen. */
  skipActive: true,
  /** Archive a chat whose turn still runs, stopping that work first. */
  archiveRunning: false,
  /** Archive a chat that never received a prompt. */
  archiveBlank: true,
  /**
   * Remove the chat's checkout and delete its local branch when it is archived.
   * Off by default: deleting a branch is destructive, so it is opt-in.
   */
  deleteBranch: false,
  /** Report what would be archived without archiving. */
  dryRun: false,
  /** Chats archived in one pass; 0 means no bound. */
  maxPerPass: 50,
  /** Grace after mount before the first pass. */
  startupDelayMs: 6e4
});
function asRecord(value) {
  return value !== null && typeof value === "object" ? value : {};
}
function asBoolean(value, fallback) {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
}
function asPositiveInteger(value, fallback, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  const numeric = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(numeric) || numeric <= 0) return fallback;
  return Math.min(max, Math.max(min, Math.round(numeric)));
}
function asString(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}
function asWholeNumber(value, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const numeric = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(min, Math.round(numeric)));
}
function asStringList(value, fallback) {
  if (!Array.isArray(value)) return [...fallback];
  const list = value.map((item) => String(item).trim()).filter((item) => item.length > 0);
  return list.length > 0 ? list : [...fallback];
}
function asHostList(value) {
  const items = typeof value === "string" ? value.split(/[\s,]+/) : Array.isArray(value) ? value.map((item) => String(item)) : [];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const item of items) {
    const host = item.trim().replace(/\/+$/, "");
    if (host.length === 0) continue;
    const key = host.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(host);
  }
  return result;
}
function asChoice(value, choices, fallback) {
  const text3 = typeof value === "string" ? value.trim().toLowerCase() : "";
  return choices.includes(text3) ? text3 : fallback;
}
function asRoutePath(value, fallback) {
  const text3 = asString(value, fallback).trim() || fallback;
  const withSlash = text3.startsWith("/") ? text3 : `/${text3}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, "") : withSlash;
}
function normalizeConfig(raw) {
  const root = asRecord(raw);
  const telegram = asRecord(root.telegram);
  const allowedChatIds = Array.isArray(telegram.allowedChatIds) ? telegram.allowedChatIds : [];
  const git = asRecord(root.git);
  const pull = asRecord(git.pull);
  const commit = asRecord(git.commit);
  const worktree = asRecord(git.worktree);
  const cleanup = asRecord(worktree.cleanup);
  const merged = asRecord(git.merged);
  const checkout = asRecord(git.checkout);
  const workspace = asRecord(git.workspace);
  const webRemote = asRecord(root.webRemote);
  const autoArchive = asRecord(root.autoArchive);
  const opencodeSubagent = asRecord(root.opencodeSubagent);
  const mcp = asRecord(root.mcp);
  const mcpCleanup = asRecord(mcp.cleanup);
  const reconnectMinMs = asPositiveInteger(webRemote.reconnectMinMs, WEB_REMOTE_DEFAULTS.reconnectMinMs, { min: 250, max: 6e4 });
  const reconnectMaxMs = asPositiveInteger(webRemote.reconnectMaxMs, WEB_REMOTE_DEFAULTS.reconnectMaxMs, { min: reconnectMinMs, max: 3e5 });
  return {
    telegram: {
      enabled: asBoolean(telegram.enabled, TELEGRAM_DEFAULTS.enabled),
      token: asString(telegram.token, TELEGRAM_DEFAULTS.token).trim(),
      tokenEnv: asString(telegram.tokenEnv, TELEGRAM_DEFAULTS.tokenEnv).trim(),
      tokenFile: asString(telegram.tokenFile, TELEGRAM_DEFAULTS.tokenFile).trim(),
      allowedChatIds: allowedChatIds.map((id) => String(id).trim()).filter((id) => id.length > 0),
      cwd: asString(telegram.cwd, TELEGRAM_DEFAULTS.cwd).trim(),
      pollTimeoutSec: asPositiveInteger(telegram.pollTimeoutSec, TELEGRAM_DEFAULTS.pollTimeoutSec, { min: 1, max: 50 }),
      requestTimeoutMs: asPositiveInteger(telegram.requestTimeoutMs, TELEGRAM_DEFAULTS.requestTimeoutMs, { min: 5e3 }),
      progressIntervalMs: asPositiveInteger(telegram.progressIntervalMs, TELEGRAM_DEFAULTS.progressIntervalMs, { min: 250 }),
      pushResponses: asBoolean(telegram.pushResponses, TELEGRAM_DEFAULTS.pushResponses),
      pushChanges: asBoolean(telegram.pushChanges, TELEGRAM_DEFAULTS.pushChanges)
    },
    webRemote: {
      enabled: asBoolean(webRemote.enabled, WEB_REMOTE_DEFAULTS.enabled),
      relayUrl: asString(webRemote.relayUrl, WEB_REMOTE_DEFAULTS.relayUrl).trim(),
      deviceName: asString(webRemote.deviceName, WEB_REMOTE_DEFAULTS.deviceName).trim(),
      dataDir: asString(webRemote.dataDir, WEB_REMOTE_DEFAULTS.dataDir).trim(),
      autoPair: asBoolean(webRemote.autoPair, WEB_REMOTE_DEFAULTS.autoPair),
      scopes: asStringList(webRemote.scopes, WEB_REMOTE_DEFAULTS.scopes),
      approvalTimeoutMs: asPositiveInteger(
        webRemote.approvalTimeoutMs,
        WEB_REMOTE_DEFAULTS.approvalTimeoutMs,
        { min: 5e3, max: 36e5 }
      ),
      questionTimeoutMs: asPositiveInteger(
        webRemote.questionTimeoutMs,
        WEB_REMOTE_DEFAULTS.questionTimeoutMs,
        { min: 5e3, max: 36e5 }
      ),
      requestTimeoutMs: asPositiveInteger(
        webRemote.requestTimeoutMs,
        WEB_REMOTE_DEFAULTS.requestTimeoutMs,
        { min: 1e3, max: 6e5 }
      ),
      heartbeatMs: asPositiveInteger(webRemote.heartbeatMs, WEB_REMOTE_DEFAULTS.heartbeatMs, { min: 1e3, max: 12e4 }),
      reconnectMinMs,
      reconnectMaxMs
    },
    git: {
      enabled: asBoolean(git.enabled, GIT_DEFAULTS.enabled),
      forge: asChoice(git.forge, ["auto", "github", "gitlab", "none"], GIT_DEFAULTS.forge),
      gitlabHosts: asHostList(git.gitlabHosts),
      remote: asString(git.remote, GIT_DEFAULTS.remote).trim(),
      cliPath: asString(git.cliPath, GIT_DEFAULTS.cliPath).trim(),
      tokenEnv: asString(git.tokenEnv, GIT_DEFAULTS.tokenEnv).trim(),
      gitlabTokenEnv: asString(git.gitlabTokenEnv, GIT_DEFAULTS.gitlabTokenEnv).trim(),
      commandTimeoutMs: asPositiveInteger(git.commandTimeoutMs, GIT_DEFAULTS.commandTimeoutMs, { min: 1e3 }),
      maxDiffBytes: asPositiveInteger(git.maxDiffBytes, GIT_DEFAULTS.maxDiffBytes, { min: 4096 }),
      maxUntrackedBytes: asPositiveInteger(git.maxUntrackedBytes, GIT_DEFAULTS.maxUntrackedBytes, { min: 1024 }),
      maxUntrackedFiles: asPositiveInteger(git.maxUntrackedFiles, GIT_DEFAULTS.maxUntrackedFiles, { min: 1, max: 500 }),
      logLimit: asPositiveInteger(git.logLimit, GIT_DEFAULTS.logLimit, { min: 1, max: 200 }),
      pullLimit: asPositiveInteger(git.pullLimit, GIT_DEFAULTS.pullLimit, { min: 1, max: 100 }),
      issueLimit: asPositiveInteger(git.issueLimit, GIT_DEFAULTS.issueLimit, { min: 1, max: 100 }),
      cacheMs: asPositiveInteger(git.cacheMs, GIT_DEFAULTS.cacheMs, { min: 0, max: 6e5 }),
      refreshMs: asPositiveInteger(git.refreshMs, GIT_DEFAULTS.refreshMs, { min: 3e3, max: 6e5 }),
      worktreeTimeoutMs: asPositiveInteger(git.worktreeTimeoutMs, GIT_DEFAULTS.worktreeTimeoutMs, { min: 5e3, max: 18e5 }),
      pull: {
        enabled: asBoolean(pull.enabled, GIT_DEFAULTS.pull.enabled),
        base: asString(pull.base, GIT_DEFAULTS.pull.base).trim(),
        provider: asString(pull.provider, GIT_DEFAULTS.pull.provider).trim(),
        model: asString(pull.model, GIT_DEFAULTS.pull.model).trim(),
        push: asBoolean(pull.push, GIT_DEFAULTS.pull.push),
        timeoutMs: asPositiveInteger(pull.timeoutMs, GIT_DEFAULTS.pull.timeoutMs, { min: 5e3, max: 6e5 }),
        maxOutputTokens: asPositiveInteger(pull.maxOutputTokens, GIT_DEFAULTS.pull.maxOutputTokens, { min: 256, max: 32768 }),
        contextBytes: asPositiveInteger(pull.contextBytes, GIT_DEFAULTS.pull.contextBytes, { min: 1024 }),
        commitLimit: asPositiveInteger(pull.commitLimit, GIT_DEFAULTS.pull.commitLimit, { min: 1, max: 200 })
      },
      commit: {
        enabled: asBoolean(commit.enabled, GIT_DEFAULTS.commit.enabled),
        provider: asString(commit.provider, GIT_DEFAULTS.commit.provider).trim(),
        model: asString(commit.model, GIT_DEFAULTS.commit.model).trim(),
        timeoutMs: asPositiveInteger(commit.timeoutMs, GIT_DEFAULTS.commit.timeoutMs, { min: 5e3, max: 6e5 }),
        maxOutputTokens: asPositiveInteger(commit.maxOutputTokens, GIT_DEFAULTS.commit.maxOutputTokens, { min: 64, max: 8192 }),
        contextBytes: asPositiveInteger(commit.contextBytes, GIT_DEFAULTS.commit.contextBytes, { min: 1024 }),
        styleLimit: asPositiveInteger(commit.styleLimit, GIT_DEFAULTS.commit.styleLimit, { min: 0, max: 100 }),
        maxSubjectLength: asPositiveInteger(commit.maxSubjectLength, GIT_DEFAULTS.commit.maxSubjectLength, { min: 20, max: 200 })
      },
      worktree: {
        enabled: asBoolean(worktree.enabled, GIT_DEFAULTS.worktree.enabled),
        auto: asBoolean(worktree.auto, GIT_DEFAULTS.worktree.auto),
        directory: asString(worktree.directory, GIT_DEFAULTS.worktree.directory).trim() || GIT_DEFAULTS.worktree.directory,
        namePrefix: asString(worktree.namePrefix, GIT_DEFAULTS.worktree.namePrefix).trim(),
        naming: asChoice(worktree.naming, ["id", "semantic"], GIT_DEFAULTS.worktree.naming),
        nameInstructions: asString(worktree.nameInstructions, GIT_DEFAULTS.worktree.nameInstructions).trim(),
        base: asString(worktree.base, GIT_DEFAULTS.worktree.base).trim(),
        source: asChoice(worktree.source, ["local", "remote"], GIT_DEFAULTS.worktree.source),
        remote: asString(worktree.remote, GIT_DEFAULTS.worktree.remote).trim(),
        cleanup: {
          enabled: asBoolean(cleanup.enabled, GIT_DEFAULTS.worktree.cleanup.enabled),
          checkMs: asPositiveInteger(cleanup.checkMs, GIT_DEFAULTS.worktree.cleanup.checkMs, { min: 3e5, max: 864e5 }),
          inactiveDays: asPositiveInteger(cleanup.inactiveDays, GIT_DEFAULTS.worktree.cleanup.inactiveDays, { min: 0, max: 3650 }),
          whenNoCommits: asBoolean(cleanup.whenNoCommits, GIT_DEFAULTS.worktree.cleanup.whenNoCommits),
          noCommitsAfterHours: asPositiveInteger(cleanup.noCommitsAfterHours, GIT_DEFAULTS.worktree.cleanup.noCommitsAfterHours, { min: 0, max: 8760 }),
          keepChanges: asChoice(cleanup.keepChanges, ["tracked", "any", "none"], GIT_DEFAULTS.worktree.cleanup.keepChanges),
          deleteBranch: asBoolean(cleanup.deleteBranch, GIT_DEFAULTS.worktree.cleanup.deleteBranch)
        }
      },
      checkout: {
        mode: asChoice(checkout.mode, ["lazy", "eager", "off"], GIT_DEFAULTS.checkout.mode),
        enforceIsolation: asBoolean(checkout.enforceIsolation, GIT_DEFAULTS.checkout.enforceIsolation),
        dirtyMain: asChoice(checkout.dirtyMain, ["warn", "abort"], GIT_DEFAULTS.checkout.dirtyMain),
        fetchOnCheckout: asBoolean(checkout.fetchOnCheckout, GIT_DEFAULTS.checkout.fetchOnCheckout)
      },
      workspace: {
        scanDepth: asPositiveInteger(workspace.scanDepth, GIT_DEFAULTS.workspace.scanDepth, { min: 1, max: 5 })
      },
      merged: {
        enabled: asBoolean(merged.enabled, GIT_DEFAULTS.merged.enabled),
        removeWorktree: asBoolean(merged.removeWorktree, GIT_DEFAULTS.merged.removeWorktree),
        deleteBranch: asBoolean(merged.deleteBranch, GIT_DEFAULTS.merged.deleteBranch),
        archiveSession: asBoolean(merged.archiveSession, GIT_DEFAULTS.merged.archiveSession),
        checkMs: asPositiveInteger(merged.checkMs, GIT_DEFAULTS.merged.checkMs, { min: 15e3, max: 36e5 })
      }
    },
    autoArchive: {
      enabled: asBoolean(autoArchive.enabled, AUTO_ARCHIVE_DEFAULTS.enabled),
      inactiveDays: asWholeNumber(autoArchive.inactiveDays, AUTO_ARCHIVE_DEFAULTS.inactiveDays, { min: 0, max: 3650 }),
      checkMs: asPositiveInteger(autoArchive.checkMs, AUTO_ARCHIVE_DEFAULTS.checkMs, { min: 6e4, max: 864e5 }),
      skipActive: asBoolean(autoArchive.skipActive, AUTO_ARCHIVE_DEFAULTS.skipActive),
      archiveRunning: asBoolean(autoArchive.archiveRunning, AUTO_ARCHIVE_DEFAULTS.archiveRunning),
      archiveBlank: asBoolean(autoArchive.archiveBlank, AUTO_ARCHIVE_DEFAULTS.archiveBlank),
      deleteBranch: asBoolean(autoArchive.deleteBranch, AUTO_ARCHIVE_DEFAULTS.deleteBranch),
      dryRun: asBoolean(autoArchive.dryRun, AUTO_ARCHIVE_DEFAULTS.dryRun),
      maxPerPass: asWholeNumber(autoArchive.maxPerPass, AUTO_ARCHIVE_DEFAULTS.maxPerPass, { min: 0, max: 500 }),
      startupDelayMs: asWholeNumber(autoArchive.startupDelayMs, AUTO_ARCHIVE_DEFAULTS.startupDelayMs, { min: 0, max: 36e5 })
    },
    opencodeSubagent: {
      enabled: asBoolean(opencodeSubagent.enabled, OPENCODE_SUBAGENT_DEFAULTS.enabled),
      provider: asString(opencodeSubagent.provider, OPENCODE_SUBAGENT_DEFAULTS.provider).trim() || OPENCODE_SUBAGENT_DEFAULTS.provider
    },
    mcp: {
      enabled: asBoolean(mcp.enabled, MCP_DEFAULTS.enabled),
      transport: asChoice(mcp.transport, ["auto", "listener"], MCP_DEFAULTS.transport),
      host: asString(mcp.host, MCP_DEFAULTS.host).trim() || MCP_DEFAULTS.host,
      port: asWholeNumber(mcp.port, MCP_DEFAULTS.port, { min: 0, max: 65535 }),
      path: asRoutePath(mcp.path, MCP_DEFAULTS.path),
      dataDir: asString(mcp.dataDir, MCP_DEFAULTS.dataDir).trim(),
      defaultCwd: asString(mcp.defaultCwd, MCP_DEFAULTS.defaultCwd).trim(),
      worktree: asBoolean(mcp.worktree, MCP_DEFAULTS.worktree),
      provider: asString(mcp.provider, MCP_DEFAULTS.provider).trim(),
      model: asString(mcp.model, MCP_DEFAULTS.model).trim(),
      reasoningEffort: asString(mcp.reasoningEffort, MCP_DEFAULTS.reasoningEffort).trim(),
      maxConcurrent: asPositiveInteger(mcp.maxConcurrent, MCP_DEFAULTS.maxConcurrent, { min: 1, max: 16 }),
      maxTasks: asPositiveInteger(mcp.maxTasks, MCP_DEFAULTS.maxTasks, { min: 10, max: 2e3 }),
      taskTtlHours: asWholeNumber(mcp.taskTtlHours, MCP_DEFAULTS.taskTtlHours, { min: 1, max: 720 }),
      approval: asChoice(mcp.approval, ["never", "ask"], MCP_DEFAULTS.approval),
      executeTimeoutMs: asPositiveInteger(mcp.executeTimeoutMs, MCP_DEFAULTS.executeTimeoutMs, { min: 5e3, max: 6e5 }),
      waitTimeoutMs: asPositiveInteger(mcp.waitTimeoutMs, MCP_DEFAULTS.waitTimeoutMs, { min: 1e3, max: 3e5 }),
      maxResultChars: asPositiveInteger(mcp.maxResultChars, MCP_DEFAULTS.maxResultChars, { min: 2048, max: 1048576 }),
      allowedOrigins: asStringList(mcp.allowedOrigins, MCP_DEFAULTS.allowedOrigins),
      cleanup: {
        enabled: asBoolean(mcpCleanup.enabled, MCP_DEFAULTS.cleanup.enabled),
        afterHours: asWholeNumber(mcpCleanup.afterHours, MCP_DEFAULTS.cleanup.afterHours, { min: 0, max: 8760 }),
        checkMs: asPositiveInteger(mcpCleanup.checkMs, MCP_DEFAULTS.cleanup.checkMs, { min: 6e4, max: 864e5 }),
        archiveSession: asBoolean(mcpCleanup.archiveSession, MCP_DEFAULTS.cleanup.archiveSession),
        removeWorktree: asBoolean(mcpCleanup.removeWorktree, MCP_DEFAULTS.cleanup.removeWorktree),
        deleteBranch: asBoolean(mcpCleanup.deleteBranch, MCP_DEFAULTS.cleanup.deleteBranch),
        stopActivity: asBoolean(mcpCleanup.stopActivity, MCP_DEFAULTS.cleanup.stopActivity)
      }
    }
  };
}

// src/features/auto-archive.ts
import { join as join6 } from "node:path";

// src/lib/auto-archive.ts
var DAY_MS = 864e5;
var AUTO_ARCHIVE_REPORT_LIMIT = 50;
function autoArchiveDecision(settings, fact, now = Date.now()) {
  const config = settings ?? {};
  if (config.enabled !== true) return { archive: false, reason: "disabled" };
  if (fact.archived === true) return { archive: false, reason: "already-archived" };
  if (fact.pinned === true) return { archive: false, reason: "pinned" };
  if (fact.subagent === true) return { archive: false, reason: "subagent" };
  if (config.skipActive !== false && fact.active === true) return { archive: false, reason: "active" };
  if (config.archiveRunning !== true && fact.running === true) return { archive: false, reason: "running" };
  if (config.archiveBlank === false && fact.blank === true) return { archive: false, reason: "blank" };
  const inactiveDays = Number(config.inactiveDays) || 0;
  if (inactiveDays <= 0) return { archive: false, reason: "idle-rule-off" };
  const idleMs = now - (Number(fact.updatedAt) || 0);
  if (idleMs < inactiveDays * DAY_MS) return { archive: false, reason: "recent" };
  return { archive: true, reason: "archive" };
}
function createAutoArchiver({
  settings,
  logger,
  store,
  runtime,
  now = Date.now
}) {
  let timer;
  let running = false;
  let disposed = false;
  let report = null;
  async function runOnce() {
    if (disposed || running) return report;
    if (settings.enabled !== true) return report;
    running = true;
    try {
      const at = now();
      const facts = await runtime.facts();
      const due = [];
      let recent = 0;
      let pinned = 0;
      for (const fact of facts) {
        const decision = autoArchiveDecision(settings, fact, at);
        if (!decision.archive) {
          if (decision.reason === "recent") recent += 1;
          else if (decision.reason === "pinned") pinned += 1;
          continue;
        }
        due.push(entryOf(fact, at));
      }
      const limit = Number(settings.maxPerPass) > 0 ? Number(settings.maxPerPass) : due.length;
      const attempted = due.slice(0, limit);
      const deferred = due.slice(attempted.length);
      const archived = [];
      const failed = [];
      const active = [];
      const branchFailed = [];
      let branchRemoved = 0;
      let branchDeleted = 0;
      for (const entry of attempted) {
        if (settings.dryRun === true) {
          archived.push(entry);
          continue;
        }
        try {
          const result = await runtime.archive(entry.sessionId, { stopActivity: settings.archiveRunning === true });
          if (result.archived) {
            archived.push(entry);
            logger.info("auto-archive: archived %s after %d days without a prompt", entry.sessionId, entry.idleDays);
            if (settings.deleteBranch === true && typeof runtime.removeBranch === "function") {
              try {
                const removal = await runtime.removeBranch(entry.sessionId);
                branchRemoved += removal.removed;
                branchDeleted += removal.deleted.length;
                for (const branch of removal.deleted) {
                  logger.info("auto-archive: deleted branch %s of %s", branch, entry.sessionId);
                }
                for (const kept of removal.kept) {
                  branchFailed.push({
                    sessionId: entry.sessionId,
                    ...kept.branch === void 0 || kept.branch.length === 0 ? {} : { branch: kept.branch },
                    error: kept.reason
                  });
                  logger.warn("auto-archive: kept branch %s of %s: %s", kept.branch ?? "(unnamed)", entry.sessionId, kept.reason);
                }
              } catch (error) {
                branchFailed.push({ sessionId: entry.sessionId, error: messageOf(error) });
                logger.warn("auto-archive: cannot remove the branch of %s: %s", entry.sessionId, messageOf(error));
              }
            }
          } else if (result.active === true) {
            active.push(entry);
          } else {
            failed.push({ ...entry, error: result.error ?? "the registry refused the archive" });
            logger.warn("auto-archive: cannot archive %s: %s", entry.sessionId, result.error ?? "refused");
          }
        } catch (error) {
          failed.push({ ...entry, error: messageOf(error) });
          logger.warn("auto-archive: cannot archive %s: %s", entry.sessionId, messageOf(error));
        }
      }
      report = {
        at,
        dryRun: settings.dryRun === true,
        scanned: facts.length,
        due: due.length,
        recent,
        pinned,
        archivedCount: archived.length,
        failedCount: failed.length,
        activeCount: active.length,
        deferredCount: deferred.length,
        branchRemovedCount: branchRemoved,
        branchDeletedCount: branchDeleted,
        branchFailedCount: branchFailed.length,
        archived: archived.slice(0, AUTO_ARCHIVE_REPORT_LIMIT),
        failed: failed.slice(0, AUTO_ARCHIVE_REPORT_LIMIT),
        active: active.slice(0, AUTO_ARCHIVE_REPORT_LIMIT),
        deferred: deferred.slice(0, AUTO_ARCHIVE_REPORT_LIMIT),
        branchFailed: branchFailed.slice(0, AUTO_ARCHIVE_REPORT_LIMIT)
      };
      await store.update((state) => {
        state.last = report;
      }).catch((error) => {
        logger.warn("auto-archive: cannot record the pass: %s", messageOf(error));
      });
      return report;
    } finally {
      running = false;
    }
  }
  function schedule(delayMs) {
    if (disposed) return;
    timer = setTimeout(() => {
      timer = void 0;
      void runOnce().catch((error) => {
        logger.warn("auto-archive: pass failed: %s", messageOf(error));
      }).finally(() => {
        schedule(Number(settings.checkMs) || 36e5);
      });
    }, delayMs);
    timer.unref?.();
  }
  return {
    runOnce,
    last: () => report,
    start() {
      if (disposed || timer !== void 0) return;
      if (settings.enabled !== true) {
        logger.info("auto-archive: off");
        return;
      }
      const startupDelayMs = Math.max(0, Number(settings.startupDelayMs) || 0);
      const checkMs = Number(settings.checkMs) || 36e5;
      logger.info(
        "auto-archive: chats untouched for %d days are archived, first pass in %d ms, then every %d ms",
        Number(settings.inactiveDays) || 0,
        startupDelayMs,
        checkMs
      );
      schedule(startupDelayMs);
    },
    stop() {
      disposed = true;
      if (timer !== void 0) clearTimeout(timer);
      timer = void 0;
    }
  };
}
function entryOf(fact, at) {
  const idleMs = Math.max(0, at - (Number(fact.updatedAt) || 0));
  const idleDays = Math.round(idleMs / DAY_MS * 10) / 10;
  return {
    sessionId: fact.sessionId,
    ...typeof fact.title === "string" && fact.title.length > 0 ? { title: fact.title } : {},
    idleDays
  };
}
function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/lib/git-run.ts
import { execFile } from "node:child_process";
import { realpath } from "node:fs/promises";
import { open, stat } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

// src/lib/git-core.ts
var CONFLICT_CODES = /* @__PURE__ */ new Set(["DD", "AU", "UD", "UA", "DU", "AA", "UU"]);
function nulFields(raw) {
  return String(raw ?? "").split("\0").filter((field2) => field2.length > 0);
}
function parseRemoteUrl(input) {
  const raw = typeof input === "string" ? input.trim() : "";
  if (raw.length === 0) return void 0;
  let host = "";
  let path = "";
  const scp = /^(?:[^@/\s]+@)?([^:/\s]+):(?!\/)(.+)$/.exec(raw);
  if (!raw.includes("://") && scp !== null) {
    host = scp[1];
    path = scp[2];
  } else {
    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      return void 0;
    }
    if (parsed.protocol === "file:") return void 0;
    host = parsed.host;
    path = parsed.pathname;
  }
  const segments = path.replace(/^\/+/, "").replace(/\/+$/, "").replace(/\.git$/i, "").split("/").filter((segment) => segment.length > 0);
  if (segments.length < 2) return void 0;
  const name2 = segments[segments.length - 1];
  const owner = segments.slice(0, -1).join("/");
  const lowered = host.toLowerCase();
  const hostname2 = lowered.replace(/:\d+$/, "");
  const provider = hostname2 === "github.com" || hostname2.endsWith(".github.com") ? "github" : hostname2.includes("gitlab") ? "gitlab" : "other";
  return {
    name: name2,
    url: raw,
    provider,
    host,
    owner,
    repository: name2,
    slug: `${owner}/${name2}`
  };
}
function parsePorcelainV2(raw) {
  const fields = String(raw ?? "").split("\0");
  const branch = {
    head: null,
    oid: null,
    upstream: null,
    ahead: 0,
    behind: 0,
    detached: false,
    unborn: false
  };
  const files = [];
  for (let index = 0; index < fields.length; index += 1) {
    const field2 = fields[index];
    if (field2.length === 0) continue;
    if (field2.startsWith("# ")) {
      readBranchHeader(branch, field2.slice(2));
      continue;
    }
    const type = field2[0];
    if (type === "1") {
      const parts = field2.split(" ");
      const codes = parts[1] ?? "..";
      files.push(fileEntry({ codes, path: parts.slice(8).join(" ") }));
      continue;
    }
    if (type === "2") {
      const parts = field2.split(" ");
      const codes = parts[1] ?? "..";
      const original = fields[index + 1];
      index += 1;
      files.push(fileEntry({ codes, path: parts.slice(9).join(" "), origPath: original }));
      continue;
    }
    if (type === "u") {
      const parts = field2.split(" ");
      files.push(fileEntry({ codes: parts[1] ?? "UU", path: parts.slice(10).join(" ") }));
      continue;
    }
    if (type === "?") {
      const path = field2.slice(2);
      files.push({
        path,
        origPath: void 0,
        index: "?",
        worktree: "?",
        kind: "untracked",
        staged: false,
        unstaged: true,
        untracked: true,
        conflicted: false,
        additions: 0,
        deletions: 0,
        binary: false
      });
      continue;
    }
  }
  return { branch, files };
}
function readBranchHeader(branch, text3) {
  const space = text3.indexOf(" ");
  const key = space < 0 ? text3 : text3.slice(0, space);
  const value = space < 0 ? "" : text3.slice(space + 1);
  switch (key) {
    case "branch.oid":
      branch.unborn = value === "(initial)";
      branch.oid = branch.unborn ? null : value;
      return;
    case "branch.head":
      branch.detached = value === "(detached)";
      branch.head = branch.detached ? null : value;
      return;
    case "branch.upstream":
      branch.upstream = value.length > 0 ? value : null;
      return;
    case "branch.ab": {
      const match = /^\+(\d+)\s+-(\d+)$/.exec(value.trim());
      if (match !== null) {
        branch.ahead = Number(match[1]);
        branch.behind = Number(match[2]);
      }
      return;
    }
    default:
  }
}
function fileEntry(input) {
  const index = input.codes[0] ?? ".";
  const worktree = input.codes[1] ?? ".";
  const conflicted = CONFLICT_CODES.has(input.codes);
  const staged = index !== "." && index !== " " && index !== "?";
  const unstaged = worktree !== "." && worktree !== " ";
  return {
    path: input.path,
    origPath: input.origPath !== void 0 && input.origPath.length > 0 ? input.origPath : void 0,
    index,
    worktree,
    kind: kindOf(index, worktree, conflicted),
    staged,
    unstaged,
    untracked: false,
    conflicted,
    additions: 0,
    deletions: 0,
    binary: false
  };
}
function kindOf(index, worktree, conflicted) {
  if (conflicted) return "conflicted";
  const staged = index !== "." && index !== " " && index !== "?";
  const primary = staged ? index : worktree;
  switch (primary) {
    case "A":
      return "added";
    case "D":
      return "deleted";
    case "R":
      return "renamed";
    case "C":
      return "copied";
    case "T":
      return "typechange";
    case "U":
      return "conflicted";
    default:
      return "modified";
  }
}
function parseNumstatZ(raw) {
  const fields = String(raw ?? "").split("\0");
  const entries = [];
  for (let index = 0; index < fields.length; index += 1) {
    const field2 = fields[index];
    if (field2.length === 0) continue;
    const firstTab = field2.indexOf("	");
    const secondTab = firstTab < 0 ? -1 : field2.indexOf("	", firstTab + 1);
    if (firstTab < 0 || secondTab < 0) continue;
    const added = field2.slice(0, firstTab);
    const deleted = field2.slice(firstTab + 1, secondTab);
    let path = field2.slice(secondTab + 1);
    let origPath;
    if (path.length === 0) {
      origPath = fields[index + 1];
      path = fields[index + 2] ?? "";
      index += 2;
    }
    if (path === void 0 || path.length === 0) continue;
    const binary = added === "-" || deleted === "-";
    entries.push({
      path,
      ...origPath !== void 0 && origPath.length > 0 ? { origPath } : {},
      additions: binary ? 0 : Number.parseInt(added, 10) || 0,
      deletions: binary ? 0 : Number.parseInt(deleted, 10) || 0,
      binary
    });
  }
  return entries;
}
function mergeLineCounts(files, stats) {
  const byPath = /* @__PURE__ */ new Map();
  for (const entry of stats) {
    byPath.set(entry.path, entry);
    if (entry.origPath !== void 0) byPath.set(entry.origPath, entry);
  }
  return files.map((file) => {
    const hit = byPath.get(file.path);
    return {
      ...file,
      additions: hit?.additions ?? 0,
      deletions: hit?.deletions ?? 0,
      binary: hit?.binary === true
    };
  });
}
function parsePatch(raw) {
  const lines = String(raw ?? "").split("\n");
  const files = [];
  let file;
  let hunk;
  let oldNumber = 0;
  let newNumber = 0;
  const startFile = () => {
    const created = { path: null, oldPath: null, hunks: [], additions: 0, deletions: 0, binary: false, meta: [] };
    files.push(created);
    file = created;
    hunk = void 0;
    return created;
  };
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line === void 0) continue;
    if (line.startsWith("diff --git ")) {
      const created = startFile();
      const rest = line.slice("diff --git ".length);
      const split = rest.lastIndexOf(" b/");
      if (split > 0) {
        created.oldPath = unquotePath(rest.slice(0, split).replace(/^a\//, ""));
        created.path = unquotePath(rest.slice(split + 3));
      } else {
        created.path = rest;
      }
      continue;
    }
    if (line.startsWith("--- ") && lines[index + 1]?.startsWith("+++ ") && file !== void 0 && file.hunks.length === 0) {
      const oldPath = unquotePath(line.slice(4));
      const newPath = unquotePath(lines[index + 1].slice(4));
      if (file.path === null) {
        file.path = newPath === "/dev/null" ? oldPath : newPath;
        if (oldPath !== "/dev/null" && oldPath !== file.path) file.oldPath = oldPath;
      }
      index += 1;
      continue;
    }
    if (line.startsWith("@@")) {
      const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/.exec(line);
      if (header === null) continue;
      if (file === void 0) startFile();
      oldNumber = Number(header[1]);
      newNumber = Number(header[3]);
      const created = {
        header: line,
        section: header[5] ?? "",
        oldStart: oldNumber,
        oldLines: header[2] === void 0 ? 1 : Number(header[2]),
        newStart: newNumber,
        newLines: header[4] === void 0 ? 1 : Number(header[4]),
        lines: []
      };
      hunk = created;
      file.hunks.push(created);
      continue;
    }
    if (line.startsWith("Binary files ") || line === "GIT binary patch") {
      if (file === void 0) startFile();
      file.binary = true;
      continue;
    }
    if (line.length === 0) continue;
    if (hunk === void 0) {
      if (file === void 0) startFile();
      file.meta.push(line);
      continue;
    }
    const marker = line[0];
    if (marker === "\\") {
      hunk.lines.push({ type: "meta", text: line.slice(1).trim(), oldNumber: null, newNumber: null });
      continue;
    }
    if (marker === "+") {
      hunk.lines.push({ type: "add", text: line.slice(1), oldNumber: null, newNumber });
      newNumber += 1;
      file.additions += 1;
      continue;
    }
    if (marker === "-") {
      hunk.lines.push({ type: "del", text: line.slice(1), oldNumber, newNumber: null });
      oldNumber += 1;
      file.deletions += 1;
      continue;
    }
    if (marker === " ") {
      hunk.lines.push({ type: "context", text: line.slice(1), oldNumber, newNumber });
      oldNumber += 1;
      newNumber += 1;
      continue;
    }
    hunk.lines.push({ type: "meta", text: line, oldNumber: null, newNumber: null });
  }
  return files;
}
function unquotePath(text3) {
  const trimmed = String(text3 ?? "").trim();
  if (trimmed.length < 2 || !trimmed.startsWith('"') || !trimmed.endsWith('"')) return trimmed;
  try {
    return JSON.parse(trimmed.replace(/\\"/g, '"'));
  } catch {
    return trimmed.slice(1, -1);
  }
}
function untrackedPatch(path, text3, options = {}) {
  const content = String(text3 ?? "");
  const lines = content.length === 0 ? [] : content.replace(/\r\n/g, "\n").split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return [{
    path,
    oldPath: null,
    additions: lines.length,
    deletions: 0,
    binary: options.binary === true,
    truncated: options.truncated === true,
    meta: [],
    hunks: options.binary === true || lines.length === 0 ? [] : [{
      header: `@@ -0,0 +1,${lines.length} @@`,
      section: "",
      oldStart: 0,
      oldLines: 0,
      newStart: 1,
      newLines: lines.length,
      lines: lines.map((line, index) => ({ type: "add", text: line, oldNumber: null, newNumber: index + 1 }))
    }]
  }];
}
function parseLog(raw) {
  const commits = [];
  for (const entry of nulFields(raw)) {
    const fields = entry.split("");
    if (fields.length < 6) continue;
    commits.push({
      hash: fields[0],
      short: fields[1],
      author: fields[2],
      date: fields[3],
      refs: fields[4],
      subject: fields.slice(5).join("")
    });
  }
  return commits;
}
function parseBranchRefs(raw, defaultBranch) {
  const branches = [];
  for (const entry of String(raw ?? "").split("\n")) {
    if (entry.length === 0) continue;
    const fields = entry.split("");
    if (fields.length < 6) continue;
    const full = fields[0];
    const short = fields[1];
    const isRemote = full.startsWith("refs/remotes/");
    const remoteName = isRemote ? fields[6] || short.split("/")[0] || null : null;
    branches.push({
      name: short,
      short,
      upstream: fields[2] || null,
      date: fields[3],
      subject: fields[4],
      current: fields[5] === "*",
      isRemote,
      remoteName,
      isDefault: !isRemote && defaultBranch !== null && short === defaultBranch
    });
  }
  return branches;
}
function pickRemote(raw, options = {}) {
  const remotes = /* @__PURE__ */ new Map();
  for (const line of String(raw ?? "").split("\n")) {
    const match = /^(\S+)\t(\S+)\s+\((fetch|push)\)$/.exec(line);
    if (match === null) continue;
    const name3 = match[1];
    if (!remotes.has(name3)) remotes.set(name3, match[2]);
  }
  if (remotes.size === 0) return void 0;
  const preferred = options.preferred?.trim();
  if (preferred !== void 0 && preferred.length > 0) {
    const url2 = remotes.get(preferred);
    if (url2 !== void 0) return { name: preferred, url: url2 };
  }
  const upstream = options.upstream;
  if (typeof upstream === "string" && upstream.includes("/")) {
    const name3 = upstream.slice(0, upstream.indexOf("/"));
    const url2 = remotes.get(name3);
    if (url2 !== void 0) return { name: name3, url: url2 };
  }
  const origin = remotes.get("origin");
  if (origin !== void 0) return { name: "origin", url: origin };
  const [name2, url] = remotes.entries().next().value;
  return { name: name2, url };
}
function summarizeChanges(files) {
  const totals = {
    files: files.length,
    additions: 0,
    deletions: 0,
    staged: 0,
    unstaged: 0,
    untracked: 0,
    conflicted: 0
  };
  for (const file of files) {
    totals.additions += Number(file.additions) || 0;
    totals.deletions += Number(file.deletions) || 0;
    if (file.untracked === true) totals.untracked += 1;
    else if (file.conflicted === true) totals.conflicted += 1;
    if (file.staged === true) totals.staged += 1;
    if (file.unstaged === true) totals.unstaged += 1;
  }
  return totals;
}
function parseAheadBehind(raw) {
  const [ahead, behind] = String(raw ?? "").trim().split(/\s+/);
  return {
    ahead: Number.parseInt(ahead ?? "", 10) || 0,
    behind: Number.parseInt(behind ?? "", 10) || 0
  };
}
function parseDefaultBranch(raw, remote = "origin") {
  const text3 = String(raw ?? "").trim();
  const prefix = `refs/remotes/${remote}/`;
  if (text3.startsWith(prefix) && text3.length > prefix.length) return text3.slice(prefix.length);
  return text3.length > 0 && !text3.includes("/") ? text3 : null;
}
var BRANCH_FALLBACK = "update";
function sanitizeBranchFragment(raw) {
  const normalized = String(raw ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/['"`]/g, "").replace(/^[./\s_-]+|[./\s_-]+$/g, "");
  const fragment = normalized.replace(/[^a-z0-9/_-]+/g, "-").replace(/\/+/g, "/").replace(/-+/g, "-").replace(/^[./_-]+|[./_-]+$/g, "").slice(0, 64).replace(/[./_-]+$/g, "");
  return fragment.length > 0 ? fragment : BRANCH_FALLBACK;
}
function sanitizeFeatureBranchName(raw) {
  const sanitized = sanitizeBranchFragment(raw);
  return sanitized.includes("/") ? sanitized : `feature/${sanitized}`;
}
function resolveAutoFeatureBranchName(existingBranchNames, preferredBranch) {
  const preferred = preferredBranch?.trim();
  const resolvedBase = sanitizeFeatureBranchName(
    preferred !== void 0 && preferred.length > 0 ? preferred : BRANCH_FALLBACK
  );
  const existingNames = existingBranchNames.map((refName) => refName.toLowerCase());
  const existingRefs = new Set(existingNames);
  const parts = resolvedBase.split("/");
  let resolved = "";
  for (const [index, part] of parts.entries()) {
    const base = resolved ? `${resolved}/${part}` : part;
    let candidate = base;
    let suffix = 2;
    while (existingRefs.has(candidate) || index === parts.length - 1 && existingNames.some((refName) => refName.startsWith(`${candidate}/`))) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    resolved = candidate;
  }
  return resolved;
}

// src/lib/git-run.ts
var TERMINATE_GRACE_MS = 2e3;
var STDERR_BYTES = 16384;
var SNIFF_BYTES = 8e3;
var OUTPUT_POLL_MS = 150;
var GIT_ENV = Object.freeze({
  GIT_TERMINAL_PROMPT: "0",
  GIT_OPTIONAL_LOCKS: "0",
  GIT_PAGER: "cat",
  LC_ALL: "C"
});
var CommandError = class extends Error {
  /** Stable failure code, such as `git/not-a-repository`. */
  code;
  /** Machine-readable extras for the panel. */
  details;
  constructor(code, message3, details = {}) {
    super(message3);
    this.name = "CommandError";
    this.code = code;
    this.details = details;
  }
};
function createCommandRunner(options) {
  const { ctx, logger } = options;
  const timeoutMs = options.timeoutMs ?? 15e3;
  const subprocess = ctx.get("subprocess");
  const resolved = /* @__PURE__ */ new Map();
  async function resolveExecutable(program) {
    const cached = resolved.get(program);
    if (cached !== void 0) return cached;
    let executable = program;
    if (subprocess !== void 0 && typeof subprocess.resolveExecutable === "function") {
      try {
        const found = await subprocess.resolveExecutable(program);
        if (typeof found === "string" && found.length > 0) executable = found;
      } catch (error) {
        throw new CommandError(
          "system/executable-missing",
          `${program} was not found on this computer: ${errorMessage(error)}`,
          { program }
        );
      }
    }
    resolved.set(program, executable);
    return executable;
  }
  async function run(program, args, runOptions = {}) {
    const executable = await resolveExecutable(program);
    const cwd = runOptions.cwd ?? process.cwd();
    const maxBytes = runOptions.maxBytes ?? 4 * 1024 * 1024;
    const env = { ...GIT_ENV, ...runOptions.env ?? {} };
    const limit = Math.max(1e3, Number(runOptions.timeoutMs) || timeoutMs);
    const deadline = AbortSignal.timeout(limit);
    const signal = runOptions.signal === void 0 ? deadline : AbortSignal.any([runOptions.signal, deadline]);
    const onLine = runOptions.onLine;
    if (subprocess !== void 0 && typeof subprocess.spawn === "function") {
      try {
        const handle = subprocess.spawn({
          argv: [executable, ...args],
          cwd,
          stdio: {
            stdin: runOptions.stdin === void 0 ? "ignore" : { data: runOptions.stdin },
            stdout: { maxBytes },
            stderr: { maxBytes: STDERR_BYTES }
          },
          graceMs: TERMINATE_GRACE_MS,
          signal,
          env
        });
        const offsets = { stdout: 0, stderr: 0 };
        const partial = { stdout: "", stderr: "" };
        const drain = () => {
          if (onLine === void 0) return;
          for (const stream of ["stdout", "stderr"]) {
            const collector = stream === "stdout" ? handle.collected?.stdout : handle.collected?.stderr;
            if (collector === void 0) continue;
            const chunk = collector.readFrom(offsets[stream]);
            offsets[stream] = typeof chunk.nextOffset === "number" ? chunk.nextOffset : offsets[stream] + (chunk.text ?? "").length;
            if (chunk.text === void 0 || chunk.text.length === 0) continue;
            const joined = partial[stream] + chunk.text;
            const lines = joined.split(/\r?\n/);
            partial[stream] = lines.pop() ?? "";
            for (const line of lines) {
              if (line.length > 0) onLine(stream, line);
            }
          }
        };
        const timer = onLine === void 0 ? void 0 : setInterval(drain, OUTPUT_POLL_MS);
        let outcome;
        try {
          outcome = await handle.done;
        } finally {
          if (timer !== void 0) clearInterval(timer);
          drain();
          if (onLine !== void 0) {
            for (const stream of ["stdout", "stderr"]) {
              if (partial[stream].length > 0) onLine(stream, partial[stream]);
              partial[stream] = "";
            }
          }
        }
        const stdout = handle.collected?.stdout?.readFrom(0) ?? { text: "", lossy: false };
        const stderr = handle.collected?.stderr?.readFrom(0)?.text ?? "";
        if (deadline.aborted && !runOptions.signal?.aborted) {
          throw new CommandError("system/timeout", `${program} did not answer within ${limit} ms`, { program });
        }
        return {
          code: typeof outcome?.exitCode === "number" ? outcome.exitCode : 1,
          stdout: stdout.text ?? "",
          stderr,
          truncated: stdout.lossy === true
        };
      } catch (error) {
        if (error instanceof CommandError) throw error;
        logger.warn("git: %s %s failed: %s", program, args[0] ?? "", errorMessage(error));
        throw new CommandError("system/exec-failed", `${program} could not run: ${errorMessage(error)}`, { program });
      }
    }
    return await new Promise((settle, rejectPromise) => {
      const child = execFile(
        executable,
        args,
        {
          cwd,
          env: { ...process.env, ...env },
          encoding: "utf8",
          maxBuffer: Math.max(64 * 1024, maxBytes),
          timeout: limit,
          windowsHide: true,
          ...runOptions.signal === void 0 ? {} : { signal: runOptions.signal }
        },
        (error, stdout, stderr) => {
          const code = error?.code;
          if (code === "ENOENT" || code === "EACCES") {
            rejectPromise(new CommandError(
              "system/executable-missing",
              `${program} was not found on this computer`,
              { program }
            ));
            return;
          }
          const truncated = code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER";
          const text3 = stdout ?? "";
          const err = stderr ?? "";
          if (onLine !== void 0) {
            for (const line of text3.split(/\r?\n/)) if (line.length > 0) onLine("stdout", line);
            for (const line of err.split(/\r?\n/)) if (line.length > 0) onLine("stderr", line);
          }
          settle({
            code: truncated ? 0 : typeof code === "number" ? code : error ? 1 : 0,
            stdout: text3,
            stderr: err,
            truncated
          });
        }
      );
      if (runOptions.stdin !== void 0 && child.stdin !== null) child.stdin.end(runOptions.stdin);
    });
  }
  return {
    run,
    backend: subprocess !== void 0 && typeof subprocess.spawn === "function" ? "subprocess" : "child_process"
  };
}
function classifyGitFailure(stderr) {
  const diagnostic = String(stderr ?? "").split(/\r?\n/).map((line) => line.trim()).filter((line) => /^(?:fatal|error):|^!\s|^\s+!\s/.test(line) || /Permission denied \((?:publickey|password|keyboard-interactive)\)|Permission denied, please try again|Host key verification failed/.test(line)).filter((line) => !line.startsWith("remote:")).join("\n").toLowerCase();
  if (diagnostic.length === 0) return null;
  if (diagnostic.includes("not a git repository")) return "not_a_repository";
  const table = [
    ["tag_would_be_clobbered", /would clobber existing tag/],
    ["branch_checked_out_in_worktree", /is already used by worktree at|is already checked out at/],
    ["branch_already_exists", /a branch named .+ already exists/],
    ["config_locked", /could not lock config file .+: file exists/],
    ["authentication_failed", /authentication failed|could not read username|could not read password|permission denied \((?:publickey|password|keyboard-interactive)\)|permission denied, please try again/],
    ["host_key_unverified", /host key verification failed/],
    ["remote_unreachable", /could not read from remote repository|does not appear to be a git repository|repository .+ not found/],
    ["path_already_exists", /fatal: '[^']+' already exists|destination path .+ already exists/],
    ["ref_not_found", /^fatal: (?:invalid reference: |not a valid object name|needed a single revision|bad revision |'.+' is not a commit)/m],
    ["push_rejected_by_remote", /^[ \t]*![ \t]+\[remote rejected\]/m],
    ["push_rejected_non_fast_forward", /\[rejected\].*\((?:non-fast-forward|fetch first)\)[\s\S]*error: failed to push some refs/]
  ];
  for (const [reason, pattern] of table) {
    if (pattern.test(diagnostic)) {
      if (reason === "ref_not_found" && /^error: .+(?:, not a commit|expected commit type)/m.test(diagnostic)) continue;
      return reason;
    }
  }
  return null;
}
function failureReasonMessage(reason) {
  switch (reason) {
    case "push_rejected_by_remote":
      return "The remote rejected the push. Push this branch from a terminal to see the server message.";
    case "push_rejected_non_fast_forward":
      return "The remote has commits this branch does not have. Pull or rebase, then push again.";
    case "config_locked":
      return "Another Git process kept the repository config locked. Wait for it to finish, then retry.";
    case "authentication_failed":
      return "Git could not authenticate with the remote. Sign in to the code host and retry.";
    case "host_key_unverified":
      return "The remote host key is not verified. Add it to your known hosts and retry.";
    case "remote_unreachable":
      return "Git could not reach the remote repository. Check the network and the remote URL.";
    case "branch_already_exists":
      return "A branch with that name already exists.";
    case "branch_checked_out_in_worktree":
      return "That branch is already checked out in another worktree.";
    case "not_a_repository":
      return "This folder is not a Git repository.";
    default:
      return null;
  }
}
async function readDefaultBranch(runner, options) {
  const { root, signal } = options;
  const candidates = [];
  if (options.remote !== void 0 && options.remote !== null && options.remote.length > 0) {
    candidates.push(`refs/remotes/${options.remote}/HEAD`);
  }
  candidates.push("refs/remotes/origin/HEAD");
  for (const ref of candidates) {
    const result = await runner.run("git", ["symbolic-ref", "--quiet", ref], { cwd: root, signal });
    if (result.code !== 0) continue;
    const remote = ref.split("/")[2] ?? "origin";
    const name2 = parseDefaultBranch(result.stdout, remote);
    if (name2 !== null) return { name: name2, comparisonRef: `${remote}/${name2}` };
  }
  const local = await runner.run("git", ["branch", "--list", "main", "master", "--format=%(refname:short)"], {
    cwd: root,
    signal
  });
  if (local.code === 0) {
    const name2 = String(local.stdout ?? "").split("\n").map((line) => line.trim()).find((line) => line.length > 0);
    if (name2 !== void 0) return { name: name2, comparisonRef: name2 };
  }
  return { name: null, comparisonRef: null };
}
async function readBranchChanges(runner, options) {
  const { root, branch, defaultBranch, signal } = options;
  if (branch === null || defaultBranch.name === null) return { aheadOfDefault: 0, branchChanges: null };
  if (branch === defaultBranch.name) return { aheadOfDefault: 0, branchChanges: null };
  const bases = [defaultBranch.comparisonRef, defaultBranch.name].filter(
    (value) => typeof value === "string" && value.length > 0
  );
  for (const base of bases) {
    const mergeBase = await runner.run("git", ["merge-base", base, "HEAD"], { cwd: root, signal });
    const sha = mergeBase.code === 0 ? String(mergeBase.stdout ?? "").trim() : "";
    if (sha.length === 0) continue;
    const [count, stats] = await Promise.all([
      runner.run("git", ["rev-list", "--count", `${sha}..HEAD`], { cwd: root, signal }),
      runner.run("git", ["diff", "--numstat", "-z", "-M", sha], { cwd: root, signal })
    ]);
    const ahead = count.code === 0 ? Number.parseInt(String(count.stdout ?? "").trim(), 10) || 0 : 0;
    let insertions = 0;
    let deletions = 0;
    if (stats.code === 0) {
      for (const entry of parseNumstatZ(stats.stdout)) {
        insertions += entry.additions;
        deletions += entry.deletions;
      }
    }
    return {
      aheadOfDefault: ahead,
      branchChanges: { baseRef: defaultBranch.name, insertions, deletions }
    };
  }
  return { aheadOfDefault: 0, branchChanges: null };
}
async function readOverview(runner, options) {
  const { root, config, signal } = options;
  const limit = Number(config.logLimit) || 20;
  const [status, remotes, stash, stagedStats, unstagedStats, log] = await Promise.all([
    runner.run("git", ["status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all"], {
      cwd: root,
      signal,
      maxBytes: 8 * 1024 * 1024
    }),
    runner.run("git", ["remote", "-v"], { cwd: root, signal }),
    runner.run("git", ["stash", "list", "--format=%gd"], { cwd: root, signal }),
    runner.run("git", ["diff", "--cached", "--numstat", "-z", "-M"], { cwd: root, signal }),
    runner.run("git", ["diff", "--numstat", "-z", "-M"], { cwd: root, signal }),
    runner.run("git", [
      "log",
      "-n",
      String(limit),
      "--no-show-signature",
      "--date=iso-strict",
      "--format=%H%x1f%h%x1f%an%x1f%aI%x1f%D%x1f%s",
      "-z"
    ], { cwd: root, signal })
  ]);
  if (status.code !== 0) {
    throw new CommandError("git/failed", String(status.stderr ?? "").trim() || "git status failed");
  }
  const parsed = parsePorcelainV2(status.stdout);
  const staged = parseNumstatZ(stagedStats.code === 0 ? stagedStats.stdout : "");
  const unstaged = parseNumstatZ(unstagedStats.code === 0 ? unstagedStats.stdout : "");
  const numbered = mergeLineCounts(parsed.files, [...staged, ...unstaged]);
  const files = await attachUntrackedCounts(numbered, root, config);
  const remote = pickRemote(remotes.code === 0 ? remotes.stdout : "", {
    preferred: config.remote,
    upstream: parsed.branch.upstream
  });
  const forge = remote === void 0 ? void 0 : parseRemoteUrl(remote.url);
  const commits = log.code === 0 ? parseLog(log.stdout) : [];
  const defaultBranch = await readDefaultBranch(runner, {
    root,
    remote: remote?.name ?? null,
    signal
  });
  const isDefaultRef = parsed.branch.head !== null && (defaultBranch.name === null ? parsed.branch.head === "main" || parsed.branch.head === "master" : parsed.branch.head === defaultBranch.name);
  const relation = isDefaultRef ? { aheadOfDefault: 0, branchChanges: null } : await readBranchChanges(runner, {
    root,
    branch: parsed.branch.head,
    defaultBranch,
    signal
  });
  return {
    repo: {
      root,
      name: basename(root),
      branch: parsed.branch.head,
      detached: parsed.branch.detached,
      unborn: parsed.branch.unborn,
      oid: parsed.branch.oid,
      shortOid: typeof parsed.branch.oid === "string" ? parsed.branch.oid.slice(0, 8) : null,
      upstream: parsed.branch.upstream,
      ahead: parsed.branch.ahead,
      behind: parsed.branch.behind,
      hasUpstream: parsed.branch.upstream !== null,
      isDefaultRef,
      aheadOfDefault: relation.aheadOfDefault,
      defaultBranch: defaultBranch.name,
      remote: remote === void 0 ? null : {
        name: remote.name,
        url: remote.url,
        provider: forge?.provider ?? "other",
        host: forge?.host ?? null,
        owner: forge?.owner ?? null,
        repository: forge?.repository ?? null,
        slug: forge?.slug ?? null
      }
    },
    files,
    stats: summarizeChanges(files),
    commits,
    stash: stash.code === 0 ? parseLogLines(stash.stdout).length : 0,
    refreshMs: config.refreshMs,
    branchChanges: relation.branchChanges,
    aheadOfDefault: relation.aheadOfDefault
  };
}
async function readContext(runner, options) {
  const { root, config, signal } = options;
  const [remotes, head] = await Promise.all([
    runner.run("git", ["remote", "-v"], { cwd: root, signal }),
    runner.run("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: root, signal })
  ]);
  const name2 = head.code === 0 ? String(head.stdout ?? "").trim() : "";
  const chosen = pickRemote(remotes.code === 0 ? remotes.stdout : "", { preferred: config.remote });
  const parsed = chosen === void 0 ? void 0 : parseRemoteUrl(chosen.url);
  return {
    branch: name2.length > 0 && name2 !== "HEAD" ? name2 : null,
    remote: chosen === void 0 ? null : {
      name: chosen.name,
      url: chosen.url,
      provider: parsed?.provider ?? "other",
      host: parsed?.host ?? null,
      owner: parsed?.owner ?? null,
      repository: parsed?.repository ?? null,
      slug: parsed?.slug ?? null
    }
  };
}
async function readFilePatch(runner, options) {
  const { root, config, signal } = options;
  const staged = options.staged === true;
  const untracked = options.untracked === true;
  const relativePath = normalizeRelativePath(root, options.path);
  const maxBytes = Number(config.maxDiffBytes) || 393216;
  if (untracked) {
    const preview = await readFilePreview(join(root, relativePath), Math.min(maxBytes, Number(config.maxUntrackedBytes) || 131072));
    return {
      path: relativePath,
      staged: false,
      untracked: true,
      binary: preview.binary,
      truncated: preview.truncated,
      tooLarge: preview.tooLarge === true,
      files: untrackedPatch(relativePath, preview.text, { binary: preview.binary, truncated: preview.truncated })
    };
  }
  const args = ["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--submodule=short", "--unified=3", "-M"];
  if (staged) args.push("--cached");
  args.push("--", relativePath);
  const result = await runner.run("git", args, {
    cwd: root,
    signal,
    env: { GIT_LITERAL_PATHSPECS: "1" },
    maxBytes
  });
  if (result.code !== 0) {
    throw new CommandError("git/failed", String(result.stderr ?? "").trim() || "git diff failed", { path: relativePath });
  }
  const files = parsePatch(result.stdout);
  return {
    path: relativePath,
    staged,
    untracked: false,
    binary: files.some((file) => file.binary === true),
    truncated: result.truncated === true,
    files
  };
}
async function readDiffBundle(runner, options) {
  const { root, config, signal } = options;
  const maxBytes = Number(config.maxDiffBytes) || 393216;
  let baseRef = null;
  let patchResult;
  if (options.scope === "branch") {
    const defaultBranch = await readDefaultBranch(runner, { root, remote: config.remote, signal });
    baseRef = defaultBranch.name;
    const bases = [defaultBranch.comparisonRef, defaultBranch.name].filter(
      (value) => typeof value === "string" && value.length > 0
    );
    let mergeBase = "";
    for (const base of bases) {
      const result = await runner.run("git", ["merge-base", base, "HEAD"], { cwd: root, signal });
      const sha = result.code === 0 ? String(result.stdout ?? "").trim() : "";
      if (sha.length > 0) {
        mergeBase = sha;
        break;
      }
    }
    if (mergeBase.length === 0) {
      throw new CommandError("diff/no-base", "Cannot compare this branch with its default branch");
    }
    patchResult = await runner.run("git", [
      "diff",
      "--no-color",
      "--no-ext-diff",
      "--no-textconv",
      "--submodule=short",
      "--unified=3",
      "-M",
      mergeBase
    ], { cwd: root, signal, maxBytes });
  } else {
    const head = await runner.run("git", ["rev-parse", "--verify", "--quiet", "HEAD"], { cwd: root, signal });
    const args = ["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--submodule=short", "--unified=3", "-M"];
    if (head.code === 0) {
      args.push("HEAD");
    }
    patchResult = await runner.run("git", args, { cwd: root, signal, maxBytes });
    if (head.code !== 0) {
      const [cached, worktree] = await Promise.all([
        runner.run("git", ["diff", "--cached", "--no-color", "--no-ext-diff", "--no-textconv", "--unified=3", "-M"], {
          cwd: root,
          signal,
          maxBytes
        }),
        runner.run("git", ["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--unified=3", "-M"], {
          cwd: root,
          signal,
          maxBytes
        })
      ]);
      patchResult = {
        code: cached.code === 0 ? 0 : cached.code,
        stdout: `${cached.stdout ?? ""}${worktree.stdout ?? ""}`,
        stderr: `${cached.stderr ?? ""}${worktree.stderr ?? ""}`,
        truncated: cached.truncated === true || worktree.truncated === true
      };
    }
  }
  if (patchResult.code !== 0) {
    throw new CommandError(
      "git/failed",
      String(patchResult.stderr ?? "").trim() || "git diff failed"
    );
  }
  const files = parsePatch(patchResult.stdout).filter((file) => file.path !== null).map((file) => ({
    path: file.path ?? "",
    staged: false,
    untracked: false,
    binary: file.binary,
    truncated: patchResult.truncated === true,
    files: [file]
  }));
  let truncated = patchResult.truncated === true;
  let totalFiles = files.length;
  if (options.includeUntracked !== false) {
    const untracked = await runner.run("git", ["ls-files", "--others", "--exclude-standard", "-z"], {
      cwd: root,
      signal
    });
    const paths = untracked.code === 0 ? nulFields(untracked.stdout).slice(0, Math.max(0, Number(config.maxUntrackedFiles) || 0)) : [];
    totalFiles += untracked.code === 0 ? nulFields(untracked.stdout).length : 0;
    if (untracked.code === 0 && nulFields(untracked.stdout).length > paths.length) truncated = true;
    for (const path of paths) {
      try {
        const preview = await readFilePreview(join(root, path), Math.min(maxBytes, Number(config.maxUntrackedBytes) || 131072));
        files.push({
          path,
          staged: false,
          untracked: true,
          binary: preview.binary,
          truncated: preview.truncated,
          tooLarge: preview.tooLarge === true,
          files: untrackedPatch(path, preview.text, { binary: preview.binary, truncated: preview.truncated })
        });
      } catch {
      }
    }
  }
  files.sort((left, right) => left.path.localeCompare(right.path));
  return { scope: options.scope, baseRef, files, truncated, totalFiles };
}
async function readCommit(runner, options) {
  const { root, config, signal } = options;
  const revision = String(options.hash ?? "").trim();
  if (!/^[0-9a-fA-F]{4,64}$/.test(revision)) {
    throw new CommandError("input/invalid", "Invalid commit hash", { hash: revision });
  }
  const maxBytes = Number(config.maxDiffBytes) || 393216;
  const [meta, stats, patch] = await Promise.all([
    runner.run("git", ["show", "-s", "--no-show-signature", "--date=iso-strict", "--format=%H%x1f%h%x1f%an%x1f%ae%x1f%aI%x1f%s%x1f%b", revision], { cwd: root, signal }),
    runner.run("git", ["show", "--numstat", "-z", "-M", "--format=", revision], { cwd: root, signal }),
    runner.run("git", ["show", "--no-color", "--no-ext-diff", "--no-textconv", "--format=", "--unified=3", "-M", revision], {
      cwd: root,
      signal,
      maxBytes
    })
  ]);
  if (meta.code !== 0) {
    throw new CommandError("git/unknown-commit", String(meta.stderr ?? "").trim() || `Cannot read commit ${revision}`);
  }
  const fields = String(meta.stdout ?? "").trim().split("");
  const files = parseNumstatZ(stats.code === 0 ? stats.stdout : "").map((entry) => ({
    path: entry.path,
    origPath: entry.origPath,
    additions: entry.additions,
    deletions: entry.deletions,
    binary: entry.binary
  }));
  return {
    commit: {
      hash: fields[0] ?? revision,
      short: fields[1] ?? revision.slice(0, 8),
      author: fields[2] ?? "",
      email: fields[3] ?? "",
      date: fields[4] ?? "",
      subject: fields[5] ?? "",
      body: fields.slice(6).join("").trim()
    },
    files,
    patches: parsePatch(patch.code === 0 ? patch.stdout : ""),
    truncated: patch.truncated === true
  };
}
async function readBranchRefs(runner, options) {
  const { root, signal } = options;
  const limit = Math.min(200, Math.max(1, options.limit ?? 120));
  if (options.refresh === true) {
    const remote = options.remote !== void 0 && options.remote !== null && options.remote.length > 0 ? options.remote : void 0;
    await runner.run("git", remote === void 0 ? ["fetch", "--prune", "--no-tags"] : ["fetch", "--prune", "--no-tags", remote], {
      cwd: root,
      signal,
      timeoutMs: options.timeoutMs ?? 3e4,
      maxBytes: 256 * 1024
    }).catch(() => void 0);
  }
  const result = await runner.run("git", [
    "for-each-ref",
    `--count=${limit}`,
    "--sort=-committerdate",
    "--format=%(refname)%1f%(refname:short)%1f%(upstream:short)%1f%(committerdate:iso-strict)%1f%(contents:subject)%1f%(HEAD)%1f%(refname:strip=2)",
    "refs/heads",
    "refs/remotes"
  ], { cwd: root, signal });
  if (result.code !== 0) {
    throw new CommandError("git/failed", String(result.stderr ?? "").trim() || "git for-each-ref failed");
  }
  const defaultBranch = options.defaultBranch !== void 0 && options.defaultBranch !== null ? options.defaultBranch : (await readDefaultBranch(runner, { root, remote: options.remote ?? null, signal })).name;
  const branches = parseBranchRefs(result.stdout, defaultBranch).filter(
    (branch) => !branch.isRemote || !branch.name.endsWith("/HEAD")
  );
  return { branches, defaultBranch };
}
async function readLog(runner, options) {
  const { root, signal } = options;
  const limit = options.limit ?? 50;
  const result = await runner.run("git", [
    "log",
    "-n",
    String(limit),
    "--no-show-signature",
    "--date=iso-strict",
    "--format=%H%x1f%h%x1f%an%x1f%aI%x1f%D%x1f%s",
    "-z"
  ], { cwd: root, signal });
  if (result.code !== 0) {
    if (/(does not have any commits yet|bad default revision)/i.test(String(result.stderr ?? ""))) return [];
    throw new CommandError("git/failed", String(result.stderr ?? "").trim() || "git log failed");
  }
  return parseLog(result.stdout);
}
async function attachUntrackedCounts(files, root, config) {
  const budget = Math.max(0, Number(config.maxUntrackedFiles) || 0);
  const maxBytes = Number(config.maxUntrackedBytes) || 131072;
  const untracked = files.filter((file) => file.untracked === true).slice(0, budget);
  await Promise.all(untracked.map(async (file) => {
    try {
      const preview = await readFilePreview(join(root, file.path), maxBytes);
      file.additions = preview.binary ? 0 : countLines(preview.text);
      file.binary = preview.binary;
      file.tooLarge = preview.tooLarge === true;
    } catch {
    }
  }));
  return files;
}
async function readFilePreview(file, maxBytes) {
  const info = await stat(file);
  if (!info.isFile()) return { text: "", truncated: false, binary: true, tooLarge: false, size: 0 };
  const tooLarge = info.size > maxBytes;
  const length = Math.max(0, Math.min(info.size, maxBytes));
  const handle = await open(file, "r");
  try {
    const buffer = Buffer.alloc(length);
    let read = 0;
    while (read < length) {
      const chunk = await handle.read(buffer, read, length - read, read);
      if (chunk.bytesRead <= 0) break;
      read += chunk.bytesRead;
    }
    const bytes = buffer.subarray(0, read);
    const sniff = bytes.subarray(0, Math.min(SNIFF_BYTES, bytes.length));
    if (sniff.includes(0)) return { text: "", truncated: tooLarge, binary: true, tooLarge, size: info.size };
    return {
      text: bytes.toString("utf8"),
      truncated: tooLarge,
      binary: false,
      tooLarge,
      size: info.size
    };
  } finally {
    await handle.close();
  }
}
function countLines(text3) {
  if (text3.length === 0) return 0;
  const lines = text3.replace(/\r\n/g, "\n").split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines.length;
}
function normalizeRelativePath(root, path) {
  const text3 = String(path ?? "").trim();
  if (text3.length === 0 || text3.includes("\0") || isAbsolute(text3)) {
    throw new CommandError("input/invalid", "Invalid file path", { path: text3 });
  }
  const normalized = text3.split(sep).join("/").replace(/^\.\//, "");
  const target = resolve(root, normalized);
  const inside = relative(root, target);
  if (inside.startsWith("..") || isAbsolute(inside)) {
    const message3 = root ? `File path is outside this repository (${root})` : "File path is outside this repository";
    throw new CommandError("input/invalid", message3, { path: text3 });
  }
  return normalized;
}
function parseLogLines(raw) {
  return String(raw ?? "").split("\n").filter((line) => line.length > 0);
}
function basename(path) {
  const normalized = String(path).replace(/[\\/]+$/, "");
  const index = Math.max(normalized.lastIndexOf("/"), normalized.lastIndexOf("\\"));
  return index < 0 ? normalized : normalized.slice(index + 1);
}
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
function firstLine(text3) {
  return String(text3 ?? "").split("\n").map((line) => line.trim()).find((line) => line.length > 0) ?? "";
}
function literal(path) {
  return path;
}
function throwWriteFailure(operation, result, details = {}) {
  const reason = classifyGitFailure(result.stderr);
  const friendly = failureReasonMessage(reason);
  const detail = friendly ?? (firstLine(result.stderr) || `git exited with status ${result.code}`);
  throw new CommandError(`git/${operation}`, detail, {
    ...details,
    reason: reason ?? void 0,
    exitCode: result.code
  });
}
async function pushCurrentBranch(runner, options) {
  const { root, branch, signal, timeoutMs, onLine } = options;
  const upstreamRead = await runner.run("git", ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"], {
    cwd: root,
    signal
  });
  const upstream = upstreamRead.code === 0 ? String(upstreamRead.stdout ?? "").trim() : "";
  const tracked = upstreamRef(upstream);
  if (tracked !== null && tracked.branch === branch) {
    const divergence = await runner.run("git", ["rev-list", "--left-right", "--count", `HEAD...@{upstream}`], {
      cwd: root,
      signal
    });
    const counts = divergence.code === 0 ? parseAheadBehind(divergence.stdout) : { ahead: 1, behind: 0 };
    if (counts.ahead === 0 && counts.behind === 0) {
      return { status: "skipped_up_to_date", branch, upstream, setUpstream: false };
    }
    const result2 = await runner.run("git", ["push", tracked.remote, `HEAD:refs/heads/${branch}`], {
      cwd: root,
      signal,
      timeoutMs,
      maxBytes: 1024 * 1024,
      onLine
    });
    if (result2.code !== 0) throwWriteFailure("push", result2, { branch, upstream });
    return { status: "pushed", branch, upstream, setUpstream: false };
  }
  const remote = tracked?.remote ?? (typeof options.remote === "string" && options.remote.length > 0 ? options.remote : "origin");
  const result = await runner.run("git", ["push", "--set-upstream", remote, `HEAD:refs/heads/${branch}`], {
    cwd: root,
    signal,
    timeoutMs,
    maxBytes: 1024 * 1024,
    onLine
  });
  if (result.code !== 0) throwWriteFailure("push", result, { branch, remote });
  return { status: "pushed", branch, upstream: `${remote}/${branch}`, setUpstream: true };
}
function upstreamRef(upstream) {
  const name2 = String(upstream ?? "").trim();
  const slash = name2.indexOf("/");
  if (slash <= 0 || slash === name2.length - 1) return null;
  return { remote: name2.slice(0, slash), branch: name2.slice(slash + 1) };
}
async function pullCurrentBranch(runner, options) {
  const { root, branch, signal, timeoutMs, onLine } = options;
  const args = options.rebase === true ? ["pull", "--rebase"] : ["pull", "--ff-only"];
  const result = await runner.run("git", args, {
    cwd: root,
    signal,
    timeoutMs: timeoutMs ?? 18e4,
    maxBytes: 1024 * 1024,
    onLine
  });
  if (result.code !== 0) throwWriteFailure("pull", result, { branch });
  const text3 = `${result.stdout}
${result.stderr}`;
  const upToDate = /Already up to date\./i.test(text3);
  return { status: upToDate ? "skipped_up_to_date" : "pulled", branch };
}
async function stagePaths(runner, options) {
  const { root, paths, signal } = options;
  if (paths.length === 0) return [];
  const result = await runner.run("git", ["add", "-A", "--", ...paths.map(literal)], {
    cwd: root,
    signal,
    env: { GIT_LITERAL_PATHSPECS: "1" },
    maxBytes: 256 * 1024
  });
  if (result.code !== 0) throwWriteFailure("stage", result, { paths });
  return paths;
}
async function unstagePaths(runner, options) {
  const { root, paths, signal } = options;
  if (paths.length === 0) return [];
  const result = await runner.run("git", ["restore", "--staged", "--", ...paths.map(literal)], {
    cwd: root,
    signal,
    env: { GIT_LITERAL_PATHSPECS: "1" },
    maxBytes: 256 * 1024
  });
  if (result.code === 0) return paths;
  const fallback = await runner.run("git", ["rm", "--cached", "-r", "-q", "--", ...paths.map(literal)], {
    cwd: root,
    signal,
    env: { GIT_LITERAL_PATHSPECS: "1" },
    maxBytes: 256 * 1024
  });
  if (fallback.code !== 0) throwWriteFailure("unstage", fallback, { paths });
  return paths;
}
async function discardPaths(runner, options) {
  const { root, paths, signal } = options;
  if (paths.length === 0) return [];
  const tracked = await runner.run("git", ["restore", "--worktree", "--", ...paths.map(literal)], {
    cwd: root,
    signal,
    env: { GIT_LITERAL_PATHSPECS: "1" },
    maxBytes: 256 * 1024
  });
  if (tracked.code !== 0) {
    const dropped = await runner.run("git", ["rm", "--cached", "-r", "-q", "--", ...paths.map(literal)], {
      cwd: root,
      signal,
      env: { GIT_LITERAL_PATHSPECS: "1" },
      maxBytes: 256 * 1024
    });
    if (dropped.code !== 0 && options.includeUntracked !== true) throwWriteFailure("discard", tracked, { paths });
  }
  if (options.includeUntracked === true) {
    const cleaned = await runner.run("git", ["clean", "-f", "-d", "--", ...paths.map(literal)], {
      cwd: root,
      signal,
      env: { GIT_LITERAL_PATHSPECS: "1" },
      maxBytes: 256 * 1024
    });
    if (cleaned.code !== 0) throwWriteFailure("discard", cleaned, { paths });
  }
  return paths;
}
async function commitChanges(runner, options) {
  const { root, signal, onLine } = options;
  const message3 = String(options.message ?? "").trim();
  if (message3.length === 0) throw new CommandError("commit/empty-message", "A commit message is required");
  const paths = (options.paths ?? []).filter((path) => typeof path === "string" && path.length > 0);
  if (paths.length > 0) {
    const mergeHead = await runner.run("git", ["rev-parse", "--verify", "--quiet", "MERGE_HEAD"], { cwd: root, signal });
    if (mergeHead.code === 0) {
      throw new CommandError(
        "commit/merge-in-progress",
        "A merge is in progress. Commit every file to finish the merge."
      );
    }
    await runner.run("git", ["reset", "-q"], { cwd: root, signal }).catch(() => void 0);
    const added = await runner.run("git", ["add", "-A", "--", ...paths.map(literal)], {
      cwd: root,
      signal,
      env: { GIT_LITERAL_PATHSPECS: "1" }
    });
    if (added.code !== 0) throwWriteFailure("stage", added, { paths });
  } else {
    const added = await runner.run("git", ["add", "-A"], { cwd: root, signal });
    if (added.code !== 0) throwWriteFailure("stage", added);
  }
  const [subjectLine, ...rest] = message3.split(/\r?\n/);
  const body = rest.join("\n").trim();
  const args = ["commit", "-m", subjectLine];
  if (body.length > 0) args.push("-m", body);
  if (options.amend === true) args.push("--amend");
  const result = await runner.run("git", args, {
    cwd: root,
    signal,
    timeoutMs: options.timeoutMs ?? 6e5,
    maxBytes: 16 * 1024 * 1024,
    env: { GIT_EDITOR: "true" },
    onLine
  });
  const combined = `${result.stdout}
${result.stderr}`;
  if (/nothing to commit|no changes added to commit|nothing added to commit/i.test(combined)) {
    return { status: "skipped_no_changes", sha: "", subject: subjectLine, branch: null };
  }
  if (result.code !== 0) throwWriteFailure("commit", result, { message: message3 });
  const head = await runner.run("git", ["rev-parse", "HEAD"], { cwd: root, signal });
  const branchRead = await runner.run("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: root, signal });
  const branch = branchRead.code === 0 ? String(branchRead.stdout ?? "").trim() : null;
  return {
    status: "created",
    sha: head.code === 0 ? String(head.stdout ?? "").trim() : "",
    subject: subjectLine,
    branch: branch !== null && branch !== "HEAD" ? branch : null
  };
}
async function switchBranch(runner, options) {
  const { root, signal } = options;
  const name2 = String(options.name ?? "").trim();
  if (name2.length === 0) throw new CommandError("input/invalid", "A branch name is required");
  const local = await runner.run("git", ["show-ref", "--verify", "--quiet", `refs/heads/${name2}`], { cwd: root, signal });
  let args;
  if (local.code === 0) {
    args = ["switch", name2];
  } else {
    const remoteRef = await runner.run("git", ["show-ref", "--verify", "--quiet", `refs/remotes/${name2}`], { cwd: root, signal });
    if (remoteRef.code !== 0) throw new CommandError("branch/unknown", `There is no branch named ${name2}`, { name: name2 });
    const localName = name2.includes("/") ? name2.slice(name2.indexOf("/") + 1) : name2;
    args = ["switch", "-c", localName, "--track", name2];
  }
  const result = await runner.run("git", args, { cwd: root, signal, maxBytes: 256 * 1024 });
  if (result.code !== 0) throwWriteFailure("switch", result, { name: name2 });
  const head = await runner.run("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: root, signal });
  const branch = head.code === 0 ? String(head.stdout ?? "").trim() : null;
  return { branch: branch !== null && branch !== "HEAD" ? branch : null };
}
async function createBranch(runner, options) {
  const { root, signal } = options;
  const name2 = String(options.name ?? "").trim();
  if (name2.length === 0) throw new CommandError("input/invalid", "A branch name is required");
  const args = ["switch", "-c", name2];
  if (typeof options.from === "string" && options.from.trim().length > 0) args.push(options.from.trim());
  const result = await runner.run("git", args, { cwd: root, signal, maxBytes: 256 * 1024 });
  if (result.code !== 0) throwWriteFailure("branch-create", result, { name: name2 });
  return { branch: name2 };
}
async function readCommitMessageFacts(runner, options) {
  const { root, config, signal } = options;
  const paths = (options.paths ?? []).filter((path) => typeof path === "string" && path.length > 0);
  const scoped = paths.length > 0;
  const maxBytes = Math.min(Number(config.maxDiffBytes) || 393216, 2e5);
  const pathspecs = scoped ? ["--", ...paths.map(literal)] : [];
  const diffArgs = scoped ? ["diff", "HEAD"] : ["diff", "--cached"];
  const [branchRead, stats, patch, style] = await Promise.all([
    runner.run("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: root, signal }),
    runner.run("git", [...diffArgs, "--numstat", "-z", "-M", ...pathspecs], {
      cwd: root,
      signal,
      env: { GIT_LITERAL_PATHSPECS: "1" }
    }),
    runner.run("git", [...diffArgs, "--no-color", "--no-ext-diff", "--no-textconv", "--submodule=short", "--unified=3", "-M", ...pathspecs], {
      cwd: root,
      signal,
      env: { GIT_LITERAL_PATHSPECS: "1" },
      maxBytes
    }),
    runner.run("git", ["log", "-n", String(Math.max(0, config.commit.styleLimit) || 0), "--format=%s"], {
      cwd: root,
      signal
    })
  ]);
  const branch = branchRead.code === 0 ? String(branchRead.stdout ?? "").trim() : "";
  return {
    branch: branch.length > 0 && branch !== "HEAD" ? branch : "",
    files: parseNumstatZ(stats.code === 0 ? stats.stdout : "").map((entry) => ({
      path: entry.path,
      additions: entry.additions,
      deletions: entry.deletions
    })),
    recentSubjects: style.code === 0 ? String(style.stdout ?? "").split("\n").map((line) => line.trim()).filter((line) => line.length > 0) : [],
    diff: String(patch.stdout ?? ""),
    truncated: patch.truncated === true
  };
}
async function resolveDraftBase(runner, { root, base, remote, signal }) {
  const candidates = [];
  if (remote !== void 0 && remote !== null && remote.length > 0) candidates.push(`${remote}/${base}`);
  if (!base.includes("/")) candidates.push(`origin/${base}`);
  for (const ref of candidates) {
    const result = await runner.run("git", ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], { cwd: root, signal });
    if (result.code === 0) return ref;
  }
  return base;
}
async function readChangeRequestFacts(runner, options) {
  const { root, base, config, signal } = options;
  const range = `${options.compareRef ?? base}...HEAD`;
  const limit = Number(config.pull?.commitLimit) || 40;
  const maxBytes = Number(config.pull?.contextBytes) || 6e4;
  const [count, log, stats, patch] = await Promise.all([
    runner.run("git", ["rev-list", "--count", range], { cwd: root, signal }),
    runner.run("git", [
      "log",
      "-n",
      String(limit),
      "--no-show-signature",
      "--format=%an%x1f%aI%x1f%s",
      range
    ], { cwd: root, signal }),
    runner.run("git", ["diff", "--numstat", "-z", "-M", range], { cwd: root, signal }),
    runner.run("git", ["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--submodule=short", "-M", range], {
      cwd: root,
      signal,
      maxBytes
    })
  ]);
  if (count.code !== 0) {
    throw new CommandError("pr/unknown-base", String(count.stderr ?? "").trim() || `Cannot compare with ${base}`, { base });
  }
  const commits = [];
  for (const entry of String(log.stdout ?? "").split("\n")) {
    if (entry.length === 0) continue;
    const fields = entry.split("");
    if (fields.length < 3) continue;
    commits.push({ author: fields[0], date: fields[1], subject: fields.slice(2).join("") });
  }
  return {
    base,
    ahead: Number.parseInt(String(count.stdout ?? "").trim(), 10) || 0,
    commits,
    files: parseNumstatZ(stats.code === 0 ? stats.stdout : "").map((entry) => ({
      path: entry.path,
      additions: entry.additions,
      deletions: entry.deletions
    })),
    diff: String(patch.stdout ?? ""),
    truncated: patch.truncated === true
  };
}
async function locateRepository(runner, cwd, signal) {
  const result = await runner.run("git", ["rev-parse", "--show-toplevel"], { cwd, signal });
  if (result.code !== 0) {
    const stderr = String(result.stderr ?? "");
    if (/not a git repository/i.test(stderr)) return null;
    if (/cannot change to|does not exist|not a directory|No such file/i.test(stderr)) {
      throw new CommandError("git/no-directory", `Cannot open the folder ${cwd}`, { cwd });
    }
    throw new CommandError("git/failed", stderr.trim() || `git rev-parse failed (status ${result.code})`);
  }
  const root = String(result.stdout ?? "").trim().split("\n")[0];
  if (root.length === 0) return null;
  const absolute = resolve(cwd, root);
  const [realCwd, realRoot] = await Promise.all([
    realpath(cwd).catch(() => resolve(cwd)),
    realpath(absolute).catch(() => absolute)
  ]);
  const same = process.platform === "win32" ? realCwd.toLowerCase() === realRoot.toLowerCase() : realCwd === realRoot;
  return same ? resolve(cwd) : absolute;
}

// src/lib/archive-guard.ts
var marking = /* @__PURE__ */ new Set();
function markPluginArchive(sessionId) {
  marking.add(sessionId);
  return () => {
    marking.delete(sessionId);
  };
}
function isPluginArchive(sessionId) {
  return marking.has(sessionId);
}

// src/lib/git-state.ts
import { join as join3 } from "node:path";

// src/lib/paths.ts
import { homedir } from "node:os";
import { join as join2, resolve as resolve2 } from "node:path";
function expandHome(input) {
  if (typeof input !== "string" || input.length === 0) return input;
  const value = input.trim();
  if (value === "~") return homedir();
  if (value.startsWith("~/") || value.startsWith("~\\")) return join2(homedir(), value.slice(2));
  return value;
}
function dshHome(env = process.env) {
  const fromEnv = env.DSH_HOME;
  if (typeof fromEnv === "string" && fromEnv.trim().length > 0) return resolve2(expandHome(fromEnv));
  return join2(homedir(), ".dsh");
}
function pluginDataDir(name2, env = process.env) {
  return join2(dshHome(env), name2);
}

// src/lib/state-store.ts
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
var RETRYABLE_WRITE = /* @__PURE__ */ new Set(["EBUSY", "EPERM", "EACCES"]);
function delay(ms) {
  return new Promise((resolve9) => {
    setTimeout(resolve9, ms).unref?.();
  });
}
async function writeJsonFile(file, value, attempts = 6) {
  await mkdir(dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.${nextTempId()}.tmp`;
  const text3 = `${JSON.stringify(value, null, 2)}
`;
  for (let attempt = 1; ; attempt += 1) {
    try {
      await writeFile(temporary, text3, "utf8");
      await rename(temporary, file);
      return;
    } catch (error) {
      const code = error?.code ?? "";
      if (attempt >= attempts || !RETRYABLE_WRITE.has(code)) throw error;
      await delay(10 * attempt);
    }
  }
}
var tempCounter = 0;
function nextTempId() {
  tempCounter = (tempCounter + 1) % 1e6;
  return `${tempCounter}-${Math.random().toString(36).slice(2, 8)}`;
}
async function readJsonFile(file) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return void 0;
  }
}
var JsonStateStore = class {
  #file;
  #defaults;
  #state;
  #loadPromise;
  #queue = Promise.resolve();
  constructor(file, defaults) {
    this.#file = file;
    this.#defaults = defaults;
  }
  async load() {
    this.#loadPromise ??= readJsonFile(this.#file).then((stored) => {
      const source = stored !== null && typeof stored === "object" ? stored : {};
      this.#state = { ...structuredClone(this.#defaults), ...source };
      return this.#state;
    });
    return this.#loadPromise;
  }
  get state() {
    if (this.#state === void 0) throw new Error("JsonStateStore.load() must be awaited first");
    return this.#state;
  }
  /**
   * Apply one mutation and persist the result. Mutations run in call order.
   * @param mutate the change to apply to the loaded state
   */
  update(mutate) {
    const next = this.#queue.then(async () => {
      await this.load();
      mutate(this.state);
      await writeJsonFile(this.#file, this.state);
      return this.state;
    });
    this.#queue = next;
    return next;
  }
};

// src/lib/git-state.ts
var stores = /* @__PURE__ */ new Map();
function gitStateStore() {
  const file = join3(pluginDataDir("personal-hub"), "git.json");
  let store = stores.get(file);
  if (store === void 0) {
    store = new JsonStateStore(file, { worktrees: {}, pulls: {} });
    stores.set(file, store);
  }
  return store;
}

// src/lib/session-checkout.ts
import { stat as stat4 } from "node:fs/promises";

// src/lib/context.ts
import { mkdir as mkdir3, readFile as readFile3, realpath as realpath2, rm, stat as stat3, writeFile as writeFile3 } from "node:fs/promises";
import { dirname as dirname3, join as join5, resolve as resolve4 } from "node:path";

// src/lib/worktree.ts
import { mkdir as mkdir2, readFile as readFile2, stat as stat2, writeFile as writeFile2 } from "node:fs/promises";
import { dirname as dirname2, isAbsolute as isAbsolute2, join as join4, relative as relative2, resolve as resolve3, sep as sep2 } from "node:path";
var POOL_IGNORE = ".gitignore";
var BRANCH_NAME = /^(?![-/.])(?!.*\.\.)(?!.*[/.]$)[A-Za-z0-9._/-]+$/;
function generatedWorktreeName(sessionId, prefix = "dsh") {
  const text3 = String(sessionId ?? "");
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.exec(text3)?.[0];
  const head = uuid === void 0 ? randomHex(8) : uuid.slice(0, 8).toLowerCase();
  const tail = randomHex(4);
  const cleaned = String(prefix ?? "").trim().replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "");
  return cleaned.length > 0 ? `${cleaned}-${head}-${tail}` : `${head}-${tail}`;
}
function randomHex(length) {
  let text3 = "";
  while (text3.length < length) text3 += Math.floor(Math.random() * 16).toString(16);
  return text3.slice(0, length);
}
function poolDirectory(repoRoot, config) {
  const configured = String(config?.directory ?? ".agents/worktrees").trim() || ".agents/worktrees";
  const windowsAbsolute = /^[A-Za-z]:[\\/]/.test(configured) || configured.startsWith("\\\\");
  return isAbsolute2(configured) || windowsAbsolute ? configured : join4(repoRoot, configured.split("/").join(sep2));
}
function isInside(parent, child) {
  const from = resolve3(parent);
  const to = resolve3(child);
  if (from === to) return true;
  const path = relative2(from, to);
  return path.length > 0 && !path.startsWith("..") && !isAbsolute2(path);
}
function worktreePath(repoRoot, config, name2) {
  if (!BRANCH_NAME.test(String(name2 ?? ""))) {
    throw new CommandError("worktree/invalid-name", `T\xEAn worktree kh\xF4ng h\u1EE3p l\u1EC7: ${String(name2)}`, { name: name2 });
  }
  const path = join4(poolDirectory(repoRoot, config), name2);
  if (!isInside(poolDirectory(repoRoot, config), path) || resolve3(path) === resolve3(poolDirectory(repoRoot, config))) {
    throw new CommandError("worktree/invalid-name", "\u0110\u01B0\u1EDDng d\u1EABn worktree n\u1EB1m ngo\xE0i th\u01B0 m\u1EE5c worktree", { name: name2 });
  }
  return path;
}
function parseWorktreeList(raw) {
  const entries = [];
  let current;
  for (const line of String(raw ?? "").split("\n")) {
    if (line.startsWith("worktree ")) {
      current = {
        path: line.slice("worktree ".length),
        head: null,
        branch: null,
        bare: false,
        detached: false,
        locked: false,
        prunable: false
      };
      entries.push(current);
      continue;
    }
    if (current === void 0) continue;
    if (line.startsWith("HEAD ")) current.head = line.slice("HEAD ".length).trim() || null;
    else if (line.startsWith("branch ")) current.branch = line.slice("branch ".length).trim().replace(/^refs\/heads\//, "") || null;
    else if (line === "bare") current.bare = true;
    else if (line === "detached") current.detached = true;
    else if (line === "locked" || line.startsWith("locked ")) current.locked = true;
    else if (line === "prunable" || line.startsWith("prunable ")) current.prunable = true;
  }
  return entries;
}
async function readWorktrees(runner, { root, signal }) {
  const result = await runner.run("git", ["worktree", "list", "--porcelain"], { cwd: root, signal });
  if (result.code !== 0) {
    throw new CommandError("git/failed", String(result.stderr ?? "").trim() || "git worktree list th\u1EA5t b\u1EA1i");
  }
  return parseWorktreeList(result.stdout);
}
async function readBases(runner, { root, remote = "", limit = 40, signal }) {
  const [heads, remotes, head] = await Promise.all([
    runner.run("git", [
      "for-each-ref",
      `--count=${limit}`,
      "--sort=-committerdate",
      "--format=%(refname:short)%1f%(objectname:short)%1f%(committerdate:iso-strict)%1f%(contents:subject)%1f%(HEAD)",
      "refs/heads"
    ], { cwd: root, signal }),
    runner.run("git", [
      "for-each-ref",
      `--count=${limit * 2}`,
      "--sort=-committerdate",
      "--format=%(refname:short)%1f%(objectname:short)%1f%(committerdate:iso-strict)",
      "refs/remotes"
    ], { cwd: root, signal }),
    runner.run("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: root, signal })
  ]);
  const local = parseLocalBases(heads.code === 0 ? heads.stdout : "");
  const remoteBranches = parseRemoteBases(remotes.code === 0 ? remotes.stdout : "").filter((branch) => remote.length === 0 || branch.remote === remote);
  const current = head.code === 0 ? head.stdout.trim() : "";
  return {
    local,
    remote: remoteBranches,
    defaultBase: await resolveDefaultBase(runner, { root, remote, signal }),
    current: current.length > 0 && current !== "HEAD" ? current : null
  };
}
function resolveSourceDefault(configured, { local, remote }) {
  if (configured === "remote") {
    if (remote.length > 0 || local.length === 0) return "remote";
    return "local";
  }
  if (local.length > 0 || remote.length === 0) return "local";
  return "remote";
}
function parseLocalBases(raw) {
  const branches = [];
  for (const line of String(raw ?? "").split("\n")) {
    if (line.length === 0) continue;
    const fields = line.split("");
    if (fields.length < 4) continue;
    branches.push({
      name: fields[0],
      short: fields[1],
      date: fields[2],
      subject: fields[3],
      current: fields[4] === "*",
      remote: null
    });
  }
  return branches;
}
function parseRemoteBases(raw) {
  const branches = [];
  for (const line of String(raw ?? "").split("\n")) {
    if (line.length === 0) continue;
    const fields = line.split("");
    if (fields.length < 2) continue;
    const name2 = fields[0];
    if (name2.endsWith("/HEAD")) continue;
    const slash = name2.indexOf("/");
    if (slash <= 0) continue;
    branches.push({
      name: name2,
      remote: name2.slice(0, slash),
      branch: name2.slice(slash + 1),
      short: fields[1],
      date: fields[2] ?? ""
    });
  }
  return branches;
}
async function resolveDefaultBase(runner, { root, remote = "", signal }) {
  const names = await remoteNames(runner, { root, signal });
  const preferred = remote.length > 0 ? [remote] : names;
  for (const name2 of preferred) {
    const symbolic = await runner.run("git", ["symbolic-ref", "--quiet", `refs/remotes/${name2}/HEAD`], { cwd: root, signal });
    const text3 = symbolic.code === 0 ? symbolic.stdout.trim().replace(`refs/remotes/${name2}/`, "") : "";
    if (text3.length > 0) return text3;
  }
  for (const name2 of preferred) {
    for (const candidate of ["main", "master"]) {
      const found = await runner.run("git", ["rev-parse", "--verify", "--quiet", `refs/remotes/${name2}/${candidate}`], { cwd: root, signal });
      if (found.code === 0) return candidate;
    }
  }
  for (const candidate of ["main", "master"]) {
    const found = await runner.run("git", ["rev-parse", "--verify", "--quiet", `refs/heads/${candidate}`], { cwd: root, signal });
    if (found.code === 0) return candidate;
  }
  const head = await runner.run("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: root, signal });
  const branch = head.code === 0 ? head.stdout.trim() : "";
  return branch.length > 0 && branch !== "HEAD" ? branch : null;
}
async function remoteNames(runner, { root, signal }) {
  const result = await runner.run("git", ["remote"], { cwd: root, signal });
  if (result.code !== 0) return [];
  return String(result.stdout ?? "").split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
}
async function fetchRemoteBranch(runner, { root, remote, branch, timeoutMs, signal }) {
  if (!BRANCH_NAME.test(String(branch ?? ""))) {
    throw new CommandError("worktree/invalid-branch", `T\xEAn nh\xE1nh kh\xF4ng h\u1EE3p l\u1EC7: ${String(branch)}`, { branch });
  }
  const result = await runner.run("git", ["fetch", "--prune", remote, `+refs/heads/${branch}:refs/remotes/${remote}/${branch}`], {
    cwd: root,
    signal,
    timeoutMs,
    maxBytes: 1024 * 1024
  });
  if (result.code !== 0) {
    throw new CommandError(
      "worktree/fetch-failed",
      `Kh\xF4ng l\u1EA5y \u0111\u01B0\u1EE3c nh\xE1nh ${branch} t\u1EEB ${remote}: ${firstLine2(result.stderr) || `m\xE3 ${result.code}`}`,
      { remote, branch, detail: String(result.stderr ?? "").slice(0, 2e3) }
    );
  }
  return `refs/remotes/${remote}/${branch}`;
}
async function branchIsTaken(runner, { root, branch, signal }) {
  const result = await runner.run("git", ["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`], { cwd: root, signal });
  return result.code === 0;
}
async function renameWorktreeBranch(runner, { path, branch, signal }) {
  if (!BRANCH_NAME.test(String(branch ?? ""))) {
    throw new CommandError("worktree/invalid-name", `T\xEAn nh\xE1nh kh\xF4ng h\u1EE3p l\u1EC7: ${String(branch)}`, { branch });
  }
  const result = await runner.run("git", ["branch", "-m", branch], { cwd: path, signal });
  if (result.code !== 0) {
    throw new CommandError(
      "worktree/rename-failed",
      `Kh\xF4ng \u0111\u1ED5i \u0111\u01B0\u1EE3c t\xEAn nh\xE1nh: ${firstLine2(result.stderr) || `m\xE3 ${result.code}`}`,
      { branch, detail: String(result.stderr ?? "").slice(0, 2e3) }
    );
  }
  await dropMismatchedUpstream(runner, { path, branch, signal });
  return branch;
}
async function dropMismatchedUpstream(runner, { path, branch, signal }) {
  const read = await runner.run("git", ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"], {
    cwd: path,
    signal
  });
  if (read.code !== 0) return;
  const upstream = String(read.stdout ?? "").trim();
  const slash = upstream.indexOf("/");
  const tracked = slash > 0 && slash < upstream.length - 1 ? upstream.slice(slash + 1) : "";
  if (tracked === branch) return;
  await runner.run("git", ["branch", "--unset-upstream"], { cwd: path, signal }).catch(() => void 0);
}
async function repairInheritedBaseUpstream(runner, { path, branch, base, source, signal }) {
  if (source !== "remote" || branch.length === 0 || base.length === 0) return null;
  const head = await runner.run("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: path, signal });
  if (head.code !== 0 || String(head.stdout ?? "").trim() !== branch) return null;
  const read = await runner.run("git", ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"], {
    cwd: path,
    signal
  });
  if (read.code !== 0) return null;
  const upstream = String(read.stdout ?? "").trim();
  const slash = upstream.indexOf("/");
  if (slash <= 0) return null;
  const remoteName = upstream.slice(0, slash);
  if (upstream.slice(slash + 1) !== base) return null;
  const own = await runner.run("git", ["rev-parse", "--verify", "--quiet", `refs/remotes/${remoteName}/${branch}^{commit}`], {
    cwd: path,
    signal
  });
  const result = own.code === 0 ? await runner.run("git", ["branch", `--set-upstream-to=${remoteName}/${branch}`], { cwd: path, signal }) : await runner.run("git", ["branch", "--unset-upstream"], { cwd: path, signal });
  if (result.code !== 0) return null;
  return own.code === 0 ? "moved" : "dropped";
}
async function uniqueBranchName(runner, { root, branch, signal }) {
  if (!await branchIsTaken(runner, { root, branch, signal })) return branch;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = `${branch}-${randomHex(4)}`;
    if (!await branchIsTaken(runner, { root, branch: candidate, signal })) return candidate;
  }
  throw new CommandError("worktree/branch-taken", `Nh\xE1nh ${branch} \u0111\xE3 t\u1ED3n t\u1EA1i`, { branch });
}
async function createWorktree(runner, { repoRoot, name: name2, base, source = "local", remote = "", config, path: requestedPath, timeoutMs, signal }) {
  const path = requestedPath === void 0 ? worktreePath(repoRoot, config, name2) : resolve3(requestedPath);
  const branch = name2;
  if (!BRANCH_NAME.test(branch)) {
    throw new CommandError("worktree/invalid-name", `T\xEAn nh\xE1nh worktree kh\xF4ng h\u1EE3p l\u1EC7: ${branch}`, { name: name2 });
  }
  const existing = await stat2(path).catch(() => void 0);
  if (existing !== void 0) {
    throw new CommandError("worktree/exists", `Th\u01B0 m\u1EE5c ${path} \u0111\xE3 t\u1ED3n t\u1EA1i`, { path });
  }
  let start;
  if (source === "remote") {
    if (remote.length === 0) {
      throw new CommandError("worktree/no-remote", "Kho m\xE3 ch\u01B0a c\xF3 remote \u0111\u1EC3 t\u1EA1o worktree t\u1EEB nh\xE1nh t\u1EEB xa");
    }
    start = await fetchRemoteBranch(runner, { root: repoRoot, remote, branch: base, timeoutMs, signal });
  } else {
    const verified = await runner.run("git", ["rev-parse", "--verify", "--quiet", `refs/heads/${base}^{commit}`], { cwd: repoRoot, signal });
    if (verified.code !== 0) {
      throw new CommandError("worktree/unknown-base", `Kh\xF4ng th\u1EA5y nh\xE1nh ${base} trong kho m\xE3`, { base });
    }
    start = `refs/heads/${base}`;
  }
  if (requestedPath === void 0) {
    await ensurePool(repoRoot, config);
  } else {
    await mkdir2(dirname2(path), { recursive: true });
  }
  const result = await runner.run("git", ["worktree", "add", "--no-track", "-b", branch, path, start], {
    cwd: repoRoot,
    signal,
    timeoutMs,
    maxBytes: 1024 * 1024
  });
  if (result.code !== 0) {
    throw new CommandError(
      "worktree/failed",
      `Kh\xF4ng t\u1EA1o \u0111\u01B0\u1EE3c worktree: ${firstLine2(result.stderr) || `m\xE3 ${result.code}`}`,
      { path, branch, detail: String(result.stderr ?? "").slice(0, 4e3) }
    );
  }
  return { path, name: name2, branch, base, source, start, repositoryRoot: repoRoot };
}
async function ensurePool(repoRoot, config) {
  const pool = poolDirectory(repoRoot, config);
  const before = await stat2(pool).catch(() => void 0);
  await mkdir2(pool, { recursive: true });
  if (before !== void 0) return;
  const ignore = join4(pool, POOL_IGNORE);
  const present = await readFile2(ignore, "utf8").catch(() => void 0);
  if (present !== void 0) return;
  try {
    await writeFile2(ignore, "*\n", "utf8");
  } catch {
  }
}
async function removeWorktree(runner, { repoRoot, path, branch, deleteBranch = false, force = false, timeoutMs, signal }) {
  const target = resolve3(String(path ?? ""));
  if (target.length === 0) {
    throw new CommandError("input/invalid", "Thi\u1EBFu \u0111\u01B0\u1EDDng d\u1EABn worktree");
  }
  const present = await stat2(target).catch(() => void 0);
  if (present !== void 0) {
    const result = await runner.run(
      "git",
      force ? ["worktree", "remove", "--force", target] : ["worktree", "remove", target],
      { cwd: repoRoot, signal, timeoutMs }
    );
    if (result.code !== 0) {
      const detail = String(result.stderr ?? "");
      if (/modified or untracked|contains modified/i.test(detail)) {
        throw new CommandError("worktree/dirty", "Worktree c\xF2n thay \u0111\u1ED5i ch\u01B0a commit n\xEAn ch\u01B0a x\xF3a", { path: target });
      }
      throw new CommandError("worktree/failed", `Kh\xF4ng x\xF3a \u0111\u01B0\u1EE3c worktree: ${firstLine2(detail) || `m\xE3 ${result.code}`}`, {
        path: target,
        detail: detail.slice(0, 2e3)
      });
    }
  }
  await runner.run("git", ["worktree", "prune"], { cwd: repoRoot, signal, timeoutMs });
  let branchDeleted = false;
  const name2 = String(branch ?? "").trim();
  if (deleteBranch && BRANCH_NAME.test(name2)) {
    const deleted = await runner.run("git", ["branch", "-D", name2], { cwd: repoRoot, signal, timeoutMs });
    branchDeleted = deleted.code === 0;
  }
  return { removed: true, branchDeleted };
}
async function restoreWorktree(runner, { repoRoot, path, branch, start, timeoutMs, signal }) {
  const target = resolve3(String(path ?? ""));
  if (target.length === 0) throw new CommandError("input/invalid", "Thi\u1EBFu \u0111\u01B0\u1EDDng d\u1EABn worktree");
  const name2 = String(branch ?? "").trim();
  if (!BRANCH_NAME.test(name2)) {
    throw new CommandError("worktree/invalid-name", `T\xEAn nh\xE1nh worktree kh\xF4ng h\u1EE3p l\u1EC7: ${name2}`, { name: name2 });
  }
  const present = await stat2(target).catch(() => void 0);
  if (present !== void 0) {
    throw new CommandError("worktree/exists", `Th\u01B0 m\u1EE5c ${target} \u0111\xE3 t\u1ED3n t\u1EA1i`, { path: target });
  }
  const entries = await readWorktrees(runner, { root: repoRoot, signal });
  const entry = entries.find((candidate) => pathKey(candidate.path) === pathKey(target));
  if (entry?.locked === true) {
    throw new CommandError("worktree/locked", "Worktree \u0111ang b\u1ECB kh\xF3a n\xEAn ch\u01B0a th\u1EC3 kh\xF4i ph\u1EE5c", { path: target });
  }
  const existing = await runner.run("git", ["show-ref", "--verify", "--quiet", `refs/heads/${name2}`], {
    cwd: repoRoot,
    signal
  });
  let branchRecreated = false;
  let args;
  if (existing.code === 0) {
    args = ["worktree", "add", target, name2];
  } else {
    const base = String(start ?? "").trim();
    if (base.length === 0) {
      throw new CommandError("worktree/missing-branch", `Nh\xE1nh ${name2} \u0111\xE3 m\u1EA5t v\xE0 b\u1EA3n ghi kh\xF4ng c\xF2n ref b\u1EAFt \u0111\u1EA7u \u0111\u1EC3 t\u1EA1o l\u1EA1i`, { branch: name2 });
    }
    const verified = await runner.run("git", ["rev-parse", "--verify", "--quiet", "--end-of-options", `${base}^{commit}`], {
      cwd: repoRoot,
      signal
    });
    if (verified.code !== 0) {
      throw new CommandError("worktree/unknown-base", `Kh\xF4ng th\u1EA5y ref b\u1EAFt \u0111\u1EA7u ${base} \u0111\u1EC3 t\u1EA1o l\u1EA1i nh\xE1nh ${name2}`, { base, branch: name2 });
    }
    args = ["worktree", "add", "--no-track", "-b", name2, target, base];
    branchRecreated = true;
  }
  if (entry !== void 0) {
    const cleaned = await runner.run("git", ["worktree", "remove", entry.path], {
      cwd: repoRoot,
      signal,
      timeoutMs
    });
    if (cleaned.code !== 0) {
      throw new CommandError("worktree/failed", `Kh\xF4ng d\u1ECDn \u0111\u01B0\u1EE3c \u0111\u0103ng k\xFD c\u0169: ${firstLine2(cleaned.stderr) || `m\xE3 ${cleaned.code}`}`, {
        path: target,
        detail: String(cleaned.stderr ?? "").slice(0, 2e3)
      });
    }
  }
  await mkdir2(dirname2(target), { recursive: true });
  const result = await runner.run("git", args, {
    cwd: repoRoot,
    signal,
    timeoutMs,
    maxBytes: 1024 * 1024
  });
  if (result.code !== 0) {
    const detail = String(result.stderr ?? "");
    if (/already checked out|already used by worktree|is already checked out/i.test(detail)) {
      throw new CommandError("worktree/branch-in-use", `Nh\xE1nh ${name2} \u0111ang \u0111\u01B0\u1EE3c checkout \u1EDF m\u1ED9t worktree kh\xE1c`, { branch: name2, path: target });
    }
    throw new CommandError("worktree/failed", `Kh\xF4ng kh\xF4i ph\u1EE5c \u0111\u01B0\u1EE3c worktree: ${firstLine2(detail) || `m\xE3 ${result.code}`}`, {
      path: target,
      branch: name2,
      detail: detail.slice(0, 4e3)
    });
  }
  return { path: target, branch: name2, branchRecreated, repositoryRoot: resolve3(repoRoot) };
}
async function readCheckoutKind(runner, { path, signal }) {
  const [gitDir, commonDir] = await Promise.all([
    runner.run("git", ["rev-parse", "--path-format=absolute", "--git-dir"], { cwd: path, signal }),
    runner.run("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: path, signal })
  ]);
  const gitValue = gitDir.code === 0 ? resolve3(gitDir.stdout.trim()) : null;
  const commonValue = commonDir.code === 0 ? resolve3(commonDir.stdout.trim()) : null;
  return {
    gitDir: gitValue,
    commonDir: commonValue,
    linked: gitValue !== null && commonValue !== null && resolve3(gitValue) !== resolve3(commonValue)
  };
}
function firstLine2(text3) {
  return String(text3 ?? "").split("\n").map((line) => line.trim()).find((line) => line.length > 0) ?? "";
}
function poolParent(path) {
  return dirname2(path);
}
function pathKey(value) {
  const target = resolve3(String(value ?? ""));
  return process.platform === "win32" ? target.toLowerCase() : target;
}

// src/lib/context.ts
var DEFAULT_CONTEXT_DIRECTORY = ".agents/worktrees";
function contextPath(workspaceRoot, name2, config) {
  const directory = String(config?.directory ?? DEFAULT_CONTEXT_DIRECTORY).trim() || DEFAULT_CONTEXT_DIRECTORY;
  return join5(resolve4(workspaceRoot), directory.split("/").join(sepName()), name2);
}
function contextManifestPath(contextDirectory) {
  return join5(contextDirectory, ".dsh", "checkout.json");
}
function contextName(sessionId, prefix = "dsh") {
  return generatedWorktreeName(sessionId, prefix);
}
async function ensureContext(options) {
  const workspaceRoot = await realpath2(resolve4(options.workspaceRoot)).catch(() => resolve4(options.workspaceRoot));
  const directory = contextPath(workspaceRoot, options.name, { directory: options.directory });
  if (!isInside(workspaceRoot, directory) || resolve4(directory) === resolve4(workspaceRoot)) {
    throw new CommandError("context/invalid-path", "The context directory must sit inside the workspace");
  }
  const existing = await readContext2(directory).catch(() => void 0);
  if (existing !== void 0) return existing;
  await mkdir3(join5(directory, ".dsh"), { recursive: true });
  const record4 = {
    kind: "context",
    sessionId: options.sessionId,
    workspaceRoot,
    path: resolve4(directory),
    name: options.name,
    createdAt: options.now ?? Date.now(),
    repos: {}
  };
  await writeContext(record4);
  return record4;
}
async function readContext2(contextDirectory) {
  let text3;
  try {
    text3 = await readFile3(contextManifestPath(contextDirectory), "utf8");
  } catch {
    return void 0;
  }
  let parsed;
  try {
    parsed = JSON.parse(text3);
  } catch {
    return void 0;
  }
  if (parsed === null || typeof parsed !== "object") return void 0;
  const raw = parsed;
  if (typeof raw.path !== "string" || typeof raw.workspaceRoot !== "string") return void 0;
  const repos = {};
  for (const [id, value] of Object.entries(raw.repos ?? {})) {
    if (value === null || typeof value !== "object") continue;
    const entry = value;
    if (typeof entry.path !== "string" || typeof entry.repositoryRoot !== "string") continue;
    repos[id] = {
      id,
      path: entry.path,
      repositoryRoot: entry.repositoryRoot,
      branch: String(entry.branch ?? ""),
      base: String(entry.base ?? ""),
      source: entry.source === "remote" ? "remote" : "local",
      remote: typeof entry.remote === "string" ? entry.remote : null,
      start: String(entry.start ?? ""),
      materializedAt: Number(entry.materializedAt) || 0,
      warning: entry.warning ?? null
    };
  }
  return {
    kind: "context",
    sessionId: String(raw.sessionId ?? ""),
    workspaceRoot: raw.workspaceRoot,
    path: raw.path,
    name: String(raw.name ?? ""),
    createdAt: Number(raw.createdAt) || 0,
    repos
  };
}
async function writeContext(record4) {
  const path = contextManifestPath(record4.path);
  await mkdir3(dirname3(path), { recursive: true });
  await writeFile3(path, `${JSON.stringify(record4, null, 2)}
`, "utf8");
}
var INSTRUCTION_FILE_NAMES = ["AGENTS.md", "CLAUDE.md"];
function renderContextInstructions(workspaceRoot, repos, instructionFiles = /* @__PURE__ */ new Set()) {
  const lines = [
    "<!-- Generated by DeepSeek Harness for this chat. Safe to edit: this file is never overwritten. -->",
    "",
    "# Chat workspace",
    "",
    "This directory is this chat's working folder, not a Git repository.",
    "Repositories appear here only when this chat changes them; the main checkouts below live elsewhere in the workspace.",
    "",
    `- Workspace root: \`${workspaceRoot}\``,
    ""
  ];
  if (repos.length === 0) {
    lines.push("No repositories were discovered in this workspace.", "");
    return lines.join("\n");
  }
  lines.push("## Repositories", "");
  for (const repo of repos) {
    lines.push(`### \`${repo.id}\``, "");
    lines.push(`- Main checkout: \`${repo.root}\``);
    if (repo.role.trim() !== "" && repo.role !== repo.name) lines.push(`- Role: ${repo.role}`);
    const files = INSTRUCTION_FILE_NAMES.map((name2) => join5(repo.root, name2)).filter((path) => instructionFiles.has(path));
    if (files.length > 0) {
      lines.push("- Instruction files (read these before working in this repository):");
      for (const file of files) lines.push(`  - \`${file}\``);
    }
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}
`;
}
async function writeContextInstructions(context, repos) {
  const target = join5(context.path, "AGENTS.md");
  if (await stat3(target).catch(() => void 0) !== void 0) return;
  const instructionFiles = /* @__PURE__ */ new Set();
  await Promise.all(
    repos.flatMap((repo) => INSTRUCTION_FILE_NAMES.map(async (name2) => {
      const path = join5(repo.root, name2);
      const info = await stat3(path).catch(() => void 0);
      if (info?.isFile() === true) instructionFiles.add(path);
    }))
  );
  await mkdir3(context.path, { recursive: true });
  try {
    await writeFile3(target, renderContextInstructions(context.workspaceRoot, repos, instructionFiles), {
      encoding: "utf8",
      flag: "wx"
    });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
}
async function materializeRepo(options) {
  const { runner, context, repo, set, config, timeoutMs, signal } = options;
  const existing = context.repos[repo.id];
  if (existing !== void 0) {
    const info = await stat3(existing.path).catch(() => void 0);
    if (info?.isDirectory() === true) return { checkout: existing, created: false, warning: existing.warning ?? null };
    delete context.repos[repo.id];
    await runner.run("git", ["worktree", "prune"], { cwd: repo.root, signal }).catch(() => void 0);
    await writeContext(context).catch(() => void 0);
  }
  const remote = await preferredRemote(runner, repo, set, config, signal);
  const requestedBase = String(options.base ?? "").trim();
  const manifestBase = String(set.manifest.base?.[repo.id] ?? set.manifest.base?.[repo.name] ?? "").trim();
  const configuredBase = requestedBase || manifestBase || String(config.base ?? "").trim();
  let base = configuredBase;
  if (base.length === 0) {
    base = await resolveDefaultBase(runner, { root: repo.root, remote, signal }) ?? "";
  } else {
    const found = await runner.run("git", ["rev-parse", "--verify", "--quiet", `${base}^{commit}`], {
      cwd: repo.root,
      signal
    });
    if (found.code !== 0) {
      base = await resolveDefaultBase(runner, { root: repo.root, remote, signal }) ?? "";
    }
  }
  if (base.length === 0) {
    throw new CommandError("checkout/no-base", `Cannot determine a base branch for ${repo.name}`, { repo: repo.id });
  }
  const dirty = await mainCheckoutDirty(runner, repo.root, signal);
  const dirtyPolicy = set.manifest.checkout?.dirtyMain ?? config.dirtyMain ?? "warn";
  if (dirty && dirtyPolicy === "abort") {
    throw new CommandError(
      "checkout/dirty-main",
      `${repo.name} has uncommitted changes in its main checkout. Commit or stash them before this chat starts a checkout.`,
      { repo: repo.id, root: repo.root }
    );
  }
  const source = config.fetchOnCheckout === false || config.source === "local" || remote.length === 0 ? "local" : "remote";
  const branch = await uniqueBranchName(runner, { root: repo.root, branch: context.name, signal });
  const checkoutPath = join5(context.path, repo.relativePath);
  if (checkoutPath !== context.path && !isInside(context.path, checkoutPath)) {
    throw new CommandError("checkout/invalid-path", `Checkout path for ${repo.name} escapes the context directory`);
  }
  let created;
  let fetchFailed = false;
  try {
    created = await createWorktree(runner, {
      repoRoot: repo.root,
      name: branch,
      base,
      source,
      remote: source === "remote" ? remote : "",
      path: checkoutPath,
      timeoutMs,
      signal
    });
  } catch (error) {
    if (source !== "remote") throw error;
    fetchFailed = true;
    created = await createWorktree(runner, {
      repoRoot: repo.root,
      name: branch,
      base,
      source: "local",
      path: checkoutPath,
      timeoutMs,
      signal
    });
  }
  const warnings = [];
  if (dirty) warnings.push(`The main checkout of ${repo.name} has uncommitted changes that this checkout does not include.`);
  if (fetchFailed && source === "remote") warnings.push(`Could not fetch ${remote}/${base}; started from the local branch instead.`);
  const warning = warnings.length === 0 ? null : warnings.join(" ");
  const checkout = {
    id: repo.id,
    path: created.path,
    repositoryRoot: repo.root,
    branch: created.branch,
    base,
    source,
    remote: source === "remote" ? remote : null,
    start: created.start,
    materializedAt: options.now ?? Date.now(),
    warning
  };
  context.repos[repo.id] = checkout;
  try {
    await writeContext(context);
  } catch (error) {
    await removeWorktree(runner, {
      repoRoot: repo.root,
      path: checkout.path,
      branch: created.branch,
      deleteBranch: true,
      timeoutMs,
      signal
    }).catch(() => void 0);
    await removeCheckoutDir(checkout.path);
    delete context.repos[repo.id];
    throw error;
  }
  return { checkout, created: true, warning };
}
async function removeRepoCheckout(options) {
  const checkout = options.context.repos[options.repoId];
  if (checkout === void 0) return { removed: false, branchDeleted: false };
  const result = await removeWorktree(options.runner, {
    repoRoot: checkout.repositoryRoot,
    path: checkout.path,
    branch: checkout.branch,
    deleteBranch: options.deleteBranch === true,
    force: options.force === true,
    timeoutMs: options.timeoutMs,
    signal: options.signal
  });
  delete options.context.repos[options.repoId];
  await writeContext(options.context);
  return { removed: result.removed, branchDeleted: result.branchDeleted };
}
async function removeCheckoutDir(path) {
  await rm(path, { recursive: true, force: true }).catch(() => void 0);
}
async function preferredRemote(runner, repo, set, config, signal) {
  const names = await remoteNames(runner, { root: repo.root, signal });
  const candidates = [
    set.manifest.remote?.[repo.id] ?? set.manifest.remote?.[repo.name],
    config.remote,
    "origin"
  ];
  for (const candidate of candidates) {
    const name2 = String(candidate ?? "").trim();
    if (name2.length > 0 && names.includes(name2)) return name2;
  }
  return names[0] ?? "";
}
async function mainCheckoutDirty(runner, root, signal) {
  const result = await runner.run("git", ["status", "--porcelain", "--untracked-files=normal"], {
    cwd: root,
    signal,
    maxBytes: 2 * 1024 * 1024
  }).catch(() => void 0);
  if (result === void 0 || result.code !== 0) return false;
  return String(result.stdout ?? "").trim().length > 0;
}
function sepName() {
  return process.platform === "win32" ? "\\" : "/";
}

// src/lib/session-checkout.ts
function sessionCheckouts(record4) {
  if (record4 === null || record4 === void 0 || typeof record4 !== "object") return [];
  if (record4.kind === "context") {
    const checkouts = [];
    for (const [repoId, raw] of Object.entries(record4.repos ?? {})) {
      const checkout = raw;
      if (checkout === null || checkout === void 0 || typeof checkout !== "object") continue;
      const path2 = String(checkout.path ?? "");
      if (path2.length === 0) continue;
      checkouts.push({
        repoId,
        repositoryRoot: String(checkout.repositoryRoot ?? ""),
        path: path2,
        branch: String(checkout.branch ?? ""),
        ...typeof checkout.start === "string" && checkout.start.length > 0 ? { start: checkout.start } : {}
      });
    }
    return checkouts;
  }
  const path = String(record4.path ?? "");
  if (path.length === 0) return [];
  return [{
    repoId: "",
    repositoryRoot: String(record4.repositoryRoot ?? ""),
    path,
    branch: String(record4.branch ?? ""),
    ...typeof record4.start === "string" && record4.start.length > 0 ? { start: record4.start } : {}
  }];
}
async function removeSessionCheckouts(runner, { checkouts, timeoutMs, force = false, protectCommits = true, deleteBranch = true, signal }) {
  const results = [];
  for (const checkout of checkouts) {
    if (checkout.repositoryRoot.length === 0) {
      results.push({
        ...checkout,
        removed: false,
        branchDeleted: false,
        reason: "the record names no repository to remove the checkout from"
      });
      continue;
    }
    const ahead = protectCommits && deleteBranch ? await commitsAhead(runner, checkout, timeoutMs, signal) : 0;
    if (ahead > 0) {
      results.push({
        ...checkout,
        removed: false,
        branchDeleted: false,
        reason: `the branch still has ${ahead} commit${ahead === 1 ? "" : "s"} its base never received`
      });
      continue;
    }
    try {
      const removal = await removeWorktree(runner, {
        repoRoot: checkout.repositoryRoot,
        path: checkout.path,
        branch: checkout.branch,
        deleteBranch,
        force,
        timeoutMs,
        signal
      });
      const named = checkout.branch.length > 0;
      const branchDeleted = deleteBranch && (removal.branchDeleted || named && !await branchExists(runner, checkout, timeoutMs, signal));
      results.push({
        ...checkout,
        removed: removal.removed,
        branchDeleted,
        // A record that names no branch kept nothing: there was nothing to delete.
        ...deleteBranch && named && !branchDeleted ? { reason: "Git refused to delete the branch" } : {}
      });
    } catch (error) {
      const failure5 = error instanceof Error ? error : new Error(String(error));
      const dirty = error instanceof CommandError && error.code === "worktree/dirty";
      results.push({
        ...checkout,
        removed: false,
        branchDeleted: false,
        reason: dirty ? "the checkout still holds uncommitted work" : "the checkout could not be removed",
        error: failure5.message
      });
    }
  }
  return results;
}
async function removeChatCheckouts(runner, { store, sessionId, timeoutMs, force = false, protectCommits = true, deleteBranch = true, signal }) {
  await store.load?.();
  const state = store.state;
  const record4 = state.worktrees?.[sessionId];
  if (record4 === void 0) return { removed: 0, deleted: [], kept: [] };
  const checkouts = sessionCheckouts(record4);
  if (checkouts.length === 0) return { removed: 0, deleted: [], kept: [] };
  const removals = await removeSessionCheckouts(runner, {
    checkouts,
    timeoutMs,
    force,
    protectCommits,
    deleteBranch,
    signal
  });
  const pruned = pruneSessionCheckouts(record4, removals);
  if (pruned !== record4) {
    await store.update((current) => {
      const target = current;
      target.worktrees ??= {};
      if (pruned === void 0) delete target.worktrees[sessionId];
      else target.worktrees[sessionId] = pruned;
    });
    if (pruned !== void 0) await syncContextManifest(pruned);
  }
  return {
    removed: removals.filter((removal) => removal.removed).length,
    deleted: removals.filter((removal) => removal.branchDeleted).map((removal) => removal.branch),
    kept: removals.filter((removal) => removal.reason !== void 0).map((removal) => ({
      ...removal.branch.length > 0 ? { branch: removal.branch } : {},
      reason: removal.error === void 0 ? String(removal.reason) : `${String(removal.reason)}: ${removal.error}`
    }))
  };
}
async function commitsAhead(runner, checkout, timeoutMs, signal) {
  const start = String(checkout.start ?? "").trim();
  const branch = checkout.branch.trim();
  if (start.length === 0 || branch.length === 0) return 0;
  const result = await runner.run("git", ["rev-list", "--count", `${start}..refs/heads/${branch}`], {
    cwd: checkout.repositoryRoot,
    timeoutMs,
    signal
  }).catch(() => void 0);
  if (result === void 0 || result.code !== 0) return 0;
  return Number.parseInt(String(result.stdout ?? "").trim(), 10) || 0;
}
async function branchExists(runner, checkout, timeoutMs, signal) {
  if (checkout.branch.length === 0) return false;
  const result = await runner.run("git", ["rev-parse", "--verify", "--quiet", `refs/heads/${checkout.branch}`], {
    cwd: checkout.repositoryRoot,
    timeoutMs,
    signal
  }).catch(() => void 0);
  return result !== void 0 && result.code === 0;
}
function pruneSessionCheckouts(record4, removals) {
  const removed = new Set(removals.filter((removal) => removal.removed).map((removal) => removal.repoId));
  if (record4.kind !== "context") return removed.has("") ? void 0 : record4;
  const repos = { ...record4.repos ?? {} };
  let changed = false;
  for (const repoId of removed) {
    if (repoId.length === 0 || repos[repoId] === void 0) continue;
    delete repos[repoId];
    changed = true;
  }
  return changed ? { ...record4, repos } : record4;
}
async function syncContextManifest(record4) {
  if (record4.kind !== "context" || typeof record4.path !== "string" || record4.path.length === 0) return;
  const info = await stat4(record4.path).catch(() => void 0);
  if (info?.isDirectory() !== true) return;
  const context = {
    kind: "context",
    sessionId: String(record4.sessionId ?? ""),
    workspaceRoot: String(record4.workspaceRoot ?? record4.repositoryRoot ?? ""),
    path: record4.path,
    name: String(record4.name ?? ""),
    createdAt: Number(record4.createdAt) || 0,
    repos: record4.repos ?? {}
  };
  await writeContext(context).catch(() => void 0);
}

// src/lib/host-http.ts
async function readJsonPayload(request) {
  let text3;
  try {
    text3 = await request.text();
  } catch {
    return void 0;
  }
  if (text3.trim().length === 0) return {};
  try {
    const parsed = JSON.parse(text3);
    return parsed !== null && typeof parsed === "object" ? parsed : void 0;
  } catch {
    return void 0;
  }
}
function jsonResponse(body) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

// src/lib/remote-protocol.ts
var PROTOCOL_VERSION = 1;
var DEFAULT_LIMITS = Object.freeze({
  maxFrameBytes: 262144,
  maxStreams: 8,
  maxInflight: 32,
  heartbeatMs: 25e3,
  requestTimeoutMs: 6e4,
  approvalTimeoutMs: 3e5,
  questionTimeoutMs: 3e5
});
var APPROVAL_OUTCOMES = Object.freeze([
  "allowed-once",
  "rejected",
  "cancelled",
  "unavailable"
]);
var END_REASONS = Object.freeze([
  "complete",
  "cancelled",
  "overflow",
  "error",
  "revoked",
  "shutdown"
]);
var FRAME_TYPES = Object.freeze([
  "hello",
  "hello.ok",
  "req",
  "res",
  "open",
  "item",
  "end",
  "cancel",
  "ping",
  "pong",
  "error"
]);
var CLIENT_OPS = Object.freeze([
  "session.list",
  "session.state",
  "session.create",
  "session.rename",
  "session.prompt",
  "session.cancel",
  "session.events",
  "session.modelCatalog",
  "session.selectModel"
]);
var STREAM_OPS = Object.freeze(["session.follow", "session.control"]);
var DEVICE_OPS = Object.freeze(["approval.ask", "question.ask", "relay.ping"]);
var ERROR_CATALOG = Object.freeze({
  "bad-frame": false,
  "bad-request": false,
  unsupported: false,
  internal: true,
  "auth/invalid-token": false,
  "auth/expired": true,
  "auth/replay": false,
  "device/pending": true,
  "device/revoked": false,
  "session/not-found": false,
  "stream/limit": false,
  "stream/overflow": false,
  "approval/expired": false,
  "rate/limited": true,
  "transport/not-ready": true,
  "transport/timeout": true,
  "transport/closed": true,
  "transport/cancelled": false,
  relay: false
});
var ProtocolError = class extends Error {
  code;
  retryable;
  /**
   * @param code one of `ERROR_CATALOG`
   * @param message human-readable, already safe to log
   */
  constructor(code, message3, options = {}) {
    super(message3, options.cause === void 0 ? void 0 : { cause: options.cause });
    this.name = "ProtocolError";
    this.code = code;
    this.retryable = options.retryable ?? ERROR_CATALOG[code] ?? false;
  }
};
function toWireError(error) {
  if (error instanceof ProtocolError) {
    return { code: error.code, message: error.message, retryable: error.retryable };
  }
  return {
    code: "internal",
    message: error instanceof Error ? error.message : String(error),
    retryable: true
  };
}
var OPS_PATTERN = /^[a-z][a-z0-9]*\.[a-zA-Z][a-zA-Z0-9]*$/;
function badFrame(message3) {
  return new ProtocolError("bad-frame", message3);
}
function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isFrameType(value) {
  return typeof value === "string" && FRAME_TYPES.includes(value);
}
function requireObject(frame, field2, { optional = false } = {}) {
  const value = frame[field2];
  if (value === void 0 && optional) return;
  if (!isObject(value)) throw badFrame(`"${field2}" must be an object`);
}
function requireString(frame, field2, { min = 1, max = 4096, optional = false } = {}) {
  const value = frame[field2];
  if (value === void 0 && optional) return;
  if (typeof value !== "string") throw badFrame(`"${field2}" must be a string`);
  if (value.length < min || value.length > max) throw badFrame(`"${field2}" has an invalid length`);
}
function requireInteger(frame, field2, { min = 0, optional = false } = {}) {
  const value = frame[field2];
  if (value === void 0 && optional) return;
  if (typeof value !== "number" || !Number.isFinite(value) || value < min) {
    throw badFrame(`"${field2}" must be a number >= ${min}`);
  }
}
function requireBoolean(frame, field2) {
  if (typeof frame[field2] !== "boolean") throw badFrame(`"${field2}" must be a boolean`);
}
function requireId(frame) {
  requireString(frame, "id", { min: 1, max: 128 });
}
function requireOp(frame) {
  requireString(frame, "op", { min: 3, max: 64 });
  const op = frame.op;
  if (typeof op !== "string" || !OPS_PATTERN.test(op)) throw badFrame('"op" must look like "<namespace>.<verb>"');
}
function validateFrame(value) {
  if (!isObject(value)) throw badFrame("a frame must be a JSON object");
  if (!isFrameType(value.t)) {
    throw badFrame("unknown frame type");
  }
  const frame = value;
  switch (frame.t) {
    case "hello": {
      if (frame.v !== PROTOCOL_VERSION) throw badFrame("unsupported protocol version");
      requireString(frame, "deviceId", { min: 1, max: 128 });
      requireInteger(frame, "ts");
      requireString(frame, "nonce", { min: 8, max: 128 });
      requireString(frame, "sig", { min: 40, max: 256 });
      return frame;
    }
    case "hello.ok": {
      if (frame.v !== PROTOCOL_VERSION) throw badFrame("unsupported protocol version");
      requireInteger(frame, "serverTime");
      requireObject(frame, "limits", { optional: true });
      return frame;
    }
    case "req":
    case "open": {
      requireId(frame);
      requireOp(frame);
      requireObject(frame, "args", { optional: true });
      return frame;
    }
    case "res": {
      requireId(frame);
      requireBoolean(frame, "ok");
      if (frame.ok === true) {
        if (!Object.prototype.hasOwnProperty.call(frame, "value")) {
          throw badFrame('a successful response must carry "value"');
        }
        return frame;
      }
      const error = frame.error;
      if (!isObject(error)) throw badFrame('a failed response must carry "error"');
      requireString(error, "code", { min: 1, max: 64 });
      requireString(error, "message", { min: 0, max: 8192 });
      if (error.retryable !== void 0 && typeof error.retryable !== "boolean") {
        throw badFrame('"error.retryable" must be a boolean');
      }
      return frame;
    }
    case "item": {
      requireId(frame);
      if (!Object.prototype.hasOwnProperty.call(frame, "item")) throw badFrame('"item" is required');
      requireInteger(frame, "seq", { optional: true });
      return frame;
    }
    case "end": {
      requireId(frame);
      if (frame.reason !== void 0 && !END_REASONS.includes(frame.reason)) {
        throw badFrame('"reason" is not a known end reason');
      }
      return frame;
    }
    case "cancel": {
      requireId(frame);
      return frame;
    }
    case "ping":
    case "pong": {
      requireString(frame, "nonce", { min: 0, max: 128, optional: true });
      return frame;
    }
    case "error": {
      requireString(frame, "code", { min: 1, max: 64 });
      requireString(frame, "message", { min: 0, max: 8192 });
      if (frame.retryable !== void 0 && typeof frame.retryable !== "boolean") {
        throw badFrame('"retryable" must be a boolean');
      }
      return frame;
    }
    /* v8 ignore next -- FRAME_TYPES is closed and checked above. */
    default:
      throw badFrame("unknown frame type");
  }
}
function decodeFrame(text3, options = {}) {
  if (typeof text3 !== "string") throw badFrame("a wire frame must be text");
  const maxFrameBytes = options.maxFrameBytes ?? DEFAULT_LIMITS.maxFrameBytes;
  const bytes = Buffer.byteLength(text3, "utf8");
  if (bytes > maxFrameBytes) {
    throw new ProtocolError("stream/overflow", `frame is ${bytes} bytes, limit is ${maxFrameBytes}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(text3);
  } catch (error) {
    throw new ProtocolError("bad-frame", "frame is not valid JSON", { cause: error });
  }
  return validateFrame(parsed);
}
function encodeFrame(frame, options = {}) {
  validateFrame(frame);
  const text3 = JSON.stringify(frame);
  const maxFrameBytes = options.maxFrameBytes ?? DEFAULT_LIMITS.maxFrameBytes;
  const bytes = Buffer.byteLength(text3, "utf8");
  if (bytes > maxFrameBytes) {
    throw new ProtocolError("stream/overflow", `frame is ${bytes} bytes, limit is ${maxFrameBytes}`);
  }
  return text3;
}
function helloFrame({ deviceId, ts, nonce, sig }) {
  return { t: "hello", v: PROTOCOL_VERSION, deviceId, ts, nonce, sig };
}
function requestFrame(id, op, args = {}) {
  return { t: "req", id, op, args };
}
function responseFrame(id, value) {
  return { t: "res", id, ok: true, value: value ?? null };
}
function errorResponseFrame(id, code, message3, options = {}) {
  return {
    t: "res",
    id,
    ok: false,
    error: {
      code,
      message: message3,
      ...options.retryable === void 0 ? {} : { retryable: options.retryable }
    }
  };
}
function itemFrame(id, item, seq) {
  return { t: "item", id, item, ...seq === void 0 ? {} : { seq } };
}
function endFrame(id, reason = "complete") {
  return { t: "end", id, reason };
}
function pingFrame(nonce) {
  return { t: "ping", ...nonce === void 0 ? {} : { nonce } };
}
function pongFrame(nonce) {
  return { t: "pong", ...nonce === void 0 ? {} : { nonce } };
}

// src/features/auto-archive-routes.ts
var AUTO_ARCHIVE_PATH_PREFIX = "/api/personal-hub-auto-archive";
var AUTO_ARCHIVE_ENDPOINTS = ["state", "settingsSet", "runNow"];
var ROW_PACKAGE = "@onetwoten/doct-dsh-plugin";
var LIMITS = Object.freeze({
  inactiveDays: { min: 0, max: 3650 },
  checkMs: { min: 6e4, max: 864e5 },
  maxPerPass: { min: 0, max: 500 }
});
function mountAutoArchiveRoutes(ctx, deps) {
  const connection = ctx.get("connection");
  if (connection?.fetch !== void 0 && typeof connection.fetch.register === "function") {
    return registerRoutes(ctx, connection.fetch.register.bind(connection.fetch), deps);
  }
  if (typeof ctx.inject !== "function") {
    deps.logger.info("auto-archive: the connection service is absent, so the settings card has no Host side");
    return () => {
    };
  }
  let routeDisposer;
  let fiber;
  try {
    fiber = ctx.inject(["connection"], (scoped) => {
      const scopedConnection = scoped.get("connection");
      if (scopedConnection?.fetch === void 0 || typeof scopedConnection.fetch.register !== "function") {
        deps.logger.warn("auto-archive: the connection service exposes no Fetch routes; the card has no Host side");
        return;
      }
      routeDisposer = registerRoutes(ctx, scopedConnection.fetch.register.bind(scopedConnection.fetch), deps);
    });
  } catch (error) {
    deps.logger.warn("auto-archive: cannot wait for the connection service: %s", messageOf2(error));
    return () => {
    };
  }
  return () => {
    try {
      routeDisposer?.();
    } catch (error) {
      deps.logger.warn("auto-archive: route disposal failed: %s", messageOf2(error));
    }
    routeDisposer = void 0;
    try {
      fiber?.dispose?.();
    } catch {
    }
  };
}
function registerRoutes(ctx, register, deps) {
  const disposers = [];
  for (const endpoint of AUTO_ARCHIVE_ENDPOINTS) {
    const route = {
      path: `${AUTO_ARCHIVE_PATH_PREFIX}/${endpoint}`,
      methods: ["POST"],
      requestBody: "buffered",
      fetch: async (request) => {
        const payload = await readJsonPayload(request);
        if (payload === void 0) {
          return jsonResponse(failure("input/invalid", "The request body is not valid JSON"));
        }
        return jsonResponse(await dispatch(ctx, deps, endpoint, payload));
      }
    };
    try {
      disposers.push(register(route));
    } catch (error) {
      deps.logger.error("auto-archive: cannot register %s: %s", route.path, messageOf2(error));
    }
  }
  if (disposers.length === 0) {
    deps.logger.error("auto-archive: no card route could be registered");
  } else {
    deps.logger.info("auto-archive: %d routes are open under %s for this browser", disposers.length, AUTO_ARCHIVE_PATH_PREFIX);
  }
  return () => {
    for (const dispose of disposers) {
      try {
        dispose();
      } catch (error) {
        deps.logger.warn("auto-archive: route dispose failed: %s", messageOf2(error));
      }
    }
  };
}
async function dispatch(ctx, deps, endpoint, payload) {
  try {
    switch (endpoint) {
      case "state":
        return { ok: true, value: cardState(ctx, deps) };
      case "settingsSet":
        return { ok: true, value: await settingsSet(ctx, deps, payload) };
      case "runNow":
        return { ok: true, value: await runNow(deps) };
      default:
        return failure("input/unknown-endpoint", `Unknown automatic-archive route "${String(endpoint)}"`);
    }
  } catch (error) {
    deps.logger.warn("auto-archive: %s failed: %s", endpoint, messageOf2(error));
    return failureOf(error);
  }
}
function cardState(ctx, deps) {
  return {
    writable: editorOf(ctx) !== void 0,
    settings: deps.settings(),
    last: deps.last()
  };
}
async function runNow(deps) {
  if (deps.settings().enabled !== true) {
    return { ran: false, reason: "disabled", last: deps.last() };
  }
  const last = await deps.run();
  return { ran: true, last: last ?? deps.last() };
}
async function settingsSet(ctx, deps, payload) {
  const editor = editorOf(ctx);
  if (editor === void 0) {
    throw new ProtocolError("config/unavailable", "This build cannot edit configuration from the UI");
  }
  const current = deps.settings();
  const next = mergeSettings(current, payload);
  if (sameSettings(current, next)) return { settings: current };
  const entry = editor.entries().find((row) => row?.options?.name === ROW_PACKAGE);
  if (entry === void 0) {
    throw new ProtocolError("config/unknown-entry", "The plugin row is missing from this profile configuration");
  }
  await editor.edit(entry, (raw) => writeRow(raw, next));
  deps.applySettings(next);
  return { settings: next };
}
function editorOf(ctx) {
  const service = ctx.get("configEditor");
  return service !== void 0 && typeof service.edit === "function" && typeof service.entries === "function" ? service : void 0;
}
function mergeSettings(current, payload) {
  return {
    enabled: boolean(current.enabled, payload.enabled, "enabled"),
    inactiveDays: whole(payload.inactiveDays, current.inactiveDays, "inactiveDays"),
    checkMs: whole(payload.checkMs, current.checkMs, "checkMs"),
    skipActive: boolean(current.skipActive, payload.skipActive, "skipActive"),
    archiveRunning: boolean(current.archiveRunning, payload.archiveRunning, "archiveRunning"),
    archiveBlank: boolean(current.archiveBlank, payload.archiveBlank, "archiveBlank"),
    deleteBranch: boolean(current.deleteBranch, payload.deleteBranch, "deleteBranch"),
    dryRun: boolean(current.dryRun, payload.dryRun, "dryRun"),
    maxPerPass: whole(payload.maxPerPass, current.maxPerPass, "maxPerPass")
  };
}
function boolean(current, value, name2) {
  if (value === void 0) return current;
  if (typeof value !== "boolean") throw new ProtocolError("input/invalid", `${name2} must be true or false`);
  return value;
}
function whole(value, current, name2) {
  if (value === void 0) return current;
  if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value)) {
    throw new ProtocolError("input/invalid", `${name2} must be a whole number`);
  }
  const limit = LIMITS[name2];
  if (value < limit.min || value > limit.max) {
    throw new ProtocolError("input/invalid", `${name2} must be between ${limit.min} and ${limit.max}`);
  }
  return value;
}
function sameSettings(left, right) {
  return left.enabled === right.enabled && left.inactiveDays === right.inactiveDays && left.checkMs === right.checkMs && left.skipActive === right.skipActive && left.archiveRunning === right.archiveRunning && left.archiveBlank === right.archiveBlank && left.deleteBranch === right.deleteBranch && left.dryRun === right.dryRun && left.maxPerPass === right.maxPerPass;
}
function writeRow(raw, settings) {
  const row = record(raw);
  return {
    ...row,
    autoArchive: {
      ...record(row.autoArchive),
      ...settings
    }
  };
}
function record(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function failure(code, message3) {
  return { ok: false, error: { code, message: message3 } };
}
function failureOf(error) {
  if (error instanceof ProtocolError) return failure(error.code, error.message);
  return failure("system/failed", messageOf2(error));
}
function messageOf2(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/features/auto-archive.ts
var DATA_DIR_NAME = "personal-hub";
var STATE_DIR_NAME = "auto-archive";
var CHECKOUT_TIMEOUT_MS = 12e4;
function mountAutoArchive(ctx, config, deps) {
  const logger = deps.logger;
  const registry = ctx.get("workspaceRegistry");
  if (typeof registry?.archiveSession === "function") return mountWithRegistry(ctx, config, deps, registry);
  if (typeof ctx.inject !== "function") {
    logger.warn("auto-archive: this build exposes no archive set, so the feature cannot mount");
    return () => {
    };
  }
  let inner;
  let fiber;
  try {
    fiber = ctx.inject(["workspaceRegistry"], (scoped) => {
      const live = scoped.get("workspaceRegistry");
      if (typeof live?.archiveSession !== "function") {
        logger.warn("auto-archive: this build exposes no archive set, so the feature cannot mount");
        return;
      }
      inner = mountWithRegistry(scoped, config, deps, live);
    });
  } catch (error) {
    logger.warn("auto-archive: cannot wait for the workspace registry: %s", messageOf3(error));
    return () => {
    };
  }
  return () => {
    try {
      inner?.();
    } catch (error) {
      logger.warn("auto-archive: dispose failed: %s", messageOf3(error));
    }
    inner = void 0;
    try {
      fiber?.dispose?.();
    } catch {
    }
  };
}
function mountWithRegistry(ctx, config, deps, registry) {
  const logger = deps.logger;
  const controller = new AbortController();
  const sessionController = ctx.get("sessionController");
  if (typeof sessionController?.list !== "function") {
    logger.warn("auto-archive: this build lists no Sessions, so nothing can be archived");
    return () => {
    };
  }
  const runner = createCommandRunner({ ctx, logger, timeoutMs: CHECKOUT_TIMEOUT_MS });
  const settings = { ...config };
  const store = new JsonStateStore(
    join6(pluginDataDir(DATA_DIR_NAME), STATE_DIR_NAME, "state.json"),
    { version: 1, last: null }
  );
  let lastReport = null;
  void store.load().then((value) => {
    lastReport = value.last ?? null;
  }).catch((error) => {
    logger.warn("auto-archive: cannot read the last pass: %s", messageOf3(error));
  });
  function idSet(value) {
    if (value instanceof Set) return new Set([...value].map(String));
    return new Set(Array.isArray(value) ? value.map((item) => String(item)) : []);
  }
  const runtime = {
    /** Every Session the Host lists, with the archive and pin sets applied. */
    async facts() {
      let archived;
      let pinned;
      try {
        archived = idSet(registry.archivedSessionIds);
        pinned = idSet(registry.pinnedSessionIds);
      } catch (error) {
        logger.warn("auto-archive: cannot read the archive or pin set: %s", messageOf3(error));
        archived = /* @__PURE__ */ new Set();
        pinned = /* @__PURE__ */ new Set();
      }
      const value = await sessionController.list({}, controller.signal);
      const rows = Array.isArray(value?.items) ? value.items : [];
      const facts = [];
      for (const summary of rows) {
        const sessionId = String(summary?.sessionId ?? "");
        if (sessionId.length === 0) continue;
        const title = projectedTitle(summary);
        facts.push({
          sessionId,
          updatedAt: Number(summary?.updatedAt) || 0,
          active: summary?.agentAvailable === true,
          running: summary?.running === true,
          blank: summary?.blank === true,
          subagent: summary?.origin === "subagent",
          archived: archived.has(sessionId),
          pinned: pinned.has(sessionId),
          ...title.length > 0 ? { title } : {}
        });
      }
      return facts;
    },
    /** Archive one Session, classifying the registry's activity refusal. */
    async archive(sessionId, options) {
      const release = markPluginArchive(sessionId);
      try {
        await registry.archiveSession(sessionId, options.stopActivity ? { stopActivity: true } : {});
        return { archived: true };
      } catch (error) {
        if (errorName(error) === "WorkspaceActiveSessionError") return { archived: false, active: true };
        throw error;
      } finally {
        release();
      }
    },
    /**
     * Remove the checkout an archived chat owned and delete its local branch.
     *
     * The record is read from the Git feature's own store, so the panel and
     * this pass always agree on which checkout a chat owns. A chat with no
     * record (or no checkout) has nothing to remove and is not an error.
     *
     * @param sessionId the chat this pass just archived.
     */
    async removeBranch(sessionId) {
      return await removeChatCheckouts(runner, {
        store: gitStateStore(),
        sessionId,
        timeoutMs: CHECKOUT_TIMEOUT_MS,
        force: true
      });
    }
  };
  const archiver = createAutoArchiver({
    settings,
    logger,
    store,
    runtime,
    now: () => Date.now()
  });
  function view() {
    return {
      enabled: settings.enabled,
      inactiveDays: settings.inactiveDays,
      checkMs: settings.checkMs,
      skipActive: settings.skipActive,
      archiveRunning: settings.archiveRunning,
      archiveBlank: settings.archiveBlank,
      deleteBranch: settings.deleteBranch,
      dryRun: settings.dryRun,
      maxPerPass: settings.maxPerPass
    };
  }
  const routes = mountAutoArchiveRoutes(ctx, {
    logger,
    settings: view,
    last: () => archiver.last() ?? lastReport,
    run: async () => {
      const report = await archiver.runOnce();
      if (report !== null) lastReport = report;
      return report;
    },
    applySettings: (next) => {
      Object.assign(settings, next);
    }
  });
  archiver.start();
  logger.info("auto-archive: mounted; routes under %s", AUTO_ARCHIVE_PATH_PREFIX);
  return () => {
    archiver.stop();
    controller.abort();
    routes();
  };
}
function projectedTitle(summary) {
  const value = summary?.projections?.values?.title;
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}
function errorName(error) {
  return error instanceof Error ? error.name : "";
}
function messageOf3(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/features/git.ts
import { randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import { realpath as realpath4, rm as rm2, stat as stat7 } from "node:fs/promises";
import { isAbsolute as isAbsolute4, join as join8, relative as relative4, resolve as resolve8 } from "node:path";

// src/lib/forge-limits.ts
import { createHash } from "node:crypto";
var FALLBACK_COOLDOWN_MS = 3e4;
var MAX_FALLBACK_COOLDOWN_MS = 15 * 6e4;
var RESERVE_RATIO = 0.1;
var RateLimitPaused = class extends Error {
  retryAt;
  constructor(retryAt) {
    super("The code host is temporarily rate limited");
    this.name = "RateLimitPaused";
    this.retryAt = retryAt;
  }
};
function headerOf(headers, name2) {
  if (headers === null || headers === void 0 || typeof headers.get !== "function") return null;
  const value = headers.get(name2);
  return typeof value === "string" ? value : null;
}
function retryAtFromHeader(value, now) {
  if (value === null || value === void 0) return void 0;
  const normalized = value.trim();
  if (normalized.length === 0) return void 0;
  if (/^\d+$/u.test(normalized)) {
    const retryAt2 = now + Number(normalized) * 1e3;
    return Number.isSafeInteger(retryAt2) ? retryAt2 : void 0;
  }
  const retryAt = Date.parse(normalized);
  return Number.isFinite(retryAt) && retryAt > now ? retryAt : void 0;
}
function isGitHubRateLimited(input) {
  const { status } = input;
  const remaining = String(input.remaining ?? "").trim();
  if (status === 429) return true;
  if (status !== 403) return false;
  return remaining === "0" || /rate limit|abuse detection mechanism/i.test(String(input.body ?? ""));
}
function githubRetryAt(headers, now) {
  const fromRetryAfter = retryAtFromHeader(headerOf(headers, "retry-after"), now);
  if (fromRetryAfter !== void 0) return fromRetryAfter;
  const raw = headerOf(headers, "x-ratelimit-reset");
  if (raw === null || raw.trim().length === 0) return void 0;
  const seconds = Number(raw);
  const retryAt = seconds * 1e3;
  return Number.isFinite(retryAt) && retryAt > now ? retryAt : void 0;
}
function credentialFingerprint(value) {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}
function fallbackCooldownMs(attempt) {
  return Math.min(FALLBACK_COOLDOWN_MS * 2 ** Math.max(0, attempt - 1), MAX_FALLBACK_COOLDOWN_MS);
}
var RateLimitGate = class {
  entries = /* @__PURE__ */ new Map();
  /**
   * Reserve a lease for one request.
   * @param key provider, host, and credential scope.
   * @param options interactive requests may pass an active pause.
   * @param now current epoch milliseconds.
   * @throws RateLimitPaused when a background request is not allowed through yet.
   */
  check(key, options = {}, now = Date.now()) {
    const entry = this.entries.get(key);
    if (entry !== void 0 && entry.retryAt > now && options.allowPaused !== true) {
      throw new RateLimitPaused(entry.retryAt);
    }
    return entry?.generation ?? 0;
  }
  /**
   * Record one rate-limit refusal and return the pause end that now applies.
   * @param key provider, host, and credential scope.
   * @param lease value returned by {@link check}.
   * @param retryAt retry time named by the host, when it named one.
   * @param now current epoch milliseconds.
   */
  recordRateLimit(key, lease, retryAt, now = Date.now()) {
    const previous = this.entries.get(key);
    if (previous !== void 0 && previous.generation > lease) {
      if (previous.retryAt <= now && (retryAt === void 0 || retryAt <= now)) return previous.retryAt;
      const extended = retryAt !== void 0 && retryAt > previous.retryAt ? retryAt : previous.retryAt;
      if (extended === previous.retryAt) return previous.retryAt;
      this.entries.set(key, { ...previous, retryAt: extended });
      return extended;
    }
    const attempt = (previous?.attempt ?? 0) + 1;
    const proposed = retryAt !== void 0 && retryAt > now ? retryAt : now + fallbackCooldownMs(attempt);
    const effective = previous !== void 0 && previous.retryAt > now ? Math.max(previous.retryAt, proposed) : proposed;
    this.entries.set(key, {
      attempt,
      generation: Math.max(previous?.generation ?? 0, lease) + 1,
      retryAt: effective
    });
    return effective;
  }
  /**
   * Record one successful request. Only the generation that owns the entry may
   * reset the fallback attempts, and never while a pause is still active.
   * @param key provider, host, and credential scope.
   * @param lease value returned by {@link check}.
   * @param now current epoch milliseconds.
   */
  recordSuccess(key, lease, now = Date.now()) {
    const previous = this.entries.get(key);
    if (previous === void 0 || previous.generation !== lease || previous.retryAt > now) return;
    this.entries.set(key, { attempt: 0, generation: previous.generation, retryAt: 0 });
  }
};
var GitHubQuota = class {
  snapshots = /* @__PURE__ */ new Map();
  /**
   * Remember the quota headers of one answer.
   * @param scope host and credential key.
   * @param headers response headers.
   */
  observe(scope, headers) {
    const resource = (headerOf(headers, "x-ratelimit-resource") ?? "").trim();
    const limit = Number(headerOf(headers, "x-ratelimit-limit"));
    const remaining = Number(headerOf(headers, "x-ratelimit-remaining"));
    const reset = Number(headerOf(headers, "x-ratelimit-reset"));
    if (resource.length === 0 || !Number.isFinite(limit) || limit <= 0 || !Number.isFinite(remaining) || remaining < 0 || !Number.isFinite(reset) || reset <= 0) return;
    const key = `${scope}\0${resource}`;
    const snapshot = { limit, remaining, resetAtMs: reset * 1e3 };
    const previous = this.snapshots.get(key);
    if (previous !== void 0 && snapshot.resetAtMs < previous.resetAtMs) return;
    this.snapshots.set(key, snapshot);
  }
  /**
   * Refuse a request that would dip into the reserved quota.
   * @param scope host and credential key.
   * @param resource GitHub quota resource, `core` for REST.
   * @param options interactive requests may spend the reserve down to one request.
   * @param now current epoch milliseconds.
   * @throws RateLimitPaused until the reported reset.
   */
  admit(scope, resource, options = {}, now = Date.now()) {
    const snapshot = this.snapshots.get(`${scope}\0${resource}`);
    if (snapshot === void 0 || snapshot.resetAtMs <= now) return;
    const floor = options.allowReserve === true ? 1 : snapshot.limit * RESERVE_RATIO;
    if (snapshot.remaining >= floor) return;
    throw new RateLimitPaused(snapshot.resetAtMs);
  }
};

// src/lib/forge-core.ts
var CHECK_OUTCOMES = /* @__PURE__ */ new Set(["success", "failure", "pending", "cancelled", "neutral"]);
function asRecord2(value) {
  return value !== null && typeof value === "object" ? value : {};
}
function asTimestamp(value) {
  return typeof value === "string" ? value : null;
}
function checkOutcome(entry) {
  if (entry === null || typeof entry !== "object") return "pending";
  const node = entry;
  const type = String(node.__typename ?? node.type ?? "");
  if (type === "StatusContext" || node.state !== void 0 && node.conclusion === void 0 && node.status === void 0) {
    switch (String(node.state ?? "").toUpperCase()) {
      case "SUCCESS":
        return "success";
      case "FAILURE":
      case "ERROR":
        return "failure";
      case "PENDING":
      case "EXPECTED":
        return "pending";
      default:
        return "pending";
    }
  }
  const status = String(node.status ?? "").toUpperCase();
  if (status.length > 0 && status !== "COMPLETED") return "pending";
  switch (String(node.conclusion ?? "").toUpperCase()) {
    case "SUCCESS":
      return "success";
    case "NEUTRAL":
    case "SKIPPED":
      return "neutral";
    case "CANCELLED":
      return "cancelled";
    case "FAILURE":
    case "TIMED_OUT":
    case "ACTION_REQUIRED":
    case "STARTUP_FAILURE":
    case "STALE":
      return "failure";
    case "":
      return status.length === 0 ? "neutral" : "pending";
    default:
      return "failure";
  }
}
function summarizeChecks(rollup) {
  const totals = { state: "none", total: 0, success: 0, failure: 0, pending: 0, neutral: 0, cancelled: 0 };
  if (!Array.isArray(rollup)) return totals;
  for (const entry of rollup) {
    const outcome = checkOutcome(entry);
    if (!CHECK_OUTCOMES.has(outcome)) continue;
    totals.total += 1;
    totals[outcome] += 1;
  }
  if (totals.failure > 0) totals.state = "failure";
  else if (totals.pending > 0) totals.state = "pending";
  else if (totals.success > 0) totals.state = "success";
  else if (totals.cancelled > 0) totals.state = "cancelled";
  else if (totals.neutral > 0) totals.state = "neutral";
  return totals;
}
function describeChecks(rollup) {
  if (!Array.isArray(rollup)) return [];
  return rollup.map((entry) => {
    const node = entry !== null && typeof entry === "object" ? entry : {};
    const name2 = String(node.name ?? node.context ?? node.title ?? "check");
    return {
      name: name2,
      state: checkOutcome(node),
      url: typeof node.detailsUrl === "string" ? node.detailsUrl : typeof node.targetUrl === "string" ? node.targetUrl : null,
      description: typeof node.description === "string" ? node.description : typeof node.workflowName === "string" ? node.workflowName : "",
      workflow: typeof node.workflowName === "string" ? node.workflowName : null,
      startedAt: typeof node.startedAt === "string" ? node.startedAt : null,
      completedAt: typeof node.completedAt === "string" ? node.completedAt : null
    };
  });
}
function normalizeReview(value) {
  switch (String(value ?? "").toUpperCase()) {
    case "APPROVED":
      return "approved";
    case "CHANGES_REQUESTED":
      return "changes_requested";
    case "REVIEW_REQUIRED":
      return "review_required";
    default:
      return "none";
  }
}
function gitlabState(value) {
  switch (String(value ?? "").toLowerCase()) {
    case "merged":
      return "merged";
    case "closed":
      return "closed";
    case "locked":
      return "open";
    default:
      return "open";
  }
}
function gitlabCheckOutcome(status) {
  switch (String(status ?? "").toLowerCase()) {
    case "success":
      return "success";
    case "failed":
      return "failure";
    case "canceled":
    case "cancelled":
    case "cancelling":
      return "cancelled";
    case "skipped":
      return "neutral";
    case "manual":
      return "neutral";
    case "created":
    case "pending":
    case "running":
    case "preparing":
    case "waiting_for_resource":
    case "scheduled":
      return "pending";
    default:
      return "pending";
  }
}
function summarizeGitLabPipeline(pipeline) {
  const totals = { state: "none", total: 0, success: 0, failure: 0, pending: 0, neutral: 0, cancelled: 0 };
  if (pipeline === null || typeof pipeline !== "object") return totals;
  const node = pipeline;
  if (typeof node.status !== "string") return totals;
  const outcome = gitlabCheckOutcome(node.status);
  totals.total = 1;
  totals[outcome] = 1;
  totals.state = outcome;
  return totals;
}
function describeGitLabPipeline(pipeline, jobs) {
  const node = pipeline !== null && typeof pipeline === "object" ? pipeline : {};
  if (Array.isArray(jobs) && jobs.length > 0) {
    return jobs.map((job) => {
      const entry = job !== null && typeof job === "object" ? job : {};
      return {
        name: String(entry.name ?? "job"),
        state: gitlabCheckOutcome(entry.status),
        url: typeof entry.web_url === "string" ? entry.web_url : null,
        description: typeof entry.stage === "string" ? entry.stage : "",
        workflow: typeof node.name === "string" ? node.name : null,
        startedAt: typeof entry.started_at === "string" ? entry.started_at : null,
        completedAt: typeof entry.finished_at === "string" ? entry.finished_at : null
      };
    });
  }
  if (typeof node.status !== "string") return [];
  return [{
    name: typeof node.name === "string" && node.name.length > 0 ? node.name : "Pipeline",
    state: gitlabCheckOutcome(node.status),
    url: typeof node.web_url === "string" ? node.web_url : null,
    description: typeof node.ref === "string" ? node.ref : "",
    workflow: typeof node.name === "string" ? node.name : null,
    startedAt: typeof node.started_at === "string" ? node.started_at : null,
    completedAt: typeof node.finished_at === "string" ? node.finished_at : null
  }];
}
function normalizeGitLabPull(raw) {
  const node = raw !== null && typeof raw === "object" ? raw : {};
  const author = asRecord2(node.author);
  const title = String(node.title ?? "");
  const state = gitlabState(node.state);
  const pipeline = node.head_pipeline ?? node.pipeline;
  const conflicts = node.has_conflicts === true;
  const mergeStatus = String(node.detailed_merge_status ?? node.merge_status ?? "");
  return {
    number: Number(node.iid ?? node.number) || 0,
    title,
    state: state === "open" && (node.draft === true || node.work_in_progress === true || /^(draft|wip)\s*:/i.test(title)) ? "draft" : state,
    isDraft: node.draft === true || node.work_in_progress === true,
    url: String(node.web_url ?? ""),
    author: String(author.name ?? author.username ?? ""),
    branch: String(node.source_branch ?? ""),
    base: String(node.target_branch ?? ""),
    createdAt: asTimestamp(node.created_at),
    updatedAt: asTimestamp(node.updated_at),
    mergedAt: asTimestamp(node.merged_at),
    closedAt: asTimestamp(node.closed_at),
    additions: 0,
    deletions: 0,
    changedFiles: Number(node.changes_count) || 0,
    mergeable: conflicts ? false : mergeStatus === "mergeable" || mergeStatus === "can_be_merged" ? true : mergeStatus === "cannot_be_merged" || mergeStatus === "conflict" || mergeStatus === "not_mergeable" || mergeStatus === "broken" ? false : null,
    mergeState: mergeStatus.length > 0 ? mergeStatus : null,
    review: "none",
    checks: summarizeGitLabPipeline(pipeline),
    commentCount: Number(node.user_notes_count) || 0,
    labels: labelsOf(node.labels)
  };
}
function summarizeCheckDescriptions(checks) {
  const totals = { state: "none", total: 0, success: 0, failure: 0, pending: 0, neutral: 0, cancelled: 0 };
  for (const check of checks) {
    totals.total += 1;
    totals[check.state] += 1;
  }
  if (totals.failure > 0) totals.state = "failure";
  else if (totals.pending > 0) totals.state = "pending";
  else if (totals.success > 0) totals.state = "success";
  else if (totals.cancelled > 0) totals.state = "cancelled";
  else if (totals.neutral > 0) totals.state = "neutral";
  return totals;
}
function normalizeGitLabReview(raw) {
  const node = raw !== null && typeof raw === "object" ? raw : {};
  const user = asRecord2(node.user ?? node);
  return {
    author: String(user.name ?? user.username ?? ""),
    state: "approved",
    body: "",
    submittedAt: asTimestamp(node.created_at ?? node.updated_at)
  };
}
function gitlabDiffStats(node) {
  const entry = node !== null && typeof node === "object" ? node : {};
  let additions = 0;
  let deletions = 0;
  const text3 = typeof entry.diff === "string" ? entry.diff : "";
  for (const line of text3.split("\n")) {
    if (line.startsWith("+") && !line.startsWith("+++")) additions += 1;
    else if (line.startsWith("-") && !line.startsWith("---")) deletions += 1;
  }
  return {
    path: String(entry.new_path ?? entry.old_path ?? ""),
    additions,
    deletions
  };
}
function normalizeGitLabIssue(raw) {
  const node = raw !== null && typeof raw === "object" ? raw : {};
  const author = asRecord2(node.author);
  return {
    number: Number(node.iid ?? node.number) || 0,
    title: String(node.title ?? ""),
    state: String(node.state ?? "opened").toLowerCase() === "closed" ? "closed" : "open",
    url: String(node.web_url ?? ""),
    author: String(author.name ?? author.username ?? ""),
    createdAt: asTimestamp(node.created_at),
    updatedAt: asTimestamp(node.updated_at),
    closedAt: asTimestamp(node.closed_at),
    commentCount: Number(node.user_notes_count) || 0,
    labels: labelsOf(node.labels)
  };
}
function pullState(state, isDraft, mergedAt) {
  if (typeof mergedAt === "string" && mergedAt.length > 0) return "merged";
  switch (String(state ?? "").toUpperCase()) {
    case "OPEN":
    case "OPENED":
      return isDraft === true ? "draft" : "open";
    case "DRAFT":
      return "draft";
    case "MERGED":
      return "merged";
    case "CLOSED":
      return "closed";
    default:
      return String(state ?? "open").toLowerCase();
  }
}
function labelsOf(labels) {
  if (!Array.isArray(labels)) return [];
  const result = [];
  for (const entry of labels) {
    if (typeof entry === "string") {
      result.push({ name: entry, color: null });
      continue;
    }
    if (entry === null || typeof entry !== "object") continue;
    const node = entry;
    const name2 = typeof node.name === "string" ? node.name : "";
    if (name2.length === 0) continue;
    result.push({ name: name2, color: typeof node.color === "string" ? node.color : null });
  }
  return result;
}
function normalizePull(raw) {
  const node = raw !== null && typeof raw === "object" ? raw : {};
  const author = asRecord2(node.author);
  return {
    number: Number(node.number) || 0,
    title: String(node.title ?? ""),
    state: pullState(node.state, node.isDraft, node.mergedAt),
    isDraft: node.isDraft === true,
    url: String(node.url ?? ""),
    author: String(author.login ?? author.name ?? ""),
    branch: String(node.headRefName ?? ""),
    base: String(node.baseRefName ?? ""),
    createdAt: asTimestamp(node.createdAt),
    updatedAt: asTimestamp(node.updatedAt),
    mergedAt: asTimestamp(node.mergedAt),
    closedAt: asTimestamp(node.closedAt),
    additions: Number(node.additions) || 0,
    deletions: Number(node.deletions) || 0,
    changedFiles: Number(node.changedFiles) || 0,
    mergeable: node.mergeable === "MERGEABLE" ? true : node.mergeable === "CONFLICTING" ? false : null,
    mergeState: typeof node.mergeStateStatus === "string" ? node.mergeStateStatus : null,
    review: normalizeReview(node.reviewDecision),
    checks: summarizeChecks(node.statusCheckRollup),
    commentCount: Array.isArray(node.comments) ? node.comments.length : Number(node.comments) || 0,
    labels: labelsOf(node.labels)
  };
}
function normalizeIssue(raw) {
  const node = raw !== null && typeof raw === "object" ? raw : {};
  const author = asRecord2(node.author);
  const state = String(node.state ?? "OPEN").toUpperCase();
  return {
    number: Number(node.number) || 0,
    title: String(node.title ?? ""),
    state: state === "CLOSED" ? "closed" : "open",
    url: String(node.url ?? ""),
    author: String(author.login ?? author.name ?? ""),
    createdAt: asTimestamp(node.createdAt),
    updatedAt: asTimestamp(node.updatedAt),
    closedAt: asTimestamp(node.closedAt),
    commentCount: Array.isArray(node.comments) ? node.comments.length : Number(node.comments) || 0,
    labels: labelsOf(node.labels)
  };
}
function normalizeComment(raw) {
  const node = raw !== null && typeof raw === "object" ? raw : {};
  const author = asRecord2(node.author);
  const user = asRecord2(node.user);
  return {
    author: String(author.login ?? author.name ?? author.username ?? user.login ?? user.username ?? ""),
    body: String(node.body ?? ""),
    createdAt: asTimestamp(node.createdAt ?? node.created_at),
    url: typeof node.url === "string" ? node.url : typeof node.html_url === "string" ? node.html_url : null
  };
}
function normalizeReviewEntry(raw) {
  const node = raw !== null && typeof raw === "object" ? raw : {};
  const author = asRecord2(node.author);
  const user = asRecord2(node.user);
  return {
    author: String(author.login ?? author.name ?? author.username ?? user.login ?? user.username ?? ""),
    state: String(node.state ?? "").toLowerCase(),
    body: String(node.body ?? ""),
    submittedAt: asTimestamp(node.submittedAt ?? node.submitted_at)
  };
}

// src/lib/forge.ts
var PULL_FIELDS = [
  "number",
  "title",
  "state",
  "isDraft",
  "url",
  "author",
  "createdAt",
  "updatedAt",
  "mergedAt",
  "closedAt",
  "headRefName",
  "baseRefName",
  "additions",
  "deletions",
  "changedFiles",
  "mergeable",
  "mergeStateStatus",
  "reviewDecision",
  "statusCheckRollup",
  "labels",
  "comments"
].join(",");
var PULL_DETAIL_FIELDS = `${PULL_FIELDS},body,reviews,files`;
var ISSUE_FIELDS = ["number", "title", "state", "url", "author", "createdAt", "updatedAt", "closedAt", "labels", "comments"].join(",");
var ISSUE_DETAIL_FIELDS = `${ISSUE_FIELDS},body`;
var STALE_FALLBACK_MS = 10 * 6e4;
var VALIDATOR_TTL_MS = 60 * 6e4;
var VALIDATOR_LIMIT = 256;
function createForge({ runner, config, logger, resolveToken: resolveToken2, resolveGitLabToken, env = process.env }) {
  const cache = /* @__PURE__ */ new Map();
  const inflight = /* @__PURE__ */ new Map();
  const probes = /* @__PURE__ */ new Map();
  const rateLimits = new RateLimitGate();
  const githubQuota = new GitHubQuota();
  const validators = /* @__PURE__ */ new Map();
  const ttl = Math.max(0, Number(config.cacheMs) || 0);
  const providerChoice = String(config.forge ?? "auto");
  let tokenCache;
  let gitlabTokenCache;
  async function exec(program, args, options) {
    return await runner.run(program, args, {
      cwd: options.cwd,
      signal: options.signal,
      maxBytes: options.maxBytes ?? 4 * 1024 * 1024,
      ...options.env === void 0 ? {} : { env: options.env },
      ...options.stdin === void 0 ? {} : { stdin: options.stdin }
    });
  }
  function retryTime(retryAt) {
    if (retryAt === void 0 || !Number.isFinite(retryAt)) return "";
    const time = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(retryAt));
    return ` l\xFAc ${time}`;
  }
  function rateLimitedError(hostLabel, retryAt) {
    const when = retryTime(retryAt);
    const message3 = when.length > 0 ? `${hostLabel} t\u1EA1m gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t g\u1ECDi, th\u1EED l\u1EA1i${when}` : `${hostLabel} t\u1EA1m gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t g\u1ECDi, th\u1EED l\u1EA1i sau \xEDt ph\xFAt`;
    return new CommandError("forge/rate-limited", message3, retryAt === void 0 ? {} : { retryAt });
  }
  function beginLimit(key, interactive) {
    try {
      return rateLimits.check(key, { allowPaused: interactive });
    } catch (error) {
      if (error instanceof RateLimitPaused) throw rateLimitedError("GitHub", error.retryAt);
      throw error;
    }
  }
  function githubCliKey(info) {
    return `github|cli:${info.cli}|${info.login ?? ""}`;
  }
  function normalizedHost(value) {
    const raw = String(value ?? "").trim();
    if (raw.length === 0) return "";
    const withScheme = raw.includes("://") ? raw : `https://${raw}`;
    try {
      return new URL(withScheme).host.toLowerCase();
    } catch {
      return raw.toLowerCase().replace(/\/+$/, "");
    }
  }
  function isConfiguredGitLabHost(host) {
    if (host.length === 0) return false;
    return config.gitlabHosts.some((item) => normalizedHost(item) === host);
  }
  function providerFor(remote) {
    if (providerChoice === "github" || providerChoice === "gitlab" || providerChoice === "none") return providerChoice;
    const host = normalizedHost(remote?.host);
    const hostname2 = host.replace(/:\d+$/, "");
    if (hostname2 === "github.com" || hostname2.endsWith(".github.com")) return "github";
    if (hostname2 === "gitlab.com" || hostname2.endsWith(".gitlab.com")) return "gitlab";
    if (hostname2.includes("gitlab")) return "gitlab";
    if (isConfiguredGitLabHost(host)) return "gitlab";
    return "other";
  }
  function gitlabApiBase(host) {
    const key = normalizedHost(host);
    for (const item of config.gitlabHosts) {
      const raw = String(item ?? "").trim();
      if (raw.length === 0) continue;
      const withScheme = raw.includes("://") ? raw : `https://${raw}`;
      try {
        const url = new URL(withScheme);
        if (url.host.toLowerCase() !== key) continue;
        const prefix = url.pathname.replace(/\/+$/, "");
        return `${url.origin}${prefix}/api/v4`;
      } catch {
      }
    }
    return `https://${key}/api/v4`;
  }
  function cliFor(provider) {
    const configured = String(config.cliPath ?? "").trim();
    if (configured.length > 0) return configured;
    if (provider === "github") return "gh";
    if (provider === "gitlab") return "glab";
    return void 0;
  }
  async function probe(program, cwd, provider, host, signal) {
    const key = `${program}|${provider === "gitlab" ? normalizedHost(host) : ""}`;
    const cached = probes.get(key);
    if (cached !== void 0 && Date.now() - cached.at < 3e4) return cached.value;
    const value = await (async () => {
      let version;
      try {
        version = await exec(program, ["--version"], { cwd, signal, maxBytes: 8192 });
      } catch (error) {
        if (signal?.aborted === true) throw error;
        return { installed: false, signedIn: false, login: null, reason: messageOf4(error) };
      }
      if (version.code !== 0) {
        return { installed: false, signedIn: false, login: null, reason: "CLI kh\xF4ng ch\u1EA1y \u0111\u01B0\u1EE3c" };
      }
      const hostName = normalizedHost(host);
      const authArgs = provider === "gitlab" && hostName.length > 0 ? ["auth", "status", "--hostname", hostName] : ["auth", "status"];
      let status;
      try {
        status = await exec(program, authArgs, { cwd, signal, maxBytes: 16384 });
      } catch (error) {
        if (signal?.aborted === true) throw error;
        return { installed: true, signedIn: false, login: null, reason: messageOf4(error) };
      }
      const text3 = `${status.stdout}
${status.stderr}`;
      const login = /account\s+(\S+)|as\s+([^\s(]+)|Logged in to .*?\bas\s+(\S+)/i.exec(text3);
      return {
        installed: true,
        signedIn: status.code === 0,
        login: login?.[1] ?? login?.[2] ?? login?.[3] ?? null,
        reason: status.code === 0 ? null : text3.trim().split("\n").slice(-1)[0] ?? "Ch\u01B0a \u0111\u0103ng nh\u1EADp"
      };
    })();
    probes.set(key, { at: Date.now(), value });
    return value;
  }
  async function token() {
    if (tokenCache !== void 0 && Date.now() - tokenCache.at < 6e4) return tokenCache.value;
    const names = [String(config.tokenEnv ?? "").trim(), "GITHUB_TOKEN", "GH_TOKEN"].filter((name2) => name2.length > 0);
    let value = "";
    for (const name2 of names) {
      const candidate = env[name2];
      if (typeof candidate === "string" && candidate.trim().length > 0) {
        value = candidate.trim();
        break;
      }
    }
    if (value.length === 0 && typeof resolveToken2 === "function") {
      try {
        const stored = await resolveToken2();
        if (typeof stored === "string") value = stored.trim();
      } catch {
      }
    }
    tokenCache = { at: Date.now(), value };
    return value;
  }
  async function gitlabToken() {
    if (gitlabTokenCache !== void 0 && Date.now() - gitlabTokenCache.at < 6e4) return gitlabTokenCache.value;
    const names = [String(config.gitlabTokenEnv ?? "").trim(), "GITLAB_TOKEN", "GLAB_TOKEN"].filter((name2) => name2.length > 0);
    let value = "";
    for (const name2 of names) {
      const candidate = env[name2];
      if (typeof candidate === "string" && candidate.trim().length > 0) {
        value = candidate.trim();
        break;
      }
    }
    if (value.length === 0 && typeof resolveGitLabToken === "function") {
      try {
        const stored = await resolveGitLabToken();
        if (typeof stored === "string") value = stored.trim();
      } catch {
      }
    }
    gitlabTokenCache = { at: Date.now(), value };
    return value;
  }
  async function describe({ root, remote, signal }) {
    if (providerChoice === "none") {
      return { provider: "none", available: false, backend: null, reason: "\u0110\xE3 t\u1EAFt trong c\u1EA5u h\xECnh" };
    }
    if (remote === null || remote === void 0) {
      return { provider: "none", available: false, backend: null, reason: "Kho m\xE3 kh\xF4ng c\xF3 remote" };
    }
    const provider = providerFor(remote);
    const host = normalizedHost(remote.host);
    if (provider !== "github" && provider !== "gitlab") {
      return {
        provider,
        available: false,
        backend: null,
        reason: host.length > 0 ? `Ch\u01B0a nh\u1EADn ra m\xE1y ch\u1EE7 ${remote.host ?? host}. Th\xEAm host v\xE0o git.gitlabHosts n\u1EBFu \u0111\xF3 l\xE0 GitLab t\u1EF1 host.` : "Remote n\xE0y ch\u01B0a tr\u1ECF t\u1EDBi GitHub ho\u1EB7c GitLab",
        host: remote.host ?? null,
        slug: remote.slug ?? null
      };
    }
    const program = cliFor(provider) ?? (provider === "gitlab" ? "glab" : "gh");
    const probeResult = await probe(program, root, provider, remote.host, signal);
    if (probeResult.installed && probeResult.signedIn) {
      return {
        provider,
        available: true,
        backend: "cli",
        cli: program,
        login: probeResult.login,
        slug: remote.slug ?? null,
        host: remote.host ?? null,
        terminology: provider === "gitlab" ? { short: "MR", singular: "merge request", plural: "merge requests" } : { short: "PR", singular: "pull request", plural: "pull requests" }
      };
    }
    const fallback = provider === "github" ? await token() : await gitlabToken();
    if (fallback.length === 0 && provider === "gitlab") {
      return {
        provider,
        available: false,
        backend: null,
        cli: program,
        reason: probeResult.installed ? `${program} ch\u01B0a \u0111\u0103ng nh\u1EADp cho ${remote.host ?? "GitLab"} (${probeResult.reason ?? `${program} auth login --hostname ${remote.host ?? ""}`})` : `${program} kh\xF4ng c\xF3 tr\xEAn m\xE1y v\xE0 ch\u01B0a c\xF3 GITLAB_TOKEN`,
        host: remote.host ?? null,
        slug: remote.slug ?? null
      };
    }
    return {
      provider,
      available: true,
      backend: "rest",
      cli: program,
      login: null,
      authenticated: fallback.length > 0,
      slug: remote.slug ?? null,
      host: remote.host ?? null,
      note: probeResult.installed ? `${program} ch\u01B0a \u0111\u0103ng nh\u1EADp (${probeResult.reason ?? `${program} auth login`})` : `${program} kh\xF4ng c\xF3 tr\xEAn m\xE1y; d\xF9ng ${provider === "github" ? "GITHUB_TOKEN" : "GITLAB_TOKEN"}`,
      terminology: provider === "gitlab" ? { short: "MR", singular: "merge request", plural: "merge requests" } : { short: "PR", singular: "pull request", plural: "pull requests" }
    };
  }
  async function remember(key, refresh, produce) {
    if (!refresh) {
      const hit = cache.get(key);
      if (hit !== void 0 && Date.now() - hit.at < ttl) return hit.value;
      const pending = inflight.get(key);
      if (pending !== void 0) return await pending;
    }
    let promise;
    promise = produce().then((value) => {
      cache.set(key, { at: Date.now(), value });
      return value;
    }).catch((error) => {
      const hit = cache.get(key);
      const transient = error instanceof CommandError && (error.code === "forge/rate-limited" || error.code === "forge/offline");
      if (hit !== void 0 && transient && Date.now() - hit.at <= STALE_FALLBACK_MS) {
        logger.warn("git: serving recent %s after %s", key, messageOf4(error));
        return hit.value;
      }
      throw error;
    }).finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    });
    inflight.set(key, promise);
    return await promise;
  }
  async function ghJson(info, args, options) {
    const program = info.cli;
    const key = githubCliKey(info);
    const lease = beginLimit(key, options.interactive === true);
    const result = await exec(program, args, { cwd: options.cwd, signal: options.signal });
    if (result.code !== 0) {
      const error = ghFailure(result.stderr, program);
      if (error.code === "forge/rate-limited") {
        const retryAt = rateLimits.recordRateLimit(key, lease);
        throw rateLimitedError("GitHub", retryAt);
      }
      throw error;
    }
    rateLimits.recordSuccess(key, lease);
    const text3 = result.stdout.trim();
    if (text3.length === 0) return [];
    try {
      const parsed = JSON.parse(text3);
      return parsed;
    } catch {
      throw new CommandError("forge/failed", `${program} tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c`);
    }
  }
  function ghFailure(stderr, program) {
    const text3 = String(stderr ?? "").trim();
    if (/gh auth login|not logged in|authentication|authenticate|HTTP 401/i.test(text3)) {
      return new CommandError("forge/not-signed-in", `Ch\u01B0a \u0111\u0103ng nh\u1EADp ${program}. Ch\u1EA1y: ${program} auth login`, { detail: text3 });
    }
    if (/Could not resolve to a Repository|not found|HTTP 404/i.test(text3)) {
      return new CommandError("forge/unknown-repository", "Kh\xF4ng th\u1EA5y kho m\xE3 tr\xEAn m\xE1y ch\u1EE7", { detail: text3 });
    }
    if (/no git remotes|not a git repository/i.test(text3)) {
      return new CommandError("forge/no-remote", "Kho m\xE3 ch\u01B0a c\xF3 remote", { detail: text3 });
    }
    if (/rate limit|API rate limit exceeded/i.test(text3)) {
      return new CommandError("forge/rate-limited", "M\xE1y ch\u1EE7 t\u1EA1m gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t g\u1ECDi, th\u1EED l\u1EA1i sau \xEDt ph\xFAt", { detail: text3 });
    }
    return new CommandError("forge/failed", text3.length > 0 ? text3.split("\n")[0] : `${program} th\u1EA5t b\u1EA1i`, { detail: text3 });
  }
  function glabFailure(stderr, program) {
    const text3 = String(stderr ?? "").trim();
    if (/not logged in|authentication|authenticate|HTTP 401|invalid token/i.test(text3)) {
      return new CommandError("forge/not-signed-in", `Ch\u01B0a \u0111\u0103ng nh\u1EADp ${program}. Ch\u1EA1y: ${program} auth login`, { detail: text3 });
    }
    if (/404|not found|Project Not Found/i.test(text3)) {
      return new CommandError("forge/unknown-repository", "Kh\xF4ng th\u1EA5y kho m\xE3 tr\xEAn GitLab", { detail: text3 });
    }
    if (/no git remotes|not a git repository/i.test(text3)) {
      return new CommandError("forge/no-remote", "Kho m\xE3 ch\u01B0a c\xF3 remote", { detail: text3 });
    }
    if (/rate limit|429/i.test(text3)) {
      return new CommandError("forge/rate-limited", "GitLab t\u1EA1m gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t g\u1ECDi, th\u1EED l\u1EA1i sau \xEDt ph\xFAt", { detail: text3 });
    }
    return new CommandError("forge/failed", text3.length > 0 ? text3.split("\n")[0] : `${program} th\u1EA5t b\u1EA1i`, { detail: text3 });
  }
  function gitlabProject(remote) {
    const slug = String(remote.slug ?? "").trim();
    if (slug.length === 0) throw new CommandError("forge/no-remote", "Remote n\xE0y kh\xF4ng c\xF3 \u0111\u01B0\u1EDDng d\u1EABn kho m\xE3 GitLab");
    return encodeURIComponent(slug);
  }
  function queryValue(value) {
    return encodeURIComponent(value);
  }
  function gitlabRestBase(remote) {
    return gitlabApiBase(String(remote.host ?? ""));
  }
  async function gitlabRequest(info, remote, endpoint, options = {}) {
    const method = options.method ?? "GET";
    if (info.backend === "cli") {
      const host = normalizedHost(remote.host);
      const args = ["api", ...host.length > 0 ? ["--hostname", host] : [], "--output", "json"];
      if (method !== "GET") args.push("--method", method);
      if (options.body !== void 0) {
        args.push("--input", "-");
      }
      args.push(endpoint);
      const result = await exec(info.cli, args, {
        cwd: process.cwd(),
        signal: options.signal,
        stdin: options.body === void 0 ? void 0 : JSON.stringify(options.body)
      });
      if (result.code !== 0) throw glabFailure(result.stderr, info.cli);
      return parseJson(result.stdout, info.cli);
    }
    const headers = {
      accept: "application/json",
      "content-type": "application/json",
      "user-agent": "dsh-personal-hub"
    };
    const value = await gitlabToken();
    if (value.length > 0) headers["private-token"] = value;
    let response;
    try {
      response = await fetch(`${gitlabRestBase(remote)}/${endpoint}`, {
        method,
        headers,
        ...options.body === void 0 ? {} : { body: JSON.stringify(options.body) },
        ...options.signal === void 0 ? {} : { signal: options.signal }
      });
    } catch (error) {
      throw new CommandError("forge/offline", `Kh\xF4ng g\u1ECDi \u0111\u01B0\u1EE3c GitLab: ${messageOf4(error)}`);
    }
    if (response.status === 401) throw new CommandError("forge/not-signed-in", "GitLab token kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c \u0111\xE3 h\u1EBFt h\u1EA1n");
    if (response.status === 403) {
      throw new CommandError("forge/not-signed-in", "GitLab t\u1EEB ch\u1ED1i token n\xE0y (thi\u1EBFu quy\u1EC1n api)");
    }
    if (response.status === 404) {
      throw new CommandError("forge/unknown-repository", "Kh\xF4ng th\u1EA5y kho m\xE3 tr\xEAn GitLab");
    }
    if (response.status === 429) {
      throw new CommandError("forge/rate-limited", "GitLab t\u1EA1m gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t g\u1ECDi, th\u1EED l\u1EA1i sau \xEDt ph\xFAt");
    }
    if (!response.ok) throw new CommandError("forge/failed", `GitLab tr\u1EA3 v\u1EC1 HTTP ${response.status}`);
    if (response.status === 204) return void 0;
    try {
      return await response.json();
    } catch {
      throw new CommandError("forge/failed", "GitLab tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c");
    }
  }
  async function gitlabOptional(info, remote, endpoint, signal) {
    try {
      return await gitlabRequest(info, remote, endpoint, { signal });
    } catch (error) {
      if (error instanceof CommandError && error.code === "forge/not-signed-in") throw error;
      logger.warn("git: GitLab sub-resource %s failed: %s", endpoint, messageOf4(error));
      return void 0;
    }
  }
  function parseJson(text3, program) {
    const trimmed = text3.trim();
    if (trimmed.length === 0) return [];
    try {
      const parsed = JSON.parse(trimmed);
      return parsed;
    } catch {
      throw new CommandError("forge/failed", `${program} tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c`);
    }
  }
  async function rest(path, options = {}) {
    const interactive = options.interactive === true;
    const value = await token();
    const scope = credentialFingerprint(value);
    const key = `github|api.github.com|${scope}`;
    const lease = beginLimit(key, interactive);
    const headers = {
      accept: "application/vnd.github+json",
      "user-agent": "dsh-personal-hub",
      "x-github-api-version": "2022-11-28"
    };
    if (value.length > 0) headers.authorization = `Bearer ${value}`;
    const validatorKey = `${scope}\0${path}`;
    const cachedValidator = validators.get(validatorKey);
    if (cachedValidator !== void 0 && Date.now() - cachedValidator.at > VALIDATOR_TTL_MS) {
      validators.delete(validatorKey);
    }
    const previous = validators.get(validatorKey);
    if (previous !== void 0) headers["if-none-match"] = previous.etag;
    let response;
    try {
      githubQuota.admit(key, "core", { allowReserve: interactive });
      response = await fetch(`https://api.github.com${path}`, { headers, ...options.signal === void 0 ? {} : { signal: options.signal } });
    } catch (error) {
      if (error instanceof RateLimitPaused) throw rateLimitedError("GitHub", error.retryAt);
      if (options.signal?.aborted === true) throw error;
      throw new CommandError("forge/offline", `Kh\xF4ng g\u1ECDi \u0111\u01B0\u1EE3c GitHub: ${messageOf4(error)}`);
    }
    githubQuota.observe(key, response.headers);
    const remaining = headerOf(response.headers, "x-ratelimit-remaining");
    if (response.status === 403 || response.status === 429) {
      const body2 = response.status === 403 && remaining?.trim() !== "0" ? await response.text().catch(() => "") : "";
      if (isGitHubRateLimited({ status: response.status, remaining, body: body2 })) {
        const retryAt = rateLimits.recordRateLimit(key, lease, githubRetryAt(response.headers, Date.now()));
        throw rateLimitedError("GitHub", retryAt);
      }
    }
    if (response.status === 404) {
      if (options.allow404 === true) return void 0;
      throw new CommandError("forge/unknown-repository", "Kh\xF4ng th\u1EA5y kho m\xE3 tr\xEAn GitHub");
    }
    if (response.status === 401) throw new CommandError("forge/not-signed-in", "Token GitHub kh\xF4ng h\u1EE3p l\u1EC7");
    if (response.status === 304) {
      if (previous === void 0) throw new CommandError("forge/failed", "GitHub tr\u1EA3 v\u1EC1 HTTP 304");
      rateLimits.recordSuccess(key, lease);
      validators.delete(validatorKey);
      validators.set(validatorKey, {
        etag: headerOf(response.headers, "etag") ?? previous.etag,
        body: previous.body,
        at: Date.now()
      });
      return parseRestJson(previous.body);
    }
    if (!response.ok) throw new CommandError("forge/failed", `GitHub tr\u1EA3 v\u1EC1 HTTP ${response.status}`);
    rateLimits.recordSuccess(key, lease);
    const body = await response.text();
    const payload = parseRestJson(body);
    const etag = headerOf(response.headers, "etag")?.trim();
    if (etag !== void 0 && etag.length > 0) {
      if (validators.size >= VALIDATOR_LIMIT) {
        const oldest = validators.keys().next().value;
        if (oldest !== void 0) validators.delete(oldest);
      }
      validators.set(validatorKey, { etag, body, at: Date.now() });
    } else {
      validators.delete(validatorKey);
    }
    return payload;
  }
  function parseRestJson(body) {
    if (body.trim().length === 0) return void 0;
    try {
      return JSON.parse(body);
    } catch {
      throw new CommandError("forge/failed", "GitHub tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c");
    }
  }
  async function restOptional(path, options) {
    try {
      return await rest(path, { ...options, allow404: true });
    } catch (error) {
      if (error instanceof CommandError && (error.code === "forge/rate-limited" || error.code === "forge/not-signed-in" || error.code === "forge/offline")) throw error;
      logger.warn("git: GitHub sub-resource %s failed: %s", path, messageOf4(error));
      return [];
    }
  }
  async function listPulls({ root, remote, state = "open", limit = 20, signal, refresh = false }) {
    const info = await describe({ root, remote, signal });
    if (info.available !== true) return { ...info, pulls: [] };
    const key = `pulls|${info.provider}|${remote.slug}|${state}|${limit}`;
    return await remember(key, refresh, async () => {
      if (info.provider === "gitlab") {
        const queryState = state === "draft" ? "opened" : state === "open" ? "opened" : state;
        const endpoint = `projects/${gitlabProject(remote)}/merge_requests?state=${queryValue(queryState)}&per_page=${limit}&order_by=updated_at&sort=desc`;
        const raw2 = await gitlabRequest(info, remote, endpoint, { signal });
        let pulls2 = asArray(raw2).map(normalizeGitLabPull);
        if (state === "draft") pulls2 = pulls2.filter((pull) => pull.state === "draft" || pull.isDraft);
        return { ...info, pulls: pulls2 };
      }
      if (info.backend === "cli") {
        const raw2 = await ghJson(info, [
          "pr",
          "list",
          "--repo",
          String(remote.slug),
          "--state",
          state,
          "--limit",
          String(limit),
          "--json",
          PULL_FIELDS
        ], { cwd: root, signal, interactive: refresh });
        return { ...info, pulls: asArray(raw2).map(normalizePull) };
      }
      const query = state === "merged" ? "closed" : state === "all" ? "all" : state;
      const raw = await rest(`/repos/${remote.slug}/pulls?state=${query}&per_page=${limit}&sort=updated&direction=desc`, { signal, interactive: refresh });
      let pulls = asArray(raw).map(restPull).map(normalizePull);
      if (state === "merged") pulls = pulls.filter((pull) => pull.state === "merged");
      return { ...info, checksUnavailable: true, pulls };
    });
  }
  async function gitlabPipelineJobs(info, remote, pipeline, signal) {
    const id = Number(asRecord3(pipeline).id);
    if (!Number.isFinite(id) || id <= 0) return [];
    const project = gitlabProject(remote);
    return await gitlabOptional(info, remote, `projects/${project}/pipelines/${id}/jobs?per_page=100`, signal);
  }
  async function pullDetail({ root, remote, number, signal, refresh = false }) {
    const info = await describe({ root, remote, signal });
    if (info.available !== true) return { ...info };
    const key = `pull|${info.provider}|${remote.slug}|${number}`;
    return await remember(key, refresh, async () => {
      if (info.provider === "gitlab") {
        const project = gitlabProject(remote);
        const endpoint = `projects/${project}/merge_requests/${number}`;
        const node2 = asRecord3(await gitlabRequest(info, remote, endpoint, { signal }));
        const [notes, changes, approvals] = await Promise.all([
          gitlabOptional(info, remote, `${endpoint}/notes?per_page=50&sort=asc`, signal),
          gitlabOptional(info, remote, `${endpoint}/changes`, signal),
          gitlabOptional(info, remote, `${endpoint}/approvals`, signal)
        ]);
        const pull2 = normalizeGitLabPull(node2);
        const files = asArray(asRecord3(changes).changes).map(gitlabDiffStats);
        if (files.length > 0) {
          pull2.changedFiles = files.length;
          pull2.additions = files.reduce((sum, file) => sum + file.additions, 0);
          pull2.deletions = files.reduce((sum, file) => sum + file.deletions, 0);
        }
        const pipeline = node2.head_pipeline ?? node2.pipeline;
        const jobs = await gitlabPipelineJobs(info, remote, pipeline, signal);
        const checks = describeGitLabPipeline(pipeline, jobs);
        pull2.checks = summarizeCheckDescriptions(checks);
        const approval = asRecord3(approvals);
        const reviews2 = asArray(approval.approved_by).map(normalizeGitLabReview);
        if (reviews2.length > 0) pull2.review = "approved";
        else if (Number(approval.approvals_required) > 0 && Number(approval.approvals_left) > 0) pull2.review = "review_required";
        return {
          ...info,
          pull: pull2,
          body: String(node2.description ?? ""),
          checks,
          reviews: reviews2,
          comments: asArray(notes).filter((note) => asRecord3(note).system !== true).map(normalizeComment),
          files
        };
      }
      if (info.backend === "cli") {
        const raw = await ghJson(info, [
          "pr",
          "view",
          String(number),
          "--repo",
          String(remote.slug),
          "--json",
          PULL_DETAIL_FIELDS
        ], { cwd: root, signal, interactive: refresh });
        const node2 = asRecord3(raw);
        return {
          ...info,
          pull: normalizePull(node2),
          body: String(node2.body ?? ""),
          checks: describeChecks(node2.statusCheckRollup),
          reviews: asArray(node2.reviews).map(normalizeReviewEntry),
          comments: asArray(node2.comments).map(normalizeComment),
          files: asArray(node2.files).map((file) => {
            const item = asRecord3(file);
            return {
              path: String(item.path ?? ""),
              additions: Number(item.additions) || 0,
              deletions: Number(item.deletions) || 0
            };
          })
        };
      }
      const node = asRecord3(await rest(`/repos/${remote.slug}/pulls/${number}`, { signal, interactive: refresh }));
      const [reviews, comments] = await Promise.all([
        restOptional(`/repos/${remote.slug}/pulls/${number}/reviews?per_page=30`, { signal, interactive: refresh }),
        restOptional(`/repos/${remote.slug}/issues/${number}/comments?per_page=50`, { signal, interactive: refresh })
      ]);
      const pull = normalizePull(restPull(node));
      return {
        ...info,
        pull,
        body: String(node.body ?? ""),
        checks: [],
        reviews: asArray(reviews).map(normalizeReviewEntry),
        comments: asArray(comments).map(normalizeComment),
        files: [],
        checksUnavailable: true
      };
    });
  }
  async function pullForBranch({ root, remote, branch, signal, refresh = false }) {
    if (typeof branch !== "string" || branch.length === 0) return { pull: null };
    const info = await describe({ root, remote, signal });
    if (info.available !== true) return { ...info, pull: null };
    const key = `branch|${info.provider}|${remote.slug}|${branch}`;
    return await remember(key, refresh, async () => {
      if (info.provider === "gitlab") {
        const project = gitlabProject(remote);
        const endpoint = `projects/${project}/merge_requests?state=all&source_branch=${queryValue(branch)}&per_page=5&order_by=updated_at&sort=desc`;
        const raw2 = await gitlabRequest(info, remote, endpoint, { signal });
        const pulls2 = asArray(raw2).map(normalizeGitLabPull);
        const preferred2 = pulls2.find((pull) => pull.state === "open") ?? pulls2.find((pull) => pull.state === "draft") ?? pulls2[0];
        return { ...info, pull: preferred2 ?? null };
      }
      if (info.backend === "cli") {
        const raw2 = await ghJson(info, [
          "pr",
          "list",
          "--repo",
          String(remote.slug),
          "--head",
          branch,
          "--state",
          "all",
          "--limit",
          "5",
          "--json",
          PULL_FIELDS
        ], { cwd: root, signal, interactive: refresh });
        const pulls2 = asArray(raw2).map(normalizePull);
        const preferred2 = pulls2.find((pull) => pull.state === "open") ?? pulls2.find((pull) => pull.state === "draft") ?? pulls2[0];
        return { ...info, pull: preferred2 ?? null };
      }
      const raw = await rest(`/repos/${remote.slug}/pulls?state=all&head=${encodeURIComponent(`${remote.owner}:${branch}`)}&per_page=5`, { signal, interactive: refresh });
      const pulls = asArray(raw).map(restPull).map(normalizePull);
      const preferred = pulls.find((pull) => pull.state === "open") ?? pulls[0];
      return { ...info, pull: preferred ?? null };
    });
  }
  async function listIssues({ root, remote, state = "open", limit = 20, signal, refresh = false }) {
    const info = await describe({ root, remote, signal });
    if (info.available !== true) return { ...info, issues: [] };
    const key = `issues|${info.provider}|${remote.slug}|${state}|${limit}`;
    return await remember(key, refresh, async () => {
      if (info.provider === "gitlab") {
        const queryState = state === "open" ? "opened" : state;
        const project = gitlabProject(remote);
        const raw2 = await gitlabRequest(
          info,
          remote,
          `projects/${project}/issues?state=${queryValue(queryState)}&per_page=${limit}&order_by=updated_at&sort=desc`,
          { signal }
        );
        return { ...info, issues: asArray(raw2).map(normalizeGitLabIssue) };
      }
      if (info.backend === "cli") {
        const raw2 = await ghJson(info, [
          "issue",
          "list",
          "--repo",
          String(remote.slug),
          "--state",
          state,
          "--limit",
          String(limit),
          "--json",
          ISSUE_FIELDS
        ], { cwd: root, signal, interactive: refresh });
        return { ...info, issues: asArray(raw2).map(normalizeIssue) };
      }
      const raw = await rest(`/repos/${remote.slug}/issues?state=${state}&per_page=${limit}&sort=updated&direction=desc`, { signal, interactive: refresh });
      return { ...info, issues: asArray(raw).filter((item) => item?.pull_request === void 0).map(restIssue).map(normalizeIssue) };
    });
  }
  async function issueDetail({ root, remote, number, signal, refresh = false }) {
    const info = await describe({ root, remote, signal });
    if (info.available !== true) return { ...info };
    const key = `issue|${info.provider}|${remote.slug}|${number}`;
    return await remember(key, refresh, async () => {
      if (info.provider === "gitlab") {
        const project = gitlabProject(remote);
        const endpoint = `projects/${project}/issues/${number}`;
        const node2 = asRecord3(await gitlabRequest(info, remote, endpoint, { signal }));
        const notes = await gitlabOptional(info, remote, `${endpoint}/notes?per_page=50&sort=asc`, signal);
        return {
          ...info,
          issue: normalizeGitLabIssue(node2),
          body: String(node2.description ?? ""),
          comments: asArray(notes).filter((note) => asRecord3(note).system !== true).map(normalizeComment)
        };
      }
      if (info.backend === "cli") {
        const raw = await ghJson(info, [
          "issue",
          "view",
          String(number),
          "--repo",
          String(remote.slug),
          "--json",
          ISSUE_DETAIL_FIELDS
        ], { cwd: root, signal, interactive: refresh });
        const node2 = asRecord3(raw);
        return {
          ...info,
          issue: normalizeIssue(node2),
          body: String(node2.body ?? ""),
          comments: asArray(node2.comments).map(normalizeComment)
        };
      }
      const node = asRecord3(await rest(`/repos/${remote.slug}/issues/${number}`, { signal, interactive: refresh }));
      const comments = await restOptional(`/repos/${remote.slug}/issues/${number}/comments?per_page=50`, { signal, interactive: refresh });
      return {
        ...info,
        issue: normalizeIssue(restIssue(node)),
        body: String(node.body ?? ""),
        comments: asArray(comments).map(normalizeComment)
      };
    });
  }
  async function restWrite(path, body, options = {}) {
    const value = await token();
    const scope = credentialFingerprint(value);
    const key = `github|api.github.com|${scope}`;
    const lease = beginLimit(key, true);
    const headers = {
      accept: "application/vnd.github+json",
      "content-type": "application/json",
      "user-agent": "dsh-personal-hub",
      "x-github-api-version": "2022-11-28"
    };
    if (value.length > 0) headers.authorization = `Bearer ${value}`;
    let response;
    try {
      githubQuota.admit(key, "core", { allowReserve: true });
      response = await fetch(`https://api.github.com${path}`, {
        method: options.method ?? "POST",
        headers,
        ...body === void 0 ? {} : { body: JSON.stringify(body) },
        ...options.signal === void 0 ? {} : { signal: options.signal }
      });
    } catch (error) {
      if (error instanceof RateLimitPaused) throw rateLimitedError("GitHub", error.retryAt);
      throw new CommandError("forge/offline", `Kh\xF4ng g\u1ECDi \u0111\u01B0\u1EE3c GitHub: ${messageOf4(error)}`);
    }
    githubQuota.observe(key, response.headers);
    const remaining = headerOf(response.headers, "x-ratelimit-remaining");
    if (response.status === 403 || response.status === 429) {
      const detail = response.status === 403 && remaining?.trim() !== "0" ? await response.text().catch(() => "") : "";
      if (isGitHubRateLimited({ status: response.status, remaining, body: detail })) {
        const retryAt = rateLimits.recordRateLimit(key, lease, githubRetryAt(response.headers, Date.now()));
        throw rateLimitedError("GitHub", retryAt);
      }
    }
    if (response.status === 401) throw new CommandError("forge/not-signed-in", "Token GitHub kh\xF4ng h\u1EE3p l\u1EC7");
    if (response.status === 405) {
      if (options.purpose === "merge") {
        throw new CommandError("merge/blocked", "GitHub kh\xF4ng cho merge pull request n\xE0y (\u0111i\u1EC1u ki\u1EC7n merge, review ho\u1EB7c CI ch\u01B0a \u0111\u1EA1t)");
      }
      if (options.purpose === "review") {
        throw new CommandError("review/rejected", "GitHub t\u1EEB ch\u1ED1i thao t\xE1c \u0111\xE1nh gi\xE1 n\xE0y (HTTP 405)");
      }
      throw new CommandError("pr/rejected", "GitHub t\u1EEB ch\u1ED1i y\xEAu c\u1EA7u ghi n\xE0y (HTTP 405)");
    }
    if (response.status === 409) {
      throw new CommandError("merge/conflict", "Nh\xE1nh \u0111\xE3 \u0111\u1ED5i ho\u1EB7c \u0111ang xung \u0111\u1ED9t, h\xE3y c\u1EADp nh\u1EADt r\u1ED3i th\u1EED l\u1EA1i");
    }
    if (response.status === 422) {
      const detail = await response.text().catch(() => "");
      if (options.purpose === "review") {
        throw new CommandError("review/rejected", "GitHub t\u1EEB ch\u1ED1i thao t\xE1c \u0111\xE1nh gi\xE1 n\xE0y", { detail: detail.slice(0, 2e3) });
      }
      throw new CommandError("pr/rejected", "GitHub t\u1EEB ch\u1ED1i y\xEAu c\u1EA7u", { detail: detail.slice(0, 2e3) });
    }
    if (!response.ok) throw new CommandError("forge/failed", `GitHub tr\u1EA3 v\u1EC1 HTTP ${response.status}`);
    rateLimits.recordSuccess(key, lease);
    if (response.status === 204) return {};
    const text3 = await response.text().catch(() => "");
    if (text3.trim().length === 0) return {};
    try {
      const payload = JSON.parse(text3);
      return payload !== null && typeof payload === "object" ? payload : {};
    } catch {
      return {};
    }
  }
  async function restDelete(path, options = {}) {
    await restWrite(path, void 0, { ...options, method: "DELETE" });
  }
  async function defaultBase({ root, remote, signal }) {
    return await resolveDefaultBase(runner, { root, remote: String(remote?.name ?? ""), signal });
  }
  async function createPull({ root, remote, head, base, title, body, signal }) {
    const info = await describe({ root, remote, signal });
    if (info.available !== true) {
      throw new CommandError("pr/forge-unavailable", info.reason ?? "M\xE1y ch\u1EE7 m\xE3 ngu\u1ED3n ch\u01B0a d\xF9ng \u0111\u01B0\u1EE3c");
    }
    if (info.provider === "gitlab") {
      const project = gitlabProject(remote);
      const node2 = asRecord3(await gitlabRequest(info, remote, `projects/${project}/merge_requests`, {
        method: "POST",
        body: {
          source_branch: head,
          target_branch: base,
          title,
          description: body
        },
        signal
      }));
      return {
        number: Number(node2.iid) || numberFromUrl(String(node2.web_url ?? "")),
        url: String(node2.web_url ?? ""),
        provider: "gitlab",
        backend: info.backend,
        head,
        base
      };
    }
    if (info.backend === "cli") {
      const program = info.cli;
      const key = githubCliKey(info);
      const lease = beginLimit(key, true);
      const result = await exec(program, [
        "pr",
        "create",
        "--repo",
        String(remote.slug),
        "--head",
        head,
        "--base",
        base,
        "--title",
        title,
        "--body",
        body
      ], { cwd: root, signal });
      if (result.code !== 0) {
        const error = ghFailure(result.stderr, program);
        if (error.code === "forge/rate-limited") {
          throw rateLimitedError("GitHub", rateLimits.recordRateLimit(key, lease));
        }
        throw error;
      }
      rateLimits.recordSuccess(key, lease);
      const url = firstUrl(result.stdout) ?? firstUrl(result.stderr) ?? "";
      return {
        number: numberFromUrl(url),
        url,
        provider: info.provider,
        backend: "cli",
        head,
        base
      };
    }
    const node = await restWrite(`/repos/${remote.slug}/pulls`, { title, head, base, body }, { signal });
    return {
      number: typeof node.number === "number" ? node.number : numberFromUrl(String(node.html_url ?? "")),
      url: String(node.html_url ?? ""),
      provider: info.provider,
      backend: "rest",
      head,
      base
    };
  }
  async function mergePull({ root, remote, number, method, deleteBranch, signal }) {
    const info = await describe({ root, remote, signal });
    if (info.available !== true) {
      throw new CommandError("pr/forge-unavailable", info.reason ?? "M\xE1y ch\u1EE7 m\xE3 ngu\u1ED3n ch\u01B0a d\xF9ng \u0111\u01B0\u1EE3c");
    }
    if (info.provider === "gitlab") {
      if (method === "rebase") {
        throw new CommandError("merge/unsupported", "GitLab kh\xF4ng merge theo ki\u1EC3u rebase; h\xE3y ch\u1ECDn Merge ho\u1EB7c Squash");
      }
      const project = gitlabProject(remote);
      const node2 = asRecord3(await gitlabRequest(info, remote, `projects/${project}/merge_requests/${number}/merge`, {
        method: "PUT",
        body: { squash: method === "squash", should_remove_source_branch: deleteBranch === true },
        signal
      }));
      const state = gitlabState(node2.state);
      const merged2 = state === "merged";
      let branchDeleted2 = deleteBranch === true ? false : null;
      if (merged2 && deleteBranch === true && typeof node2.source_branch === "string") {
        branchDeleted2 = await deleteSourceBranch(info, remote, node2.source_branch, signal);
      }
      return {
        merged: merged2,
        state,
        sha: firstString(node2.squash_commit_sha, node2.merge_commit_sha),
        message: merged2 ? "\u0110\xE3 merge" : "",
        url: String(node2.web_url ?? ""),
        provider: "gitlab",
        backend: info.backend,
        branchDeleted: branchDeleted2
      };
    }
    if (info.backend === "cli") {
      const program = info.cli;
      const flag = method === "merge" ? "--merge" : method === "squash" ? "--squash" : "--rebase";
      const key = githubCliKey(info);
      const lease = beginLimit(key, true);
      const result = await exec(program, [
        "pr",
        "merge",
        String(number),
        "--repo",
        String(remote.slug),
        flag
      ], { cwd: root, signal });
      if (result.code !== 0) {
        const error = ghMergeFailure(result.stderr, program);
        if (error.code === "forge/rate-limited") {
          throw rateLimitedError("GitHub", rateLimits.recordRateLimit(key, lease));
        }
        throw error;
      }
      rateLimits.recordSuccess(key, lease);
      const view = asRecord3(await ghJson(info, [
        "pr",
        "view",
        String(number),
        "--repo",
        String(remote.slug),
        "--json",
        "state,mergedAt,url,mergeCommit,headRefName"
      ], { cwd: root, signal, interactive: true }));
      const state = normalizePull(view).state;
      const merged2 = typeof view.mergedAt === "string" && view.mergedAt.length > 0;
      let branchDeleted2 = deleteBranch === true ? false : null;
      if (merged2 && deleteBranch === true && typeof view.headRefName === "string") {
        branchDeleted2 = await deleteSourceBranch(info, remote, view.headRefName, signal);
      }
      return {
        merged: merged2,
        state,
        sha: firstString(asRecord3(view.mergeCommit).oid),
        message: firstString(result.stdout, result.stderr) || (merged2 ? "Merged" : "Merge requested"),
        url: String(view.url ?? ""),
        provider: info.provider,
        backend: "cli",
        branchDeleted: branchDeleted2
      };
    }
    let url = `https://github.com/${String(remote.slug ?? "")}/pull/${number}`;
    let head = "";
    if (deleteBranch === true) {
      const pull = asRecord3(await rest(`/repos/${remote.slug}/pulls/${number}`, { signal, interactive: true }));
      url = String(pull.html_url ?? url);
      const ref = asRecord3(pull.head).ref;
      if (typeof ref === "string") head = ref;
    }
    const node = await restWrite(`/repos/${remote.slug}/pulls/${number}/merge`, { merge_method: method }, {
      signal,
      method: "PUT",
      purpose: "merge"
    });
    const merged = node.merged === true;
    let branchDeleted = deleteBranch === true ? false : null;
    if (merged && head.length > 0) branchDeleted = await deleteSourceBranch(info, remote, head, signal);
    return {
      merged,
      state: merged ? "merged" : "open",
      sha: firstString(node.sha),
      message: String(node.message ?? ""),
      url,
      provider: info.provider,
      backend: "rest",
      branchDeleted
    };
  }
  async function deleteSourceBranch(info, remote, branch, signal) {
    const name2 = String(branch ?? "").trim();
    if (name2.length === 0) return false;
    try {
      if (info.provider === "gitlab") {
        const project = gitlabProject(remote);
        await gitlabRequest(info, remote, `projects/${project}/repository/branches/${encodeURIComponent(name2)}`, {
          method: "DELETE",
          signal
        });
        return true;
      }
      if (info.backend === "cli") {
        const result = await exec(info.cli, ["api", "--method", "DELETE", `repos/${remote.slug}/git/refs/heads/${name2}`], {
          cwd: process.cwd(),
          signal
        });
        if (result.code !== 0) {
          logger.warn("git: could not delete the source branch %s: %s", name2, firstLine3(result.stderr));
          return false;
        }
        return true;
      }
      await restDelete(`/repos/${remote.slug}/git/refs/heads/${name2}`, { signal });
      return true;
    } catch (error) {
      logger.warn("git: could not delete the source branch %s: %s", name2, messageOf4(error));
      return false;
    }
  }
  function ghMergeFailure(stderr, program) {
    const text3 = String(stderr ?? "").trim();
    if (/not mergeable|merge conflict|conflict|required status check|review required|protected branch|blocked/i.test(text3)) {
      return new CommandError("merge/blocked", firstLine3(text3) || "M\xE3 ngu\u1ED3n kh\xF4ng cho merge pull request n\xE0y", { detail: text3 });
    }
    return ghFailure(stderr, program);
  }
  async function reviewPull({ root, remote, number, action, body, signal }) {
    const text3 = String(body ?? "").trim();
    if ((action === "request_changes" || action === "comment") && text3.length === 0) {
      throw new CommandError("review/body-required", "Nh\u1EADp n\u1ED9i dung tr\u01B0\u1EDBc khi g\u1EEDi \u0111\xE1nh gi\xE1");
    }
    const info = await describe({ root, remote, signal });
    if (info.available !== true) {
      throw new CommandError("pr/forge-unavailable", info.reason ?? "M\xE1y ch\u1EE7 m\xE3 ngu\u1ED3n ch\u01B0a d\xF9ng \u0111\u01B0\u1EE3c");
    }
    const state = action === "approve" ? "approved" : action === "request_changes" ? "changes_requested" : "commented";
    if (info.provider === "gitlab") {
      if (action === "request_changes") {
        throw new CommandError("review/unsupported", "GitLab kh\xF4ng h\u1ED7 tr\u1EE3 y\xEAu c\u1EA7u thay \u0111\u1ED5i qua API; h\xE3y d\xF9ng b\xECnh lu\u1EADn ho\u1EB7c ph\xEA duy\u1EC7t");
      }
      const project = gitlabProject(remote);
      const endpoint = `projects/${project}/merge_requests/${number}`;
      if (action === "comment") {
        const node3 = asRecord3(await gitlabRequest(info, remote, `${endpoint}/notes`, {
          method: "POST",
          body: { body: text3 },
          signal
        }));
        return {
          action,
          provider: "gitlab",
          backend: info.backend,
          state,
          message: String(node3.body ?? "")
        };
      }
      if (text3.length > 0) {
        await gitlabRequest(info, remote, `${endpoint}/notes`, {
          method: "POST",
          body: { body: text3 },
          signal
        });
      }
      const node2 = asRecord3(await gitlabRequest(info, remote, `${endpoint}/approve`, {
        method: "POST",
        body: {},
        signal
      }));
      return {
        action,
        provider: "gitlab",
        backend: info.backend,
        state,
        message: firstString(node2.message, node2.approved_by && "\u0110\xE3 ph\xEA duy\u1EC7t") ?? ""
      };
    }
    if (info.backend === "cli") {
      const program = info.cli;
      const key = githubCliKey(info);
      const lease = beginLimit(key, true);
      const args = action === "comment" ? ["pr", "comment", String(number), "--repo", String(remote.slug), "--body", text3] : [
        "pr",
        "review",
        String(number),
        "--repo",
        String(remote.slug),
        action === "approve" ? "--approve" : "--request-changes",
        ...text3.length > 0 ? ["--body", text3] : []
      ];
      const result = await exec(program, args, { cwd: root, signal });
      if (result.code !== 0) {
        const error = ghFailure(result.stderr, program);
        if (error.code === "forge/rate-limited") {
          throw rateLimitedError("GitHub", rateLimits.recordRateLimit(key, lease));
        }
        throw error;
      }
      rateLimits.recordSuccess(key, lease);
      return {
        action,
        provider: info.provider,
        backend: "cli",
        state,
        message: firstString(result.stdout, result.stderr) ?? ""
      };
    }
    const node = action === "comment" ? await restWrite(`/repos/${remote.slug}/issues/${number}/comments`, { body: text3 }, { signal, purpose: "review" }) : await restWrite(`/repos/${remote.slug}/pulls/${number}/reviews`, {
      event: action === "approve" ? "APPROVE" : "REQUEST_CHANGES",
      ...text3.length > 0 ? { body: text3 } : {}
    }, { signal, purpose: "review" });
    return {
      action,
      provider: info.provider,
      backend: "rest",
      state,
      message: firstString(node.html_url, node.body) ?? ""
    };
  }
  async function markPullReady({ root, remote, number, signal }) {
    const info = await describe({ root, remote, signal });
    if (info.available !== true) {
      throw new CommandError("pr/forge-unavailable", info.reason ?? "M\xE1y ch\u1EE7 m\xE3 ngu\u1ED3n ch\u01B0a d\xF9ng \u0111\u01B0\u1EE3c");
    }
    if (info.provider === "gitlab") {
      const project = gitlabProject(remote);
      const endpoint = `projects/${project}/merge_requests/${number}`;
      const initial = asRecord3(await gitlabRequest(info, remote, endpoint, { signal }));
      const isDraft2 = (node2) => {
        const title3 = String(node2.title ?? "");
        return node2.work_in_progress === true || node2.draft === true || /^\s*(?:Draft|WIP):\s*/i.test(title3);
      };
      const title2 = String(initial.title ?? "");
      if (!isDraft2(initial)) {
        return {
          provider: "gitlab",
          backend: info.backend,
          alreadyReady: true,
          state: gitlabState(initial.state),
          title: title2
        };
      }
      const stripped = title2.replace(/^\s*(?:Draft|WIP):\s*/i, "").trim();
      if (stripped === title2 && initial.work_in_progress === true) {
        throw new CommandError("review/ready-failed", "Kh\xF4ng th\u1EC3 b\u1ECF tr\u1EA1ng th\xE1i nh\xE1p c\u1EE7a merge request n\xE0y qua API");
      }
      await gitlabRequest(info, remote, endpoint, {
        method: "PUT",
        body: { title: stripped },
        signal
      });
      const updated = asRecord3(await gitlabRequest(info, remote, endpoint, { signal }));
      if (isDraft2(updated)) {
        throw new CommandError("review/ready-failed", "Merge request v\u1EABn \u1EDF tr\u1EA1ng th\xE1i nh\xE1p sau khi c\u1EADp nh\u1EADt");
      }
      return {
        provider: "gitlab",
        backend: info.backend,
        alreadyReady: false,
        state: gitlabState(updated.state),
        title: String(updated.title ?? stripped)
      };
    }
    if (info.backend === "cli") {
      const program = info.cli;
      const key = githubCliKey(info);
      const view = asRecord3(await ghJson(info, [
        "pr",
        "view",
        String(number),
        "--repo",
        String(remote.slug),
        "--json",
        "isDraft,title,state"
      ], { cwd: root, signal, interactive: true }));
      const title2 = typeof view.title === "string" ? view.title : void 0;
      const state2 = String(view.state ?? "OPEN").toLowerCase();
      if (view.isDraft !== true) {
        return {
          provider: info.provider,
          backend: "cli",
          alreadyReady: true,
          state: state2,
          title: title2
        };
      }
      const lease = beginLimit(key, true);
      const result = await exec(program, ["pr", "ready", String(number), "--repo", String(remote.slug)], { cwd: root, signal });
      if (result.code !== 0) {
        const error = ghFailure(result.stderr, program);
        if (error.code === "forge/rate-limited") {
          throw rateLimitedError("GitHub", rateLimits.recordRateLimit(key, lease));
        }
        throw error;
      }
      rateLimits.recordSuccess(key, lease);
      return {
        provider: info.provider,
        backend: "cli",
        alreadyReady: false,
        state: "open",
        title: title2
      };
    }
    const node = asRecord3(await rest(`/repos/${remote.slug}/pulls/${number}`, { signal, interactive: true }));
    const title = typeof node.title === "string" ? node.title : void 0;
    const state = String(node.state ?? "open").toLowerCase();
    if (node.draft !== true) {
      return {
        provider: info.provider,
        backend: "rest",
        alreadyReady: true,
        state,
        title
      };
    }
    const value = await token();
    if (value.length === 0) {
      throw new CommandError("forge/not-signed-in", "C\u1EA7n \u0111\u0103ng nh\u1EADp GitHub \u0111\u1EC3 \u0111\u01B0a pull request ra kh\u1ECFi tr\u1EA1ng th\xE1i nh\xE1p");
    }
    const id = typeof node.node_id === "string" ? node.node_id : "";
    let response;
    try {
      response = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
          authorization: `Bearer ${value}`,
          "content-type": "application/json",
          "user-agent": "dsh-personal-hub"
        },
        body: JSON.stringify({
          query: "mutation($id:ID!){markPullRequestReadyForReview(input:{pullRequestId:$id}){pullRequest{isDraft}}}",
          variables: { id }
        }),
        ...signal === void 0 ? {} : { signal }
      });
    } catch (error) {
      throw new CommandError("forge/offline", `Kh\xF4ng g\u1ECDi \u0111\u01B0\u1EE3c GitHub: ${messageOf4(error)}`);
    }
    if (response.status === 401 || response.status === 403) {
      throw new CommandError("forge/not-signed-in", "Token GitHub kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c kh\xF4ng c\xF3 quy\u1EC1n ch\u1EC9nh s\u1EEDa pull request");
    }
    if (!response.ok) {
      throw new CommandError("review/ready-failed", `GitHub t\u1EEB ch\u1ED1i \u0111\u01B0a pull request ra kh\u1ECFi tr\u1EA1ng th\xE1i nh\xE1p (HTTP ${response.status})`);
    }
    let payload;
    try {
      const parsed = await response.json();
      payload = asRecord3(parsed);
    } catch {
      throw new CommandError("review/ready-failed", "GitHub tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c");
    }
    const errors = asArray(payload.errors);
    if (errors.length > 0) {
      const first = asRecord3(errors[0]);
      throw new CommandError("review/ready-failed", String(first.message ?? "GitHub t\u1EEB ch\u1ED1i y\xEAu c\u1EA7u"));
    }
    const isDraft = asRecord3(asRecord3(payload.data).markPullRequestReadyForReview).pullRequest;
    if (asRecord3(isDraft).isDraft !== false) {
      throw new CommandError("review/ready-failed", "Pull request v\u1EABn \u1EDF tr\u1EA1ng th\xE1i nh\xE1p sau khi c\u1EADp nh\u1EADt");
    }
    return {
      provider: info.provider,
      backend: "rest",
      alreadyReady: false,
      state: "open",
      title
    };
  }
  async function pullState2({ root, remote, number, signal }) {
    const info = await describe({ root, remote, signal });
    if (info.available !== true) return null;
    if (info.provider === "gitlab") {
      const project = gitlabProject(remote);
      const node2 = asRecord3(await gitlabRequest(info, remote, `projects/${project}/merge_requests/${number}`, { signal }));
      return {
        number: Number(node2.iid) || number,
        state: gitlabState(node2.state),
        url: String(node2.web_url ?? ""),
        mergedAt: typeof node2.merged_at === "string" ? node2.merged_at : null
      };
    }
    if (info.backend === "cli") {
      const raw = await ghJson(info, [
        "pr",
        "view",
        String(number),
        "--repo",
        String(remote.slug),
        "--json",
        STATE_FIELDS
      ], { cwd: root, signal });
      const node2 = asRecord3(raw);
      const pull2 = normalizePull(node2);
      return {
        number: pull2.number,
        state: pull2.state,
        url: pull2.url,
        mergedAt: typeof node2.mergedAt === "string" ? node2.mergedAt : null
      };
    }
    const node = asRecord3(await rest(`/repos/${remote.slug}/pulls/${number}`, { signal }));
    const pull = normalizePull(restPull(node));
    return {
      number: pull.number,
      state: pull.state,
      url: pull.url,
      mergedAt: typeof node.merged_at === "string" ? node.merged_at : null
    };
  }
  return {
    describe,
    listPulls,
    pullDetail,
    pullForBranch,
    listIssues,
    issueDetail,
    defaultBase,
    createPull,
    mergePull,
    pullState: pullState2,
    reviewPull,
    markPullReady
  };
}
var STATE_FIELDS = ["number", "url", "state", "isDraft", "mergedAt", "headRefName", "baseRefName", "mergeable"].join(",");
function firstUrl(text3) {
  const match = /https?:\/\/[^\s'"]+/.exec(String(text3 ?? ""));
  return match?.[0] ?? null;
}
function firstString(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) return value.trim();
  }
  return null;
}
function firstLine3(text3) {
  return String(text3 ?? "").split("\n").map((line) => line.trim()).find((line) => line.length > 0) ?? "";
}
function numberFromUrl(url) {
  const match = /\/(?:pull|pulls|merge_requests)\/(\d+)/.exec(String(url ?? ""));
  return match === null ? null : Number.parseInt(match[1], 10);
}
function restPull(item) {
  const node = asRecord3(item);
  const user = asRecord3(node.user);
  const head = asRecord3(node.head);
  const base = asRecord3(node.base);
  return {
    number: node.number,
    title: node.title,
    state: node.state,
    isDraft: node.draft === true,
    url: node.html_url,
    author: { login: user.login },
    headRefName: head.ref,
    baseRefName: base.ref,
    createdAt: node.created_at,
    updatedAt: node.updated_at,
    mergedAt: node.merged_at,
    closedAt: node.closed_at,
    additions: node.additions,
    deletions: node.deletions,
    changedFiles: node.changed_files,
    mergeable: node.mergeable === true ? "MERGEABLE" : node.mergeable === false ? "CONFLICTING" : void 0,
    reviewDecision: node.reviewDecision,
    comments: node.comments,
    labels: node.labels
  };
}
function restIssue(item) {
  const node = asRecord3(item);
  const user = asRecord3(node.user);
  return {
    number: node.number,
    title: node.title,
    state: node.state,
    url: node.html_url,
    author: { login: user.login },
    createdAt: node.created_at,
    updatedAt: node.updated_at,
    closedAt: node.closed_at,
    comments: node.comments,
    labels: node.labels
  };
}
function asArray(value) {
  return Array.isArray(value) ? value : [];
}
function asRecord3(value) {
  return value !== null && typeof value === "object" ? value : {};
}
function messageOf4(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/lib/pr-draft.ts
var MAX_TITLE_LENGTH = 140;
var MAX_BODY_LENGTH = 24e3;
var LANGUAGES = /* @__PURE__ */ new Map([
  ["vi", "Vietnamese"],
  ["en", "English"],
  ["zh", "Chinese"],
  ["ja", "Japanese"],
  ["es", "Spanish"],
  ["fr", "French"],
  ["de", "German"],
  ["ru", "Russian"],
  ["pt", "Portuguese"]
]);
function changeRequestSystemPrompt(locale = "en") {
  const language = languageName(locale);
  return [
    "You are a senior engineer writing the title and description of a pull request that is about to be opened against its base branch.",
    "You receive JSON: the branch, its base, how many commits it adds, the commit subjects, the changed files with line counts, and a unified diff. The diff is the source of truth; commit subjects may be terse or written in another language.",
    'Answer with one JSON object and nothing else: {"title": string, "body": string}.',
    `The title is one line of at most 90 characters in ${language}, without a trailing period. Name the concrete user-visible change the whole diff makes, not just one commit. Never copy a commit subject, never begin with a commit prefix such as "chore:", "ci:", or "build:", and ignore merge commits or commits that only record an empty diff or bookkeeping. Never use a generic title such as "Update files", "Changes", "Fix bug", "WIP", or the branch name, and never append a pull-request or issue number.`,
    `The body is Markdown written in ${language}. It has exactly three sections, in this order, with their headings translated into ${language}:`,
    "1. a short summary paragraph (two to four sentences) that says what changes and why, supported by the diff;",
    '2. a "Changes" section with three to six bullets, each naming the affected file, module, or behavior and what changed;',
    '3. a "Testing" section with bullets describing how the change was verified according to the input; when the input shows no tests or verification, say plainly that tests were not run.',
    "Keep paths, identifiers, commands, and commit hashes verbatim. Do not repeat the title as the first line of the body.",
    "Describe only what the diff and commits show. Never invent a file, a test, a reason, a reviewer, an issue number, or a benchmark result.",
    'Do not quote the raw diff, add checklists, emojis, badges, or a "Generated by" line, and do not mention that an AI wrote this.'
  ].join("\n");
}
function languageName(locale) {
  return LANGUAGES.get(String(locale ?? "").slice(0, 2).toLowerCase()) ?? "English";
}
function buildChangeRequestInput(facts) {
  const payload = {
    branch: facts.branch,
    base: facts.base,
    ahead: Number(facts.ahead) || (facts.commits?.length ?? 0),
    commits: (facts.commits ?? []).map((commit) => ({
      subject: commit.subject,
      ...commit.author === void 0 ? {} : { author: commit.author }
    })),
    files: (facts.files ?? []).map((file) => ({
      path: file.path,
      additions: file.additions,
      deletions: file.deletions
    })),
    fileCount: (facts.files ?? []).length,
    diffTruncated: facts.truncated === true,
    diff: facts.diff ?? ""
  };
  return [
    `Draft the pull request that opens ${facts.branch} against ${facts.base}. Read the diff before writing.`,
    "```json",
    JSON.stringify(payload),
    "```",
    "Answer with the JSON object only."
  ].join("\n");
}
function parseChangeRequestDraft(text3, options = {}) {
  const raw = String(text3 ?? "").trim();
  const fallbackTitle = normalizeTitle(options.fallbackTitle ?? "");
  if (raw.length === 0) {
    return { title: fallbackTitle, body: "", parsed: "fallback" };
  }
  const jsonText = extractJsonObject(raw);
  if (jsonText !== null) {
    try {
      const value = JSON.parse(jsonText);
      const record4 = value !== null && typeof value === "object" ? value : {};
      const title2 = normalizeTitle(String(record4.title ?? ""));
      const body = normalizeBody(String(record4.body ?? record4.description ?? ""));
      if (title2.length > 0) return { title: title2, body, parsed: "json" };
      if ("title" in record4 || "body" in record4 || "description" in record4) {
        return { title: fallbackTitle, body, parsed: "fallback" };
      }
    } catch {
    }
  }
  const lines = raw.split(/\r?\n/);
  const titleLine = lines.find((line) => line.trim().length > 0) ?? "";
  const title = normalizeTitle(stripMarkdown(titleLine));
  if (title.length === 0) {
    return { title: fallbackTitle, body: stripFence(raw), parsed: "fallback" };
  }
  const rest = lines.slice(lines.indexOf(titleLine) + 1).join("\n").trim();
  return { title, body: normalizeBody(stripFence(rest)), parsed: "text" };
}
function extractJsonObject(text3) {
  const unwrapped = stripFence(text3);
  const start = unwrapped.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < unwrapped.length; index += 1) {
    const character = unwrapped[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') inString = false;
      continue;
    }
    if (character === '"') inString = true;
    else if (character === "{") depth += 1;
    else if (character === "}") {
      depth -= 1;
      if (depth === 0) return unwrapped.slice(start, index + 1);
    }
  }
  return null;
}
function stripFence(text3) {
  const trimmed = String(text3 ?? "").trim();
  const fenced = /^```[A-Za-z0-9_-]*\s*\n([\s\S]*?)\n?```$/.exec(trimmed);
  return fenced === null ? trimmed : fenced[1].trim();
}
function normalizeTitle(text3) {
  const single = String(text3 ?? "").replace(/\s+/g, " ").replace(/^#+\s*/, "").replace(/^["'`]+|["'`]+$/g, "").replace(/^\*{1,3}(.*?)\*{1,3}$/, "$1").trim();
  return single.length <= MAX_TITLE_LENGTH ? single : `${single.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}\u2026`;
}
function normalizeBody(text3) {
  const body = String(text3 ?? "").replace(/\r\n/g, "\n").trim();
  if (body.length <= MAX_BODY_LENGTH) return body;
  return `${body.slice(0, MAX_BODY_LENGTH - 1).trimEnd()}\u2026`;
}
var GENERIC_TITLE = /^(update|updates|change|changes|fix|fixes|bug ?fix|wip|tmp|temp|test|tests|patch|misc|miscellaneous|edit|edits|refactor)(\s+(files?|code|stuff|things?|bugs?|changes?|repo|project|branch|panel))?$/i;
var MERGE_TITLE = /^merge\b/i;
var EMPTY_CHANGE_TITLE = /(?:không có thay đổi|không thay đổi|chưa có thay đổi|no changes?|nothing (?:to )?(?:commit|change)|empty (?:diff|staged)|dàn dựng rỗng|staged rỗng|diff rỗng)/i;
function titleIsUseful(title, branch = "") {
  const clean = normalizeTitle(title);
  if (clean.length < 12) return false;
  if (GENERIC_TITLE.test(clean)) return false;
  if (MERGE_TITLE.test(clean)) return false;
  if (EMPTY_CHANGE_TITLE.test(clean)) return false;
  if (branch.length > 0 && clean.toLowerCase() === branch.trim().toLowerCase()) return false;
  return true;
}
function basenameOf(path) {
  const normalized = String(path ?? "").replace(/[\\/]+$/, "");
  const index = Math.max(normalized.lastIndexOf("/"), normalized.lastIndexOf("\\"));
  return index < 0 ? normalized : normalized.slice(index + 1);
}
function branchTitle(branch) {
  const slug = String(branch ?? "").split("/").slice(-1)[0]?.trim() ?? "";
  if (slug.length < 4) return "";
  if (["main", "master", "develop", "development", "dev"].includes(slug.toLowerCase())) return "";
  if (/^dsh[-_][0-9a-f]{6,}/i.test(slug) || /^[0-9a-f]{16,}$/i.test(slug)) return "";
  if (!/[a-z]/i.test(slug)) return "";
  const words = slug.replace(/[-_.]+/g, " ").replace(/\s+/g, " ").trim();
  if (words.length < 4) return "";
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}
function offlineTitle(facts, vietnamese) {
  const branch = String(facts.branch ?? "");
  const meaningful = (facts.commits ?? []).find((commit) => titleIsUseful(commit.subject, branch));
  if (meaningful !== void 0) return normalizeTitle(meaningful.subject);
  const fromBranch = branchTitle(branch);
  if (fromBranch.length > 0) return fromBranch;
  const files = facts.files ?? [];
  if (files.length > 0) {
    const biggest = files.reduce((best, file) => {
      const size = file.additions + file.deletions;
      const bestSize = best.additions + best.deletions;
      return size > bestSize ? file : best;
    });
    const name2 = basenameOf(biggest.path);
    if (name2.length > 0) return vietnamese ? `C\u1EADp nh\u1EADt ${name2}` : `Update ${name2}`;
  }
  return vietnamese ? `G\u1ED9p ${branch} v\xE0o ${facts.base}` : `Merge ${branch} into ${facts.base}`;
}
function draftIsUsable(title, body, branch = "") {
  const cleanTitle = normalizeTitle(title);
  const cleanBody = normalizeBody(body);
  if (!titleIsUseful(cleanTitle, branch)) return false;
  if (cleanBody.length < 80) return false;
  if (!cleanBody.includes("\n")) return false;
  if (!(/^#{1,3}\s+\S/m.test(cleanBody) || /^\s*[-*+]\s+\S/m.test(cleanBody))) return false;
  return cleanBody !== cleanTitle;
}
function stripMarkdown(text3) {
  return String(text3 ?? "").replace(/^[-*+]\s+/, "").replace(/^\*\*(.*)\*\*$/, "$1").trim();
}
function offlineDraft(facts, locale = "en") {
  const vietnamese = languageName(locale) === "Vietnamese";
  const commits = facts.commits ?? [];
  const files = facts.files ?? [];
  const title = normalizeTitle(offlineTitle(facts, vietnamese));
  const lines = vietnamese ? [
    commits.length === 0 ? `M\u1EDF thay \u0111\u1ED5i t\u1EEB \`${facts.branch}\` v\xE0o \`${facts.base}\`.` : `Nh\xE1nh \`${facts.branch}\` g\u1ED9p ${commits.length} commit v\xE0o \`${facts.base}\`.`,
    "",
    "## Thay \u0111\u1ED5i",
    ...files.slice(0, 20).map((file) => `- \`${file.path}\` (+${file.additions} \u2212${file.deletions})`)
  ] : [
    commits.length === 0 ? `Open the change from \`${facts.branch}\` into \`${facts.base}\`.` : `Branch \`${facts.branch}\` adds ${commits.length} commit${commits.length === 1 ? "" : "s"} over \`${facts.base}\`.`,
    "",
    "## Changes",
    ...files.slice(0, 20).map((file) => `- \`${file.path}\` (+${file.additions} \u2212${file.deletions})`)
  ];
  if (files.length > 20) lines.push(vietnamese ? `- \u2026 v\xE0 ${files.length - 20} t\u1EC7p kh\xE1c` : `- \u2026 and ${files.length - 20} more files`);
  if (commits.length > 1) {
    lines.push("", vietnamese ? "## Commit" : "## Commits", ...commits.slice(0, 20).map((commit) => `- ${commit.subject}`));
  }
  lines.push("", vietnamese ? "## Ki\u1EC3m th\u1EED" : "## Testing", vietnamese ? "- Ch\u01B0a ch\u1EA1y ki\u1EC3m th\u1EED cho thay \u0111\u1ED5i n\xE0y." : "- Tests were not run for this change.");
  return { title, body: normalizeBody(lines.join("\n")) };
}
async function draftChangeRequest({
  llm,
  route,
  sessionId = "",
  facts,
  branch,
  base,
  locale,
  config,
  signal,
  logger
}) {
  const fallback = {
    ...offlineDraft({ branch, base, commits: facts.commits ?? [], files: facts.files ?? [] }, locale ?? "en"),
    source: "commits",
    model: null
  };
  if (llm === void 0 || typeof llm.prepareCall !== "function") return { ...fallback, error: "model-unavailable" };
  if (route === null || typeof route?.provider !== "string" || typeof route?.model !== "string") {
    return { ...fallback, error: "model-unavailable" };
  }
  const timeoutMs = Math.max(5e3, Number(config?.timeoutMs) || 9e4);
  const deadline = AbortSignal.timeout(timeoutMs);
  const combined = signal === void 0 ? deadline : AbortSignal.any([signal, deadline]);
  try {
    const system = changeRequestSystemPrompt(locale);
    const baseInput = buildChangeRequestInput({
      branch,
      base,
      ahead: facts.ahead,
      commits: facts.commits ?? [],
      files: facts.files ?? [],
      diff: facts.diff ?? "",
      truncated: facts.truncated === true
    });
    let chosen = null;
    const ask = async (note) => {
      const call = await llm.prepareCall(
        { provider: route.provider, model: route.model, maxTokens: Number(config?.maxOutputTokens) || 4096 },
        combined,
        (controls, model) => {
          const efforts = model?.reasoning?.efforts;
          const effort = efforts?.[0]?.id;
          return effort === void 0 ? controls : { ...controls, reasoningEffort: effort };
        }
      );
      chosen = typeof call.config?.reasoningEffort === "string" ? call.config.reasoningEffort : null;
      let streamed = "";
      const blocks = [];
      for await (const chunk of call.stream({
        ...call.config,
        messages: [{ role: "user", content: [{ type: "text", text: note.length === 0 ? baseInput : `${baseInput}

${note}` }] }],
        system,
        ...sessionId.length === 0 ? {} : { sessionId },
        signal: combined
      })) {
        if (chunk?.type === "text-delta" && typeof chunk.text === "string") streamed += chunk.text;
        else if (chunk?.type === "block-end" && chunk.block?.type === "text" && typeof chunk.block.text === "string") {
          blocks.push(chunk.block.text);
        }
      }
      return parseChangeRequestDraft(blocks.length > 0 ? blocks.join("\n") : streamed, { fallbackTitle: fallback.title });
    };
    let draft = await ask("");
    if (!draftIsUsable(draft.title, draft.body, branch)) {
      logger?.warn?.("pr: the first change-request draft was unusable, retrying");
      draft = await ask([
        "Your previous answer was not usable as a pull request description.",
        `Return the JSON object again with a concrete title that names this change (not "Update", "Changes", "${branch}", a merge message, or a commit subject)`,
        "and a body of at least three sentences plus the three required sections and their bullets, written in the requested language."
      ].join(" "));
    }
    if (draft.parsed === "fallback") return { ...fallback, error: "unparsed-answer" };
    if (!draftIsUsable(draft.title, draft.body, branch)) return { ...fallback, error: "unusable-answer" };
    return {
      title: draft.title,
      body: draft.body,
      source: "model",
      model: `${route.provider}/${route.model}`,
      chosen
    };
  } catch (error) {
    if (signal?.aborted === true) throw error;
    logger?.warn?.("pr: the change-request draft failed: %s", messageOf5(error));
    return { ...fallback, error: messageOf5(error) };
  }
}
function messageOf5(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/lib/commit-draft.ts
var MAX_SUBJECT_LENGTH = 72;
var LANGUAGES2 = /* @__PURE__ */ new Map([
  ["vi", "Vietnamese"],
  ["en", "English"],
  ["zh", "Chinese"],
  ["ja", "Japanese"],
  ["es", "Spanish"],
  ["fr", "French"],
  ["de", "German"],
  ["ru", "Russian"],
  ["pt", "Portuguese"]
]);
function commitSystemPrompt(locale = "en") {
  const language = LANGUAGES2.get(String(locale ?? "").slice(0, 2).toLowerCase()) ?? "English";
  return [
    "You write Git commit messages for the changes in a repository.",
    "You receive JSON describing the branch, the changed files, the recent commit subjects, and a diff excerpt.",
    'Answer with one JSON object and nothing else: {"subject": string, "body": string}.',
    `The subject is one imperative line under ${MAX_SUBJECT_LENGTH} characters, with no trailing period, naming what the commit does.`,
    'Do not add a conventional-commit prefix such as "feat:" or "fix:" unless the recent subjects in the repository use one.',
    "The body is optional plain text wrapped at 72 columns: it explains what changed and why, not how it was implemented.",
    `Write the message in ${language} unless the recent subjects are clearly written in another language, in which case follow the recent subjects.`,
    "Describe only what the supplied diff shows. Never invent a file, a test, or a reason."
  ].join("\n");
}
function buildCommitInput(facts) {
  const payload = {
    branch: facts.branch,
    files: (facts.files ?? []).map((file) => ({
      path: file.path,
      additions: file.additions,
      deletions: file.deletions
    })),
    recentSubjects: facts.recentSubjects ?? [],
    diffTruncated: facts.truncated === true,
    diff: facts.diff ?? ""
  };
  return [
    `Draft the commit message for the staged changes on ${facts.branch}:`,
    "```json",
    JSON.stringify(payload),
    "```",
    "Answer with the JSON object only."
  ].join("\n");
}
function parseCommitDraft(text3, options = {}) {
  const raw = String(text3 ?? "").trim();
  const fallbackSubject = cleanSubjectLine(options.fallbackSubject ?? "");
  if (raw.length === 0) {
    return { subject: fallbackSubject, body: "", parsed: "fallback" };
  }
  const jsonText = extractJsonObject(raw);
  if (jsonText !== null) {
    try {
      const value = JSON.parse(jsonText);
      const record4 = value !== null && typeof value === "object" ? value : {};
      const subject2 = cleanSubjectLine(String(record4.subject ?? record4.title ?? ""));
      const body = normalizeCommitBody(String(record4.body ?? record4.description ?? ""));
      if (subject2.length > 0) return { subject: subject2, body, parsed: "json" };
      if ("subject" in record4 || "title" in record4 || "body" in record4 || "description" in record4) {
        return { subject: fallbackSubject, body, parsed: "fallback" };
      }
    } catch {
    }
  }
  const lines = raw.split(/\r?\n/);
  const subjectLine = lines.find((line) => line.trim().length > 0) ?? "";
  const subject = cleanSubjectLine(subjectLine);
  if (subject.length === 0) {
    return { subject: fallbackSubject, body: stripFence(raw), parsed: "fallback" };
  }
  const rest = lines.slice(lines.indexOf(subjectLine) + 1).join("\n").trim();
  return { subject, body: normalizeCommitBody(stripFence(rest)), parsed: "text" };
}
function sanitizeCommitMessage(text3, maxSubjectLength = MAX_SUBJECT_LENGTH) {
  const lines = String(text3 ?? "").replace(/\r\n/g, "\n").trim().split("\n");
  const subject = cleanSubjectLine(lines[0] ?? "", maxSubjectLength);
  const body = normalizeCommitBody(lines.slice(1).join("\n"));
  return { subject, body };
}
function fallbackCommitMessage(files) {
  const list = files ?? [];
  const subject = list.length === 0 ? "Update project files" : list.length === 1 ? `Update ${basenameOf2(list[0].path)}` : `Update ${list.length} files`;
  const body = list.slice(0, 20).map((file) => `- ${file.path}`).join("\n");
  return { subject, body };
}
async function draftCommitMessage(options) {
  const {
    llm,
    route,
    sessionId = "",
    branch,
    files,
    diff,
    truncated = false,
    recentSubjects,
    locale,
    config,
    signal,
    logger
  } = options;
  const fallback = fallbackCommitMessage(files ?? []);
  const fallbackResult = {
    message: composeMessage(fallback),
    subject: fallback.subject,
    body: fallback.body,
    source: "fallback",
    model: null
  };
  if (!isLlmService(llm)) return { ...fallbackResult, error: "model-unavailable" };
  if (route === null || typeof route.provider !== "string" || typeof route.model !== "string") {
    return { ...fallbackResult, error: "model-unavailable" };
  }
  if (config?.enabled === false) return { ...fallbackResult, error: "model-unavailable" };
  const timeoutMs = Math.max(5e3, Number(config?.timeoutMs) || 6e4);
  const deadline = AbortSignal.timeout(timeoutMs);
  const combined = signal === void 0 ? deadline : AbortSignal.any([signal, deadline]);
  try {
    const call = await llm.prepareCall(
      { provider: route.provider, model: route.model, maxTokens: Number(config?.maxOutputTokens) || 512 },
      combined,
      (controls, model) => {
        const efforts = model?.reasoning?.efforts;
        const effort = efforts?.[0]?.id;
        return effort === void 0 ? controls : { ...controls, reasoningEffort: effort };
      }
    );
    const system = commitSystemPrompt(locale);
    const input = buildCommitInput({
      branch,
      files: files ?? [],
      recentSubjects: recentSubjects ?? [],
      diff: diff ?? "",
      truncated
    });
    let streamed = "";
    const blocks = [];
    for await (const chunk of call.stream({
      ...call.config,
      messages: [{ role: "user", content: [{ type: "text", text: input }] }],
      system,
      ...sessionId.length === 0 ? {} : { sessionId },
      signal: combined
    })) {
      if (chunk?.type === "text-delta" && typeof chunk.text === "string") streamed += chunk.text;
      else if (chunk?.type === "block-end" && chunk.block?.type === "text" && typeof chunk.block.text === "string") {
        blocks.push(chunk.block.text);
      }
    }
    const draft = parseCommitDraft(blocks.length > 0 ? blocks.join("\n") : streamed, { fallbackSubject: fallback.subject });
    if (draft.parsed === "fallback") return { ...fallbackResult, error: "unparsed-answer" };
    const cleaned = sanitizeCommitMessage(
      draft.body.length > 0 ? `${draft.subject}

${draft.body}` : draft.subject,
      config?.maxSubjectLength
    );
    const subject = cleaned.subject.length > 0 ? cleaned.subject : fallback.subject;
    const body = cleaned.body.length > 0 ? cleaned.body : fallback.body;
    return {
      message: composeMessage({ subject, body }),
      subject,
      body,
      source: "model",
      model: `${route.provider}/${route.model}`
    };
  } catch (error) {
    if (signal?.aborted === true) throw error;
    logger?.warn?.("git: the commit-message draft failed: %s", messageOf6(error));
    return { ...fallbackResult, error: messageOf6(error) };
  }
}
function cleanSubjectLine(text3, maxSubjectLength = MAX_SUBJECT_LENGTH) {
  const single = String(text3 ?? "").replace(/^[-*+]\s+/, "").replace(/^\d+[.)]\s+/, "").replace(/^#+\s*/, "").replace(/\s+/g, " ").replace(/^["'`]+|["'`]+$/g, "").replace(/^\*{1,3}(.*?)\*{1,3}$/, "$1").trim().replace(/\.+$/, "").trim();
  const limit = Math.max(1, Math.trunc(maxSubjectLength));
  return single.length <= limit ? single : `${single.slice(0, limit - 1).trimEnd()}\u2026`;
}
function normalizeCommitBody(text3) {
  return String(text3 ?? "").replace(/\r\n/g, "\n").trim();
}
function composeMessage({ subject, body }) {
  return body.length > 0 ? `${subject}

${body}` : subject;
}
function basenameOf2(path) {
  const normalized = String(path ?? "").replace(/[\\/]+$/, "");
  const index = Math.max(normalized.lastIndexOf("/"), normalized.lastIndexOf("\\"));
  return index < 0 ? normalized : normalized.slice(index + 1);
}
function isLlmService(value) {
  return value !== null && typeof value === "object" && typeof value.prepareCall === "function";
}
function messageOf6(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/lib/merge-watch.ts
import { resolve as resolve5 } from "node:path";
var MIN_CHECK_MS = 15e3;
var SETTLE_RETRY_LIMIT = 5;
function isPullSet(value) {
  if (value === null || typeof value !== "object") return false;
  const repos = value.repos;
  return repos !== null && typeof repos === "object" && !Array.isArray(repos);
}
function pullSlots(pulls) {
  const slots = [];
  for (const [sessionId, value] of Object.entries(pulls ?? {})) {
    if (isPullSet(value)) {
      for (const [repoId, binding] of Object.entries(value.repos)) {
        if (binding !== null && typeof binding === "object") slots.push({ sessionId, repoId, set: value, binding });
      }
    } else if (value !== null && typeof value === "object") {
      slots.push({ sessionId, binding: value });
    }
  }
  return slots;
}
function readBinding(value, repoId) {
  if (value === void 0) return void 0;
  if (isPullSet(value)) return repoId === void 0 ? void 0 : value.repos[repoId];
  return repoId === void 0 ? value : void 0;
}
function writeSlot(state, sessionId, repoId, patch) {
  state.pulls ??= {};
  const current = state.pulls[sessionId];
  if (repoId === void 0) {
    if (isPullSet(current)) {
      state.pulls[sessionId] = {
        ...current,
        repos: { ...current.repos, primary: { ...current.repos.primary, ...patch } }
      };
    } else {
      state.pulls[sessionId] = { ...current ?? {}, ...patch };
    }
    return;
  }
  const set = isPullSet(current) ? current : { repos: current !== void 0 ? { primary: current } : {} };
  state.pulls[sessionId] = {
    ...set,
    repos: { ...set.repos, [repoId]: { ...set.repos[repoId] ?? {}, ...patch } }
  };
}
function mergedCleanup(config, facts = {}) {
  const settings = config ?? {};
  const active = settings.enabled === true;
  const removeWorktree2 = active && settings.removeWorktree !== false && facts.hasWorktree === true;
  return {
    removeWorktree: removeWorktree2,
    deleteBranch: removeWorktree2 && settings.deleteBranch === true,
    archiveSession: active && settings.archiveSession !== false,
    active
  };
}
function samePath(left, right) {
  if (left.length === 0 || right.length === 0) return false;
  const one = resolve5(left);
  const other = resolve5(right);
  return process.platform === "win32" ? one.toLowerCase() === other.toLowerCase() : one === other;
}
function checkoutOwnsBinding(binding, checkout) {
  if (checkout === null || checkout === void 0) return false;
  const path = String(checkout.path ?? "");
  if (path.length === 0) return false;
  const branch = String(checkout.branch ?? "");
  const bound = String(binding?.branch ?? "");
  if (branch.length > 0 && bound !== branch) return false;
  const repositoryRoot = String(checkout.repositoryRoot ?? "");
  const root = String(binding?.root ?? "");
  return samePath(root, path) || repositoryRoot.length > 0 && samePath(root, repositoryRoot);
}
function mayAdoptBranchPull(facts) {
  const state = String(facts.pull?.state ?? "");
  if (state !== "open" && state !== "draft") return false;
  return checkoutOwnsBinding(facts, facts.checkout);
}
var ARCHIVE_REPAIR_WINDOW_MS = 30 * 24 * 60 * 60 * 1e3;
function lostArchives(pulls, archivedIds, now, windowMs = ARCHIVE_REPAIR_WINDOW_MS) {
  const archived = archivedIds instanceof Set ? archivedIds : new Set(archivedIds);
  const lost = [];
  for (const [sessionId, binding] of Object.entries(pulls ?? {})) {
    if (binding === null || typeof binding !== "object") continue;
    if (isPullSet(binding)) {
      if (binding.archived !== true) continue;
      const settledAt = Number(binding.cleanedAt ?? 0);
      if (settledAt <= 0 || now - settledAt > windowMs) continue;
      if (!archived.has(sessionId)) lost.push(sessionId);
      continue;
    }
    if (binding.state !== "merged" || binding.archived !== true) continue;
    if (archived.has(sessionId)) continue;
    const cleanedAt = Number(binding.cleanedAt ?? 0);
    if (cleanedAt <= 0 || now - cleanedAt > windowMs) continue;
    lost.push(sessionId);
  }
  return lost;
}
async function reconcileCheckouts(options) {
  const { store, logger, currentBranch, mergedPulls, track } = options;
  await store.load();
  const byRoot = /* @__PURE__ */ new Map();
  for (const [sessionId, raw] of Object.entries(store.state.worktrees ?? {})) {
    if (raw === null || typeof raw !== "object") continue;
    const record4 = raw;
    const path = typeof record4.path === "string" ? record4.path : "";
    const repositoryRoot = typeof record4.repositoryRoot === "string" ? record4.repositoryRoot : "";
    if (path.length === 0 || repositoryRoot.length === 0) continue;
    const branch = await currentBranch(path).catch(() => null);
    if (branch === null || branch.length === 0) continue;
    if (branch !== String(record4.branch ?? "")) {
      await store.update((current) => {
        const entry = current.worktrees?.[sessionId];
        if (entry !== void 0) entry.branch = branch;
      });
      logger.info("git: the checkout of %s is on %s; updating its record", sessionId, branch);
    }
    const group = byRoot.get(repositoryRoot) ?? [];
    group.push({ sessionId, branch });
    byRoot.set(repositoryRoot, group);
  }
  let bound = 0;
  for (const [repositoryRoot, entries] of byRoot) {
    const pulls = await mergedPulls(repositoryRoot).catch(() => []);
    if (pulls.length === 0) continue;
    for (const entry of entries) {
      const pull = pulls.find((candidate) => candidate.branch === entry.branch);
      if (pull === void 0) continue;
      await track(entry.sessionId, {
        root: repositoryRoot,
        remote: pull.remote,
        number: pull.number,
        url: pull.url,
        branch: entry.branch,
        base: pull.base ?? ""
      });
      bound += 1;
    }
  }
  return bound;
}
function createMergeWatcher({ config, logger, store, forge, runtime, now = Date.now }) {
  const merged = config.merged ?? {};
  const interval = Math.max(MIN_CHECK_MS, Number(merged.checkMs) || 6e4);
  let timer;
  let running = false;
  let disposed = false;
  const archivingSets = /* @__PURE__ */ new Set();
  async function track(sessionId, record4) {
    if (typeof sessionId !== "string" || sessionId.length === 0) return;
    if (record4 === null || typeof record4 !== "object") return;
    const number = Number(record4.number);
    if (!Number.isFinite(number) || number <= 0) return;
    const repoId = typeof record4.repoId === "string" ? record4.repoId.trim() : "";
    await store.load();
    const stored = store.state.worktrees?.[sessionId];
    const checkout = repoId.length > 0 ? stored?.repos?.[repoId] : stored;
    if (checkout !== void 0 && !checkoutOwnsBinding(record4, checkout)) {
      logger.warn(
        "git: ignoring change request %d for %s: branch %s is not its checkout branch %s",
        number,
        sessionId,
        String(record4.branch ?? ""),
        String(checkout.branch ?? "")
      );
      return;
    }
    const slot = repoId.length > 0 ? repoId : void 0;
    const existing = readBinding(store.state.pulls?.[sessionId], slot);
    if (existing !== void 0 && existing.number === number) return;
    await store.update((state) => {
      const previous = readBinding(state.pulls?.[sessionId], slot);
      writeSlot(state, sessionId, slot, {
        ...record4,
        number,
        sessionId,
        repoId: slot,
        trackedAt: previous?.trackedAt ?? now(),
        done: false,
        checkedAt: now(),
        // A different change request starts a new settlement cycle: what the
        // previous one recorded about archiving this Session must not decide
        // this one (a stale `archived: true` hid a chat that was later reopened).
        state: void 0,
        archived: void 0,
        archiveError: void 0,
        worktreeRemoved: void 0,
        branchDeleted: void 0,
        worktreeError: void 0,
        cleanedAt: void 0,
        mergedUrl: void 0,
        attempts: void 0,
        deferred: void 0,
        skipped: void 0
      });
    });
  }
  async function runOnce() {
    if (running || disposed) return;
    if (merged.enabled !== true) return;
    running = true;
    try {
      await store.load();
      const pulls = store.state.pulls ?? {};
      for (const { sessionId, repoId, set, binding } of pullSlots(pulls)) {
        try {
          if (binding.done === true) {
            if (set === void 0) await retrySettledArchive(sessionId, binding);
            continue;
          }
          await settle(sessionId, binding, repoId, set);
        } catch (error) {
          logger.warn("git: merge check for %s failed: %s", sessionId, messageOf7(error));
        }
      }
      for (const [sessionId, value] of Object.entries(pulls)) {
        if (!isPullSet(value)) continue;
        try {
          await maybeArchiveSet(sessionId, value);
        } catch (error) {
          logger.warn("git: multi-repo merge check for %s failed: %s", sessionId, messageOf7(error));
        }
      }
    } finally {
      running = false;
    }
  }
  async function archiveNow(sessionId) {
    try {
      return { archived: await runtime.archiveSession(sessionId) === true };
    } catch (error) {
      logger.warn("git: could not archive %s: %s", sessionId, messageOf7(error));
      return { archived: false, error: messageOf7(error) };
    }
  }
  async function retrySettledArchive(sessionId, record4) {
    if (record4.state !== "merged") return;
    if (typeof record4.archiveError !== "string") return;
    if (!mergedCleanup(merged, {}).archiveSession) return;
    const attempts = Number(record4.attempts) || 0;
    if (attempts >= SETTLE_RETRY_LIMIT) return;
    const result = await archiveNow(sessionId);
    await store.update((value) => {
      const entry = value.pulls?.[sessionId];
      if (entry === void 0) return;
      entry.attempts = attempts + 1;
      entry.checkedAt = now();
      if (result.archived) {
        entry.archived = true;
        entry.archiveError = void 0;
      }
    });
    if (result.archived) logger.info("git: archived %s after its change request merged", sessionId);
  }
  async function settleRepoBinding(sessionId, record4, repoId) {
    const state = await forge.pullState({
      root: record4.root,
      remote: record4.remote,
      number: Number(record4.number)
    });
    if (state === null) return;
    const next = String(state.state ?? "");
    if (next !== "merged") {
      await store.update((value) => {
        writeSlot(value, sessionId, repoId, {
          state: next,
          checkedAt: now(),
          done: next === "closed"
        });
      });
      return;
    }
    const worktrees = store.state.worktrees ?? {};
    const stored = worktrees[sessionId];
    const checkout = stored?.repos?.[repoId];
    if (checkout !== void 0 && !checkoutOwnsBinding(record4, checkout)) {
      logger.warn("git: %s merged but is not the checkout of %s in %s; leaving it alone", String(state.url ?? record4.number), repoId, sessionId);
      await store.update((value) => {
        writeSlot(value, sessionId, repoId, {
          state: "merged",
          done: true,
          skipped: "checkout-mismatch",
          checkedAt: now()
        });
      });
      return;
    }
    await store.update((value) => {
      writeSlot(value, sessionId, repoId, {
        state: "merged",
        done: true,
        cleanedAt: now(),
        mergedUrl: state.url ?? record4.url ?? "",
        attempts: (Number(record4.attempts) || 0) + 1,
        deferred: void 0,
        skipped: void 0
      });
    });
  }
  async function maybeArchiveSet(sessionId, initial) {
    if (archivingSets.has(sessionId)) return;
    const value = store.state.pulls?.[sessionId];
    const set = isPullSet(value) ? value : initial;
    if (set.archived === true) return;
    if ((Number(set.attempts) || 0) >= SETTLE_RETRY_LIMIT) return;
    const stored = store.state.worktrees?.[sessionId];
    if (stored?.kind !== "context") return;
    const materialized = Object.keys(stored.repos ?? {});
    if (materialized.length === 0) return;
    const bindings = materialized.map((repoId) => set.repos[repoId]);
    if (bindings.some((binding) => binding === void 0)) return;
    if (!bindings.every((binding) => String(binding?.state ?? "") === "merged")) return;
    if (!mergedCleanup(merged, { hasWorktree: true }).archiveSession) return;
    archivingSets.add(sessionId);
    try {
      const result = await archiveNow(sessionId);
      if (!result.archived) {
        const busy = runtime.isSessionActive?.(sessionId, stored) === true;
        await store.update((current) => {
          const entry = current.pulls?.[sessionId];
          if (entry === void 0 || !isPullSet(entry)) return;
          entry.archiveError = result.error ?? (busy ? "session-active" : "archive-refused");
          entry.deferred = busy ? "session-active" : void 0;
          entry.attempts = (Number(entry.attempts) || 0) + 1;
          entry.checkedAt = now();
        });
        if (busy) logger.info("git: %s has merged in every repo but is still active; cleanup waits", sessionId);
        return;
      }
      await store.update((current) => {
        const entry = current.pulls?.[sessionId];
        if (entry === void 0 || !isPullSet(entry)) return;
        entry.archived = true;
        entry.archiveError = void 0;
        entry.deferred = void 0;
        entry.cleanedAt = now();
        entry.attempts = (Number(entry.attempts) || 0) + 1;
      });
      logger.info("git: archived %s after all %d repositories merged", sessionId, bindings.length);
      if (mergedCleanup(merged, { hasWorktree: true }).removeWorktree) {
        try {
          await runtime.removeSessionWorktree(stored, sessionId);
        } catch (error) {
          logger.warn("git: could not remove the checkouts of %s: %s", sessionId, messageOf7(error));
        }
      }
    } finally {
      archivingSets.delete(sessionId);
    }
  }
  async function settle(sessionId, record4, repoId, set) {
    if (set !== void 0 && repoId !== void 0) {
      await settleRepoBinding(sessionId, record4, repoId);
      return;
    }
    const state = await forge.pullState({
      root: record4.root,
      remote: record4.remote,
      number: Number(record4.number)
    });
    if (state === null) return;
    const next = String(state.state ?? "");
    if (next === "merged") {
      const worktrees = store.state.worktrees ?? {};
      const checkout = worktrees[sessionId];
      if (checkout !== void 0 && !checkoutOwnsBinding(record4, checkout)) {
        logger.warn(
          "git: %s merged but belongs to branch %s, not the checkout of %s (%s); leaving it alone",
          String(state.url ?? record4.url ?? record4.number ?? ""),
          String(record4.branch ?? ""),
          sessionId,
          String(checkout.branch ?? "")
        );
        await store.update((value) => {
          value.pulls ??= {};
          value.pulls[sessionId] = {
            ...value.pulls[sessionId],
            state: "merged",
            done: true,
            skipped: "checkout-mismatch",
            checkedAt: now()
          };
        });
        return;
      }
      const action = mergedCleanup(merged, { hasWorktree: checkout !== void 0 });
      const outcome = {
        cleanedAt: now(),
        mergedUrl: state.url ?? record4.url ?? "",
        attempts: (Number(record4.attempts) || 0) + 1,
        deferred: void 0,
        skipped: void 0,
        archiveError: void 0,
        worktreeError: void 0
      };
      let archived = false;
      if (action.archiveSession) {
        const result = await archiveNow(sessionId);
        archived = result.archived;
        if (result.error === void 0) outcome.archived = result.archived;
        else outcome.archiveError = result.error;
      }
      const busy = checkout !== void 0 && runtime.isSessionActive?.(sessionId, checkout) === true;
      if (busy && !archived) {
        logger.info("git: %s merged but its Session is still in the checkout; cleanup waits", sessionId);
        await store.update((value) => {
          value.pulls ??= {};
          value.pulls[sessionId] = {
            ...value.pulls[sessionId],
            state: "merged",
            done: false,
            deferred: "session-active",
            checkedAt: now()
          };
        });
        return;
      }
      if (action.removeWorktree) {
        try {
          const removed = await runtime.removeSessionWorktree(worktrees[sessionId], sessionId);
          outcome.worktreeRemoved = removed.removed === true;
          outcome.branchDeleted = removed.branchDeleted === true;
          logger.info("git: removed the worktree of %s after its change request merged", sessionId);
        } catch (error) {
          outcome.worktreeError = messageOf7(error);
          logger.warn("git: could not remove the worktree of %s: %s", sessionId, messageOf7(error));
        }
      }
      const failed = outcome.archiveError !== void 0 || outcome.worktreeError !== void 0;
      const settled2 = !failed || (outcome.attempts ?? 0) >= SETTLE_RETRY_LIMIT;
      await store.update((value) => {
        value.pulls ??= {};
        value.pulls[sessionId] = { ...value.pulls[sessionId], ...outcome, state: "merged", done: settled2, checkedAt: now() };
      });
      return;
    }
    const settled = next === "closed";
    await store.update((value) => {
      value.pulls ??= {};
      value.pulls[sessionId] = {
        ...value.pulls[sessionId],
        state: next,
        checkedAt: now(),
        done: settled
      };
    });
  }
  return {
    track,
    runOnce,
    start() {
      if (timer !== void 0 || disposed) return;
      if (merged.enabled !== true) {
        logger.info("git: merge cleanup is off, so no change request is polled");
        return;
      }
      timer = setInterval(() => {
        void runOnce();
      }, interval);
      timer.unref?.();
      logger.info("git: merge cleanup polls every %d ms", interval);
      void runOnce();
    },
    stop() {
      disposed = true;
      if (timer !== void 0) clearInterval(timer);
      timer = void 0;
    }
  };
}
function messageOf7(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/lib/worktree-cleanup.ts
import { stat as stat5 } from "node:fs/promises";
import { resolve as resolve6 } from "node:path";
var MIN_CHECK_MS2 = 3e5;
var DAY_MS2 = 864e5;
var HOUR_MS = 36e5;
function cleanupDecision(settings, facts) {
  const config = settings ?? {};
  if (config.enabled !== true) return { remove: false, reason: "disabled" };
  if (facts.active === true) return { remove: false, reason: "session-active" };
  const keep = String(config.keepChanges ?? "tracked");
  if (facts.redundant === true) {
    if (facts.localFiles > 0) return { remove: false, reason: "redundant-work" };
    if (facts.commitsAhead > 0) return { remove: false, reason: "redundant-commits" };
    return { remove: true, reason: "redundant-isolation" };
  }
  if (keep === "any" && facts.localFiles > 0) return { remove: false, reason: "local-files" };
  if (keep === "tracked" && facts.trackedChanges > 0) return { remove: false, reason: "uncommitted-changes" };
  const inactiveDays = Number(config.inactiveDays) || 0;
  if (inactiveDays > 0 && facts.ageMs >= inactiveDays * DAY_MS2) {
    return { remove: true, reason: "inactive" };
  }
  const noCommitsHours = Number(config.noCommitsAfterHours) || 0;
  if (config.whenNoCommits === true && facts.commitsAhead === 0 && noCommitsHours > 0 && facts.ageMs >= noCommitsHours * HOUR_MS) {
    return { remove: true, reason: "no-commits" };
  }
  return { remove: false, reason: "kept" };
}
async function inspectWorktree(runner, record4, at = Date.now()) {
  const path = String(record4?.path ?? "");
  const created = Number(record4?.createdAt) || at;
  const info = await stat5(path).catch(() => void 0);
  if (info === void 0) {
    return { missing: true, ageMs: at - created, localFiles: 0, trackedChanges: 0, commitsAhead: 0 };
  }
  const status = await runner.run("git", ["status", "--porcelain=v1", "-z"], { cwd: path });
  const entries = status.code === 0 ? String(status.stdout ?? "").split("\0").filter((entry) => entry.length > 0) : [];
  const trackedChanges = entries.filter((entry) => !entry.startsWith("??")).length;
  const start = String(record4?.start ?? "").length > 0 ? String(record4.start) : String(record4?.base ?? "").length > 0 ? `refs/heads/${String(record4.base)}` : "HEAD";
  const count = await runner.run("git", ["rev-list", "--count", `${start}..HEAD`], { cwd: path });
  const commitsAhead2 = count.code === 0 ? Number.parseInt(String(count.stdout ?? "").trim(), 10) || 0 : 0;
  return {
    missing: false,
    ageMs: Math.max(at - created, at - info.mtimeMs),
    localFiles: entries.length,
    trackedChanges,
    commitsAhead: commitsAhead2
  };
}
async function isRedundantCheckout(runner, record4, originalDirectory) {
  if (record4.kind === "context") return false;
  const path = String(record4.path ?? "");
  const original = String(originalDirectory ?? "").trim();
  if (path.length === 0 || original.length === 0) return false;
  const [root, originalKind, checkoutKind] = await Promise.all([
    locateRepository(runner, original).catch(() => null),
    readCheckoutKind(runner, { path: original }).catch(() => null),
    readCheckoutKind(runner, { path }).catch(() => null)
  ]);
  if (root === null || originalKind?.linked !== true) return false;
  if (originalKind.commonDir === null || checkoutKind?.commonDir === null || checkoutKind === null) return false;
  if (resolve6(originalKind.commonDir) !== resolve6(checkoutKind.commonDir)) return false;
  return !isInside(poolParent(path), root);
}
function createWorktreeCleanup({ runner, config, logger, store, runtime, now = Date.now }) {
  const settings = config?.worktree?.cleanup ?? {};
  const timeoutMs = Number(config?.worktreeTimeoutMs) || 12e4;
  const interval = Math.max(MIN_CHECK_MS2, Number(settings.checkMs) || 36e5);
  let timer;
  let running = false;
  let disposed = false;
  async function runOnce() {
    if (disposed || running) return storedCleanup(store?.state?.cleanup);
    if (settings.enabled !== true) return storedCleanup(store?.state?.cleanup);
    running = true;
    const removed = [];
    const kept = [];
    try {
      await store.load();
      const records = worktreeRecords(store.state);
      for (const [sessionId, value] of Object.entries(records)) {
        if (value === null || typeof value !== "object") continue;
        const record4 = value;
        if (record4.kind === "context") {
          let changed = false;
          const active = runtime.isSessionActive(sessionId, record4);
          for (const [repoId, raw] of Object.entries(record4.repos ?? {})) {
            const checkout = raw;
            try {
              const facts = await inspectWorktree(runner, {
                path: checkout.path,
                branch: checkout.branch,
                repositoryRoot: checkout.repositoryRoot,
                createdAt: checkout.materializedAt ?? record4.createdAt,
                start: checkout.start,
                base: checkout.base
              }, now());
              const decision = cleanupDecision(settings, { ...facts, active });
              if (!decision.remove) {
                kept.push({ sessionId, branch: checkout.branch, reason: decision.reason });
                continue;
              }
              await removeWorktree(runner, {
                repoRoot: String(checkout.repositoryRoot ?? ""),
                path: String(checkout.path ?? ""),
                branch: checkout.branch,
                deleteBranch: settings.deleteBranch === true,
                // The decision above already applied `keepChanges`, so a
                // checkout it lets go may still hold untracked files (or
                // tracked ones under `none`); Git needs the force to remove it.
                force: true,
                timeoutMs
              });
              delete record4.repos[repoId];
              changed = true;
              removed.push({ sessionId, branch: checkout.branch, reason: decision.reason });
              logger.info("git: cleanup removed %s of %s (%s)", String(checkout.branch ?? ""), repoId, decision.reason);
            } catch (error) {
              const reason = error instanceof Error ? error.message : String(error);
              kept.push({ sessionId, branch: checkout.branch, reason: "failed", error: reason });
              logger.warn("git: cleanup kept %s of %s: %s", String(checkout.branch ?? ""), repoId, reason);
            }
          }
          if (changed) {
            await store.update((state) => {
              const worktrees = state.worktrees ?? {};
              state.worktrees = worktrees;
              if (worktrees !== null && typeof worktrees === "object") {
                ;
                worktrees[sessionId] = record4;
              }
            });
            await syncContextManifest2(record4);
          }
          continue;
        }
        try {
          const facts = await inspectWorktree(runner, record4, now());
          const original = typeof runtime.originalDirectory === "function" ? await Promise.resolve(runtime.originalDirectory(sessionId, record4)).catch(() => void 0) : void 0;
          const redundant = original === void 0 ? false : await isRedundantCheckout(runner, record4, original).catch(() => false);
          const decision = cleanupDecision(settings, {
            ...facts,
            redundant,
            active: runtime.isSessionActive(sessionId, record4)
          });
          if (!decision.remove) {
            kept.push({ sessionId, branch: record4.branch, reason: decision.reason });
            continue;
          }
          await removeWorktree(runner, {
            repoRoot: String(record4.repositoryRoot ?? ""),
            path: String(record4.path ?? ""),
            branch: record4.branch,
            deleteBranch: settings.deleteBranch === true,
            // `keepChanges` already decided whether local work blocks the
            // removal; forcing here lets the pass finish the removal it chose.
            force: true,
            timeoutMs
          });
          await store.update((state) => {
            const worktrees = state.worktrees ?? {};
            state.worktrees = worktrees;
            if (worktrees !== null && typeof worktrees === "object") {
              delete worktrees[sessionId];
            }
          });
          removed.push({ sessionId, branch: record4.branch, reason: decision.reason });
          logger.info("git: cleanup removed %s (%s)", String(record4.branch ?? ""), decision.reason);
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          kept.push({ sessionId, branch: record4?.branch, reason: "failed", error: reason });
          logger.warn("git: cleanup kept %s: %s", String(record4?.branch ?? ""), reason);
        }
      }
      const result = { at: now(), removed, kept };
      await store.update((state) => {
        state.cleanup = result;
      });
      return result;
    } finally {
      running = false;
    }
  }
  return {
    runOnce,
    start() {
      if (timer !== void 0 || disposed) return;
      if (settings.enabled !== true) {
        logger.info("git: worktree cleanup is off");
        return;
      }
      timer = setInterval(() => {
        void runOnce();
      }, interval);
      timer.unref?.();
      logger.info("git: worktree cleanup runs every %d ms", interval);
    },
    stop() {
      disposed = true;
      if (timer !== void 0) clearInterval(timer);
      timer = void 0;
    }
  };
}
async function syncContextManifest2(record4) {
  if (record4.kind !== "context" || typeof record4.path !== "string" || record4.path.length === 0) return;
  const info = await stat5(record4.path).catch(() => void 0);
  if (info?.isDirectory() !== true) return;
  const context = {
    kind: "context",
    sessionId: String(record4.sessionId ?? ""),
    workspaceRoot: String(record4.workspaceRoot ?? record4.repositoryRoot ?? ""),
    path: record4.path,
    name: String(record4.name ?? ""),
    createdAt: Number(record4.createdAt) || 0,
    repos: record4.repos ?? {}
  };
  await writeContext(context).catch(() => void 0);
}
function worktreeRecords(state) {
  const value = state.worktrees ?? {};
  return value !== null && typeof value === "object" ? value : {};
}
function storedCleanup(value) {
  return value === void 0 || value === null ? null : value;
}

// src/lib/worktree-name.ts
var BRANCH_PREFIXES = Object.freeze(["feat", "fix", "chore", "docs", "refactor", "test", "perf", "build", "ci"]);
var MAX_SLUG_LENGTH = 40;
var MAX_SLUG_WORDS = 4;
function branchNamingPrompt(instructions = "") {
  const extra = String(instructions ?? "").trim();
  return [
    "You name a Git branch for one coding task inside an existing repository.",
    "You receive the first message of the task as JSON.",
    'Answer with one JSON object and nothing else: {"prefix": string, "slug": string}.',
    `"prefix" is one of: ${BRANCH_PREFIXES.join(", ")}.`,
    `"slug" is ${2}\u2013${MAX_SLUG_WORDS} lowercase English words joined by hyphens that describe the task, at most ${MAX_SLUG_LENGTH} characters.`,
    "Use ASCII letters, digits, and hyphens only. Never include the branch prefix in the slug.",
    extra.length === 0 ? "" : `Additional naming instructions: ${extra}`
  ].filter((line) => line.length > 0).join("\n");
}
function sanitizeBranchSlug(text3, limits = {}) {
  const maxWords = Math.max(1, Number(limits.maxWords) || MAX_SLUG_WORDS);
  const maxLength = Math.max(4, Number(limits.maxLength) || MAX_SLUG_LENGTH);
  const folded = String(text3 ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
  if (folded.length === 0) return "";
  const words = folded.split("-").filter((word) => word.length > 0).slice(0, maxWords);
  let slug = words.join("-");
  if (slug.length > maxLength) {
    slug = slug.slice(0, maxLength).replace(/-+$/g, "");
  }
  return slug;
}
function semanticBranchName({ prefix, slug, fallbackPrefix = "dsh" }) {
  const clean = sanitizeBranchSlug(slug);
  if (clean.length === 0) return "";
  const chosen = String(prefix ?? "").trim().toLowerCase();
  const head = BRANCH_PREFIXES.includes(chosen) ? chosen : sanitizeBranchSlug(fallbackPrefix, { maxWords: 1, maxLength: 16 });
  return head.length > 0 ? `${head}/${clean}` : clean;
}
function parseBranchDraft(text3, options = {}) {
  const raw = String(text3 ?? "").trim();
  if (raw.length === 0) return null;
  const fallbackPrefix = options.fallbackPrefix ?? "dsh";
  const jsonText = extractJsonObject(raw);
  if (jsonText !== null) {
    try {
      const value = JSON.parse(jsonText);
      const branch = semanticBranchName({
        prefix: String(field(value, "prefix") ?? ""),
        slug: String(field(value, "slug") ?? field(value, "name") ?? ""),
        fallbackPrefix
      });
      if (branch.length > 0) {
        return { branch, prefix: branch.split("/")[0], slug: branch.slice(branch.indexOf("/") + 1) };
      }
    } catch {
    }
  }
  const line = stripFence(raw).split(/\r?\n/).map((item) => item.trim()).find((item) => item.length > 0) ?? "";
  const direct = /^([a-z]+)\/([a-z0-9][a-z0-9-]*)$/i.exec(line);
  if (direct !== null) {
    const branch = semanticBranchName({ prefix: direct[1], slug: direct[2], fallbackPrefix });
    if (branch.length > 0) return { branch, prefix: branch.split("/")[0], slug: branch.slice(branch.indexOf("/") + 1) };
  }
  const colon = /^([a-z]+)\s*:\s*(.+)$/i.exec(line);
  if (colon !== null) {
    const branch = semanticBranchName({ prefix: colon[1], slug: colon[2], fallbackPrefix });
    if (branch.length > 0) return { branch, prefix: branch.split("/")[0], slug: branch.slice(branch.indexOf("/") + 1) };
  }
  if (/^[A-Za-z0-9._-]{2,60}$/.test(line)) {
    const bare = semanticBranchName({ prefix: "", slug: line, fallbackPrefix });
    if (bare.length > 0) {
      return { branch: bare, prefix: bare.split("/")[0], slug: bare.slice(bare.indexOf("/") + 1) };
    }
  }
  return null;
}
async function suggestBranchName({ llm, route, text: text3, sessionId = "", instructions = "", fallbackPrefix = "dsh", config, signal, logger }) {
  const message3 = String(text3 ?? "").trim();
  if (llm === void 0 || typeof llm.prepareCall !== "function") return null;
  if (route === null || typeof route?.provider !== "string" || typeof route?.model !== "string") return null;
  if (message3.length === 0) return null;
  const timeoutMs = Math.max(5e3, Number(config?.timeoutMs) || 3e4);
  const deadline = AbortSignal.timeout(timeoutMs);
  const combined = signal === void 0 ? deadline : AbortSignal.any([signal, deadline]);
  try {
    const call = await llm.prepareCall(
      { provider: route.provider, model: route.model, maxTokens: Number(config?.maxOutputTokens) || 200 },
      combined,
      (controls, model) => {
        const effort = firstReasoningEffort(model);
        return effort === void 0 ? controls : { ...controls, reasoningEffort: effort };
      }
    );
    const input = `Name this task from its first message:
${JSON.stringify({ message: message3.slice(0, 2e3) })}`;
    let streamed = "";
    const blocks = [];
    for await (const chunk of call.stream({
      ...call.config,
      messages: [{ role: "user", content: [{ type: "text", text: input }] }],
      system: branchNamingPrompt(instructions),
      ...sessionId.length === 0 ? {} : { sessionId },
      signal: combined
    })) {
      if (chunk?.type === "text-delta" && typeof chunk.text === "string") streamed += chunk.text;
      else if (chunk?.type === "block-end" && chunk.block?.type === "text" && typeof chunk.block.text === "string") {
        blocks.push(chunk.block.text);
      }
    }
    return parseBranchDraft(blocks.length > 0 ? blocks.join("\n") : streamed, { fallbackPrefix });
  } catch (error) {
    if (signal?.aborted === true) throw error;
    logger?.warn?.("git: branch naming failed: %s", error instanceof Error ? error.message : String(error));
    return null;
  }
}
function field(value, name2) {
  return value !== null && typeof value === "object" ? value[name2] : void 0;
}
function firstReasoningEffort(model) {
  if (model === null || typeof model !== "object") return void 0;
  const reasoning = model.reasoning;
  if (reasoning === null || typeof reasoning !== "object") return void 0;
  const efforts = reasoning.efforts;
  if (!Array.isArray(efforts)) return void 0;
  const first = efforts[0];
  return first !== null && typeof first === "object" ? first.id : void 0;
}

// src/lib/session-model.ts
function routeOf(value) {
  if (value === null || typeof value !== "object") return null;
  const record4 = value;
  if (typeof record4.provider !== "string" || typeof record4.model !== "string") return null;
  if (record4.provider.length === 0 || record4.model.length === 0) return null;
  return { provider: record4.provider, model: record4.model };
}
function projectedModelRoute(value) {
  if (value === null || typeof value !== "object") return null;
  const selection = value;
  return routeOf(selection.next) ?? routeOf(selection.pending) ?? routeOf(selection.lastUsed);
}
function resolveSessionModelRoute(ctx, session) {
  if (session !== void 0) {
    const projections = ctx.get("sessionProjections");
    try {
      if (typeof projections?.getProjections === "function") {
        const snapshot = projections.getProjections(session, ["modelSelection"]);
        const routed = projectedModelRoute(snapshot?.values?.modelSelection);
        if (routed !== null) return routed;
      } else if (typeof projections?.stateOf === "function") {
        const routed = projectedModelRoute(projections.stateOf(session, "modelSelection"));
        if (routed !== null) return routed;
      }
    } catch {
    }
  }
  const defaults = ctx.get("agentDefaultModel");
  if (typeof defaults?.currentSelection === "function") {
    return routeOf(defaults.currentSelection());
  }
  return null;
}

// src/lib/repo-set.ts
import { readFile as readFile4, readdir, realpath as realpath3, stat as stat6 } from "node:fs/promises";
import { basename as basename2, isAbsolute as isAbsolute3, join as join7, relative as relative3, resolve as resolve7, sep as sep3 } from "node:path";
var WORKSPACE_MANIFEST = ".dsh-workspace.json";
var IGNORED_DIRECTORIES = /* @__PURE__ */ new Set([
  "node_modules",
  "vendor",
  "dist",
  "build",
  "target",
  "out",
  "coverage",
  "pods",
  "carthage",
  ".venv",
  "venv",
  "env",
  "__pycache__",
  ".next",
  ".nuxt",
  ".turbo",
  ".cache",
  ".gradle",
  ".idea",
  ".vscode"
]);
var DEFAULT_SCAN_DEPTH = 2;
var MAX_SCANNED_DIRECTORIES = 500;
function repoPathKey(value) {
  const normalized = resolve7(String(value ?? ""));
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}
function isPathInside(parent, child) {
  const from = resolve7(parent);
  const to = resolve7(child);
  if (from === to) return true;
  const path = relative3(from, to);
  return path.length > 0 && !path.startsWith("..") && !isAbsolute3(path);
}
async function readWorkspaceManifest(workspaceRoot) {
  const path = join7(workspaceRoot, WORKSPACE_MANIFEST);
  let text3;
  try {
    text3 = await readFile4(path, "utf8");
  } catch {
    return { manifest: {}, path };
  }
  try {
    const parsed = JSON.parse(text3);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { manifest: {}, path, error: `${WORKSPACE_MANIFEST} must hold an object` };
    }
    return { manifest: normalizeManifest(parsed), path };
  } catch (error) {
    return { manifest: {}, path, error: `cannot read ${WORKSPACE_MANIFEST}: ${errorMessage2(error)}` };
  }
}
function normalizeManifest(raw) {
  const manifest = {};
  const strings = (value) => {
    if (!Array.isArray(value)) return void 0;
    const list = value.filter((item) => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
    return list.length > 0 ? list : void 0;
  };
  const record4 = (value) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      if (typeof item === "string" && item.trim().length > 0) out[key] = item.trim();
    }
    return Object.keys(out).length > 0 ? out : void 0;
  };
  const version = typeof raw.version === "number" ? raw.version : void 0;
  if (version !== void 0) manifest.version = version;
  const core = strings(raw.core);
  if (core !== void 0) manifest.core = core;
  const exclude = strings(raw.exclude);
  if (exclude !== void 0) manifest.exclude = exclude;
  const roles = record4(raw.roles);
  if (roles !== void 0) manifest.roles = roles;
  const description = record4(raw.description);
  if (description !== void 0) manifest.description = description;
  const base = record4(raw.base);
  if (base !== void 0) manifest.base = base;
  const remote = record4(raw.remote);
  if (remote !== void 0) manifest.remote = remote;
  if (raw.checkout !== null && typeof raw.checkout === "object" && !Array.isArray(raw.checkout)) {
    const checkout = raw.checkout;
    manifest.checkout = {};
    if (checkout.mode === "lazy" || checkout.mode === "eager" || checkout.mode === "off") {
      manifest.checkout.mode = checkout.mode;
    }
    if (checkout.dirtyMain === "warn" || checkout.dirtyMain === "abort") {
      manifest.checkout.dirtyMain = checkout.dirtyMain;
    }
    if (typeof checkout.enforceIsolation === "boolean") manifest.checkout.enforceIsolation = checkout.enforceIsolation;
  }
  return manifest;
}
async function resolveRepoSet(runner, workspaceRoot, options = {}) {
  const requested = resolve7(String(workspaceRoot ?? ""));
  const canonical = await realpath3(requested).catch(() => requested);
  const read = await readWorkspaceManifest(canonical);
  const warnings = [];
  if (read.error !== void 0) warnings.push(read.error);
  const manifest = read.manifest;
  const inside = await locateRepository(runner, canonical, options.signal).catch(() => null);
  if (inside !== null) {
    const root = await realpath3(resolve7(inside)).catch(() => resolve7(inside));
    const entry = {
      id: basename2(root),
      name: basename2(root),
      root,
      relativePath: ".",
      role: manifest.roles?.[basename2(root)] ?? manifest.roles?.[root] ?? basename2(root),
      description: manifest.description?.[basename2(root)] ?? "",
      core: true,
      available: false,
      source: "root"
    };
    return {
      workspaceRoot: canonical,
      kind: "single",
      repos: [entry],
      warnings,
      manifest,
      manifestPath: read.path,
      insideRepo: true
    };
  }
  const exists = await stat6(canonical).catch(() => void 0);
  if (exists === void 0 || exists.isDirectory() !== true) {
    return {
      workspaceRoot: canonical,
      kind: "none",
      repos: [],
      warnings: [...warnings, `${canonical} is not a directory`],
      manifest,
      manifestPath: read.path,
      insideRepo: false
    };
  }
  const depthLimit = Math.max(1, Math.min(5, Number(options.scanDepth) || DEFAULT_SCAN_DEPTH));
  const found = [];
  const seen = /* @__PURE__ */ new Set();
  let scanned = 0;
  const queue = [{ directory: canonical, depth: 0 }];
  while (queue.length > 0) {
    const current = queue.shift();
    if (options.signal?.aborted) break;
    if (scanned >= MAX_SCANNED_DIRECTORIES) {
      warnings.push(`discovery stopped after ${MAX_SCANNED_DIRECTORIES} directories`);
      break;
    }
    let entries;
    try {
      entries = await readdir(current.directory, { withFileTypes: true });
    } catch {
      continue;
    }
    scanned += 1;
    for (const entry of entries) {
      if (options.signal?.aborted) break;
      const name2 = entry.name;
      const lower = name2.toLowerCase();
      if (name2 === ".git" || lower === WORKSPACE_MANIFEST) continue;
      if (name2.startsWith(".")) continue;
      if (IGNORED_DIRECTORIES.has(lower)) continue;
      const child = join7(current.directory, name2);
      let isDirectory = entry.isDirectory();
      if (entry.isSymbolicLink()) {
        if (options.followSymlinks !== true) continue;
        const info = await stat6(child).catch(() => void 0);
        isDirectory = info?.isDirectory() === true;
      }
      if (!isDirectory) continue;
      const marker = await stat6(join7(child, ".git")).catch(() => void 0);
      if (marker !== void 0) {
        const top = await gitTopLevel(runner, child, options.signal);
        if (top === null) {
          warnings.push(`${child} has a .git entry but git does not report it as a repository root`);
          continue;
        }
        const key = repoPathKey(top);
        if (!seen.has(key)) {
          seen.add(key);
          const relativePath = relative3(canonical, top).split(sep3).join("/");
          const id = relativePath.length > 0 ? relativePath : basename2(top);
          if (isExcluded(manifest, id, basename2(top))) continue;
          found.push({
            id,
            name: basename2(top),
            root: top,
            relativePath: id,
            role: manifest.roles?.[id] ?? manifest.roles?.[basename2(top)] ?? basename2(top),
            description: manifest.description?.[id] ?? "",
            core: true,
            available: false,
            source: "scan"
          });
        }
        continue;
      }
      if (current.depth + 1 < depthLimit) {
        queue.push({ directory: child, depth: current.depth + 1 });
      }
    }
  }
  found.sort((left, right) => left.id.localeCompare(right.id));
  const coreIds = new Set((manifest.core ?? []).map((id) => id.split("\\").join("/")));
  if (coreIds.size > 0) {
    const known = new Set(found.map((repo) => repo.id));
    for (const id of coreIds) {
      if (!known.has(id)) warnings.push(`manifest core entry "${id}" is not a repository in this workspace`);
    }
    for (const repo of found) {
      repo.core = coreIds.has(repo.id) || coreIds.has(repo.name);
      repo.available = !repo.core;
    }
  }
  return {
    workspaceRoot: canonical,
    kind: found.length === 0 ? "none" : "multi",
    repos: found,
    warnings,
    manifest,
    manifestPath: read.path,
    insideRepo: false
  };
}
function isExcluded(manifest, id, name2) {
  return (manifest.exclude ?? []).some((entry) => entry === id || entry === name2);
}
async function gitTopLevel(runner, directory, signal) {
  const top = await locateRepository(runner, directory, signal).catch(() => null);
  if (top === null) return null;
  const canonicalTop = await realpath3(resolve7(top)).catch(() => resolve7(top));
  const canonicalDirectory = await realpath3(resolve7(directory)).catch(() => resolve7(directory));
  return repoPathKey(canonicalTop) === repoPathKey(canonicalDirectory) ? canonicalTop : null;
}
function repoOf(set, id) {
  const wanted = String(id ?? "").trim();
  if (wanted.length === 0) return void 0;
  const direct = set.repos.find((repo) => repo.id === wanted);
  if (direct !== void 0) return direct;
  const byName = set.repos.filter((repo) => repo.name === wanted);
  return byName.length === 1 ? byName[0] : void 0;
}
function defaultRepo(set) {
  if (set.repos.length === 1) return set.repos[0];
  return set.repos.find((repo) => repo.core) ?? set.repos[0];
}
function errorMessage2(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/features/git.ts
var GIT_PATH_PREFIX = "/api/personal-hub-git";
var GITHUB_CREDENTIAL_REF = "DSH_GITHUB_TOKEN";
var GITLAB_CREDENTIAL_REF = "DSH_GITLAB_TOKEN";
var ACTION_RETENTION_MS = 5 * 60 * 1e3;
var ACTION_OUTPUT_LINES = 40;
var COUNT_PAGE = 50;
var RECONCILE_INTERVAL_MS = 5 * 60 * 1e3;
var RECONCILE_MERGE_AGE_MS = 7 * 24 * 60 * 60 * 1e3;
var RECONCILE_PULL_LIMIT = 50;
function mountGit(ctx, config, deps) {
  const logger = deps.logger;
  const connection = ctx.get("connection");
  if (connection !== void 0 && typeof connection.fetch?.register === "function") {
    return mountRoutes(ctx, connection, config, deps);
  }
  if (typeof ctx.inject !== "function") {
    logger.info("git: the connection service is absent, so the git panel has no bridge in this composition");
    return () => {
    };
  }
  let routeDisposer;
  let fiber;
  try {
    fiber = ctx.inject(["connection"], (scoped) => {
      const scopedConnection = scoped.get("connection");
      if (scopedConnection === void 0 || typeof scopedConnection.fetch?.register !== "function") {
        logger.warn("git: the connection service exposes no Fetch routes; the git panel has no bridge");
        return;
      }
      routeDisposer = mountRoutes(scoped, scopedConnection, config, deps);
    });
  } catch (error) {
    logger.warn("git: cannot wait for the connection service: %s", messageOf8(error));
    return () => {
    };
  }
  return () => {
    try {
      routeDisposer?.();
    } catch (error) {
      logger.warn("git: route disposal failed: %s", messageOf8(error));
    }
    routeDisposer = void 0;
    try {
      fiber?.dispose?.();
    } catch {
    }
  };
}
function mountRoutes(ctx, connection, config, deps) {
  const logger = deps.logger;
  const runner = createCommandRunner({ ctx, logger, timeoutMs: config.commandTimeoutMs });
  const forge = createForge({
    runner,
    config,
    logger,
    resolveToken: () => storedToken(ctx, GITHUB_CREDENTIAL_REF),
    resolveGitLabToken: () => storedToken(ctx, GITLAB_CREDENTIAL_REF)
  });
  logger.info("git: mounted over %s, code host %s", runner.backend, config.forge);
  const store = gitStateStore();
  async function state() {
    await store.load();
    return store.state;
  }
  const requests = /* @__PURE__ */ new Map();
  const creating = /* @__PURE__ */ new Map();
  const checkouts = /* @__PURE__ */ new Set();
  let stateReady = false;
  void store.load().then((value) => {
    for (const [sessionId, request] of Object.entries(value.worktreeRequests ?? {})) {
      if (request !== null && typeof request === "object") requests.set(sessionId, request);
    }
    for (const sessionId of Object.keys(value.worktrees ?? {})) checkouts.add(sessionId);
    stateReady = true;
  }).catch(() => {
    stateReady = true;
  });
  function agentFor(sessionId) {
    if (typeof sessionId !== "string" || sessionId.length === 0) return void 0;
    const agents = ctx.get("agents");
    return typeof agents?.get === "function" ? agents.get(sessionId) : void 0;
  }
  function sessionFor(sessionId) {
    return agentFor(sessionId)?.session ?? ctx.get("sessions")?.get(sessionId);
  }
  function officialWorktreeActive(session) {
    if (session === void 0) return false;
    const service = ctx.get("worktrees");
    if (service === void 0 || service === null || typeof service.sessionState !== "function") return false;
    try {
      const state2 = service.sessionState(session);
      if (state2 === null || state2 === void 0) return false;
      return [state2.request, state2.created, state2.creation, state2.restoration, state2.missing].some((value) => value !== null && value !== void 0);
    } catch {
      return false;
    }
  }
  async function preferredRemote2(root, signal) {
    const names = await remoteNames(runner, { root, signal });
    for (const candidate of [config.worktree.remote, config.remote, "origin"]) {
      const name2 = String(candidate ?? "").trim();
      if (name2.length > 0 && names.includes(name2)) return name2;
    }
    return names[0] ?? "";
  }
  function pathKey2(value) {
    let normalized = resolve8(String(value ?? ""));
    try {
      normalized = realpathSync(normalized);
    } catch {
    }
    return process.platform === "win32" ? normalized.toLowerCase() : normalized;
  }
  async function mainWorktreeRoot(root, signal) {
    const entries = await readWorktrees(runner, { root, signal }).catch(() => []);
    return resolve8(entries[0]?.path ?? root);
  }
  function isForeignCheckout(mainRoot, directory, root) {
    if (pathKey2(root) === pathKey2(mainRoot)) return false;
    return !isInside(poolDirectory(mainRoot, config.worktree), directory);
  }
  async function countChangedFiles(path, signal) {
    const result = await runner.run("git", ["status", "--porcelain", "-z", "--untracked-files=normal"], {
      cwd: path,
      signal,
      maxBytes: 2 * 1024 * 1024
    }).catch(() => void 0);
    if (result === void 0 || result.code !== 0) return null;
    return String(result.stdout ?? "").split("\0").filter((field2) => field2.length > 0).length;
  }
  async function setSessionDirectory(sessionId, directory, signal) {
    const agent = agentFor(sessionId);
    if (agent === void 0) {
      throw new CommandError("worktree/no-agent", "This Session is not open, so its folder cannot change yet");
    }
    const workingDirectory = ctx.get("workingDirectory");
    if (typeof workingDirectory?.set !== "function") {
      throw new CommandError("worktree/no-working-directory", "This build cannot change a Session folder");
    }
    await workingDirectory.set(agent, directory, signal);
  }
  const watcher = createMergeWatcher({
    config,
    logger,
    store,
    forge,
    runtime: {
      async removeSessionWorktree(record4, sessionId) {
        if (record4?.kind === "context") {
          const context = contextFromRecord(record4);
          let removed = 0;
          let branchDeleted = 0;
          for (const repoId of Object.keys(context.repos)) {
            try {
              const result2 = await removeRepoCheckout({
                runner,
                context,
                repoId,
                deleteBranch: config.merged.deleteBranch === true,
                timeoutMs: config.worktreeTimeoutMs
              });
              if (result2.removed) removed += 1;
              if (result2.branchDeleted) branchDeleted += 1;
            } catch (error) {
              logger.warn("git: cannot remove %s of %s: %s", repoId, sessionId, messageOf8(error));
            }
          }
          await store.update((current) => {
            current.worktrees ??= {};
            current.worktrees[sessionId] = recordFromContext(context);
          });
          return { removed: removed > 0, branchDeleted: branchDeleted > 0 };
        }
        const target = typeof record4?.path === "string" ? record4.path : "";
        if (target.length === 0) return { removed: false, branchDeleted: false };
        const repoRoot = typeof record4.repositoryRoot === "string" ? record4.repositoryRoot : "";
        const live = liveSessionDirectory(ctx, sessionId);
        if (live !== void 0 && isInside(target, live)) {
          const agent = agentFor(sessionId);
          const workingDirectory = ctx.get("workingDirectory");
          if (agent !== void 0 && repoRoot.length > 0 && typeof workingDirectory?.set === "function") {
            await workingDirectory.set(agent, repoRoot).catch(() => void 0);
          }
        }
        const result = await removeWorktree(runner, {
          repoRoot,
          path: target,
          branch: record4.branch,
          deleteBranch: config.merged.deleteBranch === true,
          timeoutMs: config.worktreeTimeoutMs
        });
        await store.update((value) => {
          value.worktrees ??= {};
          delete value.worktrees[sessionId];
        });
        return result;
      },
      async archiveSession(sessionId) {
        const registry = ctx.get("workspaceRegistry");
        if (typeof registry?.archiveSession !== "function") return false;
        const release = markPluginArchive(sessionId);
        try {
          await registry.archiveSession(sessionId, { stopActivity: true });
          return true;
        } finally {
          release();
        }
      },
      /**
       * Whether the Session is standing inside the checkout right now.
       *
       * The live working directory is the only truthful source: a header cwd is
       * where the chat started, which for every worktree Session is the main
       * checkout. When no live directory answers, the Session is idle and
       * cleanup may proceed (the checkout match is checked separately).
       */
      isSessionActive(sessionId, record4) {
        const live = liveSessionDirectory(ctx, sessionId);
        const target = typeof record4?.path === "string" ? String(record4.path) : "";
        return live !== void 0 && target.length > 0 && isInside(target, live);
      }
    }
  });
  async function checkedOutBranch(path) {
    const top = await runner.run("git", ["rev-parse", "--show-toplevel"], {
      cwd: path,
      maxBytes: 64 * 1024
    }).catch(() => void 0);
    if (top === void 0 || top.code !== 0) return null;
    const root = String(top.stdout ?? "").trim();
    if (root.length === 0 || pathKey2(root) !== pathKey2(path)) return null;
    const result = await runner.run("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      cwd: path,
      maxBytes: 64 * 1024
    }).catch(() => void 0);
    if (result === void 0 || result.code !== 0) return null;
    const branch = String(result.stdout ?? "").trim();
    return branch.length === 0 || branch === "HEAD" ? null : branch;
  }
  async function recentlyMergedPulls(root) {
    const read = await readOverview(runner, { root, config });
    const remote = read.repo.remote;
    if (remote === null || remote === void 0) return [];
    const answer = await forge.listPulls({
      root,
      remote,
      state: "merged",
      limit: RECONCILE_PULL_LIMIT,
      refresh: true
    });
    const cutoff = Date.now() - RECONCILE_MERGE_AGE_MS;
    return (answer.pulls ?? []).filter((pull) => String(pull.state) === "merged").filter((pull) => pull.mergedAt !== null && Date.parse(String(pull.mergedAt)) >= cutoff).map((pull) => ({ number: pull.number, url: pull.url, branch: pull.branch, base: pull.base, remote }));
  }
  async function reconcileMergedWork() {
    if (config.merged.enabled !== true) return;
    const registry = ctx.get("workspaceRegistry");
    const value = await state();
    const archivedIds = registry?.archivedSessionIds;
    if (archivedIds !== void 0 && typeof registry?.archiveSession === "function") {
      for (const sessionId of lostArchives(value.pulls, archivedIds, Date.now())) {
        const release = markPluginArchive(sessionId);
        try {
          await registry.archiveSession(sessionId, { stopActivity: true });
          logger.info("git: archived %s again: the archive set had lost it", sessionId);
        } catch (error) {
          logger.warn("git: cannot archive %s again: %s", sessionId, messageOf8(error));
        } finally {
          release();
        }
      }
    }
    const bound = await reconcileCheckouts({
      store,
      logger,
      currentBranch: checkedOutBranch,
      mergedPulls: recentlyMergedPulls,
      track: (sessionId, record4) => watcher.track(sessionId, record4)
    });
    if (bound > 0) {
      logger.info("git: settling %d merged change request(s) found in recorded checkouts", bound);
      await watcher.runOnce();
    }
  }
  let originals;
  let originalsLoading;
  async function originalsById() {
    if (originals !== void 0 && Date.now() - originals.at < 6e4) return originals.byId;
    originalsLoading ??= (async () => {
      const controller = ctx.get("sessionController");
      if (typeof controller?.list !== "function") return /* @__PURE__ */ new Map();
      const value = await controller.list({});
      const byId = /* @__PURE__ */ new Map();
      for (const item of Array.isArray(value?.items) ? value.items : []) {
        const id = typeof item?.sessionId === "string" ? item.sessionId : "";
        const cwd = typeof item?.cwd === "string" ? item.cwd : "";
        if (id.length > 0 && cwd.length > 0) byId.set(id, cwd);
      }
      return byId;
    })();
    try {
      const byId = await originalsLoading;
      originals = { at: Date.now(), byId };
      return byId;
    } catch (error) {
      logger.warn("git: cannot list Sessions for checkout reconciliation: %s", messageOf8(error));
      return originals?.byId ?? /* @__PURE__ */ new Map();
    } finally {
      originalsLoading = void 0;
    }
  }
  async function originalDirectory(sessionId) {
    const session = agentFor(sessionId)?.session ?? ctx.get("sessions")?.get(sessionId);
    const header = session?.header?.cwd;
    if (typeof header === "string" && header.length > 0) return header;
    return (await originalsById()).get(sessionId);
  }
  const cleanup = createWorktreeCleanup({
    runner,
    config,
    logger,
    // The JSON store holds this feature's whole state; the cleanup pass reads
    // and writes only the keys it owns.
    store,
    runtime: {
      isSessionActive(sessionId, record4) {
        const agent = agentFor(sessionId);
        if (agent === void 0) return false;
        const session = agent.session;
        const workingDirectory = ctx.get("workingDirectory");
        const directory = session !== void 0 && typeof workingDirectory?.get === "function" ? workingDirectory.get(session) : session?.header?.cwd;
        const target = typeof record4?.path === "string" ? record4.path : "";
        return directory !== void 0 && target.length > 0 && isInside(target, directory);
      },
      originalDirectory
    }
  });
  const naming = /* @__PURE__ */ new Set();
  async function nameWorktreeFromMessage(sessionId, message3) {
    if (config.worktree.naming !== "semantic") return;
    if (naming.has(sessionId)) return;
    const text3 = textOfUserMessage(message3);
    if (text3.length === 0) return;
    const value = await state();
    const record4 = value.worktrees?.[sessionId];
    if (record4 === void 0 || typeof record4 !== "object") return;
    if (record4.branch !== record4.name) return;
    naming.add(sessionId);
    try {
      const draft = await suggestBranchName({
        llm: ctx.get("llm"),
        route: configuredRoute(sessionId),
        text: text3,
        sessionId,
        instructions: config.worktree.nameInstructions,
        fallbackPrefix: config.worktree.namePrefix,
        config: { timeoutMs: 3e4, maxOutputTokens: 200 },
        logger
      });
      if (draft === null) {
        logger.info("git: no branch name for %s; the temporary name stays", sessionId);
        await store.update((current) => {
          const entry = current.worktrees?.[sessionId];
          if (entry !== void 0) entry.namingError = "model-unavailable";
        });
        return;
      }
      const repoRoot = String(record4.repositoryRoot ?? "");
      const branch = await uniqueBranchName(runner, { root: repoRoot, branch: draft.branch });
      await renameWorktreeBranch(runner, { path: String(record4.path ?? ""), branch });
      await store.update((current) => {
        const entry = current.worktrees?.[sessionId];
        if (entry !== void 0) {
          entry.branch = branch;
          entry.namedAt = Date.now();
        }
      });
      logger.info("git: renamed the worktree of %s to %s", sessionId, branch);
    } catch (error) {
      logger.warn("git: could not name the worktree of %s: %s", sessionId, messageOf8(error));
      await store.update((current) => {
        const entry = current.worktrees?.[sessionId];
        if (entry !== void 0) entry.namingError = messageOf8(error);
      }).catch(() => void 0);
    } finally {
      naming.delete(sessionId);
    }
  }
  function hasStartedTurn(session) {
    const reader = session?.snapshotEvents;
    if (typeof reader !== "function") return false;
    try {
      return reader.call(session).some((event) => event?.type === "turn/start");
    } catch {
      return false;
    }
  }
  function isSubagentSession(session) {
    const header = session?.header;
    if (header?.origin === "subagent") return true;
    return typeof header?.delegationDepth === "number" && header.delegationDepth > 0;
  }
  function requestFor(sessionId) {
    const mirrored = requests.get(sessionId);
    if (mirrored !== void 0) return mirrored;
    let stored;
    try {
      stored = store.state.worktreeRequests?.[sessionId];
    } catch {
      return void 0;
    }
    return stored !== void 0 && stored !== null && typeof stored === "object" ? stored : void 0;
  }
  function worktreeIntent(sessionId, session) {
    if (config.worktree.enabled !== true) return null;
    if (isSubagentSession(session)) return null;
    if (creating.has(sessionId)) return null;
    if (checkouts.has(sessionId)) return null;
    if (officialWorktreeActive(session)) return null;
    const stored = stateReady ? store.state.worktrees?.[sessionId] : void 0;
    if (stored !== void 0) {
      if (stored.kind === "context") {
        const live = liveSessionDirectory(ctx, sessionId);
        if (live === void 0 || !isPathInside(stored.path, live)) return "auto";
      }
      return null;
    }
    const request = requestFor(sessionId);
    if (request !== void 0 && request.error !== null) return null;
    if (request?.enabled === true) return "explicit";
    if (request?.enabled === false) return null;
    const header = session?.header?.cwd;
    const cached = typeof header === "string" && header.length > 0 ? repoSetCache.get(repoPathKey(header)) : void 0;
    const mode = cached?.set.manifest.checkout?.mode ?? config.checkout.mode;
    if (mode !== "off") {
      if (cached === void 0 || cached.set.kind === "multi") {
        return hasStartedTurn(session) ? null : "auto";
      }
    }
    if (config.worktree.auto !== true) return null;
    return hasStartedTurn(session) ? null : "auto";
  }
  async function rememberRequest(sessionId, request) {
    if (request === null) {
      requests.delete(sessionId);
      await store.update((current) => {
        if (current.worktreeRequests !== void 0) delete current.worktreeRequests[sessionId];
      }).catch(() => void 0);
      return;
    }
    requests.set(sessionId, request);
    await store.update((current) => {
      current.worktreeRequests ??= {};
      current.worktreeRequests[sessionId] = request;
    }).catch(() => void 0);
  }
  async function failRequest(sessionId, code, reason) {
    const previous = requests.get(sessionId);
    const now = Date.now();
    await rememberRequest(sessionId, {
      enabled: previous?.enabled ?? true,
      base: previous?.base ?? "",
      source: previous?.source ?? config.worktree.source,
      explicit: previous?.explicit === true,
      error: `${code}: ${reason}`,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now
    });
  }
  function isUserPrompt(message3) {
    const source = message3?.source;
    if (source === void 0 || source === null) return true;
    return source.kind === "user";
  }
  function holdForWorktree(agent, sessionId, message3) {
    const intent = worktreeIntent(sessionId, agent.session);
    if (intent === null) return false;
    if (intent === "auto" && !isUserPrompt(message3)) return false;
    if (typeof agent.runMaintenance !== "function") return false;
    let task;
    try {
      task = agent.runMaintenance(async (signal) => {
        await Promise.resolve();
        await createCheckoutForMessage(agent, sessionId, message3, signal, intent);
      });
    } catch (error) {
      logger.info("git: no checkout is prepared for %s now: %s", sessionId, messageOf8(error));
      return false;
    }
    void task.catch((error) => {
      logger.warn("git: preparing the checkout for %s failed: %s", sessionId, messageOf8(error));
    });
    return true;
  }
  async function createCheckoutForMessage(agent, sessionId, message3, signal, intent) {
    const request = requests.get(sessionId);
    const requestedBase = (request?.base ?? "").trim();
    const configuredBase = requestedBase.length > 0 ? requestedBase : config.worktree.base.trim();
    const configuredSource = request?.source ?? config.worktree.source;
    const workingDirectory = ctx.get("workingDirectory");
    let directory;
    try {
      directory = workingDirectory?.get(agent.session) ?? agent.session?.header?.cwd;
    } catch {
      directory = agent.session?.header?.cwd;
    }
    if (directory === void 0 || directory.length === 0) {
      await rememberRequest(sessionId, null);
      return;
    }
    try {
      const existing = await contextFor(sessionId);
      if (existing !== void 0) {
        const folder = await stat7(existing.context.path).catch(() => void 0);
        if (folder?.isDirectory() === true) {
          const live = liveSessionDirectory(ctx, sessionId);
          if (live === void 0 || !isPathInside(existing.context.path, live)) {
            await setSessionDirectory(sessionId, existing.context.path, signal);
          }
          checkouts.add(sessionId);
          requests.delete(sessionId);
          return;
        }
        const set2 = await repoSetFor(existing.context.workspaceRoot || directory, signal);
        const { context } = await ensureSessionContext(sessionId, set2.workspaceRoot, signal);
        checkouts.add(sessionId);
        requests.delete(sessionId);
        logger.info("git: rebuilt the missing context %s for %s", context.path, sessionId);
        return;
      }
      const set = await repoSetFor(directory, signal);
      const mode = request?.mode ?? checkoutModeFor(set);
      if (set.kind === "multi" && mode !== "off") {
        if (request?.enabled === false) {
          await rememberRequest(sessionId, null);
          return;
        }
        const { context } = await ensureSessionContext(sessionId, set.workspaceRoot, signal);
        checkouts.add(sessionId);
        requests.delete(sessionId);
        logger.info("git: %s now works in context %s", sessionId, context.path);
        if (mode === "eager") {
          for (const repo of set.repos.filter((entry) => entry.core)) {
            await materializeForSession(sessionId, repo, void 0, signal).catch((error) => logger.warn("git: eager checkout of %s failed: %s", repo.id, messageOf8(error)));
          }
        }
        return;
      }
      if (set.kind === "none") {
        await rememberRequest(sessionId, null);
        return;
      }
    } catch (error) {
      if (signal.aborted) return;
      logger.warn("git: cannot prepare a context for %s: %s", sessionId, messageOf8(error));
      await failRequest(sessionId, error instanceof CommandError ? error.code : "workspace/failed", messageOf8(error));
      return;
    }
    const root = await locateRepository(runner, directory, signal);
    if (root === null) {
      await rememberRequest(sessionId, null);
      return;
    }
    const mainRoot = await mainWorktreeRoot(root, signal);
    if (isInside(poolDirectory(mainRoot, config.worktree), directory)) {
      await rememberRequest(sessionId, null);
      return;
    }
    if (isForeignCheckout(mainRoot, directory, root)) {
      if (intent === "auto") {
        checkouts.add(sessionId);
        await rememberRequest(sessionId, null).catch(() => void 0);
        logger.info("git: %s keeps the existing checkout %s", sessionId, root);
        return;
      }
      await failRequest(sessionId, "worktree/linked-project", "The project is itself a linked worktree");
      return;
    }
    const remote = await preferredRemote2(mainRoot, signal);
    const base = configuredBase.length > 0 ? configuredBase : await resolveDefaultBase(runner, { root: mainRoot, remote, signal });
    if (base === null) {
      await failRequest(sessionId, "worktree/no-base", "Cannot determine the base branch for the worktree");
      return;
    }
    const source = configuredSource === "remote" && remote.length > 0 ? "remote" : "local";
    const name2 = generatedWorktreeName(sessionId, config.worktree.namePrefix);
    const startedAt = Date.now();
    const remoteLabel = source === "remote" ? remote : null;
    creating.set(sessionId, { phase: "prepare", branch: name2, base, remote: remoteLabel, source, startedAt });
    let created;
    try {
      const checkout = await createWorktree(runner, {
        repoRoot: mainRoot,
        name: name2,
        base,
        source,
        remote: source === "remote" ? remote : "",
        config: config.worktree,
        timeoutMs: config.worktreeTimeoutMs,
        signal
      });
      created = checkout;
      creating.set(sessionId, { phase: "enter", branch: name2, base, remote: remoteLabel, source, startedAt });
      if (typeof workingDirectory?.set !== "function") {
        throw new CommandError("worktree/no-working-directory", "This build cannot change a Session folder");
      }
      await workingDirectory.set(agent, checkout.path, signal);
      if (signal.aborted) throw new CommandError("worktree/aborted", "The checkout was abandoned");
      await store.update((current) => {
        current.worktrees ??= {};
        current.worktrees[sessionId] = {
          ...checkout,
          base,
          source,
          remote: source === "remote" ? remote : null,
          sessionId,
          createdAt: Date.now()
        };
        if (current.worktreeRequests !== void 0) delete current.worktreeRequests[sessionId];
      });
      checkouts.add(sessionId);
      requests.delete(sessionId);
      logger.info("git: %s now works in %s, created from %s", sessionId, created.branch, `${source}:${base}`);
    } catch (error) {
      if (created !== void 0) {
        await removeWorktree(runner, {
          repoRoot: mainRoot,
          path: created.path,
          branch: created.branch,
          deleteBranch: true,
          timeoutMs: config.worktreeTimeoutMs
        }).catch(() => void 0);
      }
      if (signal.aborted) return;
      logger.warn("git: could not prepare a checkout for %s: %s", sessionId, messageOf8(error));
      await failRequest(
        sessionId,
        error instanceof CommandError ? error.code : "worktree/failed",
        messageOf8(error)
      );
      return;
    } finally {
      creating.delete(sessionId);
    }
    if (config.worktree.naming === "semantic") {
      void nameWorktreeFromMessage(sessionId, message3).catch(() => void 0);
    }
  }
  async function draftChangeRequest2(options) {
    const { sessionId, payload, facts, branch, base, signal } = options;
    if (config.pull.enabled !== true) {
      return {
        ...offlineDraft({
          branch,
          base,
          commits: facts.commits ?? [],
          files: facts.files ?? []
        }),
        source: "commits",
        model: null
      };
    }
    return await draftChangeRequest({
      llm: ctx.get("llm"),
      route: configuredRoute(sessionId),
      sessionId,
      facts,
      branch,
      base,
      locale: typeof payload.locale === "string" ? payload.locale : "",
      config: config.pull,
      signal,
      logger
    });
  }
  function configuredRoute(sessionId) {
    if (config.pull.provider.length > 0 && config.pull.model.length > 0) {
      return { provider: config.pull.provider, model: config.pull.model };
    }
    const session = agentFor(sessionId)?.session;
    return resolveSessionModelRoute(ctx, session);
  }
  const actions = /* @__PURE__ */ new Map();
  function pushOutput(progress, _stream, text3) {
    const line = String(text3 ?? "").trim();
    if (line.length === 0) return;
    progress.output.push(line.slice(0, 500));
    if (progress.output.length > ACTION_OUTPUT_LINES) progress.output.shift();
  }
  function enterPhase(progress, phase, label) {
    progress.phase = phase;
    progress.label = label;
  }
  function buildToast(action, result, isDefaultRef) {
    const sha = result.commit.sha?.slice(0, 7) ?? "";
    const subject = result.commit.subject ?? "";
    if (result.pr.status === "created" || result.pr.status === "opened_existing") {
      const verb = result.pr.status === "created" ? "Created" : "Opened";
      return {
        title: `${verb} #${result.pr.number ?? "?"}`,
        ...result.pr.title === void 0 ? {} : { description: result.pr.title.slice(0, 72) },
        cta: result.pr.url === void 0 ? { kind: "none" } : { kind: "open_pr", label: "View pull request", url: result.pr.url }
      };
    }
    if (result.push.status === "pushed") {
      return {
        title: `Pushed ${sha} to ${result.push.branch ?? result.push.upstream ?? "the remote"}`,
        ...subject.length === 0 ? {} : { description: subject },
        cta: isDefaultRef ? { kind: "none" } : { kind: "run_action", label: "Create pull request", action: "create_pr" }
      };
    }
    if (result.commit.status === "created") {
      return {
        title: `Committed ${sha}`,
        ...subject.length === 0 ? {} : { description: subject },
        cta: action === "commit" ? { kind: "run_action", label: "Push", action: "push" } : { kind: "none" }
      };
    }
    return { title: "Done", cta: { kind: "none" } };
  }
  async function runStackedAction(progress, payload) {
    const signal = progress.controller.signal;
    const action = payload.action;
    const wantsCommit = action === "commit" || action === "commit_push" || action === "commit_push_pr";
    const wantsPush = action === "push" || action === "commit_push" || action === "commit_push_pr" || action === "create_pr";
    const wantsPr = action === "create_pr" || action === "commit_push_pr";
    progress.phases = [
      ...payload.featureBranch === true ? ["branch"] : [],
      ...wantsCommit ? ["commit"] : [],
      ...wantsPush ? ["push"] : [],
      ...wantsPr ? ["pr"] : []
    ];
    try {
      if (payload.featureBranch === true && !wantsCommit && !wantsPush) {
        throw new CommandError(
          "action/feature-branch",
          "A feature branch needs an action that commits or pushes."
        );
      }
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      let branch = context.branch;
      if (branch === null && (wantsPush || wantsPr) && payload.featureBranch !== true) {
        throw new CommandError(
          "action/detached",
          wantsPr ? "Cannot create a pull request from a detached HEAD." : "Cannot push from a detached HEAD."
        );
      }
      const overview = await readOverview(runner, { root, config, signal });
      let message3 = String(payload.commitMessage ?? "").trim();
      if (payload.featureBranch === true) {
        enterPhase(progress, "branch", "Preparing feature branch\xE2\u20AC\xA6");
        let subject = message3.split(/\r?\n/)[0] ?? "";
        if (wantsCommit && message3.length === 0) {
          progress.label = "Generating commit message\xE2\u20AC\xA6";
          const facts = await readCommitMessageFacts(runner, {
            root,
            paths: payload.paths,
            config,
            signal
          });
          const draft = await draftCommitMessage({
            llm: ctx.get("llm"),
            route: configuredRoute(String(payload.sessionId ?? "")),
            sessionId: String(payload.sessionId ?? ""),
            branch: facts.branch,
            files: facts.files,
            diff: facts.diff,
            truncated: facts.truncated,
            recentSubjects: facts.recentSubjects,
            locale: payload.locale,
            config: config.commit,
            signal,
            logger
          });
          message3 = draft.message;
          subject = message3.split(/\r?\n/)[0] ?? "";
        } else if (!wantsCommit && subject.length === 0) {
          const head = await runner.run("git", ["log", "-1", "--format=%s"], { cwd: root, signal });
          subject = head.code === 0 ? String(head.stdout ?? "").trim() : "";
        }
        const refs = await readBranchRefs(runner, { root, limit: 200, signal });
        const localNames = refs.branches.filter((item) => !item.isRemote).map((item) => item.name);
        const name2 = resolveAutoFeatureBranchName(localNames, sanitizeFeatureBranchName(subject));
        await createBranch(runner, { root, name: name2, signal });
        branch = name2;
        progress.result = progress.result ?? null;
      }
      let commit = { status: "skipped_not_requested" };
      if (wantsCommit) {
        enterPhase(progress, "commit", "Committing\xE2\u20AC\xA6");
        if (message3.length === 0) {
          progress.label = "Generating commit message\xE2\u20AC\xA6";
          const facts = await readCommitMessageFacts(runner, {
            root,
            paths: payload.paths,
            config,
            signal
          });
          const draft = await draftCommitMessage({
            llm: ctx.get("llm"),
            route: configuredRoute(String(payload.sessionId ?? "")),
            sessionId: String(payload.sessionId ?? ""),
            branch: facts.branch,
            files: facts.files,
            diff: facts.diff,
            truncated: facts.truncated,
            recentSubjects: facts.recentSubjects,
            locale: payload.locale,
            config: config.commit,
            signal,
            logger
          });
          message3 = draft.message;
          progress.label = "Committing\xE2\u20AC\xA6";
        }
        const outcome = await commitChanges(runner, {
          root,
          message: message3,
          paths: payload.paths,
          signal,
          timeoutMs: 6e5,
          onLine: (stream, text3) => pushOutput(progress, stream, text3)
        });
        commit = outcome.status === "created" ? { status: "created", sha: outcome.sha, subject: outcome.subject } : { status: "skipped_no_changes" };
        if (outcome.branch !== null) branch = outcome.branch;
      }
      let push = { status: "skipped_not_requested" };
      if (wantsPush && branch !== null) {
        enterPhase(progress, "push", "Pushing\xE2\u20AC\xA6");
        const outcome = await pushCurrentBranch(runner, {
          root,
          remote: context.remote?.name,
          branch,
          timeoutMs: config.worktreeTimeoutMs,
          signal,
          onLine: (stream, text3) => pushOutput(progress, stream, text3)
        });
        push = {
          status: outcome.status,
          branch: outcome.branch,
          ...outcome.upstream === null ? {} : { upstream: outcome.upstream },
          ...outcome.setUpstream ? { setUpstream: true } : {}
        };
      }
      let pr = { status: "skipped_not_requested" };
      if (wantsPr && branch !== null) {
        enterPhase(progress, "pr", "Creating pull request\xE2\u20AC\xA6");
        const created = await createPullForBranch({
          root,
          sessionId: String(payload.sessionId ?? ""),
          payload,
          branch,
          remote: context.remote,
          signal,
          onPhase: (label) => {
            progress.label = label;
          }
        });
        pr = created;
      }
      const partial = {
        action,
        branch: branch !== null && payload.featureBranch === true ? { status: "created", name: branch } : { status: "skipped_not_requested" },
        commit,
        push,
        pr
      };
      progress.result = {
        ...partial,
        // A branch created for this action is no longer the default branch, so
        // the toast can offer the change request it would otherwise hide.
        toast: buildToast(action, partial, payload.featureBranch === true ? false : overview.repo.isDefaultRef)
      };
      progress.status = "done";
      progress.label = "Done";
      progress.finishedAt = Date.now();
    } catch (error) {
      const failure5 = failureOf2(error);
      progress.status = "failed";
      progress.error = failure5;
      progress.label = failure5.message;
      progress.finishedAt = Date.now();
      logger.warn("git: action %s failed: %s", action, failure5.message);
    }
  }
  async function createPullForBranch(options) {
    const { root, sessionId, payload, branch, remote, signal, onPhase } = options;
    if (remote === null) {
      throw new CommandError("pr/no-remote", "The repository has no remote, so it cannot open a change request.");
    }
    const forgeInfo = await forge.describe({ root, remote, signal });
    if (forgeInfo.available !== true) {
      throw new CommandError("pr/forge-unavailable", forgeInfo.reason ?? "The code host is not available.");
    }
    const existing = await forge.pullForBranch({ root, remote, branch, signal }).catch(() => null);
    if (existing !== null && typeof existing === "object" && existing.pull?.state === "open") {
      const pull = existing.pull;
      return {
        status: "opened_existing",
        number: pull.number,
        url: pull.url,
        base: pull.base,
        head: branch,
        title: pull.title
      };
    }
    const requested = typeof payload.base === "string" ? payload.base.trim() : "";
    const base = requested.length > 0 ? requested : config.pull.base.length > 0 ? config.pull.base : await forge.defaultBase({ root, remote, signal });
    if (base === null || base.length === 0) {
      throw new CommandError("pr/no-base", "Cannot determine the base branch for the change request.");
    }
    if (base === branch) {
      throw new CommandError("pr/same-branch", `Branch ${base} cannot be its own base branch.`);
    }
    await runner.run("git", ["fetch", "--quiet", remote.name, base], {
      cwd: root,
      signal,
      timeoutMs: config.commandTimeoutMs
    }).catch(() => void 0);
    const facts = await readChangeRequestFacts(runner, {
      root,
      base,
      compareRef: await resolveDraftBase(runner, { root, base, remote: remote.name, signal }),
      config,
      signal
    });
    if (facts.ahead === 0) {
      throw new CommandError("pr/no-commits", `Branch ${branch} has no commits over ${base}.`, { base });
    }
    const providedTitle = typeof payload.title === "string" ? payload.title.trim() : "";
    let title = providedTitle;
    let body = typeof payload.body === "string" ? payload.body : "";
    let draftInfo;
    if (providedTitle.length > 0) {
      draftInfo = { source: "manual", model: null, error: null };
    } else {
      onPhase?.("Generating pull request content\xE2\u20AC\xA6");
      const draft = await draftChangeRequest2({
        sessionId,
        payload,
        facts: { ...facts, branch, base },
        branch,
        base,
        signal
      });
      title = draft.title;
      body = draft.body;
      draftInfo = { source: draft.source, model: draft.model, error: draft.error ?? null };
    }
    onPhase?.("Creating pull request\xE2\u20AC\xA6");
    const created = await forge.createPull({
      root,
      remote,
      head: branch,
      base,
      title,
      body,
      signal
    });
    if (sessionId.length > 0 && created.number !== null) {
      const workspaceRoot = await workspaceRootFor(sessionId, void 0, signal).catch(() => "");
      const set = workspaceRoot.length > 0 ? await repoSetFor(workspaceRoot, signal).catch(() => void 0) : void 0;
      const repoId = set?.kind === "multi" ? set.repos.find((entry) => repoPathKey(entry.root) === repoPathKey(root))?.id : void 0;
      if (set?.kind === "multi" && repoId === void 0) {
        logger.warn("git: cannot bind change request %d: %s is not a repo of %s", created.number, root, workspaceRoot);
      } else {
        await watcher.track(sessionId, {
          root,
          remote,
          number: created.number,
          url: created.url,
          branch,
          base,
          ...repoId === void 0 ? {} : { repoId }
        });
      }
    }
    return {
      status: "created",
      ...created.number === null ? {} : { number: created.number },
      url: created.url,
      base,
      head: branch,
      title,
      body,
      draft: draftInfo
    };
  }
  const handlers = {
    /**
     * The workspace's repositories, their roles, and this chat's checkouts.
     *
     * This is the one route the panel calls before it picks a repository. It
     * never touches Git history: a repository that is not checked out costs
     * one directory probe, not a worktree.
     */
    async repos(payload, signal) {
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      const workspaceRoot = await workspaceRootFor(sessionId, payload.cwd, signal);
      const set = await repoSetFor(workspaceRoot, signal, payload.refresh === true);
      if (sessionId.length > 0 && set.kind === "multi") sessionRepoSets.set(sessionId, set);
      const record4 = sessionId.length > 0 ? (await state()).worktrees?.[sessionId] : void 0;
      const context = record4?.kind === "context" ? contextFromRecord(record4) : void 0;
      const repos = await buildRepoStates(set, context, false, sessionId);
      const folder = context === void 0 ? void 0 : await stat7(context.path).catch(() => void 0);
      return {
        workspaceRoot,
        kind: set.kind,
        isolation: set.kind === "multi" && config.worktree.enabled !== false && checkoutModeFor(set) !== "off",
        context: context === void 0 ? null : { path: context.path, name: context.name, createdAt: context.createdAt },
        contextMissing: context !== void 0 && folder?.isDirectory() !== true,
        repos,
        warnings: set.warnings
      };
    },
    /**
     * A cheap poll for repository states, including the ones an agent is
     * creating through `checkout_repo` while the panel is open.
     */
    async checkoutState(payload, signal) {
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      const workspaceRoot = await workspaceRootFor(sessionId, payload.cwd, signal);
      const set = await repoSetFor(workspaceRoot, signal, payload.refresh === true);
      const context = (await contextFor(sessionId))?.context;
      const states = await buildRepoStates(set, context, true, sessionId);
      const folder = context === void 0 ? void 0 : await stat7(context.path).catch(() => void 0);
      return {
        workspaceRoot,
        contextMissing: context !== void 0 && folder?.isDirectory() !== true,
        repos: states.map((repo) => ({
          repo: repo.id,
          state: repo.state === "single" ? "ready" : repo.state,
          error: repo.error ?? null
        }))
      };
    },
    /** Recreate a context directory that disappeared from disk. */
    async contextRepair(payload, signal) {
      const sessionId = requiredString(payload.sessionId, "sessionId");
      const current = await contextFor(sessionId);
      if (current === void 0) throw new CommandError("context/none", "This chat has no context directory to repair");
      const workspaceRoot = current.context.workspaceRoot || await workspaceRootFor(sessionId, payload.cwd, signal);
      await ensureSessionContext(sessionId, workspaceRoot, signal);
      return await handlers.repos({ sessionId, cwd: workspaceRoot }, signal);
    },
    /**
     * The "All" tab's read-only change set: one group per repository.
     *
     * Only repositories with a live checkout are asked for Git facts; one
     * failing repository is reported in place and never hides the others.
     */
    async workspaceChanges(payload, signal) {
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      const workspaceRoot = await workspaceRootFor(sessionId, payload.cwd, signal);
      const set = await repoSetFor(workspaceRoot, signal);
      const record4 = sessionId.length > 0 ? (await state()).worktrees?.[sessionId] : void 0;
      const context = record4?.kind === "context" ? contextFromRecord(record4) : void 0;
      const states = await buildRepoStates(set, context, true, sessionId);
      const scope = "working";
      const repos = await Promise.all(set.repos.map(async (repo) => {
        const state2 = states.find((entry2) => entry2.id === repo.id);
        const root = state2?.checkout?.path ?? repo.root;
        const entry = {
          id: repo.id,
          name: repo.name,
          role: repo.role,
          root,
          branch: state2?.checkout?.branch ?? null,
          state: state2?.state ?? "not-checked-out",
          files: [],
          stats: { files: 0, additions: 0, deletions: 0 }
        };
        if (entry.state !== "ready") return entry;
        try {
          const read = await readOverview(runner, { root, config, signal });
          entry.files = read.files;
          entry.branch = read.repo.branch;
          entry.stats = {
            files: read.stats.files,
            additions: read.stats.additions,
            deletions: read.stats.deletions
          };
        } catch (error) {
          entry.error = failureOf2(error);
        }
        return entry;
      }));
      return { workspaceRoot, scope, repos, warnings: set.warnings };
    },
    /**
     * Create one repository's checkout for this chat, on demand.
     *
     * The panel uses it when the user presses "create checkout"; the write
     * guard uses the same materializer so a model's first edit and a button
     * cannot produce two checkouts.
     */
    async checkoutRepo(payload, signal) {
      const sessionId = requiredString(payload.sessionId, "sessionId");
      const workspaceRoot = await workspaceRootFor(sessionId, payload.cwd, signal);
      const set = await repoSetFor(workspaceRoot, signal);
      if (set.kind !== "multi") {
        throw new CommandError("repo/not-multi", "This workspace has only one repository, so it needs no context checkout");
      }
      if (config.worktree.enabled === false || checkoutModeFor(set) === "off") {
        throw new CommandError("checkout/disabled", "Lazy checkouts are disabled for this workspace");
      }
      const repo = repoOf(set, requiredString(payload.repo, "repo"));
      if (repo === void 0) throw new CommandError("repo/unknown", `Unknown repository: ${payload.repo}`, { repo: payload.repo });
      await materializeForSession(sessionId, repo, typeof payload.base === "string" ? payload.base : void 0, signal);
      const context = (await contextFor(sessionId))?.context;
      const states = await buildRepoStates(set, context);
      const state2 = states.find((item) => item.id === repo.id);
      if (state2 === void 0) throw new CommandError("repo/unknown", `Unknown repository: ${repo.id}`, { repo: repo.id });
      return { repo: state2 };
    },
    /** Remove one repository's checkout, keeping the context directory. */
    async checkoutRemove(payload, signal) {
      const sessionId = requiredString(payload.sessionId, "sessionId");
      const context = (await contextFor(sessionId))?.context;
      if (context === void 0) return { removed: false, branchDeleted: false };
      const set = await repoSetFor(context.workspaceRoot, signal);
      const repo = repoOf(set, requiredString(payload.repo, "repo"));
      if (repo === void 0) throw new CommandError("repo/unknown", `Unknown repository: ${payload.repo}`, { repo: payload.repo });
      const result = await removeRepoCheckout({
        runner,
        context,
        repoId: repo.id,
        deleteBranch: payload.deleteBranch === true,
        force: payload.force === true,
        timeoutMs: config.worktreeTimeoutMs,
        signal
      });
      await store.update((current) => {
        current.worktrees ??= {};
        current.worktrees[sessionId] = recordFromContext(context);
      });
      return result;
    },
    /**
     * Remove every checkout this chat created and the context directory.
     *
     * A dirty repository refuses unless `force` is set, so a click cannot
     * discard uncommitted work. The Session is moved back to the workspace root
     * before its folder disappears.
     */
    async contextRemove(payload, signal) {
      const sessionId = requiredString(payload.sessionId, "sessionId");
      const current = await contextFor(sessionId);
      if (current === void 0) return { removed: 0, branchDeleted: 0 };
      const context = current.context;
      let removed = 0;
      let branchDeleted = 0;
      for (const repoId of Object.keys(context.repos)) {
        const result = await removeRepoCheckout({
          runner,
          context,
          repoId,
          deleteBranch: payload.deleteBranch === true,
          force: payload.force === true,
          timeoutMs: config.worktreeTimeoutMs,
          signal
        });
        if (result.removed) removed += 1;
        if (result.branchDeleted) branchDeleted += 1;
      }
      if (agentFor(sessionId) !== void 0) {
        await setSessionDirectory(sessionId, context.workspaceRoot, signal).catch(() => void 0);
      }
      await rm2(context.path, { recursive: true, force: true }).catch(() => void 0);
      await store.update((value) => {
        if (value.worktrees !== void 0) delete value.worktrees[sessionId];
      });
      checkouts.delete(sessionId);
      clearCheckoutFailures(sessionId);
      sessionRepoSets.delete(sessionId);
      return { removed, branchDeleted };
    },
    /**
     * Everything the header and the changes view need.
     */
    async overview(payload, signal) {
      const { root, repo: selectedRepo } = await repository(payload, signal);
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      const stored = sessionId.length > 0 ? (await state()).worktrees?.[sessionId] ?? null : null;
      const legacy = stored?.kind === "context" ? null : stored;
      const repoCheckout = stored?.kind === "context" && selectedRepo !== void 0 ? stored.repos?.[selectedRepo.id] : void 0;
      const adoptionCheckout = legacy ?? (repoCheckout !== void 0 ? { path: repoCheckout.path, repositoryRoot: repoCheckout.repositoryRoot, branch: repoCheckout.branch } : null);
      if (legacy !== null && typeof legacy.path === "string" && pathKey2(legacy.path) === pathKey2(root)) {
        await repairInheritedBaseUpstream(runner, {
          path: root,
          branch: String(legacy.branch ?? ""),
          base: String(legacy.base ?? ""),
          source: legacy.source,
          signal
        }).catch(() => null);
      }
      const read = await readOverview(runner, { root, config, signal });
      if (legacy !== null && typeof legacy.path === "string" && pathKey2(legacy.path) === pathKey2(root) && read.repo.branch !== null && String(legacy.branch ?? "") !== read.repo.branch) {
        const branch = read.repo.branch;
        await store.update((current) => {
          const entry = current.worktrees?.[sessionId];
          if (entry !== void 0) entry.branch = branch;
        });
        legacy.branch = branch;
      }
      const value = {
        ...read,
        forge: await describeForge(read.repo.remote, root, signal),
        worktree: legacy,
        branchPull: null
      };
      if (value.forge.available === true && read.repo.branch !== null) {
        try {
          const found = await forge.pullForBranch({
            root,
            remote: read.repo.remote,
            branch: read.repo.branch,
            signal
          });
          value.branchPull = found.pull ?? null;
          if (sessionId.length > 0 && typeof found.pull?.number === "number" && mayAdoptBranchPull({
            pull: found.pull,
            root,
            branch: read.repo.branch,
            checkout: adoptionCheckout
          })) {
            await watcher.track(sessionId, {
              root,
              remote: read.repo.remote,
              number: found.pull.number,
              url: found.pull.url,
              branch: read.repo.branch,
              base: found.pull.base ?? "",
              ...selectedRepo === void 0 ? {} : { repoId: selectedRepo.id }
            });
          }
        } catch (error) {
          value.branchPullError = failureOf2(error);
        }
      }
      return value;
    },
    /**
     * The counters the tab strip shows.
     *
     * Commits and checkouts are local and cheap; change requests and issues come
     * from one page of the code host, so an answer larger than the page says so
     * instead of pretending to be exact.
     */
    async counts(payload, signal) {
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      const [revisionCount, worktrees] = await Promise.all([
        runner.run("git", ["rev-list", "--count", "HEAD"], { cwd: root, signal }),
        readWorktrees(runner, { root, signal }).catch(() => [])
      ]);
      const commits = revisionCount.code === 0 ? Number.parseInt(String(revisionCount.stdout ?? "").trim(), 10) || 0 : 0;
      const value = {
        commits,
        worktrees: worktrees.length,
        pulls: null,
        issues: null,
        pullsCapped: false,
        issuesCapped: false
      };
      if (context.remote === null) return value;
      try {
        const [pulls, issues] = await Promise.all([
          forge.listPulls({
            root,
            remote: context.remote,
            state: "open",
            limit: COUNT_PAGE,
            signal,
            refresh: payload.refresh === true
          }),
          forge.listIssues({
            root,
            remote: context.remote,
            state: "open",
            limit: COUNT_PAGE,
            signal,
            refresh: payload.refresh === true
          })
        ]);
        value.pulls = pulls.pulls?.length ?? 0;
        value.pullsCapped = value.pulls >= COUNT_PAGE;
        value.issues = issues.issues?.length ?? 0;
        value.issuesCapped = value.issues >= COUNT_PAGE;
      } catch (error) {
        logger.info("git: the tab counters could not read the code host: %s", messageOf8(error));
      }
      return value;
    },
    /** One tracked file's diff, or an untracked file's content as an insertion. */
    async diff(payload, signal) {
      const { root } = await repository(payload, signal);
      const path = requiredString(payload.path, "path");
      return await readFilePatch(runner, {
        root,
        path,
        staged: payload.staged === true,
        untracked: payload.untracked === true,
        config,
        signal
      });
    },
    /** Every changed file's diff, for the stacked diff view. */
    async diffAll(payload, signal) {
      const { root } = await repository(payload, signal);
      return await readDiffBundle(runner, {
        root,
        scope: payload.scope === "branch" ? "branch" : "working",
        includeUntracked: payload.includeUntracked !== false,
        config,
        signal
      });
    },
    /** The commit log. */
    async commits(payload, signal) {
      const { root } = await repository(payload, signal);
      const limit = clampLimit(payload.limit, config.logLimit, 200);
      return { commits: await readLog(runner, { root, limit, signal }) };
    },
    /** One commit with its file statistics and patch. */
    async commit(payload, signal) {
      const { root } = await repository(payload, signal);
      return await readCommit(runner, { root, hash: requiredString(payload.hash, "hash"), config, signal });
    },
    /** Every ref the branch picker offers. */
    async branches(payload, signal) {
      const { root } = await repository(payload, signal);
      const limit = clampLimit(payload.limit, 120, 200);
      const read = await readBranchRefs(runner, {
        root,
        limit,
        refresh: payload.refresh === true,
        remote: config.remote.length > 0 ? config.remote : null,
        timeoutMs: config.worktreeTimeoutMs,
        signal
      });
      return {
        branches: read.branches,
        defaultBranch: read.defaultBranch,
        hasPrimaryRemote: read.branches.some((item) => item.isRemote)
      };
    },
    /** Check out an existing branch, or a remote ref as a new local branch. */
    async switchBranch(payload, signal) {
      const { root } = await repository(payload, signal);
      return await switchBranch(runner, { root, name: requiredString(payload.name, "name"), signal });
    },
    /** Create a branch and check it out. */
    async createBranch(payload, signal) {
      const { root } = await repository(payload, signal);
      return await createBranch(runner, {
        root,
        name: requiredString(payload.name, "name"),
        from: typeof payload.from === "string" ? payload.from : void 0,
        signal
      });
    },
    /** Stage exactly these paths. */
    async stage(payload, signal) {
      const { root } = await repository(payload, signal);
      return { staged: await stagePaths(runner, { root, paths: stringList(payload.paths, "paths"), signal }) };
    },
    /** Unstage exactly these paths. */
    async unstage(payload, signal) {
      const { root } = await repository(payload, signal);
      return { unstaged: await unstagePaths(runner, { root, paths: stringList(payload.paths, "paths"), signal }) };
    },
    /** Discard work-tree edits. */
    async discard(payload, signal) {
      const { root } = await repository(payload, signal);
      return {
        discarded: await discardPaths(runner, {
          root,
          paths: stringList(payload.paths, "paths"),
          includeUntracked: payload.includeUntracked === true,
          signal
        })
      };
    },
    /** Commit the selected paths with the message the dialog collected. */
    async commitChanges(payload, signal) {
      const { root } = await repository(payload, signal);
      const outcome = await commitChanges(runner, {
        root,
        message: requiredString(payload.message, "message"),
        paths: Array.isArray(payload.paths) ? payload.paths : void 0,
        amend: payload.amend === true,
        signal
      });
      if (outcome.status === "skipped_no_changes") {
        throw new CommandError("commit/nothing", "There is nothing to commit.");
      }
      return { sha: outcome.sha, subject: outcome.subject, branch: outcome.branch };
    },
    /** Push the checked-out branch. */
    async push(payload, signal) {
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      const branch = typeof payload.branch === "string" && payload.branch.length > 0 ? payload.branch : context.branch;
      if (branch === null) throw new CommandError("push/detached", "Cannot push from a detached HEAD.");
      const outcome = await pushCurrentBranch(runner, {
        root,
        remote: payload.remote ?? context.remote?.name,
        branch,
        timeoutMs: config.worktreeTimeoutMs,
        signal
      });
      return { branch: outcome.branch, upstream: outcome.upstream };
    },
    /** Pull the checked-out branch. */
    async pull(payload, signal) {
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      if (context.branch === null) throw new CommandError("pull/detached", "Cannot pull while detached.");
      const outcome = await pullCurrentBranch(runner, {
        root,
        branch: context.branch,
        rebase: payload.rebase === true,
        signal
      });
      return { status: outcome.status, branch: outcome.branch };
    },
    /** Draft a commit message for the dialog. */
    async draftMessage(payload, signal) {
      const { root } = await repository(payload, signal);
      const facts = await readCommitMessageFacts(runner, {
        root,
        paths: Array.isArray(payload.paths) ? payload.paths : void 0,
        config,
        signal
      });
      const draft = await draftCommitMessage({
        llm: ctx.get("llm"),
        route: configuredRoute(String(payload.sessionId ?? "")),
        sessionId: String(payload.sessionId ?? ""),
        branch: facts.branch,
        files: facts.files,
        diff: facts.diff,
        truncated: facts.truncated,
        recentSubjects: facts.recentSubjects,
        locale: payload.locale,
        config: config.commit,
        signal,
        logger
      });
      return {
        message: draft.message,
        source: draft.source,
        model: draft.model,
        ...draft.error === void 0 ? {} : { error: draft.error }
      };
    },
    /** Start one stacked action and answer its id. */
    async startAction(payload) {
      const action = payload.action;
      if (!["commit", "push", "create_pr", "commit_push", "commit_push_pr"].includes(action)) {
        throw new CommandError("input/invalid", `Unknown action "${String(action)}"`);
      }
      const now = Date.now();
      for (const [id, entry] of actions) {
        if (entry.finishedAt !== null && now - entry.finishedAt > ACTION_RETENTION_MS) actions.delete(id);
      }
      const actionId = randomUUID();
      const progress = {
        actionId,
        action,
        status: "running",
        phases: [],
        phase: null,
        label: "Starting\xE2\u20AC\xA6",
        startedAt: Date.now(),
        finishedAt: null,
        output: [],
        result: null,
        error: null,
        controller: new AbortController()
      };
      actions.set(actionId, progress);
      void runStackedAction(progress, payload).catch((error) => {
        progress.status = "failed";
        progress.error = failureOf2(error);
        progress.finishedAt = Date.now();
      });
      return { actionId };
    },
    /** Where one action stands. */
    async actionState(payload) {
      const actionId = requiredString(payload.actionId, "actionId");
      const progress = actions.get(actionId);
      if (progress === void 0) {
        throw new CommandError("action/unknown", "That Git action is no longer running.");
      }
      if (progress.finishedAt !== null && Date.now() - progress.finishedAt > ACTION_RETENTION_MS) {
        actions.delete(actionId);
        throw new CommandError("action/expired", "That Git action finished a while ago.");
      }
      const { controller: _controller, ...view } = progress;
      return view;
    },
    /** What the code host can offer for this repository. */
    async forge(payload, signal) {
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      return {
        branch: context.branch,
        remote: context.remote,
        forge: await describeForge(context.remote, root, signal)
      };
    },
    /** Open, closed, merged, or all change requests. */
    async pulls(payload, signal) {
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      const state2 = ["open", "closed", "merged", "draft", "all"].includes(String(payload.state)) ? String(payload.state) : "open";
      const limit = clampLimit(payload.limit, config.pullLimit, 100);
      return await forge.listPulls({
        root,
        remote: context.remote,
        state: state2,
        limit,
        signal,
        refresh: payload.refresh === true
      });
    },
    /** One change request with checks, reviews, and comments. */
    async pullRequest(payload, signal) {
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      return await forge.pullDetail({
        root,
        remote: context.remote,
        number: requiredNumber(payload.number, "number"),
        signal,
        refresh: payload.refresh === true
      });
    },
    /** The change request whose head is the checked-out branch. */
    async branchPull(payload, signal) {
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      const branch = typeof payload.branch === "string" && payload.branch.length > 0 ? payload.branch : context.branch;
      return await forge.pullForBranch({
        root,
        remote: context.remote,
        branch: branch ?? "",
        signal,
        refresh: payload.refresh === true
      });
    },
    /** Open or closed issues. */
    async issues(payload, signal) {
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      const state2 = ["open", "closed", "all"].includes(String(payload.state)) ? String(payload.state) : "open";
      const limit = clampLimit(payload.limit, config.issueLimit, 100);
      return await forge.listIssues({
        root,
        remote: context.remote,
        state: state2,
        limit,
        signal,
        refresh: payload.refresh === true
      });
    },
    /** One issue with its comments. */
    async issue(payload, signal) {
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      return await forge.issueDetail({
        root,
        remote: context.remote,
        number: requiredNumber(payload.number, "number"),
        signal,
        refresh: payload.refresh === true
      });
    },
    /**
     * Draft a pull request's title and description without pushing or opening.
     *
     * The create dialog shows this draft for review; a title or body the caller
     * already wrote is returned untouched so regenerating never replaces edits.
     */
    async draftPull(payload, signal) {
      const { root } = await repository(payload, signal);
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      const context = await readContext(runner, { root, config, signal });
      if (context.branch === null) {
        throw new CommandError("pr/detached", "A detached HEAD cannot draft a pull request.");
      }
      if (context.remote === null) {
        throw new CommandError("pr/no-remote", "The repository has no remote, so it cannot draft a pull request.");
      }
      const requested = typeof payload.base === "string" ? payload.base.trim() : "";
      const base = requested.length > 0 ? requested : config.pull.base.length > 0 ? config.pull.base : await forge.defaultBase({ root, remote: context.remote, signal });
      if (base === null || base.length === 0) {
        throw new CommandError("pr/no-base", "Cannot determine the base branch for the change request.");
      }
      if (base === context.branch) {
        throw new CommandError("pr/same-branch", `Branch ${base} cannot be its own base branch.`);
      }
      const facts = await readChangeRequestFacts(runner, {
        root,
        base,
        compareRef: await resolveDraftBase(runner, { root, base, remote: context.remote.name, signal }),
        config,
        signal
      });
      if (facts.ahead === 0) {
        throw new CommandError("pr/no-commits", `Branch ${context.branch} has no commits over ${base}.`, { base });
      }
      const providedTitle = typeof payload.title === "string" ? payload.title.trim() : "";
      if (providedTitle.length > 0) {
        return {
          title: providedTitle,
          body: typeof payload.body === "string" ? payload.body : "",
          source: "manual",
          model: null,
          error: null,
          base,
          head: context.branch,
          ahead: facts.ahead,
          commits: facts.commits.length,
          files: facts.files.length
        };
      }
      const draft = await draftChangeRequest2({
        sessionId,
        payload,
        facts: { ...facts, branch: context.branch, base },
        branch: context.branch,
        base,
        signal
      });
      return {
        title: draft.title,
        body: draft.body,
        source: draft.source === "model" ? "model" : "commits",
        model: draft.model,
        error: draft.error ?? null,
        base,
        head: context.branch,
        ahead: facts.ahead,
        commits: facts.commits.length,
        files: facts.files.length
      };
    },
    /**
     * Create a change request for the checked-out branch: push it, draft the
     * title and description with the Session's model, then open it on the code
     * host and bind it to the Session for merge tracking.
     */
    async createPull(payload, signal) {
      const { root } = await repository(payload, signal);
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      const context = await readContext(runner, { root, config, signal });
      if (context.branch === null) {
        throw new CommandError("pr/detached", "A detached HEAD cannot open a pull request.");
      }
      if (context.remote === null) {
        throw new CommandError("pr/no-remote", "The repository has no remote, so it cannot open a pull request.");
      }
      if (payload.push === true) {
        await pushCurrentBranch(runner, {
          root,
          remote: context.remote.name,
          branch: context.branch,
          timeoutMs: config.worktreeTimeoutMs,
          signal
        });
      }
      const pr = await createPullForBranch({
        root,
        sessionId,
        payload,
        branch: context.branch,
        remote: context.remote,
        signal
      });
      return {
        pull: {
          number: pr.number ?? null,
          url: pr.url ?? "",
          title: pr.title ?? "",
          base: pr.base ?? "",
          head: pr.head ?? context.branch
        },
        title: pr.title ?? "",
        body: pr.body ?? "",
        draft: pr.draft ?? (pr.status === "opened_existing" ? { source: "existing", model: null, error: null } : { source: "model", model: null, error: null }),
        watched: sessionId.length > 0 && typeof pr.number === "number"
      };
    },
    /**
     * Merge one change request with the strategy the detail pane asked for.
     *
     * The code host enforces its own rules; this route never forces a merge, so
     * a refusal surfaces as a `merge/*` code the pane can explain.
     */
    async mergePull(payload, signal) {
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      if (context.remote === null) {
        throw new CommandError("pr/no-remote", "The repository has no remote, so it cannot merge a pull request.");
      }
      const method = payload.method === "squash" || payload.method === "rebase" ? payload.method : "merge";
      return await forge.mergePull({
        root,
        remote: context.remote,
        number: requiredNumber(payload.number, "number"),
        method,
        deleteBranch: payload.deleteBranch === true,
        signal
      });
    },
    /**
     * Submit one review decision or conversation comment on a change request.
     *
     * The code host still owns review permissions and branch protection; the
     * refusal comes back verbatim so the pane can show why it did not record.
     */
    async reviewPull(payload, signal) {
      const action = payload.action === "approve" || payload.action === "request_changes" || payload.action === "comment" ? payload.action : null;
      if (action === null) throw new CommandError("review/invalid-action", "Unknown review action");
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      if (context.remote === null) throw new CommandError("pr/no-remote", "The repository has no remote, so it cannot submit a review.");
      return await forge.reviewPull({
        root,
        remote: context.remote,
        number: requiredNumber(payload.number, "number"),
        action,
        body: typeof payload.body === "string" ? payload.body : "",
        signal
      });
    },
    /** Turn one draft change request into one ready for review. */
    async markPullReady(payload, signal) {
      const { root } = await repository(payload, signal);
      const context = await readContext(runner, { root, config, signal });
      if (context.remote === null) throw new CommandError("pr/no-remote", "The repository has no remote, so it cannot mark a draft ready.");
      return await forge.markPullReady({
        root,
        remote: context.remote,
        number: requiredNumber(payload.number, "number"),
        signal
      });
    },
    /** Publish the repository to a code host, so it gains its first remote. */
    async publish(payload, signal) {
      const { root } = await repository(payload, signal);
      const provider = payload.provider === "gitlab" ? "gitlab" : "github";
      const repositoryName = requiredString(payload.repository, "repository");
      const visibility = payload.visibility === "public" ? "--public" : "--private";
      const program = config.cliPath.length > 0 ? config.cliPath : provider === "github" ? "gh" : "glab";
      if (provider === "github") {
        const result = await runner.run(program, [
          "repo",
          "create",
          repositoryName,
          "--source",
          root,
          "--remote",
          "origin",
          "--push",
          visibility
        ], { cwd: root, signal, timeoutMs: config.worktreeTimeoutMs, maxBytes: 256 * 1024 });
        if (result.code !== 0) throwWriteFailure2("publish", result);
        return { remote: "origin", url: firstUrl2(result.stdout), pushed: true };
      }
      const created = await runner.run(program, [
        "repo",
        "create",
        repositoryName,
        visibility,
        "--remoteName",
        "origin"
      ], {
        cwd: root,
        signal,
        timeoutMs: config.worktreeTimeoutMs,
        maxBytes: 256 * 1024,
        ...config.gitlabHosts.length === 0 ? {} : { env: { GITLAB_HOST: hostOf(config.gitlabHosts[0]) } }
      });
      if (created.code !== 0) throwWriteFailure2("publish", created);
      const context = await readContext(runner, { root, config, signal });
      if (context.branch !== null) {
        await pushCurrentBranch(runner, {
          root,
          remote: "origin",
          branch: context.branch,
          timeoutMs: config.worktreeTimeoutMs,
          signal
        });
      }
      return { remote: "origin", url: firstUrl2(created.stdout), pushed: context.branch !== null };
    },
    /**
     * The New Session worktree option: the branches a checkout may start from,
     * and the checkout this Session already has.
     *
     * It answers "not supported" instead of failing, because the Hero renders
     * for every Session, including ones outside a repository.
     */
    async worktreeState(payload, signal) {
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      const session = sessionFor(sessionId);
      const base = {
        enabled: config.worktree.enabled === true,
        supported: false,
        reason: null,
        sessionId,
        current: null,
        bases: null,
        project: null,
        auto: config.worktree.auto === true,
        request: sessionId.length > 0 ? requestFor(sessionId) ?? null : null,
        creating: sessionId.length > 0 ? creating.get(sessionId) ?? null : null,
        started: hasStartedTurn(session)
      };
      const external = officialWorktreeActive(session);
      try {
        const workspaceRoot = await workspaceRootFor(sessionId, payload.cwd, signal);
        const set = await repoSetFor(workspaceRoot, signal);
        if (set.kind === "none") return { ...base, reason: "not-a-repository" };
        if (set.kind === "multi") {
          const record4 = sessionId.length > 0 ? (await state()).worktrees?.[sessionId] : void 0;
          const context = record4?.kind === "context" ? contextFromRecord(record4) : void 0;
          const repos = await buildRepoStates(set, context, payload.lite === true);
          const effectiveRequest = requestFor(sessionId);
          const effectiveMode = effectiveRequest?.mode ?? checkoutModeFor(set);
          const enabled = effectiveRequest?.enabled !== false && config.worktree.enabled !== false && effectiveMode !== "off";
          const supported = enabled && !external;
          if (sessionId.length > 0) sessionRepoSets.set(sessionId, set);
          return {
            ...base,
            enabled,
            supported,
            checkoutMode: effectiveMode,
            reason: external ? "external-worktree" : enabled ? null : "disabled",
            kind: "context",
            workspaceRoot,
            context: context === void 0 ? null : { path: context.path, name: context.name, createdAt: context.createdAt },
            repos,
            project: { directory: workspaceRoot, linked: false },
            current: record4 ?? null,
            auto: enabled && !external,
            bases: null
          };
        }
      } catch {
      }
      let directory;
      try {
        directory = await sessionCheckout(ctx, sessionId, payload.cwd);
      } catch {
        return { ...base, reason: "no-directory" };
      }
      const root = await locateRepository(runner, directory, signal);
      if (root === null) return { ...base, reason: "not-a-repository" };
      const mainRoot = await mainWorktreeRoot(root, signal);
      const value = await state();
      const current = sessionId.length > 0 ? value.worktrees?.[sessionId] ?? null : null;
      const foreign = isForeignCheckout(mainRoot, directory, root);
      if (payload.lite === true) {
        return {
          ...base,
          supported: config.worktree.enabled === true && !foreign && !external,
          reason: external ? "external-worktree" : config.worktree.enabled !== true ? "disabled" : foreign ? "linked-project" : null,
          repositoryRoot: mainRoot,
          project: { directory, linked: foreign },
          current
        };
      }
      const remote = await preferredRemote2(mainRoot, signal);
      const bases = await readBases(runner, { root: mainRoot, remote, signal });
      if (config.worktree.base.length > 0) bases.defaultBase = config.worktree.base;
      if (payload.probe === true) {
        await store.update((stored) => {
          stored.probe = { at: Date.now(), sessionId, directory, root: mainRoot, supported: true };
        });
      }
      return {
        ...base,
        supported: config.worktree.enabled === true && !foreign && !external,
        reason: external ? "external-worktree" : config.worktree.enabled !== true ? "disabled" : foreign ? "linked-project" : null,
        repositoryRoot: mainRoot,
        remote,
        sourceDefault: resolveSourceDefault(config.worktree.source, bases),
        project: { directory, linked: foreign },
        bases,
        current
      };
    },
    /**
     * Record what the next message of a Session should do about its own
     * checkout. Nothing is created here: the checkout is made when that message
     * arrives, so a chat that is never sent leaves nothing behind, and the
     * first step already runs in the new folder.
     */
    async worktreeRequest(payload) {
      const sessionId = requiredString(payload.sessionId, "sessionId");
      const previous = requestFor(sessionId);
      const now = Date.now();
      const enabled = payload.enabled === true;
      const base = typeof payload.base === "string" ? payload.base.trim() : previous?.base ?? "";
      const source = payload.source === "local" || payload.source === "remote" ? payload.source : previous?.source ?? config.worktree.source;
      const mode = payload.mode === "lazy" || payload.mode === "eager" ? payload.mode : previous?.mode;
      if (officialWorktreeActive(sessionFor(sessionId))) {
        throw new CommandError(
          "worktree/external",
          "DSH is managing the worktree of this Session through its built-in worktree option"
        );
      }
      if (creating.has(sessionId)) {
        throw new CommandError("worktree/busy", "A checkout is already being created for this chat");
      }
      const request = {
        enabled,
        base,
        source,
        mode,
        explicit: true,
        error: payload.retry === true ? null : previous?.error ?? null,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now
      };
      await rememberRequest(sessionId, request);
      return { request, auto: config.worktree.auto === true || config.checkout.mode !== "off" };
    },
    /**
     * Every checkout of this repository, with the facts the manager needs:
     * which one the Session is in, which the plugin created, and whether it
     * holds uncommitted work.
     */
    async worktrees(payload, signal) {
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      const { directory, root } = await repository(payload, signal);
      const currentPath = directory;
      const [entries, value] = await Promise.all([
        readWorktrees(runner, { root, signal }),
        state()
      ]);
      const mainRoot = resolve8(entries[0]?.path ?? root);
      const headerRoot = sessionOf(sessionId)?.header?.cwd;
      const projectRoot = typeof headerRoot === "string" && headerRoot.length > 0 && pathKey2(headerRoot) === pathKey2(mainRoot) ? headerRoot : mainRoot;
      const records = /* @__PURE__ */ new Map();
      for (const record4 of Object.values(value.worktrees ?? {})) {
        if (typeof record4?.path === "string") records.set(pathKey2(record4.path), record4);
      }
      const pool = poolDirectory(mainRoot, config.worktree);
      const worktrees = await Promise.all(entries.map(async (entry) => {
        const record4 = records.get(pathKey2(entry.path)) ?? [...records.values()].find((candidate) => candidate.branch === entry.branch);
        const entryPath = pathKey2(entry.path) === pathKey2(mainRoot) ? projectRoot : resolve8(entry.path);
        const changedFiles = entry.bare || entry.prunable ? null : await countChangedFiles(entryPath, signal);
        return {
          path: entryPath,
          branch: entry.branch,
          head: entry.head,
          bare: entry.bare,
          detached: entry.detached,
          locked: entry.locked,
          prunable: entry.prunable,
          current: pathKey2(entryPath) === pathKey2(currentPath),
          isPool: pathKey2(entryPath) !== pathKey2(pool) && isInside(pool, entryPath),
          sessionId: record4?.sessionId ?? null,
          createdAt: record4?.createdAt ?? null,
          changedFiles
        };
      }));
      const seen = new Set(entries.map((entry) => pathKey2(entry.path)));
      for (const record4 of Object.values(value.worktrees ?? {})) {
        if (record4 === null || record4 === void 0 || record4.kind === "context") continue;
        if (typeof record4.path !== "string" || record4.path.length === 0) continue;
        if (pathKey2(record4.repositoryRoot ?? "") !== pathKey2(mainRoot)) continue;
        const recordPath = resolve8(record4.path);
        if (seen.has(pathKey2(recordPath))) continue;
        if (pathKey2(recordPath) === pathKey2(mainRoot)) continue;
        const present = await stat7(recordPath).then(() => true, () => false);
        if (present) continue;
        worktrees.push({
          path: recordPath,
          branch: record4.branch.length > 0 ? record4.branch : null,
          head: null,
          bare: false,
          detached: false,
          locked: false,
          prunable: true,
          current: false,
          isPool: pathKey2(recordPath) !== pathKey2(pool) && isInside(pool, recordPath),
          sessionId: record4.sessionId ?? null,
          createdAt: record4.createdAt ?? null,
          changedFiles: null
        });
        seen.add(pathKey2(recordPath));
      }
      worktrees.sort((left, right) => {
        if (left.current !== right.current) return left.current ? -1 : 1;
        if (left.isPool !== right.isPool) return left.isPool ? -1 : 1;
        return left.path.localeCompare(right.path);
      });
      return { root: projectRoot, poolDirectory: pool, currentPath, worktrees };
    },
    /**
     * Create one checkout from the manager, optionally moving the Session into
     * it. Unlike the New Session option this accepts a name and a base branch,
     * so a checkout can be prepared before a chat exists.
     */
    async worktreeAdd(payload, signal) {
      await rejectContextManagement(typeof payload.sessionId === "string" ? payload.sessionId.trim() : "", "This action");
      const { directory, root } = await repository(payload, signal);
      const mainRoot = await mainWorktreeRoot(root, signal);
      if (config.worktree.enabled !== true) {
        throw new CommandError("worktree/disabled", "The worktree feature is disabled in the configuration");
      }
      if (isForeignCheckout(mainRoot, directory, root)) {
        throw new CommandError("worktree/linked-project", "The open repository is itself a linked worktree", { root: mainRoot });
      }
      const remote = await preferredRemote2(mainRoot, signal);
      const requestedBase = typeof payload.base === "string" ? payload.base.trim() : "";
      const base = requestedBase.length > 0 ? requestedBase : config.worktree.base.length > 0 ? config.worktree.base : await resolveDefaultBase(runner, { root: mainRoot, remote, signal });
      if (base === null) throw new CommandError("worktree/no-base", "Cannot determine the base branch for the worktree");
      const source = payload.source === "remote" ? "remote" : "local";
      const requested = typeof payload.name === "string" ? payload.name.trim() : "";
      const fragment = sanitizeBranchFragment(
        requested.length > 0 ? requested : generatedWorktreeName("", config.worktree.namePrefix)
      ).replace(/\//g, "-");
      if (fragment.length === 0) throw new CommandError("worktree/invalid-name", "A worktree name is required");
      const name2 = await uniqueBranchName(runner, { root: mainRoot, branch: fragment, signal });
      const created = await createWorktree(runner, {
        repoRoot: mainRoot,
        name: name2,
        base,
        source,
        remote: source === "remote" ? remote : "",
        config: config.worktree,
        timeoutMs: config.worktreeTimeoutMs,
        signal
      });
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      const record4 = {
        ...created,
        base,
        source,
        remote: source === "remote" ? remote : null,
        sessionId,
        createdAt: Date.now()
      };
      let switched = false;
      if (sessionId.length > 0) {
        await store.update((current) => {
          current.worktrees ??= {};
          current.worktrees[sessionId] = record4;
        });
        if (payload.switch !== false) {
          try {
            await setSessionDirectory(sessionId, created.path, signal);
            switched = true;
          } catch (error) {
            await removeWorktree(runner, {
              repoRoot: mainRoot,
              path: created.path,
              branch: created.branch,
              deleteBranch: true,
              timeoutMs: config.worktreeTimeoutMs
            }).catch(() => void 0);
            await store.update((current) => {
              if (current.worktrees !== void 0) delete current.worktrees[sessionId];
            }).catch(() => void 0);
            throw error;
          }
        }
      }
      logger.info("git: created worktree %s for %s", created.branch, sessionId.length > 0 ? sessionId : "no Session");
      return { worktree: record4, switched };
    },
    /** Move one Session into an existing checkout, or back to the project. */
    async worktreeSwitch(payload, signal) {
      const sessionId = requiredString(payload.sessionId, "sessionId");
      await rejectContextManagement(sessionId, "Moving a chat to one checkout");
      const target = requiredString(payload.path, "path");
      const { root } = await repository(payload, signal);
      const mainRoot = await mainWorktreeRoot(root, signal);
      const entries = await readWorktrees(runner, { root, signal });
      const match = entries.find((entry) => pathKey2(entry.path) === pathKey2(target));
      if (match === void 0) {
        throw new CommandError("worktree/unknown-path", "That folder is not a worktree of this repository", { path: target });
      }
      if (match.bare) throw new CommandError("worktree/bare", "A bare repository cannot hold a Session");
      const matchPath = pathKey2(match.path) === pathKey2(mainRoot) ? target : resolve8(match.path);
      await setSessionDirectory(sessionId, matchPath, signal);
      await store.update((current) => {
        current.worktrees ??= {};
        const existing = Object.values(current.worktrees).find(
          (record4) => typeof record4?.path === "string" && pathKey2(record4.path) === pathKey2(matchPath)
        );
        if (existing !== void 0 && pathKey2(matchPath) !== pathKey2(mainRoot)) {
          current.worktrees[sessionId] = { ...existing, sessionId };
        } else {
          delete current.worktrees[sessionId];
        }
      });
      return { directory: matchPath, branch: match.branch };
    },
    /** Remove one checkout by path, never the main one. */
    async worktreeRemovePath(payload, signal) {
      await rejectContextManagement(typeof payload.sessionId === "string" ? payload.sessionId.trim() : "", "Removing a checkout by path");
      const target = requiredString(payload.path, "path");
      const { root } = await repository(payload, signal);
      const mainRoot = await mainWorktreeRoot(root, signal);
      if (pathKey2(target) === pathKey2(mainRoot)) {
        throw new CommandError("worktree/main", "The main checkout cannot be removed");
      }
      const entries = await readWorktrees(runner, { root, signal });
      const match = entries.find((entry) => pathKey2(entry.path) === pathKey2(target));
      const stored = Object.values((await state()).worktrees ?? {}).find(
        (record4) => record4 !== null && record4 !== void 0 && record4.kind !== "context" && typeof record4.path === "string" && pathKey2(record4.path) === pathKey2(target) && pathKey2(record4.repositoryRoot ?? "") === pathKey2(mainRoot)
      );
      if (match === void 0 && stored === void 0) {
        throw new CommandError("worktree/unknown-path", "That folder is not a worktree of this repository", { path: target });
      }
      const effectivePath = match !== void 0 ? match.path : resolve8(stored.path);
      const effectiveBranch = match !== void 0 ? match.branch : stored.branch;
      const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
      if (sessionId.length > 0) {
        const current = sessionDirectory(ctx, sessionId);
        if (current !== void 0 && isInside(effectivePath, current)) {
          const project = sessionOf(sessionId)?.header?.cwd;
          const destination = project !== void 0 && project.length > 0 && !isInside(effectivePath, project) ? project : mainRoot;
          await setSessionDirectory(sessionId, destination, signal);
        }
      }
      const result = await removeWorktree(runner, {
        repoRoot: mainRoot,
        path: effectivePath,
        branch: effectiveBranch,
        deleteBranch: payload.deleteBranch === true,
        force: payload.force === true,
        timeoutMs: config.worktreeTimeoutMs,
        signal
      });
      await store.update((current) => {
        if (current.worktrees === void 0) return;
        for (const [id, record4] of Object.entries(current.worktrees)) {
          if (typeof record4?.path === "string" && pathKey2(record4.path) === pathKey2(effectivePath)) delete current.worktrees[id];
        }
      });
      return { removed: result.removed, branchDeleted: result.branchDeleted, directory: resolve8(effectivePath) };
    },
    /**
     * Recreate one recorded checkout whose folder disappeared, leaving the
     * Session where it is. The user can then switch the chat into it.
     */
    async worktreeRestore(payload, signal) {
      await rejectContextManagement(typeof payload.sessionId === "string" ? payload.sessionId.trim() : "", "Restoring a checkout");
      if (config.worktree.enabled !== true) {
        throw new CommandError("worktree/disabled", "The worktree feature is disabled in the configuration");
      }
      const target = requiredString(payload.path, "path");
      const { root } = await repository(payload, signal);
      const mainRoot = await mainWorktreeRoot(root, signal);
      const value = await state();
      const record4 = Object.values(value.worktrees ?? {}).find(
        (candidate) => candidate !== null && candidate !== void 0 && candidate.kind !== "context" && typeof candidate.path === "string" && pathKey2(candidate.path) === pathKey2(target) && pathKey2(candidate.repositoryRoot ?? "") === pathKey2(mainRoot)
      );
      if (record4 === void 0) {
        throw new CommandError("worktree/not-restorable", "Only a worktree recorded for this repository can be restored", { path: target });
      }
      const pool = poolDirectory(mainRoot, config.worktree);
      if (isInside(pool, record4.path)) await ensurePool(mainRoot, config.worktree);
      const recordedStart = typeof record4.start === "string" && record4.start.length > 0 ? record4.start : typeof record4.base === "string" && record4.base.length > 0 ? `refs/heads/${record4.base}` : "";
      const restored = await restoreWorktree(runner, {
        repoRoot: mainRoot,
        path: record4.path,
        branch: record4.branch,
        start: recordedStart,
        timeoutMs: config.worktreeTimeoutMs,
        signal
      });
      logger.info("git: restored worktree %s for %s", restored.branch, record4.sessionId || "no Session");
      return { restored: true, branchRecreated: restored.branchRecreated, worktree: record4 };
    },
    /** Forget registrations whose checkout directory disappeared. */
    async worktreePrune(payload, signal) {
      const { root } = await repository(payload, signal);
      const result = await runner.run("git", ["worktree", "prune", "-v"], {
        cwd: root,
        signal,
        timeoutMs: config.worktreeTimeoutMs
      });
      if (result.code !== 0) {
        throw new CommandError("worktree/failed", String(result.stderr ?? "").trim() || "git worktree prune failed");
      }
      const output = `${result.stdout ?? ""}
${result.stderr ?? ""}`;
      const pruned = output.split("\n").filter((line) => /^\s*Removing\b/i.test(line)).length;
      return { pruned };
    },
    /**
     * Create one checkout for a Session and move that Session into it.
     *
     * The checkout starts from a local branch, or from a remote branch after
     * fetching it, so "remote" means the code host's commit rather than
     * whatever this computer last fetched.
     */
    async worktreeCreate(payload, signal) {
      const sessionId = requiredString(payload.sessionId, "sessionId");
      await rejectContextManagement(sessionId, "Creating a single checkout");
      const { directory, root } = await repository(payload, signal);
      const mainRoot = await mainWorktreeRoot(root, signal);
      if (config.worktree.enabled !== true) {
        throw new CommandError("worktree/disabled", "The worktree feature is disabled in the configuration");
      }
      const agent = agentFor(sessionId);
      if (agent === void 0) {
        throw new CommandError("worktree/no-agent", "This Session is not open, so its folder cannot change yet");
      }
      const workingDirectory = ctx.get("workingDirectory");
      if (typeof workingDirectory?.set !== "function") {
        throw new CommandError("worktree/no-working-directory", "This build cannot change a Session folder");
      }
      if (isInside(poolDirectory(mainRoot, config.worktree), directory)) {
        throw new CommandError("worktree/already", "This Session already works in a worktree of this repository", { directory });
      }
      const value = await state();
      const previous = value.worktrees?.[sessionId];
      if (previous !== void 0) {
        throw new CommandError("worktree/already", `This Session already has worktree ${String(previous.branch)}`, { path: previous.path });
      }
      if (isForeignCheckout(mainRoot, directory, root)) {
        throw new CommandError("worktree/linked-project", "The open repository is itself a linked worktree, so no second one is created", { root: mainRoot });
      }
      const remote = await preferredRemote2(mainRoot, signal);
      const requested = typeof payload.base === "string" ? payload.base.trim() : "";
      const base = requested.length > 0 ? requested : config.worktree.base.length > 0 ? config.worktree.base : await resolveDefaultBase(runner, { root: mainRoot, remote, signal });
      if (base === null) throw new CommandError("worktree/no-base", "Cannot determine the base branch for the worktree");
      const source = payload.source === "remote" ? "remote" : "local";
      const name2 = generatedWorktreeName(sessionId, config.worktree.namePrefix);
      const created = await createWorktree(runner, {
        repoRoot: mainRoot,
        name: name2,
        base,
        source,
        remote: source === "remote" ? remote : "",
        config: config.worktree,
        timeoutMs: config.worktreeTimeoutMs,
        signal
      });
      const record4 = {
        ...created,
        base,
        source,
        remote: source === "remote" ? remote : null,
        sessionId,
        createdAt: Date.now()
      };
      try {
        await workingDirectory.set(agent, created.path, signal);
      } catch (error) {
        await removeWorktree(runner, {
          repoRoot: mainRoot,
          path: created.path,
          branch: created.branch,
          deleteBranch: true,
          timeoutMs: config.worktreeTimeoutMs
        }).catch(() => void 0);
        throw error instanceof CommandError ? error : new CommandError("worktree/failed", `Cannot move the Session into the worktree: ${messageOf8(error)}`);
      }
      await store.update((current) => {
        current.worktrees ??= {};
        current.worktrees[sessionId] = record4;
      });
      logger.info("git: %s now works in worktree %s", sessionId, created.branch);
      return { worktree: record4 };
    },
    /** Remove the checkout this plugin created for a Session and return it to the project. */
    async worktreeRemove(payload, signal) {
      const sessionId = requiredString(payload.sessionId, "sessionId");
      const value = await state();
      const record4 = value.worktrees?.[sessionId];
      if (record4 === void 0) {
        throw new CommandError("worktree/unknown", "This Session has no worktree created by the plugin");
      }
      if (record4.kind === "context") {
        throw new CommandError("worktree/context", "This chat has several repository checkouts; remove one with checkoutRemove");
      }
      const repoRoot = String(record4.repositoryRoot ?? "");
      const result = await removeWorktree(runner, {
        repoRoot,
        path: String(record4.path ?? ""),
        branch: record4.branch,
        deleteBranch: payload.deleteBranch === true,
        timeoutMs: config.worktreeTimeoutMs,
        signal
      });
      const agent = agentFor(sessionId);
      const workingDirectory = ctx.get("workingDirectory");
      if (agent !== void 0 && repoRoot.length > 0 && typeof workingDirectory?.set === "function") {
        const project = sessionOf(sessionId)?.header?.cwd;
        await workingDirectory.set(agent, project !== void 0 && project.length > 0 ? project : repoRoot, signal).catch(() => void 0);
      }
      await store.update((current) => {
        current.worktrees ??= {};
        delete current.worktrees[sessionId];
      });
      return { removed: result.removed, branchDeleted: result.branchDeleted, directory: repoRoot };
    },
    /** The merge-cleanup settings this composition runs with. */
    async mergeSettings() {
      const value = await state();
      return {
        ...config.merged,
        cleanup: config.worktree.cleanup,
        cleanupLast: value.cleanup ?? null,
        writable: typeof ctx.get("configEditor")?.edit === "function",
        forge: config.forge,
        gitlabHosts: config.gitlabHosts,
        cliPath: config.cliPath
      };
    },
    /**
     * Persist one merge-cleanup change into the profile's plugin row.
     *
     * The profile patch is written through the configuration editor, so the
     * change survives a restart and applies through the normal Loader path.
     */
    async mergeSettingsSet(payload) {
      const editor = ctx.get("configEditor");
      if (editor === void 0 || typeof editor.edit !== "function" || typeof editor.entries !== "function") {
        throw new CommandError("config/unavailable", "This build cannot edit configuration from the UI");
      }
      const entry = editor.entries().find((item) => item?.options?.name === "@onetwoten/doct-dsh-plugin");
      if (entry === void 0) {
        throw new CommandError("config/unknown-entry", "The plugin row is missing from this profile configuration");
      }
      const next = {
        ...config.merged,
        ...typeof payload.enabled === "boolean" ? { enabled: payload.enabled } : {},
        ...typeof payload.removeWorktree === "boolean" ? { removeWorktree: payload.removeWorktree } : {},
        ...typeof payload.deleteBranch === "boolean" ? { deleteBranch: payload.deleteBranch } : {},
        ...typeof payload.archiveSession === "boolean" ? { archiveSession: payload.archiveSession } : {}
      };
      const requestedCleanup = payload.cleanup !== null && typeof payload.cleanup === "object" ? payload.cleanup : {};
      const nextCleanup = {
        ...config.worktree.cleanup,
        ...typeof requestedCleanup.enabled === "boolean" ? { enabled: requestedCleanup.enabled } : {},
        ...typeof requestedCleanup.whenNoCommits === "boolean" ? { whenNoCommits: requestedCleanup.whenNoCommits } : {},
        ...typeof requestedCleanup.deleteBranch === "boolean" ? { deleteBranch: requestedCleanup.deleteBranch } : {},
        ...Number.isFinite(Number(requestedCleanup.inactiveDays)) ? { inactiveDays: Number(requestedCleanup.inactiveDays) } : {},
        ...["tracked", "any", "none"].includes(String(requestedCleanup.keepChanges)) ? { keepChanges: String(requestedCleanup.keepChanges) } : {}
      };
      const nextForge = {
        forge: ["auto", "github", "gitlab", "none"].includes(String(payload.forge)) ? payload.forge : config.forge,
        gitlabHosts: payload.gitlabHosts === void 0 ? config.gitlabHosts : readHostList(payload.gitlabHosts),
        cliPath: typeof payload.cliPath === "string" ? payload.cliPath.trim() : config.cliPath
      };
      await editor.edit(entry, (current) => {
        const row = current !== null && typeof current === "object" ? current : {};
        const git = row.git !== null && typeof row.git === "object" ? row.git : {};
        const worktree = git.worktree !== null && typeof git.worktree === "object" ? git.worktree : {};
        return {
          ...row,
          git: {
            ...git,
            forge: nextForge.forge,
            gitlabHosts: nextForge.gitlabHosts,
            cliPath: nextForge.cliPath,
            merged: {
              ...git.merged !== null && typeof git.merged === "object" ? git.merged : {},
              enabled: next.enabled === true,
              removeWorktree: next.removeWorktree !== false,
              deleteBranch: next.deleteBranch === true,
              archiveSession: next.archiveSession !== false
            },
            worktree: {
              ...worktree,
              cleanup: {
                ...worktree.cleanup !== null && typeof worktree.cleanup === "object" ? worktree.cleanup : {},
                enabled: nextCleanup.enabled === true,
                inactiveDays: nextCleanup.inactiveDays,
                whenNoCommits: nextCleanup.whenNoCommits === true,
                keepChanges: nextCleanup.keepChanges,
                deleteBranch: nextCleanup.deleteBranch === true
              }
            }
          }
        };
      });
      return { merged: next, cleanup: nextCleanup, forge: nextForge };
    },
    /** The worktree cleanup rules and what the last pass did. */
    async cleanupState() {
      const value = await state();
      return { settings: config.worktree.cleanup, last: value.cleanup ?? null };
    },
    /** Run one cleanup pass now, whatever the schedule says. */
    async cleanupRun() {
      const before = (await state()).cleanup ?? null;
      if (config.worktree.cleanup.enabled !== true) {
        return { ran: false, reason: "disabled", last: before };
      }
      const last = await cleanup.runOnce();
      return { ran: true, last: last ?? before };
    }
  };
  async function dispatch4(endpoint, payload, signal) {
    const handler = handlers[endpoint];
    if (typeof handler !== "function") {
      return failure2("input/unknown-endpoint", `Unknown Git action "${String(endpoint)}"`);
    }
    try {
      return { ok: true, value: await handler(payload, signal) };
    } catch (error) {
      if (error instanceof CommandError) {
        logger.warn("git: %s failed: %s", endpoint, error.message);
        return failure2(error.code, error.message, error.details);
      }
      logger.error("git: %s crashed: %s", endpoint, messageOf8(error));
      return failure2("system/failed", messageOf8(error));
    }
  }
  async function sessionCheckout(ctx2, sessionId, fallbackCwd) {
    const live = liveSessionDirectory(ctx2, sessionId);
    if (live !== void 0) return live;
    const id = typeof sessionId === "string" ? sessionId.trim() : "";
    if (id.length > 0) {
      const value = await state();
      const record4 = value.worktrees?.[id];
      const path = typeof record4?.path === "string" ? record4.path : "";
      if (path.length > 0) {
        if (record4?.kind === "context") {
          const directory = await stat7(path).catch(() => void 0);
          if (directory?.isDirectory() === true) return path;
        } else {
          const marker = await stat7(join8(path, ".git")).catch(() => void 0);
          if (marker !== void 0) return path;
        }
      }
    }
    let payloadError;
    try {
      return await directoryFromPayload(fallbackCwd);
    } catch (error) {
      payloadError = error;
    }
    const header = sessionDirectory(ctx2, sessionId);
    if (header !== void 0) return header;
    throw payloadError;
  }
  const repoSetCache = /* @__PURE__ */ new Map();
  const sessionRepoSets = /* @__PURE__ */ new Map();
  const materializing = /* @__PURE__ */ new Map();
  const checkoutFailures = /* @__PURE__ */ new Map();
  const REPO_SET_TTL_MS = 3e4;
  function checkoutKey(sessionId, repoId) {
    return `${sessionId}\0${repoId}`;
  }
  function clearCheckoutFailures(sessionId) {
    const prefix = `${sessionId}\0`;
    for (const key of checkoutFailures.keys()) {
      if (key.startsWith(prefix)) checkoutFailures.delete(key);
    }
  }
  function sessionOf(sessionId) {
    const agent = agentFor(sessionId);
    return agent?.session ?? ctx.get("sessions")?.get(sessionId);
  }
  async function workspaceRootFor(sessionId, cwd, signal) {
    if (sessionId.length > 0) {
      const session = sessionOf(sessionId);
      const header = session?.header?.cwd;
      if (typeof header === "string" && header.length > 0) {
        const context = await readContext2(header).catch(() => void 0);
        if (context !== void 0) return context.workspaceRoot;
        return header;
      }
      const live = liveSessionDirectory(ctx, sessionId);
      if (live !== void 0) {
        const context = await readContext2(live).catch(() => void 0);
        if (context !== void 0) return context.workspaceRoot;
        return live;
      }
      const record4 = (await state()).worktrees?.[sessionId];
      if (typeof record4?.workspaceRoot === "string" && record4.workspaceRoot.length > 0) return record4.workspaceRoot;
    }
    if (typeof cwd === "string" && cwd.trim().length > 0) {
      return await directoryFromPayload(cwd);
    }
    throw new CommandError("git/no-directory", "Cannot determine the workspace folder for this Session");
  }
  async function repoSetFor(workspaceRoot, signal, refresh = false) {
    const directory = resolve8(workspaceRoot);
    const manifest = await stat7(join8(directory, WORKSPACE_MANIFEST)).catch(() => void 0);
    const key = `${repoPathKey(directory)}\0${manifest?.mtimeMs ?? 0}\0${manifest?.size ?? 0}`;
    const cached = repoSetCache.get(key);
    if (refresh !== true && cached !== void 0 && Date.now() - cached.at < REPO_SET_TTL_MS) return cached.set;
    const set = await resolveRepoSet(runner, directory, {
      scanDepth: config.workspace.scanDepth,
      signal
    });
    repoSetCache.set(key, { at: Date.now(), set });
    return set;
  }
  function checkoutModeFor(set) {
    return set.manifest.checkout?.mode ?? config.checkout.mode;
  }
  function contextFromRecord(record4) {
    const repos = {};
    for (const [id, checkout] of Object.entries(record4.repos ?? {})) {
      repos[id] = {
        id,
        path: checkout.path,
        repositoryRoot: checkout.repositoryRoot,
        branch: checkout.branch,
        base: checkout.base,
        source: checkout.source,
        remote: checkout.remote,
        start: checkout.start,
        materializedAt: checkout.materializedAt,
        warning: checkout.warning ?? null
      };
    }
    return {
      kind: "context",
      sessionId: record4.sessionId,
      workspaceRoot: record4.workspaceRoot ?? record4.repositoryRoot,
      path: record4.path,
      name: record4.name,
      createdAt: record4.createdAt,
      repos
    };
  }
  function recordFromContext(context) {
    return {
      kind: "context",
      path: context.path,
      branch: "",
      name: context.name,
      repositoryRoot: context.workspaceRoot,
      sessionId: context.sessionId,
      createdAt: context.createdAt,
      workspaceRoot: context.workspaceRoot,
      repos: { ...context.repos }
    };
  }
  async function contextFor(sessionId) {
    if (sessionId.length === 0) return void 0;
    const record4 = (await state()).worktrees?.[sessionId];
    if (record4?.kind === "context" && typeof record4.path === "string") {
      return { record: record4, context: contextFromRecord(record4) };
    }
    const live = liveSessionDirectory(ctx, sessionId);
    if (live !== void 0) {
      const context = await readContext2(live).catch(() => void 0);
      if (context !== void 0) return { record: recordFromContext(context), context };
    }
    return void 0;
  }
  async function rejectContextManagement(sessionId, action) {
    if (sessionId.length === 0) return;
    const context = await contextFor(sessionId);
    if (context === void 0) return;
    throw new CommandError(
      "worktree/context",
      `${action} is not available for a chat with several repository checkouts; use the repository chip instead`
    );
  }
  async function ensureSessionContext(sessionId, workspaceRoot, signal) {
    const existing = await contextFor(sessionId);
    const set = await repoSetFor(workspaceRoot, signal);
    if (existing !== void 0) {
      const folder = await stat7(existing.context.path).catch(() => void 0);
      if (folder?.isDirectory() === true) {
        await writeContextInstructions(existing.context, set.repos).catch((error) => {
          logger.warn("git: cannot refresh the context instructions of %s: %s", sessionId, messageOf8(error));
        });
        return existing;
      }
      logger.warn("git: context %s is gone; recreating it for %s", existing.context.path, sessionId);
      await store.update((current) => {
        if (current.worktrees !== void 0) delete current.worktrees[sessionId];
      }).catch(() => void 0);
      checkouts.delete(sessionId);
      clearCheckoutFailures(sessionId);
      const workspace = existing.context.workspaceRoot || workspaceRoot;
      if (agentFor(sessionId) !== void 0) {
        await setSessionDirectory(sessionId, workspace, signal).catch(() => void 0);
      }
      return await ensureSessionContext(sessionId, workspace, signal);
    }
    const name2 = contextName(sessionId, config.worktree.namePrefix);
    const context = await ensureContext({
      workspaceRoot,
      sessionId,
      name: name2,
      directory: config.worktree.directory
    });
    const record4 = recordFromContext(context);
    await writeContextInstructions(context, set.repos).catch((error) => {
      logger.warn("git: cannot write the context instructions of %s: %s", sessionId, messageOf8(error));
    });
    try {
      if (agentFor(sessionId) !== void 0) await setSessionDirectory(sessionId, context.path, signal);
    } catch (error) {
      await rm2(context.path, { recursive: true, force: true }).catch(() => void 0);
      throw error;
    }
    await store.update((current) => {
      current.worktrees ??= {};
      current.worktrees[sessionId] = record4;
    });
    checkouts.add(sessionId);
    sessionRepoSets.set(sessionId, set);
    return { record: record4, context };
  }
  async function buildRepoStates(set, context, light = false, sessionId = "") {
    const isolated = set.kind === "multi" && config.worktree.enabled !== false && checkoutModeFor(set) !== "off";
    return await Promise.all(set.repos.map(async (repo) => {
      const checkout = context?.repos[repo.id];
      let state2 = "not-checked-out";
      let error = null;
      let info = null;
      let changedFiles = null;
      if (sessionId.length > 0 && materializing.has(checkoutKey(sessionId, repo.id))) {
        state2 = "materializing";
      } else if (sessionId.length > 0 && checkoutFailures.has(checkoutKey(sessionId, repo.id))) {
        state2 = "error";
        error = checkoutFailures.get(checkoutKey(sessionId, repo.id)) ?? null;
      } else if (checkout !== void 0) {
        const exists = await stat7(checkout.path).catch(() => void 0);
        if (exists?.isDirectory() === true) {
          state2 = "ready";
          changedFiles = light ? null : await countChangedFiles(checkout.path);
          info = {
            path: checkout.path,
            branch: checkout.branch,
            base: checkout.base,
            source: checkout.source,
            remote: checkout.remote,
            start: checkout.start,
            changedFiles,
            warning: checkout.warning ?? null
          };
        } else {
          state2 = "missing";
        }
      } else if (set.kind === "single" || !isolated) {
        state2 = "ready";
        changedFiles = light ? null : await countChangedFiles(repo.root);
      }
      return {
        id: repo.id,
        name: repo.name,
        relativePath: repo.relativePath,
        role: repo.role,
        description: repo.description,
        root: repo.root,
        core: repo.core,
        available: repo.available,
        state: state2,
        checkout: info,
        changedFiles,
        error
      };
    }));
  }
  async function materializeForSession(sessionId, repo, base, signal, ownerId = sessionId) {
    const key = checkoutKey(ownerId, repo.id);
    const running = materializing.get(key);
    if (running !== void 0) return await running;
    const task = (async () => {
      const workspaceRoot = await workspaceRootFor(ownerId, void 0, signal);
      const { context } = await ensureSessionContext(ownerId, workspaceRoot, signal);
      const set = await repoSetFor(context.workspaceRoot, signal);
      const result = await materializeRepo({
        runner,
        context,
        repo,
        set,
        config: {
          directory: config.worktree.directory,
          base: config.worktree.base,
          source: config.worktree.source,
          remote: config.worktree.remote,
          dirtyMain: config.checkout.dirtyMain,
          fetchOnCheckout: config.checkout.fetchOnCheckout
        },
        timeoutMs: config.worktreeTimeoutMs,
        signal,
        base
      });
      await store.update((current) => {
        current.worktrees ??= {};
        current.worktrees[ownerId] = recordFromContext(context);
      });
      sessionRepoSets.set(ownerId, set);
      checkoutFailures.delete(key);
      return result.checkout;
    })();
    materializing.set(key, task);
    try {
      return await task;
    } catch (error) {
      checkoutFailures.set(key, messageOf8(error));
      throw error;
    } finally {
      materializing.delete(key);
    }
  }
  async function repository(payload, signal) {
    const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
    const workspaceRoot = await workspaceRootFor(sessionId, payload.cwd, signal);
    const set = await repoSetFor(workspaceRoot, signal);
    if (set.kind === "single") {
      const directory = await sessionCheckout(ctx, sessionId, payload.cwd);
      const root = await locateRepository(runner, directory, signal);
      if (root === null) {
        throw new CommandError("git/not-a-repository", `The folder ${directory} is not inside a Git repository`, { cwd: directory });
      }
      return { directory, root };
    }
    if (set.kind === "none") {
      throw new CommandError("git/not-a-repository", `The folder ${workspaceRoot} contains no Git repository`, { cwd: workspaceRoot });
    }
    const wanted = typeof payload.repo === "string" ? payload.repo.trim() : "";
    const context = (await contextFor(sessionId))?.context;
    const repo = wanted.length > 0 ? repoOf(set, wanted) : context !== void 0 && Object.keys(context.repos).length === 1 ? repoOf(set, Object.keys(context.repos)[0]) : defaultRepo(set);
    if (repo === void 0) {
      throw new CommandError("repo/unknown", `Unknown repository: ${wanted || "(none)"}`, { repo: wanted });
    }
    if (context !== void 0) {
      const checkout = context.repos[repo.id];
      if (checkout === void 0) {
        throw new CommandError(
          "repo/not-checked-out",
          `${repo.name} is not checked out for this chat yet. Create its checkout first.`,
          { repo: repo.id }
        );
      }
      const exists = await stat7(checkout.path).catch(() => void 0);
      if (exists?.isDirectory() !== true) {
        throw new CommandError("repo/missing", `The checkout of ${repo.name} is missing`, { repo: repo.id, path: checkout.path });
      }
      return { directory: checkout.path, root: checkout.path, repo };
    }
    return { directory: repo.root, root: repo.root, repo };
  }
  async function describeForge(remote, root, signal) {
    try {
      return await forge.describe({ root, remote, signal });
    } catch (error) {
      return {
        provider: remote?.provider ?? "none",
        available: false,
        backend: null,
        cli: null,
        reason: messageOf8(error)
      };
    }
  }
  const disposers = [];
  function actorSession(actor) {
    return actor?.agent?.session;
  }
  function checkoutRedirect(message3) {
    const error = new Error(message3);
    error.code = "FS_PERMISSION_DENIED";
    error.name = "FsError";
    return error;
  }
  async function guardMainCheckout(target, actor) {
    if (config.checkout.enforceIsolation !== true) return;
    const fileSystem = ctx.get("fs");
    if (typeof fileSystem?.processPath !== "function") return;
    const session = actorSession(actor);
    const sessionId = typeof session?.id === "string" ? session.id : "";
    if (sessionId.length === 0) return;
    const current = await contextFor(sessionId);
    if (current === void 0) return;
    const set = await repoSetFor(current.context.workspaceRoot);
    if (set.kind !== "multi" || checkoutModeFor(set) === "off") return;
    let path;
    try {
      path = fileSystem.processPath(target);
    } catch {
      return;
    }
    path = await realpath4(path).catch(() => path);
    if (isPathInside(current.context.path, path)) return;
    for (const repo of set.repos) {
      if (!isPathInside(repo.root, path)) continue;
      const suffix = relative4(repo.root, path);
      const existing = current.context.repos[repo.id];
      if (existing !== void 0) {
        const targetPath = join8(existing.path, suffix);
        throw checkoutRedirect(
          `${repo.name} is isolated at ${targetPath}. Write there instead of the repository's main checkout.`
        );
      }
      const made = await materializeForSession(sessionId, repo, void 0, void 0, current.context.sessionId || sessionId);
      const warning = made.warning === null || made.warning === void 0 ? "" : ` ${made.warning}`;
      throw checkoutRedirect(
        `Created an isolated checkout for ${repo.name} at ${join8(made.path, suffix)} (branch ${made.branch}). Re-run this write at that path and re-read the file there; the main checkout is untouched.${warning}`
      );
    }
  }
  if (typeof ctx.on === "function") {
    const listen = ctx.on;
    for (const event of ["fs/write-intent", "fs/edit-intent", "fs/delete-intent"]) {
      try {
        disposers.push(listen(event, (target, actor, next) => guardMainCheckout(target, actor).then(() => next())));
      } catch (error) {
        logger.warn("git: cannot install the %s guard: %s", event, messageOf8(error));
      }
    }
  }
  function contextRecordFor(session) {
    const sessionId = typeof session?.id === "string" ? session.id : "";
    if (sessionId.length > 0) {
      const direct = store.state.worktrees?.[sessionId];
      if (direct?.kind === "context") return direct;
    }
    const cwd = session?.header?.cwd;
    if (typeof cwd !== "string" || cwd.length === 0) return void 0;
    return Object.values(store.state.worktrees ?? {}).find(
      (record4) => record4?.kind === "context" && pathKey2(record4.path) === pathKey2(cwd)
    );
  }
  function workspacePrompt(session) {
    const record4 = contextRecordFor(session);
    if (record4?.kind !== "context") return "";
    const sessionId = record4.sessionId;
    const set = sessionRepoSets.get(sessionId) ?? (record4.workspaceRoot !== void 0 ? repoSetCache.get(repoPathKey(record4.workspaceRoot))?.set : void 0);
    const context = contextFromRecord(record4);
    const lines = [
      "This chat works in a multi-repository workspace.",
      `Workspace root: ${context.workspaceRoot}`,
      `Working directory: ${context.path} (an empty context directory; repositories appear here after checkout).`,
      "Repositories:"
    ];
    const repos = set?.repos ?? [];
    if (repos.length === 0) {
      for (const [id, checkout] of Object.entries(context.repos)) {
        lines.push(`- ${id}: checked out at ${checkout.path} (branch ${checkout.branch})`);
      }
    } else {
      for (const repo of repos) {
        const checkout = context.repos[repo.id];
        lines.push(checkout === void 0 ? `- ${repo.id} \u2014 ${repo.role} \u2014 ${repo.root} \u2014 not checked out` : `- ${repo.id} \u2014 ${repo.role} \u2014 ${repo.root} \u2014 checked out at ${checkout.path} (branch ${checkout.branch})`);
      }
    }
    lines.push(
      "To modify a repository, call checkout_repo({ repo }) first, then edit inside the returned checkout and",
      "re-read files there; a checkout starts from the fetched base, not from uncommitted main-tree changes.",
      "Never edit a repository main checkout: the harness will redirect the write. Reading any repository is allowed."
    );
    return lines.join("\n");
  }
  const promptService = ctx.get("systemPrompt");
  if (typeof promptService?.context === "function") {
    try {
      disposers.push(promptService.context({
        name: "personal-hub:workspace",
        order: 1200,
        // DSH 0.3 passes the asking Session directly as `context.session`;
        // older builds also carried it on `context.agent.session`.
        text: (context) => workspacePrompt(context.session ?? context.agent?.session)
      }));
    } catch (error) {
      logger.warn("git: cannot add the workspace prompt: %s", messageOf8(error));
    }
  }
  const toolsService = ctx.get("tools");
  if (typeof toolsService?.include === "function") {
    const multiSession = ({ agent }) => {
      const sessionId = typeof agent?.session?.id === "string" ? agent.session.id : "";
      if (sessionId.length === 0) return false;
      if (store.state.worktrees?.[sessionId]?.kind === "context") return true;
      return sessionRepoSets.get(sessionId)?.kind === "multi";
    };
    const toolDefinitions = [];
    const definition = {
      name: "checkout_repo",
      description: "Create an isolated Git checkout for one repository of this multi-repository workspace so you can modify it. Call this before editing that repository; it returns the path to use. Reading does not require a checkout.",
      parameters: {
        type: "object",
        properties: {
          repo: { type: "string", description: "Repository id from the workspace context." },
          base: { type: "string", description: "Optional branch to start from; defaults to the repository default branch." }
        },
        required: ["repo"],
        additionalProperties: false
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["repo", "path", "relative", "branch", "base"],
          properties: {
            repo: { type: "string" },
            path: { type: "string" },
            relative: { type: "string" },
            branch: { type: "string" },
            base: { type: "string" },
            dirty: { type: "boolean" },
            warning: { type: "string" }
          }
        },
        render: (_args, value) => [{
          type: "text",
          text: `${String(value.repo ?? "")}: ${String(value.path ?? "")} (branch ${String(value.branch ?? "")} from ${String(value.base ?? "")})${value.warning === void 0 ? "" : `
${String(value.warning)}`}
The checkout starts from the fetched base; re-read files from the path above before editing.`
        }]
      },
      async execute(args, exec) {
        const repoId = typeof args.repo === "string" ? args.repo.trim() : "";
        const session = exec.agent?.session;
        const sessionId = typeof session?.id === "string" ? session.id : "";
        if (sessionId.length === 0) throw new Error("checkout_repo requires an open Session");
        const owner = (await contextFor(sessionId))?.context.sessionId || sessionId;
        const workspaceRoot = await workspaceRootFor(owner, void 0, exec.signal);
        const set = await repoSetFor(workspaceRoot, exec.signal);
        if (set.kind !== "multi") throw new Error("This workspace has only one repository; it needs no context checkout");
        if (checkoutModeFor(set) === "off") throw new Error("Lazy checkouts are disabled for this workspace");
        const repo = repoOf(set, repoId);
        if (repo === void 0) throw new Error(`Unknown repository: ${repoId}`);
        const checkout = await materializeForSession(
          owner,
          repo,
          typeof args.base === "string" ? args.base : void 0,
          exec.signal
        );
        const context = (await contextFor(owner))?.context;
        const dirty = await runner.run("git", ["status", "--porcelain", "--untracked-files=no"], {
          cwd: repo.root,
          signal: exec.signal
        }).then((result) => result.code === 0 && String(result.stdout ?? "").trim().length > 0).catch(() => false);
        return {
          repo: repo.id,
          path: checkout.path,
          relative: relative4(context?.path ?? workspaceRoot, checkout.path).split("\\").join("/"),
          branch: checkout.branch,
          base: checkout.base,
          dirty,
          ...checkout.warning === null || checkout.warning === void 0 ? {} : { warning: checkout.warning }
        };
      }
    };
    toolDefinitions.push(definition);
    const listDefinition = {
      name: "workspace_repos",
      description: "List the repositories in this multi-repository workspace, their roles and which ones this chat has checked out. Read-only; use checkout_repo before editing a repository.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
      output: {
        schema: {
          type: "object",
          required: ["workspaceRoot", "kind", "repos"],
          properties: {
            workspaceRoot: { type: "string" },
            kind: { type: "string" },
            contextMissing: { type: "boolean" },
            repos: {
              type: "array",
              items: {
                type: "object",
                required: ["id", "name", "state"],
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  role: { type: "string" },
                  state: { type: "string" },
                  root: { type: "string" },
                  checkout: { type: "object" }
                }
              }
            }
          }
        },
        render: (_args, value) => {
          const repos = Array.isArray(value.repos) ? value.repos : [];
          return [{
            type: "text",
            text: [
              `Workspace: ${String(value.workspaceRoot ?? "")} (${String(value.kind ?? "")})`,
              ...repos.map((item) => {
                const repo = item;
                const checkout = repo.checkout;
                return `- ${String(repo.id ?? "")} \u2014 ${String(repo.role ?? repo.name ?? "")} \u2014 ${String(repo.state ?? "")} \u2014 ${String(repo.root ?? "")}${checkout === null || checkout === void 0 ? "" : ` [checkout: ${String(checkout.path ?? "")} (${String(checkout.branch ?? "")})]`}`;
              })
            ].join("\n")
          }];
        }
      },
      async execute(_args, exec) {
        const sessionId = typeof exec.agent?.session?.id === "string" ? exec.agent.session.id : "";
        if (sessionId.length === 0) throw new Error("workspace_repos requires an open Session");
        const owner = (await contextFor(sessionId))?.context.sessionId || sessionId;
        const value = await handlers.repos({ sessionId: owner, cwd: sessionOf(owner)?.header?.cwd }, exec.signal);
        return { ...value };
      }
    };
    toolDefinitions.push(listDefinition);
    const visibleTo = (scope) => scope === void 0 || multiSession({ agent: scope });
    const toolSource = {
      get(name2, scope) {
        if (!visibleTo(scope)) return void 0;
        return toolDefinitions.find((candidate) => candidate.name === name2);
      },
      getAll(scope) {
        return visibleTo(scope) ? [...toolDefinitions] : [];
      }
    };
    try {
      disposers.push(toolsService.include(toolSource));
      logger.info("git: checkout_repo and workspace_repos are available in multi-repository sessions");
    } catch (error) {
      logger.warn("git: cannot register the workspace tools: %s", messageOf8(error));
    }
  }
  for (const endpoint of Object.keys(handlers)) {
    const route = {
      path: `${GIT_PATH_PREFIX}/${endpoint}`,
      methods: ["POST"],
      requestBody: "buffered",
      fetch: async (request) => {
        const payload = await readJsonPayload(request);
        if (payload === void 0) {
          return jsonResponse({ ok: false, error: { code: "input/invalid", message: "The request body is not valid JSON" } });
        }
        return jsonResponse(await dispatch4(endpoint, payload, request.signal));
      }
    };
    try {
      disposers.push(connection.fetch.register(route));
    } catch (error) {
      logger.error("git: cannot register %s: %s", route.path, messageOf8(error));
    }
  }
  if (disposers.length === 0) {
    logger.error("git: no route could be registered, so the git panel has no bridge");
  } else {
    logger.info("git: %d routes are open under %s for this browser", disposers.length, GIT_PATH_PREFIX);
  }
  watcher.start();
  cleanup.start();
  const reconciling = () => {
    void reconcileMergedWork().catch((error) => {
      logger.warn("git: checkout reconciliation failed: %s", messageOf8(error));
    });
  };
  reconciling();
  const reconcileTimer = setInterval(reconciling, RECONCILE_INTERVAL_MS);
  reconcileTimer.unref?.();
  const archivedWork = /* @__PURE__ */ new Map();
  let stopUnarchive;
  if (typeof ctx.on === "function") {
    try {
      stopUnarchive = ctx.on("workspace/session-unarchiving", ((request) => {
        const sessionId = String(request?.sessionId ?? "");
        if (sessionId.length === 0) return;
        archivedWork.get(sessionId)?.abort();
        void store.update((current) => {
          const binding = current.pulls?.[sessionId];
          if (binding === void 0) return;
          binding.archived = void 0;
          binding.archiveError = void 0;
          if (isPullSet(binding)) {
            binding.attempts = void 0;
            binding.cleanedAt = void 0;
            binding.deferred = void 0;
            binding.checkedAt = Date.now();
            for (const repo of Object.values(binding.repos)) {
              repo.archived = void 0;
              repo.archiveError = void 0;
            }
          }
        }).catch(() => void 0);
      }));
    } catch (error) {
      logger.warn("git: cannot watch session unarchive: %s", messageOf8(error));
    }
  }
  let stopArchived;
  if (typeof ctx.on === "function") {
    try {
      stopArchived = ctx.on("workspace/session-archived", ((request) => {
        const sessionId = String(request?.sessionId ?? "");
        if (sessionId.length === 0 || isPluginArchive(sessionId)) return;
        const controller = new AbortController();
        archivedWork.set(sessionId, controller);
        void removeChatCheckouts(runner, {
          store,
          sessionId,
          timeoutMs: config.worktreeTimeoutMs,
          force: true,
          deleteBranch: true,
          signal: controller.signal
        }).then((removal) => {
          if (removal.removed > 0) {
            logger.info("git: removed %d checkout(s) of archived %s", removal.removed, sessionId);
          }
          for (const kept of removal.kept) {
            logger.warn("git: kept the checkout of archived %s: %s", sessionId, kept.reason);
          }
        }).catch((error) => {
          if (controller.signal.aborted) return;
          logger.warn("git: cannot clean the checkout of archived %s: %s", sessionId, messageOf8(error));
        }).finally(() => {
          if (archivedWork.get(sessionId) === controller) archivedWork.delete(sessionId);
        });
      }));
    } catch (error) {
      logger.warn("git: cannot watch session archive: %s", messageOf8(error));
    }
  }
  let stopWorktrees;
  if (typeof ctx.on === "function" && (config.worktree.enabled === true || config.worktree.naming === "semantic")) {
    try {
      stopWorktrees = ctx.on("agent/inbox/inserted", (payload) => {
        const inserted = payload;
        const agent = inserted?.agent;
        const sessionId = agent?.session?.id;
        if (agent === void 0 || typeof sessionId !== "string" || sessionId.length === 0) return;
        if (holdForWorktree(agent, sessionId, inserted.message)) return;
        if (config.worktree.naming === "semantic") {
          void nameWorktreeFromMessage(sessionId, inserted.message).catch(() => void 0);
        }
      });
    } catch (error) {
      logger.warn("git: cannot watch for the first message: %s", messageOf8(error));
    }
  }
  void store.update((value) => {
    value.runtime = { mountedAt: Date.now(), routes: disposers.length, backend: runner.backend };
  }).catch(() => void 0);
  return () => {
    watcher.stop();
    cleanup.stop();
    clearInterval(reconcileTimer);
    if (typeof stopUnarchive === "function") {
      try {
        stopUnarchive();
      } catch {
      }
    }
    if (typeof stopArchived === "function") {
      try {
        stopArchived();
      } catch {
      }
    }
    for (const controller of archivedWork.values()) {
      try {
        controller.abort();
      } catch {
      }
    }
    archivedWork.clear();
    for (const progress of actions.values()) {
      try {
        progress.controller.abort();
      } catch {
      }
    }
    actions.clear();
    if (typeof stopWorktrees === "function") {
      try {
        stopWorktrees();
      } catch {
      }
    }
    for (const dispose of disposers.splice(0)) {
      try {
        dispose();
      } catch (error) {
        logger.warn("git: route disposal failed: %s", messageOf8(error));
      }
    }
  };
}
function throwWriteFailure2(operation, result) {
  const reason = classifyGitFailure(result.stderr);
  const friendly = failureReasonMessage(reason);
  throw new CommandError(`git/${operation}`, friendly ?? (firstLine4(result.stderr) || `git exited with status ${result.code}`), {
    reason: reason ?? void 0,
    exitCode: result.code
  });
}
function firstUrl2(text3) {
  const match = /https?:\/\/[^\s]+/.exec(String(text3 ?? ""));
  return match === null ? null : match[0];
}
function firstLine4(text3) {
  return String(text3 ?? "").split("\n").map((line) => line.trim()).find((line) => line.length > 0) ?? "";
}
function liveSessionDirectory(ctx, sessionId) {
  if (typeof sessionId !== "string" || sessionId.length === 0) return void 0;
  const agents = ctx.get("agents");
  const agent = typeof agents?.get === "function" ? agents.get(sessionId) : void 0;
  const sessions = ctx.get("sessions");
  const session = agent?.session ?? (typeof sessions?.get === "function" ? sessions.get(sessionId) : void 0);
  if (session === void 0) return void 0;
  const workingDirectory = ctx.get("workingDirectory");
  if (typeof workingDirectory?.get !== "function") return void 0;
  try {
    const effective = workingDirectory.get(session);
    return typeof effective === "string" && effective.length > 0 ? effective : void 0;
  } catch {
    return void 0;
  }
}
function sessionDirectory(ctx, sessionId) {
  const live = liveSessionDirectory(ctx, sessionId);
  if (live !== void 0) return live;
  if (typeof sessionId !== "string" || sessionId.length === 0) return void 0;
  const agents = ctx.get("agents");
  const agent = typeof agents?.get === "function" ? agents.get(sessionId) : void 0;
  const sessions = ctx.get("sessions");
  const session = agent?.session ?? (typeof sessions?.get === "function" ? sessions.get(sessionId) : void 0);
  const fromAgent = agent?.session?.header?.cwd;
  if (typeof fromAgent === "string" && fromAgent.length > 0) return fromAgent;
  const fromSession = session?.header?.cwd;
  if (typeof fromSession === "string" && fromSession.length > 0) return fromSession;
  return void 0;
}
async function directoryFromPayload(value) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new CommandError("git/no-directory", "Cannot determine this Session working folder");
  }
  const directory = value.trim();
  if (!isAbsolute4(directory)) {
    throw new CommandError("input/invalid", "The folder must be an absolute path", { cwd: directory });
  }
  try {
    const info = await stat7(directory);
    if (!info.isDirectory()) throw new CommandError("git/no-directory", `${directory} is not a folder`, { cwd: directory });
  } catch (error) {
    if (error instanceof CommandError) throw error;
    throw new CommandError("git/no-directory", `Cannot open the folder ${directory}`, { cwd: directory });
  }
  return directory;
}
async function storedToken(ctx, ref) {
  const credentials = ctx.get("credentials");
  if (credentials === void 0 || typeof credentials.resolve !== "function") return void 0;
  const hit = await credentials.resolve(ref);
  return typeof hit?.value === "string" ? hit.value : void 0;
}
function requiredString(value, name2) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new CommandError("input/invalid", `Missing the ${name2} argument`);
  }
  return value.trim();
}
function stringList(value, name2) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new CommandError("input/invalid", `The ${name2} argument must be a non-empty list`);
  }
  return value.map((item) => String(item)).filter((item) => item.length > 0);
}
function readHostList(value) {
  const items = typeof value === "string" ? value.split(/[\s,]+/) : Array.isArray(value) ? value.map((item) => String(item)) : [];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const item of items) {
    const host = item.trim().replace(/\/+$/, "");
    if (host.length === 0) continue;
    const key = host.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(host);
  }
  return result;
}
function hostOf(value) {
  const raw = String(value ?? "").trim();
  if (raw.length === 0) return "";
  try {
    return new URL(raw.includes("://") ? raw : `https://${raw}`).host;
  } catch {
    return raw;
  }
}
function requiredNumber(value, name2) {
  const numeric = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new CommandError("input/invalid", `The ${name2} argument is not a positive number`);
  }
  return Math.round(numeric);
}
function clampLimit(value, configured, hard) {
  const fallback = Number(configured) || 20;
  const numeric = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(numeric) || numeric <= 0) return fallback;
  return Math.min(hard, Math.round(numeric));
}
function failure2(code, message3, details) {
  return { ok: false, error: { code, message: message3, ...details === void 0 ? {} : { details } } };
}
function failureOf2(error) {
  return error instanceof CommandError ? { code: error.code, message: error.message } : { code: "system/failed", message: messageOf8(error) };
}
function messageOf8(error) {
  return error instanceof Error ? error.message : String(error);
}
function textOfUserMessage(message3) {
  const content = message3?.content;
  if (!Array.isArray(content)) return "";
  return content.filter((block) => block?.type === "text" && typeof block.text === "string").map((block) => block.text).join(" ").trim();
}

// src/features/mcp-server.ts
import { randomBytes } from "node:crypto";
import { mkdir as mkdir4, readFile as readFile5, rm as rm3, writeFile as writeFile4 } from "node:fs/promises";
import { join as join9 } from "node:path";

// src/lib/checkout-policy.ts
async function keepSessionFolder(store, sessionId, options = {}) {
  const at = options.at ?? Date.now();
  await store.update((state) => {
    const previous = state.worktreeRequests?.[sessionId];
    state.worktreeRequests ??= {};
    state.worktreeRequests[sessionId] = {
      enabled: false,
      base: typeof previous?.base === "string" ? previous.base : "",
      source: previous?.source === "local" ? "local" : "remote",
      explicit: false,
      error: null,
      createdAt: typeof previous?.createdAt === "number" ? previous.createdAt : at,
      updatedAt: at
    };
  });
}

// src/lib/mcp/http.ts
import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

// src/lib/mcp/protocol.ts
var LEGACY_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
var MODERN_PROTOCOL_VERSION = "2026-07-28";
var SUPPORTED_PROTOCOL_VERSIONS = [
  MODERN_PROTOCOL_VERSION,
  ...LEGACY_PROTOCOL_VERSIONS
];
var META_PROTOCOL_VERSION = "io.modelcontextprotocol/protocolVersion";
var META_SERVER_INFO = "io.modelcontextprotocol/serverInfo";
var PARSE_ERROR = -32700;
var INVALID_REQUEST = -32600;
var METHOD_NOT_FOUND = -32601;
var INVALID_PARAMS = -32602;
var INTERNAL_ERROR = -32603;
var UNSUPPORTED_PROTOCOL_VERSION = -32022;
var HEADER_MISMATCH = -32020;
var McpProtocol = class {
  #tools;
  #serverInfo;
  #instructions;
  /** Abort controllers of running requests, keyed by String(id). */
  #inFlight = /* @__PURE__ */ new Map();
  #version;
  constructor(options) {
    this.#tools = options.tools;
    this.#serverInfo = options.serverInfo;
    this.#instructions = options.instructions;
  }
  /** The revision last negotiated, when a legacy peer initialized. */
  get negotiatedVersion() {
    return this.#version;
  }
  /** Names of the tools this server publishes, in their declared order. */
  get toolNames() {
    return this.#tools.map((tool) => tool.name);
  }
  /**
   * Serve one inbound JSON-RPC message.
   *
   * @param payload the parsed body: a request or a notification.
   * @returns the response to send, or `undefined` for a notification.
   */
  async handle(payload) {
    const message3 = parseMessage(payload);
    if (message3 === void 0) {
      return errorResponse(null, INVALID_REQUEST, "Invalid Request");
    }
    if (!message3.isRequest) {
      this.#handleNotification(message3);
      return void 0;
    }
    if (message3.modernVersion !== void 0 && !SUPPORTED_PROTOCOL_VERSIONS.includes(message3.modernVersion)) {
      return errorResponse(message3.id, UNSUPPORTED_PROTOCOL_VERSION, "Unsupported protocol version", {
        supported: SUPPORTED_PROTOCOL_VERSIONS,
        requested: message3.modernVersion
      });
    }
    try {
      const result = await this.#dispatch(message3);
      if (result === void 0) {
        return errorResponse(message3.id, METHOD_NOT_FOUND, `Method not found: ${message3.method}`);
      }
      return { jsonrpc: "2.0", id: message3.id, result: this.#decorate(result, message3.modernVersion !== void 0) };
    } catch (error) {
      if (error instanceof RpcError) {
        return errorResponse(message3.id, error.code, error.message, error.data);
      }
      return errorResponse(message3.id, INTERNAL_ERROR, messageOf9(error));
    }
  }
  /** Abort every request currently running; used by transport teardown. */
  dispose() {
    for (const controller of this.#inFlight.values()) {
      try {
        controller.abort();
      } catch {
      }
    }
    this.#inFlight.clear();
  }
  /** Route one request to its handler. */
  async #dispatch(message3) {
    switch (message3.method) {
      case "initialize":
        return this.#initialize(message3);
      case "server/discover":
        return this.#discover();
      case "ping":
        return {};
      case "tools/list":
        return { tools: this.#tools.map(schemaOf) };
      case "tools/call":
        return this.#callTool(message3);
      default:
        return void 0;
    }
  }
  /** Legacy handshake: negotiate a version the peer can speak. */
  #initialize(message3) {
    const requested = typeof message3.params.protocolVersion === "string" ? message3.params.protocolVersion : "";
    const version = SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : LEGACY_PROTOCOL_VERSIONS[0];
    this.#version = version;
    return {
      protocolVersion: version,
      capabilities: { tools: { listChanged: false } },
      serverInfo: this.#serverInfo,
      ...this.#instructions === void 0 ? {} : { instructions: this.#instructions }
    };
  }
  /** Modern discovery: what this server is and which revisions it serves. */
  #discover() {
    return {
      supportedVersions: SUPPORTED_PROTOCOL_VERSIONS,
      capabilities: { tools: { listChanged: false } },
      serverInfo: this.#serverInfo,
      ...this.#instructions === void 0 ? {} : { instructions: this.#instructions }
    };
  }
  /** Execute one tool with cancellation and the in-band error convention. */
  async #callTool(message3) {
    const name2 = typeof message3.params.name === "string" ? message3.params.name : "";
    const tool = this.#tools.find((candidate) => candidate.name === name2);
    if (tool === void 0) {
      throw new RpcError(INVALID_PARAMS, `Unknown tool: ${name2}`);
    }
    const rawArguments = message3.params.arguments;
    const args = isRecord(rawArguments) ? rawArguments : {};
    const controller = new AbortController();
    const key = String(message3.id);
    this.#inFlight.set(key, controller);
    try {
      return await tool.call(args, { signal: controller.signal, requestId: message3.id });
    } catch (error) {
      return {
        content: [{ type: "text", text: messageOf9(error) }],
        isError: true
      };
    } finally {
      this.#inFlight.delete(key);
    }
  }
  /** Side-effect-only messages: initialized and cancellation. */
  #handleNotification(message3) {
    if (message3.method === "notifications/cancelled") {
      const id = message3.params.requestId;
      const key = id === void 0 || id === null ? "" : String(id);
      this.#inFlight.get(key)?.abort();
      return;
    }
  }
  /** Modern results carry their completion marker and the implementation block. */
  #decorate(result, modern) {
    if (!modern) return result;
    if (!isRecord(result)) return { resultType: "complete", value: result };
    const meta = isRecord(result._meta) ? result._meta : {};
    return {
      ...result,
      resultType: "complete",
      _meta: { ...meta, [META_SERVER_INFO]: this.#serverInfo }
    };
  }
};
var RpcError = class extends Error {
  code;
  data;
  constructor(code, message3, data) {
    super(message3);
    this.code = code;
    this.data = data;
  }
};
function errorResponse(id, code, message3, data) {
  return {
    jsonrpc: "2.0",
    id,
    error: { code, message: message3, ...data === void 0 ? {} : { data } }
  };
}
function schemaOf(tool) {
  return {
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema
  };
}
function parseMessage(payload) {
  if (!isRecord(payload)) return void 0;
  const method = payload.method;
  if (typeof method !== "string" || method.length === 0) return void 0;
  const id = typeof payload.id === "string" || typeof payload.id === "number" ? payload.id : null;
  const isRequest = Object.prototype.hasOwnProperty.call(payload, "id");
  const params = isRecord(payload.params) ? payload.params : {};
  const meta = isRecord(payload._meta) ? payload._meta : void 0;
  const modernVersion = typeof meta?.[META_PROTOCOL_VERSION] === "string" ? meta[META_PROTOCOL_VERSION] : void 0;
  return { id, method, params, modernVersion, isRequest };
}
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function messageOf9(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/lib/mcp/http.ts
var MAX_BODY_BYTES = 4 * 1024 * 1024;
function createMcpFetchHandler(options) {
  return async (request) => {
    const url = new URL(request.url);
    if (url.pathname !== options.path) {
      return new Response("Not Found", { status: 404 });
    }
    if (!originAllowed(request, options.allowedOrigins)) {
      options.logger.warn("mcp: rejected a request from an untrusted Origin");
      return new Response("Forbidden", { status: 403 });
    }
    if (!tokenMatches(request, options.token)) {
      return new Response("Unauthorized", {
        status: 401,
        headers: { "www-authenticate": "Bearer" }
      });
    }
    if (request.method === "GET" || request.method === "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { allow: "POST" } });
    }
    if (request.method === "DELETE") {
      return new Response(null, { status: 204 });
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { allow: "POST, DELETE, OPTIONS" } });
    }
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: { allow: "POST" } });
    }
    const body = await readBody(request);
    if (body === TOO_LARGE) {
      return jsonResponse2(errorResponse(null, PARSE_ERROR, `Request body exceeds ${MAX_BODY_BYTES} bytes`), 413);
    }
    let payload;
    try {
      payload = body.trim().length === 0 ? void 0 : JSON.parse(body);
    } catch {
      return jsonResponse2(errorResponse(null, PARSE_ERROR, "Parse error"), 400);
    }
    if (payload === void 0) {
      return jsonResponse2(errorResponse(null, PARSE_ERROR, "Empty request body"), 400);
    }
    const versionCheck = checkModernVersion(request, payload);
    if (versionCheck !== void 0) {
      return jsonResponse2(versionCheck, 400);
    }
    const response = await options.protocol.handle(payload);
    if (response === void 0) {
      return new Response(null, { status: 202 });
    }
    return jsonResponse2(response, 200);
  };
}
async function requestFromNode(request, origin) {
  const headers = new Headers();
  for (const [name2, value] of Object.entries(request.headers)) {
    if (value === void 0) continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(name2, item);
    } else {
      headers.set(name2, value);
    }
  }
  const method = (request.method ?? "GET").toUpperCase();
  const url = `${origin.replace(/\/+$/, "")}${request.url ?? "/"}`;
  const hasBody = method !== "GET" && method !== "HEAD";
  const body = hasBody ? await readNodeBody(request) : void 0;
  return new Request(url, {
    method,
    headers,
    ...body === TOO_LARGE ? {} : body === void 0 ? {} : { body }
  });
}
async function serveNodeRequest(request, response, handler, origin, logger) {
  try {
    const inbound = await requestFromNode(request, origin);
    const answer = await handler(inbound);
    const headers = {};
    answer.headers.forEach((value, name2) => {
      headers[name2] = value;
    });
    response.writeHead(answer.status, headers);
    const body = Buffer.from(await answer.arrayBuffer());
    response.end(body);
  } catch (error) {
    logger.warn("mcp: request failed: %s", messageOf9(error));
    if (!response.headersSent) {
      response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    }
    response.end("Internal Server Error");
  }
}
async function startMcpListener(options) {
  const origin = `http://${options.host}:0`;
  const server = createServer((request, response) => {
    void serveNodeRequest(request, response, options.handler, origin, options.logger);
  });
  await new Promise((resolve9, reject) => {
    server.once("error", reject);
    server.listen(options.port, options.host, () => {
      server.off("error", reject);
      resolve9();
    });
  });
  const address = server.address();
  const port = address !== null && typeof address === "object" ? address.port : options.port;
  return {
    url: `http://${options.host}:${port}`,
    async close() {
      await new Promise((resolve9) => {
        server.close(() => resolve9());
        server.closeAllConnections();
      });
    }
  };
}
function registerWebServerRoute(webServer, handler, path, logger) {
  const origin = webServer.getOrigin();
  return webServer.register({
    kind: "exact",
    path,
    // The MCP handler below enforces its own bearer token and Origin policy.
    // DSH 0.3 defaults WebRoute auth to 'required'; external MCP clients have
    // no DSH browser session, so the carrier must admit them to this handler.
    auth: "anonymous",
    handler(request, response) {
      void serveNodeRequest(
        request,
        response,
        handler,
        origin,
        logger
      );
    }
  });
}
function isLoopbackHost(host) {
  const value = host.trim().toLowerCase();
  if (value === "localhost" || value === "::1" || value === "[::1]") return true;
  const ipv4 = /^127\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value);
  if (ipv4 === null) return false;
  return Number(ipv4[1]) <= 255 && Number(ipv4[2]) <= 255 && Number(ipv4[3]) <= 255;
}
function tokenMatches(request, token) {
  const header = request.headers.get("authorization");
  if (header === null || token.length === 0) return false;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (match === null) return false;
  const provided = Buffer.from(match[1], "utf8");
  const expected = Buffer.from(token, "utf8");
  if (provided.length !== expected.length) return false;
  return timingSafeEqual(provided, expected);
}
function originAllowed(request, allowed) {
  const origin = request.headers.get("origin");
  if (origin === null || origin.length === 0) return true;
  return allowed.some((candidate) => candidate === origin);
}
var TOO_LARGE = /* @__PURE__ */ Symbol("too-large");
async function readBody(request) {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return TOO_LARGE;
  if (request.body === null) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  for (; ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value === void 0) continue;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      return TOO_LARGE;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8");
}
async function readNodeBody(request) {
  const declared = Number(request.headers["content-length"] ?? "0");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return TOO_LARGE;
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.byteLength;
    if (total > MAX_BODY_BYTES) {
      request.destroy();
      return TOO_LARGE;
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}
function checkModernVersion(request, payload) {
  if (!isRecord(payload)) return void 0;
  const meta = isRecord(payload._meta) ? payload._meta : void 0;
  const version = typeof meta?.[META_PROTOCOL_VERSION] === "string" ? meta[META_PROTOCOL_VERSION] : void 0;
  if (version === void 0) return void 0;
  const id = typeof payload.id === "string" || typeof payload.id === "number" ? payload.id : null;
  if (!SUPPORTED_PROTOCOL_VERSIONS.includes(version)) {
    return errorResponse(id, UNSUPPORTED_PROTOCOL_VERSION, "Unsupported protocol version", {
      supported: SUPPORTED_PROTOCOL_VERSIONS,
      requested: version
    });
  }
  const header = request.headers.get("mcp-protocol-version");
  if (header !== null && header !== version) {
    return errorResponse(id, HEADER_MISMATCH, "MCP-Protocol-Version header does not match the request body");
  }
  return void 0;
}
function jsonResponse2(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

// src/lib/model-catalog.ts
async function readModelCatalogFrom(modelController, sessionController) {
  if (typeof modelController?.catalog === "function") {
    return await modelController.catalog();
  }
  if (typeof sessionController?.modelCatalog === "function") {
    return await sessionController.modelCatalog();
  }
  throw new Error("this DSH build exposes no model catalog (modelController.catalog is unavailable)");
}
async function readHostModelCatalog(ctx, sessionController) {
  return await readModelCatalogFrom(ctx.get("modelController"), sessionController);
}

// src/lib/mcp/driver.ts
function createDshDriver(ctx, options) {
  const controller = ctx.get("sessionController");
  if (controller === void 0) return void 0;
  if (typeof controller.create !== "function" || typeof controller.prompt !== "function") return void 0;
  const sessionControl = controller;
  const modelController = ctx.get("modelController");
  const llm = ctx.get("llm");
  const sessions = ctx.get("sessions");
  const agents = ctx.get("agents");
  const approval = ctx.get("approval");
  const presets = ctx.get("permissionPresets");
  const changes = ctx.get("workspaceChanges");
  const workingDirectory = ctx.get("workingDirectory");
  const clientTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
  const defaultCwd = () => {
    if (options.defaultCwd.length > 0) return options.defaultCwd;
    const directory = workingDirectory?.defaultDirectory;
    return typeof directory === "string" && directory.length > 0 ? directory : process.cwd();
  };
  return {
    async modelCatalog() {
      if (typeof modelController?.catalog !== "function" && typeof sessionControl.modelCatalog !== "function") {
        return { groups: [], failures: [] };
      }
      const raw = await readModelCatalogFrom(modelController, sessionControl);
      return normalizeCatalog(raw);
    },
    async resolveModelInfo(provider, model, signal) {
      if (typeof llm?.resolveModelInfo !== "function") return {};
      return await llm.resolveModelInfo(provider, model, signal);
    },
    async createSession(request) {
      const payload = {};
      if (request.cwd !== void 0) payload.cwd = request.cwd;
      if (request.agentPreset !== void 0) payload.agentPreset = request.agentPreset;
      if (request.sessionId !== void 0) payload.sessionId = request.sessionId;
      const created = await sessionControl.create(payload);
      const sessionId = typeof created?.sessionId === "string" ? created.sessionId : "";
      if (sessionId.length === 0) throw new Error("the harness created no Session");
      return {
        sessionId,
        ...typeof created.agentPreset === "string" ? { agentPreset: created.agentPreset } : {}
      };
    },
    async selectModel(request) {
      if (typeof sessionControl.selectModel !== "function") {
        options.logger.warn("mcp: sessionController.selectModel is absent; the task runs the Session default model");
        return;
      }
      const payload = {
        sessionId: request.sessionId,
        provider: request.provider,
        model: request.model
      };
      if (request.reasoningEffort !== void 0) payload.reasoningEffort = request.reasoningEffort;
      await sessionControl.selectModel(payload);
    },
    async setPreset(sessionId, preset) {
      const session = sessions?.get?.(sessionId);
      if (session === void 0 || presets === void 0 || typeof presets.set !== "function") {
        options.logger.info("mcp: no permission preset was applied; the Session keeps the profile policy");
        return;
      }
      await presets.set(session, preset);
    },
    async setApproval(sessionId, policy) {
      const agent = agents?.get?.(sessionId);
      if (agent === void 0 || approval === void 0 || typeof approval.setPolicy !== "function") {
        options.logger.info("mcp: no approval policy was applied; the Session keeps the profile policy");
        return;
      }
      approval.setPolicy(agent, policy);
    },
    async rename(sessionId, title) {
      if (typeof sessionControl.rename !== "function") return;
      await sessionControl.rename({ sessionId, title });
    },
    async prompt(request) {
      await sessionControl.prompt({
        requestId: request.requestId,
        sessionId: request.sessionId,
        mode: "queue",
        content: [{ type: "text", text: request.text }],
        clientTimeZone: clientTimeZone()
      }, request.signal);
    },
    async state(sessionId, signal) {
      if (typeof sessionControl.state !== "function") return { running: false, active: false, cursor: 0, pendingInput: [] };
      const raw = await sessionControl.state({ sessionId }, signal);
      return {
        running: raw?.running === true,
        active: raw?.active === true,
        cursor: typeof raw?.cursor === "number" ? raw.cursor : 0,
        pendingInput: stringList2(raw?.pendingInput)
      };
    },
    async wait(sessionId, afterSeq, timeoutMs, signal) {
      if (typeof sessionControl.wait !== "function") {
        throw new Error("this harness build cannot wait for a Session turn");
      }
      const raw = await sessionControl.wait({
        sessionId,
        timeoutMs,
        afterSeq,
        maxMessages: 50
      }, signal);
      const state = raw?.state;
      const output = raw?.output;
      const reason = raw?.reason === "idle" || raw?.reason === "input-required" ? raw.reason : "timeout";
      return {
        reason,
        cursor: typeof state?.cursor === "number" ? state.cursor : afterSeq,
        pendingInput: stringList2(state?.pendingInput),
        records: Array.isArray(output?.records) ? output.records : []
      };
    },
    async cancel(sessionId) {
      if (typeof sessionControl.cancel !== "function") return;
      await sessionControl.cancel({ sessionId });
    },
    summary(sessionId, seq) {
      if (typeof changes?.summary !== "function") return void 0;
      return changes.summary(sessionId, seq);
    },
    defaultCwd,
    clientTimeZone
  };
}
function normalizeCatalog(raw) {
  const groups = [];
  if (Array.isArray(raw?.groups)) {
    for (const group of raw.groups) {
      if (!isRecord2(group) || typeof group.id !== "string") continue;
      const models = [];
      if (Array.isArray(group.models)) {
        for (const model of group.models) {
          if (!isRecord2(model) || typeof model.id !== "string") continue;
          models.push({
            id: model.id,
            name: typeof model.name === "string" ? model.name : model.id,
            ...typeof model.description === "string" ? { description: model.description } : {},
            ...isRecord2(model.reasoning) ? { reasoning: normalizeReasoning(model.reasoning) } : {},
            ...model.badge === void 0 ? {} : { badge: model.badge }
          });
        }
      }
      groups.push({ id: group.id, name: typeof group.name === "string" ? group.name : group.id, models });
    }
  }
  const failures = [];
  if (Array.isArray(raw?.failures)) {
    for (const failure5 of raw.failures) {
      if (!isRecord2(failure5) || typeof failure5.id !== "string") continue;
      failures.push({
        id: failure5.id,
        name: typeof failure5.name === "string" ? failure5.name : failure5.id,
        message: typeof failure5.message === "string" ? failure5.message : "model discovery failed"
      });
    }
  }
  const selection = isRecord2(raw?.default) ? normalizeSelection(raw.default) : void 0;
  return {
    ...selection === void 0 ? {} : { default: selection },
    groups,
    failures
  };
}
function normalizeReasoning(raw) {
  const efforts = [];
  if (Array.isArray(raw.efforts)) {
    for (const effort of raw.efforts) {
      if (!isRecord2(effort) || typeof effort.id !== "string") continue;
      efforts.push({
        id: effort.id,
        name: typeof effort.name === "string" ? effort.name : effort.id,
        ...typeof effort.description === "string" ? { description: effort.description } : {}
      });
    }
  }
  return {
    efforts,
    ...typeof raw.defaultEffort === "string" ? { defaultEffort: raw.defaultEffort } : {}
  };
}
function normalizeSelection(raw) {
  if (typeof raw.provider !== "string" || typeof raw.model !== "string") return void 0;
  return {
    provider: raw.provider,
    model: raw.model,
    ...typeof raw.reasoningEffort === "string" ? { reasoningEffort: raw.reasoningEffort } : {}
  };
}
function stringList2(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
}
function isRecord2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// src/lib/mcp/sessions.ts
var DEFAULT_MAX_ENTRIES = 500;
var McpSessionRegistry = class {
  #store;
  #maxEntries;
  constructor(file, options = {}) {
    this.#store = new JsonStateStore(file, {
      version: 1,
      last: null,
      sessions: {}
    });
    this.#maxEntries = Math.max(10, options.maxEntries ?? DEFAULT_MAX_ENTRIES);
  }
  /** Load the file once; later reads reuse it. */
  async load() {
    return await this.#store.load();
  }
  /** Record a Session this server just created. */
  async record(input) {
    const at = input.createdAt;
    await this.#store.update((state) => {
      state.sessions[input.sessionId] = {
        sessionId: input.sessionId,
        taskId: input.taskId,
        title: input.title,
        cwd: input.cwd,
        status: "running",
        createdAt: at,
        updatedAt: at
      };
      this.#prune(state);
    });
  }
  /** Record the terminal status of one Session, when it is known. */
  async finish(sessionId, status, at) {
    await this.#store.update((state) => {
      const entry = state.sessions[sessionId];
      if (entry === void 0) return;
      entry.status = status;
      entry.updatedAt = at;
      if (isTerminalStatus(status)) entry.finishedAt = at;
    });
  }
  /** Record a cleanup outcome and mark the Session handled. */
  async markCleaned(sessionId, outcome) {
    await this.#store.update((state) => {
      const entry = state.sessions[sessionId];
      if (entry === void 0) return;
      entry.cleanedAt = outcome.at;
      entry.updatedAt = outcome.at;
      entry.cleanup = outcome;
    });
  }
  /**
   * Settle Sessions a previous process left running.
   *
   * The task runner is in-memory, so a Session still marked `running` when this
   * process mounts cannot be running any more: its task died with the old
   * process. Marking it `cancelled` lets cleanup find it instead of treating it
   * as forever active.
   *
   * @param at the mount time, stored as the update time.
   * @returns how many Sessions were settled.
   */
  async reconcileRunning(at) {
    let settled = 0;
    await this.#store.update((state) => {
      for (const entry of Object.values(state.sessions)) {
        if (entry.status !== "running") continue;
        entry.status = "cancelled";
        entry.finishedAt = entry.updatedAt || at;
        entry.updatedAt = at;
        settled += 1;
      }
    });
    return settled;
  }
  /** Persist the last report so the card can show it after a restart. */
  async setLast(report) {
    await this.#store.update((state) => {
      state.last = report;
    });
  }
  /** Every recorded Session, oldest first. */
  async entries() {
    const state = await this.#store.load();
    return Object.values(state.sessions).sort((left, right) => left.createdAt - right.createdAt);
  }
  /** The last cleanup report, when one ran. */
  async last() {
    const state = await this.#store.load();
    return state.last;
  }
  /** Find one Session by id. */
  async findSession(sessionId) {
    const state = await this.#store.load();
    return state.sessions[sessionId];
  }
  /** Find the Session one task id created. */
  async findTask(taskId) {
    const state = await this.#store.load();
    return Object.values(state.sessions).find((entry) => entry.taskId === taskId);
  }
  /** Finished Sessions a cleanup pass has not handled yet. */
  async pending() {
    const entries = await this.entries();
    return entries.filter((entry) => entry.cleanedAt === void 0 && isTerminalStatus(entry.status));
  }
  /** Keep the record bounded, dropping handled entries first. */
  #prune(state) {
    const entries = Object.values(state.sessions);
    if (entries.length <= this.#maxEntries) return;
    const removable = entries.filter((entry) => entry.cleanedAt !== void 0).sort((left, right) => (left.cleanedAt ?? 0) - (right.cleanedAt ?? 0));
    let excess = entries.length - this.#maxEntries;
    for (const entry of removable) {
      if (excess <= 0) break;
      delete state.sessions[entry.sessionId];
      excess -= 1;
    }
    if (excess <= 0) return;
    const oldest = entries.filter((entry) => state.sessions[entry.sessionId] !== void 0).sort((left, right) => left.createdAt - right.createdAt);
    for (const entry of oldest) {
      if (excess <= 0) break;
      delete state.sessions[entry.sessionId];
      excess -= 1;
    }
  }
};
function isTerminalStatus(status) {
  return status === "completed" || status === "failed" || status === "cancelled";
}

// src/lib/mcp/cleanup.ts
var HOUR_MS2 = 36e5;
var MAX_ITEMS_PER_RUN = 200;
function createMcpCleanup({ registry, runtime, settings, logger, now = Date.now }) {
  let timer;
  let disposed = false;
  let running = false;
  function due(entry, at) {
    if (entry.cleanedAt !== void 0) return false;
    if (!isTerminalStatus(entry.status)) return false;
    if (entry.finishedAt === void 0) return false;
    return at - entry.finishedAt >= Math.max(0, settings.afterHours) * HOUR_MS2;
  }
  async function targetsOf(request) {
    const entries = await registry.entries();
    const bySession = new Map(entries.map((entry) => [entry.sessionId, entry]));
    const byTask = new Map(entries.map((entry) => [entry.taskId, entry]));
    const targets = [];
    const seen = /* @__PURE__ */ new Set();
    const push = (target) => {
      if (seen.has(target.sessionId)) return;
      seen.add(target.sessionId);
      targets.push(target);
    };
    for (const sessionId of request.sessionIds ?? []) {
      push({ sessionId, entry: bySession.get(sessionId), explicit: true });
    }
    for (const taskId of request.taskIds ?? []) {
      const entry = byTask.get(taskId);
      push({ sessionId: entry?.sessionId ?? `task:${taskId}`, entry, explicit: true });
    }
    if (request.all === true) {
      for (const entry of entries) {
        if (entry.cleanedAt === void 0 && isTerminalStatus(entry.status)) {
          push({ sessionId: entry.sessionId, entry, explicit: false });
        }
      }
    }
    if (targets.length === 0) {
      if (request.all === true) return [];
      throw new Error('Pass "task_ids", "session_ids", or "all": true; there is nothing to clean');
    }
    return targets.slice(0, MAX_ITEMS_PER_RUN);
  }
  async function run(request) {
    const at = now();
    const archiveSession = request.archiveSession ?? settings.archiveSession;
    const removeWorktree2 = request.removeWorktree ?? settings.removeWorktree;
    const deleteBranch = removeWorktree2 && (request.deleteBranch ?? settings.deleteBranch);
    const force = request.force === true;
    const stopActivity = request.stopActivity ?? (force || settings.stopActivity);
    const items = [];
    for (const target of await targetsOf(request)) {
      const entry = target.entry;
      const item = {
        session_id: target.sessionId,
        ...entry === void 0 ? {} : { title: entry.title, status: entry.status },
        archived: false,
        worktree_removed: 0,
        branches_deleted: [],
        kept: []
      };
      items.push(item);
      if (entry === void 0) {
        item.skipped = "not-created-by-mcp";
        continue;
      }
      if (entry.cleanedAt !== void 0 && !target.explicit) {
        item.skipped = "already-cleaned";
        continue;
      }
      if (!isTerminalStatus(entry.status) && !force) {
        item.skipped = "task-active";
        continue;
      }
      if (request.dryRun === true) {
        item.skipped = "dry-run";
        continue;
      }
      if (!archiveSession && !removeWorktree2) {
        item.skipped = "nothing-to-do";
        continue;
      }
      if (archiveSession) {
        try {
          const result = await runtime.archive(target.sessionId, { stopActivity });
          item.archived = result.archived;
          if (result.error !== void 0) item.error = result.error;
        } catch (error) {
          item.error = messageOf10(error);
        }
      }
      if (removeWorktree2 && item.error === void 0) {
        try {
          const result = await runtime.removeCheckouts(target.sessionId, { deleteBranch, force });
          item.worktree_removed = result.removed;
          item.branches_deleted = result.branchesDeleted;
          item.kept = result.kept;
          if (result.error !== void 0) item.error ??= result.error;
        } catch (error) {
          item.error ??= messageOf10(error);
        }
      }
      if (item.error === void 0) {
        await registry.markCleaned(entry.sessionId, {
          at,
          archived: item.archived,
          worktreeRemoved: item.worktree_removed,
          branchesDeleted: item.branches_deleted,
          kept: item.kept
        }).catch((error) => {
          logger.warn("mcp: cannot record the cleanup of %s: %s", entry.sessionId, messageOf10(error));
        });
      }
    }
    const report = {
      at,
      dry_run: request.dryRun === true,
      items,
      cleaned: items.filter((item) => item.skipped === void 0 && item.error === void 0).length,
      skipped: items.filter((item) => item.skipped !== void 0).length,
      failed: items.filter((item) => item.error !== void 0).length
    };
    if (report.dry_run !== true) {
      await registry.setLast(report).catch((error) => {
        logger.warn("mcp: cannot save the cleanup report: %s", messageOf10(error));
      });
    }
    return report;
  }
  async function runDue() {
    if (disposed || running || settings.enabled !== true) return null;
    const at = now();
    const entries = await registry.entries();
    const ready = entries.filter((entry) => due(entry, at));
    if (ready.length === 0) return null;
    running = true;
    try {
      const report = await run({
        sessionIds: ready.map((entry) => entry.sessionId),
        archiveSession: settings.archiveSession,
        removeWorktree: settings.removeWorktree,
        deleteBranch: settings.deleteBranch,
        stopActivity: settings.stopActivity
      });
      if (report.cleaned > 0 || report.failed > 0) {
        logger.info(
          "mcp: automatic cleanup handled %d chat(s), kept %d, failed %d",
          report.cleaned,
          report.skipped,
          report.failed
        );
      }
      return report;
    } finally {
      running = false;
    }
  }
  return {
    run,
    runDue,
    start() {
      if (timer !== void 0 || disposed || settings.enabled !== true) return;
      timer = setInterval(() => {
        void runDue().catch((error) => {
          logger.warn("mcp: automatic cleanup failed: %s", messageOf10(error));
        });
      }, Math.max(6e4, settings.checkMs));
      timer.unref?.();
      logger.info(
        "mcp: automatic cleanup runs every %d ms; chats are cleaned %d hour(s) after they finish",
        settings.checkMs,
        settings.afterHours
      );
    },
    stop() {
      if (timer !== void 0) clearInterval(timer);
      timer = void 0;
    },
    dispose() {
      disposed = true;
      if (timer !== void 0) clearInterval(timer);
      timer = void 0;
    }
  };
}
function messageOf10(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/lib/turn-report.ts
var RESPONSE_LABEL = "\u{1F4AC}";
var CHANGES_LABEL = "\u{1F527} Thay \u0111\u1ED5i ch\xEDnh";
var FINAL_LABEL = "\u2705";
var MAX_CHANGE_ITEMS = 15;
var MAX_COMMAND_CHARS = 120;
var MAX_PATH_CHARS = 80;
var MAX_DIFF_CELLS = 25e4;
var SHELL_TOOL_NAMES = /* @__PURE__ */ new Set(["bash", "pwsh"]);
function assistantText(event) {
  const content = event?.data?.message?.content;
  if (!Array.isArray(content)) return "";
  const parts = [];
  for (const block of content) {
    if (block?.type === "text" && typeof block.text === "string" && block.text.trim().length > 0) {
      parts.push(block.text);
    }
  }
  return parts.join("\n").trim();
}
function isAppendEvent(event) {
  return event?.surfaceOp === void 0 || event.surfaceOp === "append";
}
function toolChangeEntry(event) {
  const data = event?.data;
  const name2 = typeof data?.name === "string" ? data.name : "";
  const callId = typeof data?.callId === "string" ? data.callId : "";
  if (name2.length === 0 || callId.length === 0) return null;
  const args = parseArguments(data?.arguments);
  if (name2 === "edit" || name2 === "write" || name2 === "str_replace_editor") {
    const path = firstString2(args.file_path, args.path, args.file);
    if (path.length === 0) return null;
    return { callId, kind: "file", tool: name2, files: [{ path, added: 0, deleted: 0 }], failed: false };
  }
  if (name2 === "apply_patch") {
    const paths = patchPaths(firstString2(args.input, args.patch));
    if (paths.length === 0) return null;
    return { callId, kind: "file", tool: name2, files: paths.map((path) => ({ path, added: 0, deleted: 0 })), failed: false };
  }
  if (SHELL_TOOL_NAMES.has(name2)) {
    const command = firstString2(args.command, args.cmd, args.input).trim();
    if (command.length === 0) return null;
    return { callId, kind: "command", tool: name2, command, failed: false };
  }
  return null;
}
function applyToolResult(entry, event) {
  if (!entry) return;
  if (event?.data?.message?.isError === true) entry.failed = true;
  const diffs = event?.data?.meta?.diffs;
  if (entry.kind !== "file" || !Array.isArray(diffs)) return;
  const files = [];
  for (const diff of diffs) {
    const record4 = diff;
    if (!record4 || typeof record4.path !== "string" || record4.path.length === 0) continue;
    const stats = lineStats(record4.oldText, record4.newText);
    files.push({
      path: record4.path,
      added: stats?.added ?? 0,
      deleted: stats?.removed ?? 0
    });
  }
  if (files.length > 0) entry.files = files;
}
function formatChangeSummary(summary) {
  const files = Array.isArray(summary?.files) ? summary.files : [];
  if (files.length === 0) return "";
  const reportedTotal = summary?.total;
  const total = isFiniteNumber(reportedTotal) ? reportedTotal : files.length;
  const reportedAdded = summary?.added;
  const added = isFiniteNumber(reportedAdded) ? reportedAdded : files.reduce((sum, file) => {
    const value = file?.added;
    return sum + (isFiniteNumber(value) ? value : 0);
  }, 0);
  const reportedDeleted = summary?.deleted;
  const deleted = isFiniteNumber(reportedDeleted) ? reportedDeleted : files.reduce((sum, file) => {
    const value = file?.deleted;
    return sum + (isFiniteNumber(value) ? value : 0);
  }, 0);
  const lines = [`${CHANGES_LABEL} \xB7 ${total} t\u1EC7p (+${added} \u2212${deleted})`];
  for (const file of files.slice(0, MAX_CHANGE_ITEMS)) {
    const path = displayPath(file?.display ?? file?.path);
    const fileAdded = file?.added;
    const fileDeleted = file?.deleted;
    const stats = file?.binary ? " (nh\u1ECB ph\xE2n)" : file?.oversized ? " (qu\xE1 l\u1EDBn)" : ` (+${isFiniteNumber(fileAdded) ? fileAdded : 0} \u2212${isFiniteNumber(fileDeleted) ? fileDeleted : 0})`;
    lines.push(`\u2022 ${path}${stats}`);
  }
  if (total > lines.length - 1) lines.push(`\u2026 v\xE0 ${total - (lines.length - 1)} t\u1EC7p kh\xE1c`);
  return lines.join("\n");
}
function formatFallbackChanges(entries, options = {}) {
  const files = /* @__PURE__ */ new Map();
  const commands = [];
  const commandKeys = /* @__PURE__ */ new Set();
  for (const entry of entries ?? []) {
    if (!entry) continue;
    if (entry.kind === "command") {
      const command = shortCommand(entry.command);
      const key = `${entry.failed ? "1" : "0"}:${command}`;
      if (commandKeys.has(key)) continue;
      commandKeys.add(key);
      commands.push({ command, failed: entry.failed === true });
      continue;
    }
    for (const file of entry.files ?? []) {
      if (typeof file?.path !== "string" || file.path.length === 0) continue;
      const key = file.path;
      const current = files.get(key) ?? { path: key, added: 0, deleted: 0, failed: false };
      current.added += Number.isFinite(file.added) ? file.added : 0;
      current.deleted += Number.isFinite(file.deleted) ? file.deleted : 0;
      current.failed = current.failed || entry.failed === true;
      files.set(key, current);
    }
  }
  const items = [];
  for (const file of files.values()) {
    const stats = file.added + file.deleted > 0 ? ` (+${file.added} \u2212${file.deleted})` : "";
    items.push(`\u2022 ${displayPath(file.path, options.cwd)}${stats}${file.failed ? " \u274C" : ""}`);
  }
  for (const command of commands) {
    items.push(`\u2022 \u25B6 ${command.command}${command.failed ? " \u274C" : ""}`);
  }
  if (items.length === 0) return "";
  const shown = items.slice(0, MAX_CHANGE_ITEMS);
  const lines = [CHANGES_LABEL, ...shown];
  if (items.length > shown.length) lines.push(`\u2026 v\xE0 ${items.length - shown.length} m\u1EE5c kh\xE1c`);
  return lines.join("\n");
}
function lineStats(before, after) {
  const hasBefore = typeof before === "string";
  const hasAfter = typeof after === "string";
  if (!hasBefore && !hasAfter) return { added: 0, removed: 0 };
  if (!hasBefore) return { added: countLines2(after), removed: 0 };
  if (!hasAfter) return { added: 0, removed: countLines2(before) };
  const oldLines = splitLines(before);
  const newLines = splitLines(after);
  if (oldLines.length === 0) return { added: newLines.length, removed: 0 };
  if (newLines.length === 0) return { added: 0, removed: oldLines.length };
  if (oldLines.length * newLines.length > MAX_DIFF_CELLS) return null;
  const common = commonLineCount(oldLines, newLines);
  return { added: newLines.length - common, removed: oldLines.length - common };
}
function createTurnReporter(options) {
  const {
    send,
    updateStatus = async () => {
    },
    resolveChanges,
    config = {},
    placeholder = "\u23F3 \u0110ang x\u1EED l\xFD\u2026",
    cwd = "",
    onError = () => {
    }
  } = options ?? {};
  const pushResponses = config.pushResponses !== false;
  const pushChanges = config.pushChanges !== false;
  const interval = Math.max(250, Number(config.progressIntervalMs) || 1500);
  const pending = [];
  const entries = /* @__PURE__ */ new Map();
  let latestSummary;
  let responses = 0;
  let lastStatus = placeholder;
  let statusAt = 0;
  async function safeSend(text3) {
    try {
      await send(text3);
      return true;
    } catch (error) {
      onError(error);
      return false;
    }
  }
  async function flush(keepLast) {
    if (pending.length === 0) return;
    const count = keepLast ? Math.max(0, pending.length - 1) : pending.length;
    const texts = pending.splice(0, count);
    if (!pushResponses) return;
    for (const text3 of texts) {
      if (await safeSend(`${RESPONSE_LABEL} ${text3}`)) responses += 1;
    }
  }
  return {
    /** Fold one committed Session event into the turn's chat narration. */
    async handle(event) {
      if (!event || typeof event.type !== "string") return;
      if (event.type === "assistant/message") {
        if (!isAppendEvent(event)) return;
        const text3 = assistantText(event);
        if (text3.length === 0) return;
        await flush(false);
        pending.push(text3);
        return;
      }
      if (event.type === "tool/call") {
        await flush(false);
        const entry = toolChangeEntry(event);
        if (entry?.callId) entries.set(entry.callId, entry);
        return;
      }
      if (event.type === "tool/result") {
        const callId = event?.data?.message?.toolCallId;
        const entry = typeof callId === "string" ? entries.get(callId) : void 0;
        if (entry) applyToolResult(entry, event);
        return;
      }
      if (event.type === "workspace/changes") {
        if (!pushChanges) return;
        try {
          const summary = resolveChanges?.(event.seq);
          if (summary) latestSummary = summary;
        } catch (error) {
          onError(error);
        }
      }
    },
    /** Refresh the status placeholder with what the turn has produced so far. */
    async tick() {
      const changeCount = latestSummary?.total ?? latestSummary?.files?.length ?? entries.size;
      if (responses === 0 && changeCount === 0) return;
      if (Date.now() - statusAt < interval) return;
      const parts = [];
      if (responses > 0) parts.push(`${RESPONSE_LABEL} ${responses}`);
      if (changeCount > 0) parts.push(`\u{1F527} ${changeCount}`);
      const text3 = parts.length > 0 ? `${placeholder} \xB7 ${parts.join(" \xB7 ")}` : placeholder;
      if (text3 === lastStatus) return;
      statusAt = Date.now();
      lastStatus = text3;
      try {
        await updateStatus(text3);
      } catch (error) {
        onError(error);
      }
    },
    /**
     * Flush remaining responses and the change message, then return the final
     * answer for the caller to send after retiring the status placeholder.
     */
    async finish() {
      const finalText = pending.length > 0 ? pending.pop() : "";
      await flush(false);
      if (pushChanges) {
        const text3 = latestSummary !== void 0 ? formatChangeSummary(latestSummary) : formatFallbackChanges([...entries.values()], { cwd });
        if (text3.length > 0) await safeSend(text3);
      }
      return finalText.trim();
    }
  };
}
function parseArguments(raw) {
  if (raw && typeof raw === "object") return raw;
  if (typeof raw !== "string" || raw.trim().length === 0) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
function firstString2(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) return value.trim();
  }
  return "";
}
function patchPaths(input) {
  if (input.length === 0) return [];
  const paths = [];
  const seen = /* @__PURE__ */ new Set();
  for (const line of input.split(/\r?\n/)) {
    const match = /^\*\*\* (?:Add|Update|Delete) File:\s*(.+)$/.exec(line) ?? /^\*\*\* Move to:\s*(.+)$/.exec(line);
    if (!match) continue;
    const path = match[1].trim();
    if (path.length === 0 || seen.has(path)) continue;
    seen.add(path);
    paths.push(path);
  }
  return paths;
}
function displayPath(value, cwd) {
  let text3 = typeof value === "string" ? value : "";
  if (text3.trim().length === 0) return "(kh\xF4ng r\xF5)";
  text3 = text3.replaceAll("\\", "/");
  if (typeof cwd === "string" && cwd.trim().length > 0) {
    const base = cwd.replaceAll("\\", "/").replace(/\/+$/, "");
    if (base.length > 0 && text3.toLowerCase().startsWith(`${base.toLowerCase()}/`)) {
      text3 = text3.slice(base.length + 1);
    }
  }
  return shorten(text3, MAX_PATH_CHARS);
}
function shortCommand(command) {
  const firstLine6 = String(command ?? "").split(/\r?\n/)[0].trim();
  return shorten(firstLine6, MAX_COMMAND_CHARS);
}
function shorten(text3, max) {
  return text3.length <= max ? text3 : `${text3.slice(0, max - 1)}\u2026`;
}
function countLines2(text3) {
  return splitLines(text3).length;
}
function splitLines(text3) {
  const value = typeof text3 === "string" ? text3 : "";
  if (value.length === 0) return [];
  return (value.endsWith("\n") ? value.slice(0, -1) : value).split("\n");
}
function commonLineCount(oldLines, newLines) {
  let previous = new Uint32Array(newLines.length + 1);
  let current = new Uint32Array(newLines.length + 1);
  for (let i = 1; i <= oldLines.length; i += 1) {
    for (let j = 1; j <= newLines.length; j += 1) {
      current[j] = oldLines[i - 1] === newLines[j - 1] ? previous[j - 1] + 1 : Math.max(previous[j], current[j - 1]);
    }
    const swap = previous;
    previous = current;
    current = swap;
    current.fill(0);
  }
  return previous[newLines.length];
}
function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

// src/lib/mcp/tasks.ts
var WAIT_SLICE_MS = 15e3;
var TRANSCRIPT_LIMIT = 200;
var McpTaskManager = class {
  #driver;
  #logger;
  #maxConcurrent;
  #maxTasks;
  #taskTtlMs;
  #defaultApproval;
  #executeTimeoutMs;
  #waitTimeoutMs;
  #now;
  #newId;
  #sleep;
  #history;
  #onTaskFinished;
  #onSessionCreated;
  /** Configured default route, adopted live when the card saves an edit. */
  #defaultModel;
  #tasks = /* @__PURE__ */ new Map();
  /** Insertion order, so two tasks created in one millisecond still sort newest-first. */
  #sequence = /* @__PURE__ */ new Map();
  #nextSequence = 0;
  #queue = [];
  #active = /* @__PURE__ */ new Map();
  /** sessionId -> task id, for events and for busy checks. */
  #bySession = /* @__PURE__ */ new Map();
  #waiters = [];
  #disposed = false;
  constructor(options) {
    this.#driver = options.driver;
    this.#logger = options.logger;
    this.#maxConcurrent = Math.max(1, options.maxConcurrent);
    this.#maxTasks = Math.max(1, options.maxTasks);
    this.#taskTtlMs = Math.max(1, options.taskTtlHours) * 36e5;
    this.#defaultApproval = options.defaultApproval;
    this.#executeTimeoutMs = Math.max(1e3, options.executeTimeoutMs);
    this.#waitTimeoutMs = Math.max(1e3, options.waitTimeoutMs);
    this.#now = options.now ?? Date.now;
    this.#newId = options.newId ?? defaultId;
    this.#sleep = options.sleep ?? ((ms) => new Promise((resolve9) => setTimeout(resolve9, ms).unref?.()));
    this.#history = options.history;
    this.#onTaskFinished = options.onTaskFinished;
    this.#onSessionCreated = options.onSessionCreated;
    this.#defaultModel = usableSelection(options.defaultModel);
  }
  /** The configured default route, or `undefined` when tasks keep the Session default. */
  get defaultModel() {
    return this.#defaultModel === void 0 ? void 0 : { ...this.#defaultModel };
  }
  /**
   * Adopt a settings edit without waiting for the plugin row to remount.
   * @param selection the new default route; an incomplete pair means "no default".
   */
  setDefaultModel(selection) {
    this.#defaultModel = usableSelection(selection);
  }
  /** Default ceiling for one synchronous `execute` call. */
  get executeTimeoutMs() {
    return this.#executeTimeoutMs;
  }
  /** Default ceiling for one `wait` call. */
  get waitTimeoutMs() {
    return this.#waitTimeoutMs;
  }
  /** Queue one task and kick the runner. */
  submit(request) {
    this.#assertOpen();
    const prompt = request.prompt.trim();
    if (prompt.length === 0) throw new Error('"prompt" must not be blank');
    if (request.sessionId !== void 0) {
      const busy = this.#bySession.get(request.sessionId);
      const owner = busy === void 0 ? void 0 : this.#tasks.get(busy);
      if (owner !== void 0 && !isTerminal(owner.status)) {
        throw new Error(`Session ${request.sessionId} is busy with task ${owner.id}`);
      }
    }
    this.#prune();
    const now = this.#now();
    const title = (request.title ?? firstLine5(prompt)).slice(0, 120);
    const task = {
      id: this.#newId(),
      sessionId: "",
      status: "queued",
      title,
      prompt,
      promptPreview: prompt.slice(0, 500),
      cwd: request.cwd ?? this.#driver.defaultCwd(),
      ...request.provider === void 0 ? {} : { provider: request.provider },
      ...request.model === void 0 ? {} : { model: request.model },
      ...request.reasoningEffort === void 0 ? {} : { reasoningEffort: request.reasoningEffort },
      ...request.permissionPreset === void 0 ? {} : { permissionPreset: request.permissionPreset },
      ...request.agentPreset === void 0 ? {} : { agentPreset: request.agentPreset },
      approval: request.approval ?? this.#defaultApproval,
      createdAt: now,
      updatedAt: now,
      finalText: "",
      lastText: "",
      transcript: [],
      cursor: 0,
      toolCalls: 0,
      assistantMessages: 0,
      changedFiles: [],
      pendingInput: [],
      ...request.sessionId === void 0 ? {} : { requestedSessionId: request.sessionId }
    };
    this.#tasks.set(task.id, task);
    this.#sequence.set(task.id, this.#nextSequence++);
    this.#queue.push(task.id);
    this.#pump();
    return this.snapshot(task);
  }
  /** Submit and wait: a whole task inside one MCP call. */
  async execute(request, timeoutMs) {
    const task = this.submit(request);
    return await this.waitForTask(task.task_id, timeoutMs);
  }
  /** Wait until one task turns terminal or the deadline passes. */
  async waitForTask(taskId, timeoutMs) {
    const deadline = this.#now() + Math.max(0, timeoutMs);
    let view = await this.#requireView(taskId);
    while (!isTerminal(view.status) && this.#now() < deadline) {
      await this.#waitForSignal(deadline);
      view = await this.#requireView(taskId);
    }
    return { task: await this.status(taskId), timedOut: !isTerminal(view.status) };
  }
  /** Wait for several tasks; `until: 'any_change'` returns on the first change. */
  async wait(taskIds, timeoutMs, until) {
    const deadline = this.#now() + Math.max(0, timeoutMs);
    const initial = new Map(taskIds.map((id) => [id, this.#requireSnapshot(id).status]));
    for (; ; ) {
      const snapshots = taskIds.map((id) => this.#requireSnapshot(id));
      const done = until === "any_change" ? snapshots.some((snapshot) => snapshot.status !== initial.get(snapshot.task_id)) : snapshots.every((snapshot) => isTerminal(snapshot.status));
      if (done || this.#now() >= deadline) {
        return {
          timedOut: !done,
          tasks: await Promise.all(taskIds.map((id) => this.status(id)))
        };
      }
      await this.#waitForSignal(deadline);
    }
  }
  /** One task's status, with a live read when its Session is still working. */
  async status(taskId) {
    const task = this.#requireTask(taskId);
    const view = this.snapshot(task);
    if (task.sessionId.length === 0) return view;
    if (task.status !== "running" && task.status !== "needs_input") return view;
    try {
      const live = await this.#driver.state(task.sessionId);
      view.live = {
        running: live.running,
        active: live.active,
        cursor: live.cursor,
        pending_input: live.pendingInput
      };
    } catch (error) {
      this.#logger.warn("mcp: cannot read Session state: %s", messageOf11(error));
    }
    return view;
  }
  /** Several statuses in one call. */
  async statusMany(taskIds) {
    const views = [];
    for (const id of taskIds) views.push(await this.status(id));
    return views;
  }
  /** List tasks newest-first, with optional filters. */
  list(filter) {
    const matches = [...this.#tasks.values()].filter((task) => filter.status === void 0 || task.status === filter.status).filter((task) => filter.cwd === void 0 || task.cwd === filter.cwd).sort((left, right) => right.createdAt - left.createdAt || (this.#sequence.get(right.id) ?? 0) - (this.#sequence.get(left.id) ?? 0));
    return {
      tasks: matches.slice(filter.offset, filter.offset + filter.limit).map((task) => this.snapshot(task)),
      total: matches.length
    };
  }
  /**
   * A finished task's answer plus one transcript page.
   * @param taskId the task to read.
   * @param cursor exclusive transcript seq; omission starts at the beginning.
   * @param pageSize maximum transcript entries returned.
   */
  result(taskId, cursor, pageSize) {
    const task = this.#requireTask(taskId);
    const after = cursor ?? 0;
    const entries = task.transcript.filter((entry) => entry.seq > after).slice(0, pageSize);
    const last = entries.length > 0 ? entries[entries.length - 1]?.seq : void 0;
    const remaining = task.transcript.some((entry) => entry.seq > (last ?? after));
    return {
      task: this.snapshot(task),
      transcript: entries,
      ...remaining && last !== void 0 ? { next_cursor: last } : {},
      truncated: remaining
    };
  }
  /** Cancel one task; idempotent. */
  async cancel(taskId, reason = "cancelled by the caller") {
    const task = this.#requireTask(taskId);
    if (isTerminal(task.status)) return this.snapshot(task);
    const queuedAt = this.#queue.indexOf(taskId);
    if (queuedAt >= 0) this.#queue.splice(queuedAt, 1);
    task.status = "cancelled";
    task.reason = reason;
    task.finishedAt = this.#now();
    task.updatedAt = task.finishedAt;
    const controller = this.#active.get(taskId);
    controller?.abort();
    if (task.sessionId.length > 0) {
      try {
        await this.#driver.cancel(task.sessionId);
      } catch (error) {
        this.#logger.warn("mcp: cancel failed: %s", messageOf11(error));
      }
    }
    await this.#recordFinish(task);
    this.#notify();
    return this.snapshot(task);
  }
  /** Stop every runner and listener; the transport calls this on dispose. */
  dispose() {
    this.#disposed = true;
    for (const controller of this.#active.values()) {
      try {
        controller.abort();
      } catch {
      }
    }
    this.#active.clear();
    this.#queue.length = 0;
    this.#notify();
  }
  /** Fold one committed Session event into its task's digest. */
  onSessionEvent(sessionId, event) {
    if (event === void 0) return;
    const taskId = this.#bySession.get(sessionId);
    if (taskId === void 0) return;
    const task = this.#tasks.get(taskId);
    if (task === void 0 || isTerminal(task.status)) return;
    this.#digest(task, event);
  }
  /** Serialize one task for the wire. */
  snapshot(task) {
    return {
      task_id: task.id,
      status: task.status,
      session_id: task.sessionId,
      title: task.title,
      cwd: task.cwd,
      ...task.provider === void 0 ? {} : { provider: task.provider },
      ...task.model === void 0 ? {} : { model: task.model },
      ...task.reasoningEffort === void 0 ? {} : { reasoning_effort: task.reasoningEffort },
      ...task.permissionPreset === void 0 ? {} : { permission_preset: task.permissionPreset },
      ...task.agentPreset === void 0 ? {} : { agent_preset: task.agentPreset },
      approval: task.approval,
      created_at: task.createdAt,
      updated_at: task.updatedAt,
      ...task.finishedAt === void 0 ? {} : { finished_at: task.finishedAt },
      ...task.reason === void 0 ? {} : { reason: task.reason },
      ...isTerminal(task.status) && task.finalText.length > 0 ? { final_text: task.finalText } : {},
      last_text: task.lastText,
      cursor: task.cursor,
      tool_calls: task.toolCalls,
      assistant_messages: task.assistantMessages,
      changed_files: task.changedFiles,
      pending_input: task.pendingInput,
      ...task.error === void 0 ? {} : { error: task.error }
    };
  }
  /** Start queued work while there is capacity. */
  #pump() {
    if (this.#disposed) return;
    while (this.#active.size < this.#maxConcurrent && this.#queue.length > 0) {
      const taskId = this.#queue.shift();
      if (taskId === void 0) return;
      const task = this.#tasks.get(taskId);
      if (task === void 0 || isTerminal(task.status)) continue;
      const controller = new AbortController();
      this.#active.set(taskId, controller);
      void this.#run(task, controller.signal);
    }
  }
  /** Run one task to a terminal state. */
  async #run(task, signal) {
    task.status = "running";
    task.updatedAt = this.#now();
    this.#notify();
    try {
      const sessionId = task.requestedSessionId ?? (await this.#driver.createSession({
        cwd: task.cwd,
        ...task.agentPreset === void 0 ? {} : { agentPreset: task.agentPreset }
      })).sessionId;
      task.sessionId = sessionId;
      this.#bySession.set(sessionId, task.id);
      if (task.requestedSessionId === void 0) {
        await this.#remember(task);
        await this.#announce(sessionId);
      }
      if (task.provider !== void 0 && task.model !== void 0) {
        await this.#driver.selectModel({
          sessionId,
          provider: task.provider,
          model: task.model,
          ...task.reasoningEffort === void 0 ? {} : { reasoningEffort: task.reasoningEffort }
        });
      } else if (task.requestedSessionId === void 0) {
        await this.#applyDefaultModel(task, sessionId);
      }
      if (task.permissionPreset !== void 0) {
        await this.#driver.setPreset(sessionId, task.permissionPreset);
      }
      await this.#driver.setApproval(sessionId, task.approval);
      if (task.title.length > 0) {
        await this.#driver.rename(sessionId, task.title);
      }
      const initial = await this.#driver.state(sessionId, signal);
      task.cursor = initial.cursor;
      await this.#driver.prompt({
        requestId: task.id,
        sessionId,
        text: task.prompt,
        signal
      });
      await this.#pumpUntilSettled(task, signal);
      if (signal.aborted) return;
      await this.#finish(task, "completed", "idle");
    } catch (error) {
      if (signal.aborted) return;
      this.#logger.warn("mcp: task %s failed: %s", task.id, messageOf11(error));
      await this.#finish(task, "failed", messageOf11(error));
    } finally {
      this.#active.delete(task.id);
      if (task.sessionId.length > 0) this.#bySession.delete(task.sessionId);
      this.#notify();
      this.#pump();
    }
  }
  /**
   * Apply the configured default route to a fresh Session.
   *
   * The default is a convenience, not a request: an unknown route or effort
   * falls back to the Session default with a warning, instead of failing work
   * whose caller never asked for that model.
   *
   * @param task the task that will run.
   * @param sessionId its newly created Session.
   */
  async #applyDefaultModel(task, sessionId) {
    const wanted = this.#defaultModel;
    if (wanted === void 0) return;
    const selection = { ...wanted };
    try {
      const catalog = await this.#driver.modelCatalog();
      const route = catalog.groups.find((group) => group.id === wanted.provider)?.models.find((candidate) => candidate.id === wanted.model);
      if (catalog.groups.length > 0 && route === void 0) {
        this.#logger.warn(
          "mcp: the configured default model %s/%s is not in the catalog; the task runs the Session default model",
          wanted.provider,
          wanted.model
        );
        return;
      }
      const efforts = route?.reasoning?.efforts ?? [];
      if (selection.reasoningEffort !== void 0 && efforts.length > 0 && !efforts.some((effort) => effort.id === selection.reasoningEffort)) {
        this.#logger.warn(
          `mcp: %s/%s does not offer reasoning effort "%s"; the task runs that model's default effort`,
          wanted.provider,
          wanted.model,
          selection.reasoningEffort
        );
        delete selection.reasoningEffort;
      }
    } catch (error) {
      this.#logger.warn("mcp: cannot read the model catalog to check the default model: %s", messageOf11(error));
    }
    try {
      await this.#driver.selectModel({ sessionId, ...selection });
      task.provider = selection.provider;
      task.model = selection.model;
      task.reasoningEffort = selection.reasoningEffort;
      task.updatedAt = this.#now();
      this.#notify();
    } catch (error) {
      this.#logger.warn(
        "mcp: cannot select the configured default model %s/%s (%s); the task runs the Session default model",
        selection.provider,
        selection.model,
        messageOf11(error)
      );
    }
  }
  /** Pump `wait` until the turn settles; `needs_input` keeps the task alive. */
  async #pumpUntilSettled(task, signal) {
    for (; ; ) {
      if (signal.aborted) return;
      const wait = await this.#driver.wait(task.sessionId, task.cursor, WAIT_SLICE_MS, signal);
      for (const record4 of wait.records) this.#digest(task, record4);
      if (wait.cursor > task.cursor) task.cursor = wait.cursor;
      task.pendingInput = wait.pendingInput;
      if (wait.reason === "idle") return;
      if (wait.reason === "input-required") {
        task.status = "needs_input";
        task.updatedAt = this.#now();
        this.#notify();
        await this.#sleep(1e3);
        continue;
      }
      if (task.status === "needs_input" && task.pendingInput.length === 0) {
        task.status = "running";
        task.updatedAt = this.#now();
        this.#notify();
      }
    }
  }
  /** Mark a task terminal and settle its summary. */
  async #finish(task, status, reason) {
    task.status = status;
    task.reason = reason;
    task.finishedAt = this.#now();
    task.updatedAt = task.finishedAt;
    if (status === "completed") {
      task.finalText = task.finalText.trim().length > 0 ? task.finalText : task.lastText;
      this.#refreshChanges(task);
    } else {
      task.error = reason;
    }
    this.#notify();
    await this.#recordFinish(task);
  }
  /**
   * Write one Session's creation into the durable record.
   *
   * The record is a convenience for cleanup, never a reason to fail work, so a
   * read-only home logs a warning and the task continues.
   *
   * @param task the task whose Session was just created.
   */
  async #remember(task) {
    if (this.#history === void 0 || task.sessionId.length === 0) return;
    try {
      await this.#history.record({
        sessionId: task.sessionId,
        taskId: task.id,
        title: task.title,
        cwd: task.cwd,
        createdAt: this.#now()
      });
    } catch (error) {
      this.#logger.warn("mcp: cannot record Session %s for cleanup: %s", task.sessionId, messageOf11(error));
    }
  }
  /**
   * Announce one freshly created Session to whoever needs to prepare it.
   *
   * The hook is a convenience for the rest of the bundle (the Git feature
   * records the folder policy of an MCP chat there), so a failing hook logs a
   * warning and the task goes on: the caller's work must not fail because a
   * local preference could not be written.
   *
   * @param sessionId the Session this server just created.
   */
  async #announce(sessionId) {
    if (this.#onSessionCreated === void 0) return;
    try {
      await this.#onSessionCreated(sessionId);
    } catch (error) {
      this.#logger.warn("mcp: cannot announce the created Session %s: %s", sessionId, messageOf11(error));
    }
  }
  /** Write one Session's terminal status into the durable record. */
  async #recordFinish(task) {
    if (this.#history === void 0 || task.sessionId.length === 0) return;
    try {
      await this.#history.finish(task.sessionId, task.status, task.finishedAt ?? this.#now());
    } catch (error) {
      this.#logger.warn("mcp: cannot record the end of Session %s: %s", task.sessionId, messageOf11(error));
    }
    try {
      this.#onTaskFinished?.();
    } catch (error) {
      this.#logger.warn("mcp: the task-finished hook failed: %s", messageOf11(error));
    }
  }
  /** Read the changed-file summary at the last workspace cursor. */
  #refreshChanges(task) {
    if (task.sessionId.length === 0) return;
    try {
      const summary = this.#driver.summary(task.sessionId, task.changesSeq ?? task.cursor);
      if (summary === void 0) return;
      task.changedFiles = (summary.files ?? []).map((file) => {
        const path = typeof file.display === "string" && file.display.length > 0 ? file.display : typeof file.path === "string" ? file.path : "";
        return {
          path,
          ...typeof file.added === "number" ? { added: file.added } : {},
          ...typeof file.deleted === "number" ? { removed: file.deleted } : {}
        };
      }).filter((file) => file.path.length > 0);
    } catch (error) {
      this.#logger.warn("mcp: cannot read the change summary: %s", messageOf11(error));
    }
  }
  /** Fold one event into a task's counters and transcript ring. */
  #digest(task, event) {
    if (event === void 0 || typeof event.type !== "string") return;
    const seq = typeof event.seq === "number" ? event.seq : 0;
    if (seq > 0 && seq <= task.cursor) return;
    const at = this.#now();
    if (event.type === "assistant/message" && isAppendEvent(event)) {
      const text3 = assistantText(event);
      if (text3.length > 0) {
        task.assistantMessages += 1;
        task.lastText = text3.slice(-2e3);
        task.finalText = text3;
        this.#pushEntry(task, { seq, type: event.type, at, summary: oneLine(text3, 200) });
      }
    } else if (event.type === "tool/call") {
      task.toolCalls += 1;
      const name2 = typeof event.data?.name === "string" ? event.data.name : "tool";
      this.#pushEntry(task, { seq, type: event.type, at, summary: oneLine(name2, 80) });
    } else if (event.type === "workspace/changes") {
      task.changesSeq = seq;
      this.#pushEntry(task, { seq, type: event.type, at, summary: "workspace changes" });
    }
    if (seq > task.cursor) task.cursor = seq;
    task.updatedAt = at;
    this.#notify();
  }
  /** Append to the transcript ring, dropping the oldest entries. */
  #pushEntry(task, entry) {
    task.transcript.push(entry);
    if (task.transcript.length > TRANSCRIPT_LIMIT) {
      task.transcript.splice(0, task.transcript.length - TRANSCRIPT_LIMIT);
    }
  }
  /** Drop finished tasks past the TTL or over the count cap. */
  #prune() {
    const cutoff = this.#now() - this.#taskTtlMs;
    const finished = [...this.#tasks.values()].filter((task) => isTerminal(task.status)).sort((left, right) => (left.finishedAt ?? left.updatedAt) - (right.finishedAt ?? right.updatedAt));
    for (const task of finished) {
      const expired = (task.finishedAt ?? task.updatedAt) < cutoff;
      const overCap = this.#tasks.size > this.#maxTasks;
      if (!expired && !overCap) break;
      this.#tasks.delete(task.id);
    }
  }
  /** Wake every waiter and check again. */
  #notify() {
    for (const waiter of this.#waiters.splice(0)) {
      try {
        waiter();
      } catch {
      }
    }
  }
  /** Wait for the next registry change or the deadline, whichever comes first. */
  async #waitForSignal(deadline) {
    const remaining = deadline - this.#now();
    if (remaining <= 0) return;
    await new Promise((resolve9) => {
      let settled = false;
      let timer;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (timer !== void 0) clearTimeout(timer);
        const index = this.#waiters.indexOf(finish);
        if (index >= 0) this.#waiters.splice(index, 1);
        resolve9();
      };
      this.#waiters.push(finish);
      timer = setTimeout(finish, Math.min(remaining, 5e3));
      timer.unref?.();
    });
  }
  /** Throw when the registry was disposed. */
  #assertOpen() {
    if (this.#disposed) throw new Error("the MCP server is shutting down");
  }
  /** Read one task or throw a caller-facing error. */
  #requireTask(taskId) {
    const task = this.#tasks.get(taskId);
    if (task === void 0) throw new Error(`Unknown task: ${taskId}`);
    return task;
  }
  /** Read one task's snapshot or throw. */
  #requireSnapshot(taskId) {
    return this.snapshot(this.#requireTask(taskId));
  }
  /** Read one task's view, async only for the live state. */
  async #requireView(taskId) {
    return await this.status(taskId);
  }
};
function isTerminal(status) {
  return status === "completed" || status === "failed" || status === "cancelled";
}
function firstLine5(text3) {
  const line = text3.split(/\r?\n/).find((candidate) => candidate.trim().length > 0) ?? text3;
  return line.trim();
}
function oneLine(text3, max) {
  const flat = text3.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1)}\u2026`;
}
function defaultId() {
  return `task_${globalThis.crypto.randomUUID()}`;
}
function usableSelection(selection) {
  const provider = selection?.provider.trim() ?? "";
  const model = selection?.model.trim() ?? "";
  if (provider.length === 0 || model.length === 0) return void 0;
  const effort = selection?.reasoningEffort?.trim() ?? "";
  return {
    provider,
    model,
    ...effort.length === 0 ? {} : { reasoningEffort: effort }
  };
}
function messageOf11(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/lib/mcp/result.ts
var ToolInputError = class extends Error {
};
function textResult(text3, structured) {
  return {
    content: [{ type: "text", text: text3 }],
    ...structured === void 0 ? {} : { structuredContent: structured }
  };
}
function errorResult(message3, structured) {
  return {
    content: [{ type: "text", text: message3 }],
    ...structured === void 0 ? {} : { structuredContent: structured },
    isError: true
  };
}
function bounded(text3, max) {
  if (text3.length <= max) return { text: text3, truncated: false };
  return { text: `${text3.slice(0, Math.max(0, max - 1))}\u2026`, truncated: true };
}
function requiredString2(args, name2, max = 1e5) {
  const value = args[name2];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ToolInputError(`"${name2}" must be a non-empty string`);
  }
  if (value.length > max) {
    throw new ToolInputError(`"${name2}" is longer than ${max} characters`);
  }
  return value;
}
function optionalString(args, name2, max = 2048) {
  const value = args[name2];
  if (value === void 0 || value === null || value === "") return void 0;
  if (typeof value !== "string") throw new ToolInputError(`"${name2}" must be a string`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new ToolInputError(`"${name2}" is longer than ${max} characters`);
  return trimmed.length === 0 ? void 0 : trimmed;
}
function optionalInteger(args, name2, options) {
  const value = args[name2];
  if (value === void 0 || value === null) return options.fallback;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ToolInputError(`"${name2}" must be a number`);
  }
  return Math.min(options.max, Math.max(options.min, Math.round(value)));
}
function optionalBoolean(args, name2, fallback) {
  const value = args[name2];
  if (value === void 0 || value === null) return fallback;
  if (typeof value !== "boolean") throw new ToolInputError(`"${name2}" must be true or false`);
  return value;
}
function optionalStringList(args, name2, options) {
  const value = args[name2];
  if (value === void 0 || value === null) return options.fallback;
  if (!Array.isArray(value)) throw new ToolInputError(`"${name2}" must be an array of strings`);
  if (value.length > options.max) throw new ToolInputError(`"${name2}" has more than ${options.max} entries`);
  const list = value.map((item) => {
    if (typeof item !== "string" || item.trim().length === 0) {
      throw new ToolInputError(`"${name2}" must contain non-empty strings`);
    }
    return item.trim();
  });
  return list;
}

// src/lib/mcp/tools.ts
var MCP_INSTRUCTIONS = [
  "DeepSeek Harness is a coding agent you can delegate to. Every task runs in a real DSH Session",
  "that the user can watch and approve in the DSH app.",
  "",
  "Pick a route with dsh_list_models and dsh_get_model_info, then call dsh_execute for work that",
  "should finish within a couple of minutes. Omit provider and model to run the default route the",
  "user configured for this server. For anything longer, use dsh_submit_task, then",
  'dsh_wait_tasks and dsh_get_result. If dsh_execute returns status "running", the task did not',
  "fail: keep its task_id and poll dsh_get_status or dsh_wait_tasks.",
  "",
  "Pass session_id to continue an earlier task conversation. dsh_get_result with",
  "include_transcript=true pages long output; do not ask for whole transcripts.",
  "",
  "Each task leaves a DSH chat behind, and often a worktree and a branch. Call dsh_cleanup with",
  "your task_ids when you are done, so those artifacts do not pile up. It archives the chat,",
  "removes the worktree, and deletes the branch only when that branch holds no unmerged commits;",
  "a branch with uncommitted work is kept. Cleanup is irreversible for removed worktrees, and",
  "the archived chat stays restorable in the DSH app."
].join("\n");
function createMcpTools(options) {
  const { driver, manager } = options;
  const maxChars = options.maxResultChars;
  const listModels = {
    name: "dsh_list_models",
    description: "List models available to DeepSeek Harness, grouped by provider. Use dsh_get_model_info for context window and capabilities.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        provider: { type: "string", description: "Only list this provider id" }
      }
    },
    async call(args) {
      const provider = optionalString(args, "provider", 200);
      const catalog = await driver.modelCatalog();
      const groups = provider === void 0 ? catalog.groups : catalog.groups.filter((group) => group.id === provider);
      const providers = groups.map((group) => ({
        id: group.id,
        name: group.name,
        models: group.models.map((model) => ({
          id: model.id,
          name: model.name,
          ...model.description === void 0 ? {} : { description: model.description },
          ...model.reasoning === void 0 ? {} : {
            reasoning: {
              efforts: model.reasoning.efforts,
              ...model.reasoning.defaultEffort === void 0 ? {} : { default_effort: model.reasoning.defaultEffort }
            }
          },
          ...model.badge === void 0 ? {} : { badge: model.badge }
        }))
      }));
      const failures = catalog.failures.filter((failure5) => provider === void 0 || failure5.id === provider);
      const lines = providers.map((group) => {
        const models = group.models.map((model) => {
          const effort = model.reasoning?.default_effort;
          return `  - ${group.id}/${model.id}${effort === void 0 ? "" : ` (effort: ${effort})`}${model.description === void 0 ? "" : ` \u2014 ${model.description}`}`;
        });
        return [`${group.name} (${group.id})`, ...models].join("\n");
      });
      for (const failure5 of failures) lines.push(`! ${failure5.name} (${failure5.id}): ${failure5.message}`);
      const defaultSelection = options.defaultModel?.() ?? catalog.default;
      if (defaultSelection !== void 0) {
        lines.unshift(
          `default: ${defaultSelection.provider}/${defaultSelection.model}` + (defaultSelection.reasoningEffort === void 0 ? "" : ` (effort: ${defaultSelection.reasoningEffort})`)
        );
      }
      const text3 = lines.length > 0 ? lines.join("\n") : "No models are currently available.";
      const structured = {
        ...defaultSelection === void 0 ? {} : {
          default: {
            provider: defaultSelection.provider,
            model: defaultSelection.model,
            ...defaultSelection.reasoningEffort === void 0 ? {} : { reasoning_effort: defaultSelection.reasoningEffort }
          }
        },
        providers,
        failures
      };
      return textResult(text3, structured);
    }
  };
  const getModelInfo = {
    name: "dsh_get_model_info",
    description: "Capabilities of one provider/model route: context window, default max output, reasoning efforts, and input modalities.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["provider", "model"],
      properties: {
        provider: { type: "string" },
        model: { type: "string" }
      }
    },
    async call(args) {
      const provider = requiredString2(args, "provider", 200);
      const model = requiredString2(args, "model", 200);
      let resolved = {};
      try {
        resolved = await driver.resolveModelInfo(provider, model);
      } catch (error) {
        return errorResult(`Cannot resolve ${provider}/${model}: ${messageOf12(error)}`);
      }
      const catalog = await driver.modelCatalog();
      const entry = catalog.groups.find((group) => group.id === provider)?.models.find((candidate) => candidate.id === model);
      const context = isRecord3(resolved.context) ? resolved.context : void 0;
      const reasoning = isRecord3(resolved.reasoning) ? resolved.reasoning : void 0;
      const modalities = Array.isArray(resolved.inputModalities) ? resolved.inputModalities.filter((item) => typeof item === "string") : void 0;
      const structured = {
        provider,
        model,
        name: typeof resolved.name === "string" ? resolved.name : entry?.name ?? model,
        description: typeof resolved.description === "string" ? resolved.description : entry?.description,
        context_window: typeof context?.contextWindow === "number" ? context.contextWindow : void 0,
        default_max_tokens: typeof resolved.defaultMaxTokens === "number" ? resolved.defaultMaxTokens : void 0,
        input_modalities: modalities,
        reasoning: reasoning === void 0 ? void 0 : {
          efforts: Array.isArray(reasoning.efforts) ? reasoning.efforts.filter(isRecord3).map((effort) => ({
            id: typeof effort.id === "string" ? effort.id : "",
            name: typeof effort.name === "string" ? effort.name : "",
            ...typeof effort.description === "string" ? { description: effort.description } : {}
          })) : [],
          ...typeof reasoning.defaultEffort === "string" ? { default_effort: reasoning.defaultEffort } : {}
        },
        system_prompt_update: resolved.systemPromptUpdate,
        tool_update: resolved.toolUpdate,
        routable: catalog.groups.some((group) => group.id === provider && group.models.some((candidate) => candidate.id === model))
      };
      const lines = [
        `${provider}/${model}`,
        ...structured.context_window === void 0 ? [] : [`context window: ${structured.context_window} tokens`],
        ...structured.default_max_tokens === void 0 ? [] : [`default max output: ${structured.default_max_tokens} tokens`],
        ...structured.input_modalities === void 0 ? [] : [`input: ${structured.input_modalities.join(", ")}`],
        ...structured.reasoning === void 0 || structured.reasoning.efforts.length === 0 ? [] : [`reasoning efforts: ${structured.reasoning.efforts.map((effort) => effort.id).join(", ")}` + (structured.reasoning.default_effort === void 0 ? "" : ` (default ${structured.reasoning.default_effort})`)],
        ...structured.description === void 0 ? [] : [structured.description]
      ];
      return textResult(lines.join("\n"), structured);
    }
  };
  const execute = {
    name: "dsh_execute",
    description: 'Run a coding task in a DeepSeek Harness Session and wait up to timeout_ms. For long work prefer dsh_submit_task then dsh_wait_tasks. If this returns status "running", the task continues in the background: keep its task_id and poll.',
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["prompt"],
      properties: {
        prompt: { type: "string", description: "The task, written for a coding agent" },
        cwd: { type: "string", description: "Working directory for the Session; defaults to the configured directory" },
        provider: { type: "string" },
        model: { type: "string" },
        reasoning_effort: { type: "string" },
        agent_preset: { type: "string" },
        permission_preset: { type: "string", description: "Named harness permission preset for this Session" },
        approval: { type: "string", enum: ["never", "ask"], description: "Approval policy; defaults to the server setting" },
        session_id: { type: "string", description: "Continue this Session instead of creating one" },
        title: { type: "string", description: "Session title shown in the DSH GUI" },
        timeout_ms: { type: "integer", minimum: 1e3, maximum: 6e5, description: "Ceiling for this call, not for the task" }
      }
    },
    async call(args, context) {
      const request = taskRequest(args);
      const timeoutMs = optionalInteger(args, "timeout_ms", {
        min: 1e3,
        max: 6e5,
        fallback: options.executeTimeoutMs
      });
      const outcome = await manager.execute(request, timeoutMs);
      if (outcome.timedOut || !isTerminal(outcome.task.status)) {
        return textResult(
          `Task ${outcome.task.task_id} is still running (Session ${outcome.task.session_id}). It did not fail: keep the task_id, then call dsh_wait_tasks or dsh_get_status.`,
          outcome.task
        );
      }
      const text3 = await resultText(outcome.task, maxChars);
      return textResult(text3, outcome.task);
    }
  };
  const submit = {
    name: "dsh_submit_task",
    description: "Start a coding task in DeepSeek Harness and return a task_id immediately. Use dsh_wait_tasks, then dsh_get_result.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["prompt"],
      properties: {
        prompt: { type: "string" },
        cwd: { type: "string" },
        provider: { type: "string" },
        model: { type: "string" },
        reasoning_effort: { type: "string" },
        agent_preset: { type: "string" },
        permission_preset: { type: "string" },
        approval: { type: "string", enum: ["never", "ask"] },
        session_id: { type: "string" },
        title: { type: "string" }
      }
    },
    async call(args) {
      const task = manager.submit(taskRequest(args));
      return textResult(
        `Task ${task.task_id} is ${task.status} (Session ${task.session_id || "pending"}). Use dsh_wait_tasks then dsh_get_result.`,
        { task_id: task.task_id, status: task.status, session_id: task.session_id }
      );
    }
  };
  const getStatus = {
    name: "dsh_get_status",
    description: "Status and progress of one or more tasks created by this server.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        task_id: { type: "string" },
        task_ids: { type: "array", maxItems: 20, items: { type: "string" } }
      }
    },
    async call(args) {
      const ids = statusIds(args);
      const tasks = await manager.statusMany(ids);
      const text3 = tasks.map(describeTask).join("\n");
      return textResult(text3, { tasks });
    }
  };
  const getResult = {
    name: "dsh_get_result",
    description: "Final answer of a finished task, with cursor-paged transcript. Use dsh_wait_tasks first when the task is still running.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["task_id"],
      properties: {
        task_id: { type: "string" },
        cursor: { type: "integer", minimum: 0, description: "Exclusive transcript cursor from a previous page" },
        max_chars: { type: "integer", minimum: 1e3, maximum: 1048576 },
        include_transcript: { type: "boolean", default: false }
      }
    },
    async call(args) {
      const taskId = requiredString2(args, "task_id", 200);
      const cursor = args.cursor === void 0 ? void 0 : optionalInteger(args, "cursor", {
        min: 0,
        max: 2147483647,
        fallback: 0
      });
      const maxCharsRequested = optionalInteger(args, "max_chars", {
        min: 1e3,
        max: 1048576,
        fallback: maxChars
      });
      const budget = Math.min(maxChars, maxCharsRequested);
      const includeTranscript = optionalBoolean(args, "include_transcript", false);
      const page = manager.result(taskId, cursor, includeTranscript ? 100 : 0);
      const task = page.task;
      if (!isTerminal(task.status)) {
        return errorResult(
          `Task ${taskId} is ${task.status}, so there is no final answer yet. Call dsh_wait_tasks, then dsh_get_result again.`,
          { task_id: taskId, status: task.status }
        );
      }
      const answer = await resultText(task, budget);
      return textResult(answer, {
        ...task,
        ...includeTranscript ? { transcript: page.transcript, transcript_cursor: page.next_cursor, transcript_truncated: page.truncated } : {}
      });
    }
  };
  const waitTasks = {
    name: "dsh_wait_tasks",
    description: "Wait up to timeout_ms for tasks to finish or change. Returns timed_out=true instead of hanging; call again to keep waiting.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["task_ids"],
      properties: {
        task_ids: { type: "array", minItems: 1, maxItems: 20, items: { type: "string" } },
        timeout_ms: { type: "integer", minimum: 1e3, maximum: 24e4, default: 3e4 },
        until: { type: "string", enum: ["terminal", "any_change"], default: "terminal" },
        include_results: { type: "boolean", default: false }
      }
    },
    async call(args) {
      const ids = optionalStringList(args, "task_ids", { max: 20, fallback: [] });
      if (ids.length === 0) throw new ToolInputError('"task_ids" must name at least one task');
      const timeoutMs = optionalInteger(args, "timeout_ms", {
        min: 1e3,
        max: 24e4,
        fallback: options.waitTimeoutMs
      });
      const until = args.until === "any_change" ? "any_change" : "terminal";
      const includeResults = optionalBoolean(args, "include_results", false);
      const outcome = await manager.wait(ids, timeoutMs, until);
      const lines = outcome.tasks.map(describeTask);
      if (outcome.timedOut) lines.push("timed_out: true \u2014 call dsh_wait_tasks again to keep waiting");
      const tasks = await Promise.all(outcome.tasks.map(async (task) => {
        if (!includeResults || !isTerminal(task.status)) return task;
        return { ...task, result: await resultText(task, maxChars) };
      }));
      return textResult(lines.join("\n"), { timed_out: outcome.timedOut, tasks });
    }
  };
  const listTasks = {
    name: "dsh_list_tasks",
    description: "List tasks created through this MCP server, newest first.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        status: {
          type: "string",
          enum: ["queued", "running", "needs_input", "completed", "failed", "cancelled"]
        },
        cwd: { type: "string" },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
        offset: { type: "integer", minimum: 0, default: 0 }
      }
    },
    async call(args) {
      const status = optionalString(args, "status", 40);
      const cwd = optionalString(args, "cwd", 2048);
      const limit = optionalInteger(args, "limit", { min: 1, max: 100, fallback: 20 });
      const offset = optionalInteger(args, "offset", { min: 0, max: 2147483647, fallback: 0 });
      const page = manager.list({ status, cwd, limit, offset });
      const text3 = page.tasks.length === 0 ? "No tasks." : page.tasks.map((task) => `${task.task_id}  ${task.status.padEnd(11)}  ${task.title}`).join("\n");
      return textResult(text3, { total: page.total, tasks: page.tasks });
    }
  };
  const cancelTask = {
    name: "dsh_cancel_task",
    description: "Cancel a running task. Idempotent: a finished task keeps its terminal status.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["task_id"],
      properties: {
        task_id: { type: "string" },
        reason: { type: "string" }
      }
    },
    async call(args) {
      const taskId = requiredString2(args, "task_id", 200);
      const reason = optionalString(args, "reason", 500) ?? "cancelled by the caller";
      const task = await manager.cancel(taskId, reason);
      return textResult(
        `Task ${task.task_id} is ${task.status}.`,
        task
      );
    }
  };
  const cleanupTask = {
    name: "dsh_cleanup",
    description: "Clean up the chats, worktrees, and local branches MCP tasks created. Archives the chat (restorable), removes its worktree, and deletes the branch only when it holds no unmerged commits. Select task_ids, session_ids, or all=true.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        task_ids: { type: "array", maxItems: 50, items: { type: "string" }, description: "Tasks whose chat, worktree, and branch should be cleaned" },
        session_ids: { type: "array", maxItems: 50, items: { type: "string" }, description: "Sessions this server created, when the task id is not at hand" },
        all: { type: "boolean", default: false, description: "Clean every finished MCP chat that was not cleaned yet" },
        dry_run: { type: "boolean", default: false, description: "Report what would be cleaned without changing anything" },
        archive_session: { type: "boolean", default: true, description: "Archive the chat; DSH keeps it restorable" },
        remove_worktree: { type: "boolean", default: true, description: "Remove the checkout the chat owns" },
        delete_branch: { type: "boolean", default: true, description: "Delete the local branch when it holds no unmerged commits" },
        force: { type: "boolean", default: false, description: "Allow cleaning a chat whose task has not settled, and a checkout with uncommitted work" }
      }
    },
    async call(args) {
      if (options.cleanup === void 0) {
        throw new ToolInputError("cleanup is not available in this build");
      }
      const taskIds = optionalStringList(args, "task_ids", { max: 50, fallback: [] });
      const sessionIds = optionalStringList(args, "session_ids", { max: 50, fallback: [] });
      const all = optionalBoolean(args, "all", false);
      if (!all && taskIds.length === 0 && sessionIds.length === 0) {
        throw new ToolInputError('Pass "task_ids", "session_ids", or "all": true');
      }
      const request = {
        ...taskIds.length === 0 ? {} : { taskIds },
        ...sessionIds.length === 0 ? {} : { sessionIds },
        ...all ? { all: true } : {},
        dryRun: optionalBoolean(args, "dry_run", false),
        archiveSession: optionalBoolean(args, "archive_session", true),
        removeWorktree: optionalBoolean(args, "remove_worktree", true),
        deleteBranch: optionalBoolean(args, "delete_branch", true),
        force: optionalBoolean(args, "force", false)
      };
      const report = await options.cleanup.run(request);
      return textResult(describeCleanup(report), report);
    }
  };
  return [
    listModels,
    getModelInfo,
    execute,
    submit,
    getStatus,
    getResult,
    waitTasks,
    listTasks,
    cancelTask,
    cleanupTask
  ];
}
function taskRequest(args) {
  const approvalText = optionalString(args, "approval", 10);
  let approval;
  if (approvalText === void 0) {
    approval = void 0;
  } else if (approvalText === "never" || approvalText === "ask") {
    approval = approvalText;
  } else {
    throw new ToolInputError('"approval" must be "never" or "ask"');
  }
  const provider = optionalString(args, "provider", 200);
  const model = optionalString(args, "model", 200);
  if (provider === void 0 !== (model === void 0)) {
    throw new ToolInputError('Pass both "provider" and "model", or neither to run the configured default route');
  }
  return {
    prompt: requiredString2(args, "prompt", 1e5),
    cwd: optionalString(args, "cwd", 2048),
    provider,
    model,
    reasoningEffort: optionalString(args, "reasoning_effort", 100),
    agentPreset: optionalString(args, "agent_preset", 200),
    permissionPreset: optionalString(args, "permission_preset", 200),
    ...approval === void 0 ? {} : { approval },
    sessionId: optionalString(args, "session_id", 200),
    title: optionalString(args, "title", 120)
  };
}
function statusIds(args) {
  const single = optionalString(args, "task_id", 200);
  if (single !== void 0) return [single];
  const many = optionalStringList(args, "task_ids", { max: 20, fallback: [] });
  if (many.length > 0) return many;
  throw new ToolInputError('Pass "task_id" or "task_ids"');
}
function resultText(task, maxChars) {
  const answer = task.final_text ?? task.last_text ?? "";
  if (answer.trim().length === 0) {
    return task.status === "completed" ? "(the task finished without a text answer)" : `Task ${task.task_id} ended: ${task.status}${task.error === void 0 ? "" : ` \u2014 ${task.error}`}`;
  }
  const cut = bounded(answer, maxChars);
  return cut.truncated ? `${cut.text}

[truncated at ${maxChars} characters; call dsh_get_result with include_transcript=true for details]` : cut.text;
}
function describeTask(task) {
  const parts = [
    `${task.task_id}  ${task.status}`,
    `session ${task.session_id || "-"}`,
    `${task.tool_calls} tool calls`,
    `${task.assistant_messages} answers`
  ];
  if (task.changed_files.length > 0) parts.push(`${task.changed_files.length} files changed`);
  if (task.pending_input.length > 0) parts.push(`waiting for ${task.pending_input.join(", ")} in the DSH app`);
  if (task.error !== void 0) parts.push(`error: ${task.error}`);
  return parts.join(" \xB7 ");
}
function describeCleanup(report) {
  const lines = report.items.map((item) => {
    const parts = [`session ${item.session_id}`];
    if (item.title !== void 0 && item.title.length > 0) parts.push(item.title);
    if (item.skipped !== void 0) {
      parts.push(`skipped: ${item.skipped}`);
    } else {
      parts.push(item.archived ? "archived" : "not archived");
      if (item.worktree_removed > 0) parts.push(`${item.worktree_removed} worktree(s) removed`);
      if (item.branches_deleted.length > 0) parts.push(`branches deleted: ${item.branches_deleted.join(", ")}`);
      for (const kept of item.kept) {
        parts.push(`kept ${kept.branch === void 0 ? "a branch" : kept.branch}: ${kept.reason}`);
      }
    }
    if (item.error !== void 0) parts.push(`error: ${item.error}`);
    return parts.join(" \xB7 ");
  });
  const summary = report.dry_run ? `dry run: ${report.skipped} chat(s) would be cleaned` : `cleaned ${report.cleaned}, skipped ${report.skipped}, failed ${report.failed}`;
  return [...lines, summary].join("\n");
}
function isRecord3(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function messageOf12(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/features/mcp-routes.ts
var MCP_PATH_PREFIX = "/api/personal-hub-mcp";
var MCP_ENDPOINTS = ["state", "catalog", "settingsSet", "cleanupSet", "cleanup"];
var ROW_PACKAGE2 = "@onetwoten/doct-dsh-plugin";
var MAX_ID = 200;
var MAX_EFFORT = 100;
function mountMcpRoutes(ctx, deps) {
  const connection = ctx.get("connection");
  if (connection?.fetch !== void 0 && typeof connection.fetch.register === "function") {
    return registerRoutes2(ctx, connection.fetch.register.bind(connection.fetch), deps);
  }
  if (typeof ctx.inject !== "function") {
    deps.logger.info("mcp: the connection service is absent, so the settings card has no Host side");
    return () => {
    };
  }
  let routeDisposer;
  let fiber;
  try {
    fiber = ctx.inject(["connection"], (scoped) => {
      const scopedConnection = scoped.get("connection");
      if (scopedConnection?.fetch === void 0 || typeof scopedConnection.fetch.register !== "function") {
        deps.logger.warn("mcp: the connection service exposes no Fetch routes; the settings card has no Host side");
        return;
      }
      routeDisposer = registerRoutes2(ctx, scopedConnection.fetch.register.bind(scopedConnection.fetch), deps);
    });
  } catch (error) {
    deps.logger.warn("mcp: cannot wait for the connection service: %s", messageOf13(error));
    return () => {
    };
  }
  return () => {
    try {
      routeDisposer?.();
    } catch (error) {
      deps.logger.warn("mcp: route disposal failed: %s", messageOf13(error));
    }
    routeDisposer = void 0;
    try {
      fiber?.dispose?.();
    } catch {
    }
  };
}
function registerRoutes2(ctx, register, deps) {
  const disposers = [];
  for (const endpoint of MCP_ENDPOINTS) {
    const route = {
      path: `${MCP_PATH_PREFIX}/${endpoint}`,
      methods: ["POST"],
      requestBody: "buffered",
      fetch: async (request) => {
        const payload = await readJsonPayload(request);
        if (payload === void 0) {
          return jsonResponse(failure3("input/invalid", "The request body is not valid JSON"));
        }
        return jsonResponse(await dispatch2(ctx, deps, endpoint, payload));
      }
    };
    try {
      disposers.push(register(route));
    } catch (error) {
      deps.logger.error("mcp: cannot register %s: %s", route.path, messageOf13(error));
    }
  }
  if (disposers.length === 0) {
    deps.logger.error("mcp: no card route could be registered");
  } else {
    deps.logger.info("mcp: %d routes are open under %s for this browser", disposers.length, MCP_PATH_PREFIX);
  }
  return () => {
    for (const dispose of disposers) {
      try {
        dispose();
      } catch (error) {
        deps.logger.warn("mcp: route dispose failed: %s", messageOf13(error));
      }
    }
  };
}
async function dispatch2(ctx, deps, endpoint, payload) {
  try {
    switch (endpoint) {
      case "state":
        return { ok: true, value: await cardState2(ctx, deps) };
      case "catalog":
        return { ok: true, value: await catalogOf(deps) };
      case "settingsSet":
        return { ok: true, value: await settingsSet2(ctx, deps, payload) };
      case "cleanupSet":
        return { ok: true, value: await cleanupSet(ctx, deps, payload) };
      case "cleanup":
        return { ok: true, value: await cleanupRun(deps, payload) };
      default:
        return failure3("input/unknown-endpoint", `Unknown MCP route "${String(endpoint)}"`);
    }
  } catch (error) {
    deps.logger.warn("mcp: %s failed: %s", endpoint, messageOf13(error));
    return failureOf3(error);
  }
}
async function cardState2(ctx, deps) {
  let cleanup;
  try {
    cleanup = await deps.cleanup.state();
  } catch (error) {
    deps.logger.warn("mcp: cannot read the cleanup state: %s", messageOf13(error));
    cleanup = {
      pending: 0,
      settings: {
        enabled: false,
        afterHours: 0,
        archiveSession: true,
        removeWorktree: true,
        deleteBranch: true
      },
      last: null
    };
  }
  return {
    writable: editorOf2(ctx) !== void 0,
    settings: deps.settings(),
    server: deps.server(),
    token: await tokenOf(deps),
    cleanup
  };
}
async function tokenOf(deps) {
  try {
    return await deps.token();
  } catch (error) {
    deps.logger.warn("mcp: cannot read the local token: %s", messageOf13(error));
    return null;
  }
}
async function cleanupRun(deps, payload) {
  const dryRun = payload.dryRun === void 0 ? false : typeof payload.dryRun === "boolean" ? payload.dryRun : invalid("dryRun must be true or false");
  const sessionIds = optionalIds(payload.sessionIds);
  const selection = sessionIds === void 0 || sessionIds.length === 0 ? { all: true } : { sessionIds };
  return await deps.cleanup.run({ dryRun, ...selection });
}
function optionalIds(value) {
  if (value === void 0 || value === null) return void 0;
  if (!Array.isArray(value)) return invalid("sessionIds must be an array of strings");
  if (value.length > 100) return invalid("sessionIds has more than 100 entries");
  return value.map((item) => {
    if (typeof item !== "string" || item.trim().length === 0) {
      return invalid("sessionIds must contain non-empty strings");
    }
    return item.trim();
  });
}
function invalid(message3) {
  throw new ProtocolError("input/invalid", message3);
}
async function catalogOf(deps) {
  try {
    return await deps.catalog();
  } catch (error) {
    throw new ProtocolError("catalog/failed", `Cannot read the model catalog: ${messageOf13(error)}`);
  }
}
async function settingsSet2(ctx, deps, payload) {
  const editor = editorOf2(ctx);
  if (editor === void 0) {
    throw new ProtocolError("config/unavailable", "This build cannot edit configuration from the UI");
  }
  const current = deps.settings();
  const next = mergeSettings2(current, payload);
  if (sameSettings2(current, next)) return { settings: current };
  const entry = editor.entries().find((row) => row?.options?.name === ROW_PACKAGE2);
  if (entry === void 0) {
    throw new ProtocolError("config/unknown-entry", "The plugin row is missing from this profile configuration");
  }
  await editor.edit(entry, (raw) => writeRow2(raw, next));
  try {
    deps.applySettings(next);
  } catch (error) {
    deps.logger.warn("mcp: the saved settings could not be adopted in place: %s", messageOf13(error));
  }
  return { settings: next };
}
async function cleanupSet(ctx, deps, payload) {
  const editor = editorOf2(ctx);
  if (editor === void 0) {
    throw new ProtocolError("config/unavailable", "This build cannot edit configuration from the UI");
  }
  const current = await deps.cleanup.state();
  const next = mergeCleanup(current.settings, payload);
  if (sameCleanup(current.settings, next)) return { cleanup: current };
  const entry = editor.entries().find((row) => row?.options?.name === ROW_PACKAGE2);
  if (entry === void 0) {
    throw new ProtocolError("config/unknown-entry", "The plugin row is missing from this profile configuration");
  }
  await editor.edit(entry, (raw) => writeCleanupRow(raw, next));
  try {
    deps.cleanup.applySettings(next);
  } catch (error) {
    deps.logger.warn("mcp: the saved cleanup settings could not be adopted in place: %s", messageOf13(error));
  }
  return { cleanup: { ...current, settings: next } };
}
function mergeCleanup(current, payload) {
  const enabled = payload.enabled === void 0 ? current.enabled : asBoolean2(payload.enabled, "enabled");
  const afterHours = payload.afterHours === void 0 ? current.afterHours : wholeNumber(payload.afterHours, "afterHours", 0, 8760);
  return { ...current, enabled, afterHours };
}
function asBoolean2(value, name2) {
  if (typeof value !== "boolean") throw new ProtocolError("input/invalid", `${name2} must be true or false`);
  return value;
}
function wholeNumber(value, name2, min, max) {
  if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value)) {
    throw new ProtocolError("input/invalid", `${name2} must be a whole number`);
  }
  if (value < min || value > max) {
    throw new ProtocolError("input/invalid", `${name2} must be between ${min} and ${max}`);
  }
  return value;
}
function sameCleanup(left, right) {
  return left.enabled === right.enabled && left.afterHours === right.afterHours;
}
function editorOf2(ctx) {
  const service = ctx.get("configEditor");
  return service !== void 0 && typeof service.edit === "function" && typeof service.entries === "function" ? service : void 0;
}
function mergeSettings2(current, payload) {
  const enabled = payload.enabled === void 0 ? current.enabled : asBoolean2(payload.enabled, "enabled");
  const provider = payload.provider === void 0 ? current.provider : text(payload.provider, "provider", MAX_ID);
  const model = payload.model === void 0 ? current.model : text(payload.model, "model", MAX_ID);
  const reasoningEffort = payload.reasoningEffort === void 0 ? current.reasoningEffort : text(payload.reasoningEffort, "reasoningEffort", MAX_EFFORT);
  if (provider.length > 0 !== model.length > 0) {
    throw new ProtocolError("input/invalid", "provider and model must be set together, or both cleared");
  }
  return { enabled, provider, model, reasoningEffort };
}
function text(value, name2, max) {
  if (typeof value !== "string") throw new ProtocolError("input/invalid", `${name2} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw new ProtocolError("input/invalid", `${name2} is longer than ${max} characters`);
  }
  return trimmed;
}
function sameSettings2(left, right) {
  return left.enabled === right.enabled && left.provider === right.provider && left.model === right.model && left.reasoningEffort === right.reasoningEffort;
}
function writeRow2(raw, settings) {
  const row = record2(raw);
  return {
    ...row,
    mcp: {
      ...record2(row.mcp),
      enabled: settings.enabled,
      provider: settings.provider,
      model: settings.model,
      reasoningEffort: settings.reasoningEffort
    }
  };
}
function writeCleanupRow(raw, settings) {
  const row = record2(raw);
  const mcp = record2(row.mcp);
  return {
    ...row,
    mcp: {
      ...mcp,
      cleanup: {
        ...record2(mcp.cleanup),
        enabled: settings.enabled,
        afterHours: settings.afterHours
      }
    }
  };
}
function record2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function failure3(code, message3) {
  return { ok: false, error: { code, message: message3 } };
}
function failureOf3(error) {
  if (error instanceof ProtocolError) return failure3(error.code, error.message);
  return failure3("system/failed", messageOf13(error));
}
function messageOf13(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/features/mcp-server.ts
var MCP_SERVER_INFO = {
  name: "dsh",
  title: "DeepSeek Harness",
  version: "0.1.0",
  description: "Delegate coding tasks to DeepSeek Harness Sessions and read their results."
};
var MCP_TOKEN_CREDENTIAL = "DSH_MCP_TOKEN";
var CHECKOUT_TIMEOUT_MS2 = 12e4;
function mountMcpServer(ctx, config, deps) {
  const logger = deps.logger;
  const dataDir = config.dataDir.length > 0 ? expandHome(config.dataDir) : join9(pluginDataDir("personal-hub"), "mcp");
  const endpointFile = join9(dataDir, "endpoint.json");
  const statusFile = join9(dataDir, "status.json");
  const tokenFile = join9(dataDir, "token");
  const startedAt = (/* @__PURE__ */ new Date()).toISOString();
  const status = {
    state: "starting",
    transport: "listener",
    url: null,
    path: config.path,
    protocolVersions: [...SUPPORTED_PROTOCOL_VERSIONS],
    pid: process.pid,
    startedAt,
    updatedAt: startedAt,
    tokenFile,
    tasks: { total: 0, running: 0 },
    lastError: null
  };
  let disposed = false;
  const sessionDriver = createDshDriver(ctx, { logger, defaultCwd: config.defaultCwd });
  if (sessionDriver === void 0) {
    if (config.enabled) logger.error("mcp: sessionController is absent; the server stays off");
    else logger.info("mcp: sessionController is absent; the settings card has no Host side");
    return () => {
    };
  }
  const settings = {
    enabled: config.enabled,
    provider: config.provider,
    model: config.model,
    reasoningEffort: config.reasoningEffort
  };
  const cleanupSettings = { ...config.cleanup };
  let bearerToken = null;
  const sessionRegistry = new McpSessionRegistry(join9(dataDir, "sessions.json"));
  const registryReady = sessionRegistry.load().then(async () => {
    const settled = await sessionRegistry.reconcileRunning(Date.now());
    if (settled > 0) logger.info("mcp: settled %d interrupted MCP chat(s) from a previous run", settled);
  }).catch((error) => {
    logger.warn("mcp: cannot reconcile the MCP session record: %s", messageOf14(error));
  });
  const gitRunner = createCommandRunner({ ctx, logger, timeoutMs: CHECKOUT_TIMEOUT_MS2 });
  const cleanupRuntime = createCleanupRuntime(ctx, logger, gitRunner);
  let cleanupRunner;
  const defaultSelection = defaultSelectionOf(settings);
  const manager = new McpTaskManager({
    driver: sessionDriver,
    logger,
    maxConcurrent: config.maxConcurrent,
    maxTasks: config.maxTasks,
    taskTtlHours: config.taskTtlHours,
    defaultApproval: config.approval,
    executeTimeoutMs: config.executeTimeoutMs,
    waitTimeoutMs: config.waitTimeoutMs,
    history: sessionRegistry,
    onSessionCreated: async (sessionId) => {
      if (config.worktree) return;
      await keepSessionFolder(gitStateStore(), sessionId);
      logger.info("mcp: chat %s keeps the folder its caller chose", sessionId);
    },
    onTaskFinished: () => {
      void cleanupRunner?.runDue().catch((error) => {
        logger.warn("mcp: cleanup after a finished task failed: %s", messageOf14(error));
      });
    },
    ...defaultSelection === void 0 ? {} : { defaultModel: defaultSelection }
  });
  cleanupRunner = createMcpCleanup({
    registry: sessionRegistry,
    runtime: cleanupRuntime,
    settings: cleanupSettings,
    logger
  });
  const cleanupView = () => ({
    pending: 0,
    settings: {
      enabled: cleanupSettings.enabled,
      afterHours: cleanupSettings.afterHours,
      archiveSession: cleanupSettings.archiveSession,
      removeWorktree: cleanupSettings.removeWorktree,
      deleteBranch: cleanupSettings.deleteBranch
    },
    last: null
  });
  const cleanupState = async () => {
    const pending = await sessionRegistry.pending();
    const last = await sessionRegistry.last();
    return { ...cleanupView(), pending: pending.length, last };
  };
  const serverView = () => ({
    enabled: config.enabled,
    state: config.enabled ? status.state : "disabled",
    transport: config.enabled ? status.transport : null,
    url: config.enabled ? status.url : null,
    lastError: config.enabled ? status.lastError : null,
    tasks: {
      total: manager.list({ limit: 1, offset: 0 }).total,
      running: manager.list({ status: "running", limit: 100, offset: 0 }).total
    }
  });
  const routesDisposer = mountMcpRoutes(ctx, {
    logger,
    settings: () => ({ ...settings }),
    applySettings: (next) => {
      settings.enabled = next.enabled;
      settings.provider = next.provider;
      settings.model = next.model;
      settings.reasoningEffort = next.reasoningEffort;
      manager.setDefaultModel(defaultSelectionOf(settings));
    },
    catalog: () => sessionDriver.modelCatalog(),
    server: serverView,
    token: async () => {
      if (bearerToken !== null) return bearerToken;
      try {
        const stored = (await readFile5(tokenFile, "utf8")).trim();
        if (stored.length > 0) bearerToken = stored;
      } catch {
      }
      return bearerToken;
    },
    cleanup: {
      state: cleanupState,
      applySettings: (next) => {
        cleanupSettings.enabled = next.enabled;
        cleanupSettings.afterHours = next.afterHours;
        if (cleanupSettings.enabled) cleanupRunner?.start();
        else cleanupRunner?.stop();
      },
      run: async (request) => await cleanupRunner.run(request)
    }
  });
  void registryReady.then(() => cleanupRunner?.start());
  const shutdown = () => {
    cleanupRunner?.dispose();
    routesDisposer();
    manager.dispose();
  };
  if (!config.enabled) {
    logger.info("mcp: disabled by configuration");
    return shutdown;
  }
  if (!isLoopbackHost(config.host)) {
    logger.error('mcp: host "%s" is not a loopback address; the server stays off', config.host);
    status.state = "error";
    status.lastError = `host "${config.host}" is not a loopback address`;
    return shutdown;
  }
  const tools = createMcpTools({
    driver: sessionDriver,
    manager,
    maxResultChars: config.maxResultChars,
    executeTimeoutMs: config.executeTimeoutMs,
    waitTimeoutMs: config.waitTimeoutMs,
    defaultModel: () => manager.defaultModel,
    cleanup: cleanupRunner
  });
  const protocol = new McpProtocol({
    tools,
    serverInfo: MCP_SERVER_INFO,
    instructions: MCP_INSTRUCTIONS
  });
  let handler;
  let unregisterRoute;
  let closeListener;
  let detachEvents;
  const publish = async (patch) => {
    if (disposed && patch.state !== "stopped") return;
    Object.assign(status, patch, {
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      tasks: {
        total: manager.list({ limit: 1, offset: 0 }).total,
        running: manager.list({ status: "running", limit: 100, offset: 0 }).total
      },
      protocolVersions: [...SUPPORTED_PROTOCOL_VERSIONS]
    });
    try {
      await writeJsonFile(statusFile, status);
    } catch (error) {
      logger.warn("mcp: cannot write status file: %s", messageOf14(error));
    }
  };
  const initialize = async () => {
    await registryReady;
    await mkdir4(dataDir, { recursive: true });
    const token = await resolveToken(ctx, tokenFile, logger);
    bearerToken = token;
    handler = createMcpFetchHandler({
      protocol,
      token,
      path: config.path,
      allowedOrigins: config.allowedOrigins,
      logger
    });
    const webServer = config.transport === "auto" ? ctx.get("webServer") : void 0;
    if (webServer !== void 0 && typeof webServer.register === "function" && typeof webServer.getOrigin === "function") {
      unregisterRoute = registerWebServerRoute(webServer, handler, config.path, logger);
      status.transport = "web-server";
      status.url = `${webServer.getOrigin().replace(/\/+$/, "")}${config.path}`;
      logger.info("mcp: serving %s on the harness web server", status.url);
    } else {
      const listener = await startMcpListener({
        handler,
        host: config.host,
        port: config.port,
        logger
      });
      closeListener = listener.close;
      status.transport = "listener";
      status.url = `${listener.url}${config.path}`;
      logger.info("mcp: listening on %s", status.url);
    }
    status.state = "listening";
    status.lastError = null;
    await writeJsonFile(endpointFile, {
      version: 1,
      transport: status.transport,
      url: status.url,
      path: config.path,
      protocolVersions: [...SUPPORTED_PROTOCOL_VERSIONS],
      pid: process.pid,
      startedAt,
      tokenFile
    });
    await publish({ state: "listening" });
    if (typeof ctx.on === "function") {
      try {
        const register = ctx.on;
        detachEvents = register("session/event", (session, event) => {
          if (typeof session?.id === "string") manager.onSessionEvent(session.id, event);
        });
      } catch (error) {
        logger.warn("mcp: cannot observe session events, progress will be coarser: %s", messageOf14(error));
      }
    }
    if (disposed) await teardown();
  };
  const teardown = async () => {
    manager.dispose();
    protocol.dispose();
    try {
      detachEvents?.();
    } catch {
    }
    detachEvents = void 0;
    try {
      unregisterRoute?.();
    } catch {
    }
    unregisterRoute = void 0;
    try {
      await closeListener?.();
    } catch {
    }
    closeListener = void 0;
    try {
      await rm3(endpointFile, { force: true });
    } catch {
    }
    status.state = "stopped";
    await publish({ state: "stopped" });
  };
  const ready = initialize().catch(async (error) => {
    status.state = "error";
    status.lastError = messageOf14(error);
    logger.error("mcp: cannot start: %s", messageOf14(error));
    await publish({ state: "error", lastError: messageOf14(error) }).catch(() => {
    });
  });
  return () => {
    if (disposed) return;
    disposed = true;
    cleanupRunner?.dispose();
    routesDisposer();
    void ready.then(() => teardown()).catch((error) => {
      logger.warn("mcp: teardown failed: %s", messageOf14(error));
    });
  };
}
async function resolveToken(ctx, tokenFile, logger) {
  const credentials = ctx.get("credentials");
  let token = "";
  try {
    token = (await readFile5(tokenFile, "utf8")).trim();
  } catch {
    token = "";
  }
  if (token.length === 0 && typeof credentials?.resolve === "function") {
    try {
      const stored = await credentials.resolve(MCP_TOKEN_CREDENTIAL);
      if (typeof stored?.value === "string") token = stored.value.trim();
    } catch (error) {
      logger.warn("mcp: cannot read the token credential: %s", messageOf14(error));
    }
  }
  if (token.length === 0) token = randomBytes(32).toString("hex");
  try {
    await writeFile4(tokenFile, `${token}
`, { encoding: "utf8", mode: 384 });
  } catch (error) {
    logger.warn("mcp: cannot write the token file: %s", messageOf14(error));
  }
  if (typeof credentials?.set === "function") {
    try {
      await credentials.set(MCP_TOKEN_CREDENTIAL, token);
    } catch {
    }
  }
  return token;
}
function messageOf14(error) {
  return error instanceof Error ? error.message : String(error);
}
function defaultSelectionOf(settings) {
  const provider = settings.provider.trim();
  const model = settings.model.trim();
  if (provider.length === 0 || model.length === 0) return void 0;
  const effort = settings.reasoningEffort.trim();
  return {
    provider,
    model,
    ...effort.length === 0 ? {} : { reasoningEffort: effort }
  };
}
function createCleanupRuntime(ctx, logger, runner) {
  return {
    async archive(sessionId, options) {
      const registry = ctx.get("workspaceRegistry");
      if (typeof registry?.archiveSession !== "function") {
        return { archived: false, error: "this harness build exposes no chat archive API" };
      }
      const release = markPluginArchive(sessionId);
      try {
        await registry.archiveSession(sessionId, options.stopActivity ? { stopActivity: true } : {});
        return { archived: true };
      } catch (error) {
        if (errorName2(error) === "WorkspaceActiveSessionError") {
          return { archived: false, active: true, error: "the chat still has running work; cancel the task first" };
        }
        return { archived: false, error: messageOf14(error) };
      } finally {
        release();
      }
    },
    async removeCheckouts(sessionId, options) {
      const store = gitStateStore();
      await store.update((state) => {
        if (state.worktreeRequests !== void 0) delete state.worktreeRequests[sessionId];
      }).catch((error) => {
        logger.warn("mcp: cannot drop the folder policy of %s: %s", sessionId, messageOf14(error));
      });
      const removal = await removeChatCheckouts(runner, {
        store,
        sessionId,
        timeoutMs: CHECKOUT_TIMEOUT_MS2,
        force: options.force,
        deleteBranch: options.deleteBranch
      });
      if (removal.removed > 0 || removal.deleted.length > 0) {
        logger.info("mcp: cleanup removed the checkout(s) of %s", sessionId);
      }
      return {
        removed: removal.removed,
        branchesDeleted: removal.deleted,
        kept: removal.kept
      };
    }
  };
}
function errorName2(error) {
  const name2 = error?.name;
  return typeof name2 === "string" ? name2 : "";
}

// src/features/opencode-subagent.ts
var SUBAGENT_SETTINGS_NAMESPACE = "subagent-model-selection-settings";
var POLICY_EVENT = "subagent/model-selection-policy";
function allowedModelsFrom(models, provider) {
  const seen = /* @__PURE__ */ new Set();
  const routes = [];
  for (const entry of models) {
    if (typeof entry !== "object" || entry === null) continue;
    const id = entry.id;
    if (typeof id !== "string" || id.length === 0 || seen.has(id)) continue;
    seen.add(id);
    routes.push({ provider, model: id });
  }
  return routes;
}
function sameAllowedRoutes(left, right) {
  if (left.length !== right.length) return false;
  return left.every((route, index) => route.provider === right[index]?.provider && route.model === right[index]?.model);
}
function routesOf(value) {
  if (!Array.isArray(value)) return void 0;
  const routes = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const provider = item.provider;
    const model = item.model;
    if (typeof provider !== "string" || provider.length === 0) continue;
    if (typeof model !== "string" || model.length === 0) continue;
    routes.push({ provider, model });
  }
  return routes;
}
function recordedPolicy(session) {
  const events = session?.snapshotEvents?.() ?? [];
  for (let index = events.length - 1; index >= 0; index--) {
    const event = events[index];
    if (event?.type !== POLICY_EVENT) continue;
    const allowed = event.data?.allowedModels;
    if (!Array.isArray(allowed)) return void 0;
    const routes = [];
    const seen = /* @__PURE__ */ new Set();
    for (const raw of allowed) {
      if (typeof raw !== "object" || raw === null) continue;
      const provider = raw.provider;
      const model = raw.model;
      if (typeof provider !== "string" || provider.length === 0) continue;
      if (typeof model !== "string" || model.length === 0) continue;
      const key = `${provider}\0${model}`;
      if (seen.has(key)) continue;
      seen.add(key);
      routes.push({ provider, model });
    }
    return routes.length > 0 ? routes : void 0;
  }
  return void 0;
}
function mountOpencodeSubagent(ctx, config, deps) {
  const { logger } = deps;
  const llm = ctx.get("llm");
  const selection = ctx.get("subagentModelSelection");
  if (typeof selection?.allowedRoutes === "function") {
    const settings = ctx.get("settings");
    const listModels = llm?.listModels;
    if (typeof listModels !== "function" || typeof settings?.update !== "function") {
      logger.warn("personal-hub: subagent model selection is present but llm.listModels or settings is unavailable; the allowlist is left unchanged");
      return () => {
      };
    }
    return mountModelSelectionSync(ctx, config, { listModels: listModels.bind(llm) }, selection, settings, logger);
  }
  return mountLegacyPolicySampler(ctx, config, llm, logger);
}
function mountModelSelectionSync(ctx, config, llm, selection, settings, logger) {
  let disposed = false;
  let lastKnown = [];
  let queue = Promise.resolve();
  const listModels = llm.listModels;
  const readLive = async () => {
    const models = await listModels.call(llm, config.provider);
    const routes = allowedModelsFrom(models, config.provider);
    if (routes.length === 0) throw new Error(`no models advertised by ${config.provider}`);
    lastKnown = routes;
    return routes;
  };
  const currentRoutes = () => {
    try {
      return routesOf(selection.allowedRoutes());
    } catch {
      return void 0;
    }
  };
  const sync = async () => {
    if (disposed) return;
    let routes;
    try {
      routes = await readLive();
    } catch (error) {
      if (lastKnown.length === 0) {
        logger.warn("personal-hub: cannot read %s models for subagents: %s", config.provider, String(error));
        return;
      }
      routes = lastKnown;
      logger.warn("personal-hub: using last known %s models for subagents: %s", config.provider, String(error));
    }
    if (disposed) return;
    const current = currentRoutes();
    if (current !== void 0 && sameAllowedRoutes(current, routes)) return;
    try {
      await settings.update(SUBAGENT_SETTINGS_NAMESPACE, { enabled: true, allowedModels: routes });
      if (!disposed) logger.info("personal-hub: subagent models synced from %s (%d)", config.provider, routes.length);
    } catch (error) {
      logger.warn("personal-hub: cannot update %s from %s: %s", SUBAGENT_SETTINGS_NAMESPACE, config.provider, String(error));
    }
  };
  const schedule = () => {
    queue = queue.then(sync, sync).catch((error) => {
      logger.warn("personal-hub: subagent model sync failed: %s", String(error));
    });
  };
  const offs = [];
  if (typeof ctx.on === "function") {
    try {
      offs.push(ctx.on("agent/created", ((payload) => {
        if (payload?.agent?.session?.header?.origin === "subagent") return;
        schedule();
      })));
    } catch (error) {
      logger.warn("personal-hub: cannot watch agent/created for subagent model sync: %s", String(error));
    }
    try {
      offs.push(ctx.on("llm/models-updated", ((provider) => {
        if (provider === config.provider) schedule();
      })));
    } catch (error) {
      logger.warn("personal-hub: cannot watch llm/models-updated for subagent model sync: %s", String(error));
    }
    try {
      offs.push(ctx.on("llm/adapters-updated", (() => schedule())));
    } catch (error) {
      logger.warn("personal-hub: cannot watch llm/adapters-updated for subagent model sync: %s", String(error));
    }
  }
  const initialSync = setTimeout(schedule, 250);
  initialSync.unref?.();
  return () => {
    disposed = true;
    clearTimeout(initialSync);
    for (const off of offs) {
      try {
        off();
      } catch {
      }
    }
  };
}
function mountLegacyPolicySampler(ctx, config, llm, logger) {
  if (llm?.listModels === void 0) {
    logger.warn("personal-hub: llm.listModels unavailable; subagent models keep their existing policy");
    return () => {
    };
  }
  const sessions = ctx.get("sessions");
  let disposed = false;
  let lastKnown = [];
  const listModels = llm.listModels;
  const readLive = async () => {
    const models = await listModels.call(llm, config.provider);
    const routes = allowedModelsFrom(models, config.provider);
    if (routes.length === 0) throw new Error(`no models advertised by ${config.provider}`);
    lastKnown = routes;
    return routes;
  };
  const onAgentCreated = async (payload) => {
    if (disposed) return;
    const session = payload?.agent?.session;
    if (session?.append === void 0) return;
    if (recordedPolicy(session) !== void 0) return;
    if (session.header?.origin === "subagent") {
      const parentId = session.header.parentSession;
      const inherited = typeof parentId === "string" ? recordedPolicy(sessions?.get(parentId)) : void 0;
      if (inherited !== void 0) {
        session.append(POLICY_EVENT, { allowedModels: inherited });
        return;
      }
    }
    let allowedModels;
    try {
      allowedModels = await readLive();
    } catch (error) {
      if (lastKnown.length === 0) {
        logger.warn("personal-hub: cannot read %s models for subagents: %s", config.provider, String(error));
        return;
      }
      allowedModels = lastKnown;
      logger.warn("personal-hub: using last known %s models for subagents: %s", config.provider, String(error));
    }
    if (disposed) return;
    session.append(POLICY_EVENT, { allowedModels });
    logger.info("personal-hub: subagent models synced from %s (%d)", config.provider, allowedModels.length);
  };
  const off = ctx.on?.("agent/created", onAgentCreated);
  return () => {
    disposed = true;
    off?.();
  };
}

// src/features/telegram-remote.ts
import { randomUUID as randomUUID2 } from "node:crypto";
import { mkdir as mkdir5, readFile as readFile6 } from "node:fs/promises";
import { join as join10 } from "node:path";

// src/lib/telegram-api.ts
var API_BASE = "https://api.telegram.org";
var TelegramError = class extends Error {
  /** Bot API method that failed. */
  method;
  /** HTTP status code. */
  status;
  /** Bot API description or transport message. */
  description;
  /** Seconds the Bot API asked the caller to wait. */
  retryAfter;
  constructor(method, status, description, retryAfter) {
    super(`${method} failed (${status}): ${description}`);
    this.name = "TelegramError";
    this.method = method;
    this.status = status;
    this.description = description;
    this.retryAfter = retryAfter;
  }
};
function isTokenFailure(error) {
  return error instanceof TelegramError && (error.status === 401 || error.status === 404);
}
var TelegramApi = class {
  #token;
  #fetch;
  /**
   * @param token Bot token from BotFather.
   * @param options `fetchImpl` overrides the platform `fetch`.
   */
  constructor(token, options = {}) {
    if (typeof token !== "string" || token.trim().length === 0) throw new Error("Telegram bot token is empty");
    this.#token = token.trim();
    const impl = options.fetchImpl ?? globalThis.fetch;
    if (typeof impl !== "function") throw new Error("This runtime provides no fetch implementation");
    this.#fetch = impl;
  }
  /** Masked bot identity for logs and status files. */
  get tokenFingerprint() {
    const [, id = "", secret = ""] = this.#token.split(":");
    return `bot${id}:${"*".repeat(Math.max(0, secret.length - 4))}${secret.slice(-4)}`;
  }
  async #call(method, params = {}, signal) {
    let response;
    try {
      response = await this.#fetch(`${API_BASE}/bot${this.#token}/${method}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(params),
        signal
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new TelegramError(method, 0, error instanceof Error ? error.message : String(error));
    }
    let body;
    try {
      body = await response.json();
    } catch {
      body = void 0;
    }
    if (!body || body.ok !== true) {
      const description = body?.description ?? `HTTP ${response.status}`;
      const retryAfter = body?.parameters?.retry_after;
      throw new TelegramError(method, response.status, description, retryAfter);
    }
    return body.result;
  }
  getMe(signal) {
    return this.#call("getMe", {}, signal);
  }
  /**
   * Long-poll for updates.
   * @param options offset, poll timeout, and the update kinds to receive
   */
  getUpdates(options = {}, signal) {
    const { offset, timeoutSeconds = 25, allowedUpdates = ["message", "callback_query"] } = options;
    return this.#call("getUpdates", {
      offset,
      timeout: timeoutSeconds,
      allowed_updates: allowedUpdates
    }, signal);
  }
  sendMessage(chatId, text3, options = {}, signal) {
    const { replyToMessageId, disablePreview = true, keyboard } = options;
    return this.#call("sendMessage", {
      chat_id: chatId,
      text: text3,
      disable_web_page_preview: disablePreview,
      ...replyToMessageId === void 0 ? {} : { reply_to_message_id: replyToMessageId },
      ...keyboard === void 0 ? {} : { reply_markup: keyboard }
    }, signal);
  }
  editMessageText(chatId, messageId, text3, options = {}, signal) {
    const { disablePreview = true, keyboard } = options;
    return this.#call("editMessageText", {
      chat_id: chatId,
      message_id: messageId,
      text: text3,
      disable_web_page_preview: disablePreview,
      ...keyboard === void 0 ? {} : { reply_markup: keyboard }
    }, signal);
  }
  /** Acknowledge a tapped inline button; the tap keeps spinning until this answers. */
  answerCallbackQuery(callbackQueryId, options = {}, signal) {
    const { text: text3, showAlert = false } = options;
    return this.#call("answerCallbackQuery", {
      callback_query_id: callbackQueryId,
      ...text3 === void 0 ? {} : { text: text3 },
      ...showAlert ? { show_alert: true } : {}
    }, signal);
  }
  /** Remove a message; the status placeholder is deleted once the turn ends. */
  deleteMessage(chatId, messageId, signal) {
    return this.#call("deleteMessage", {
      chat_id: chatId,
      message_id: messageId
    }, signal);
  }
  sendChatAction(chatId, action = "typing", signal) {
    return this.#call("sendChatAction", { chat_id: chatId, action }, signal);
  }
  setMyCommands(commands, signal) {
    return this.#call("setMyCommands", { commands }, signal);
  }
};

// src/lib/text.ts
var SAFE_MESSAGE_LIMIT = 3800;
function chunkText(text3, limit = SAFE_MESSAGE_LIMIT) {
  const source = typeof text3 === "string" ? text3 : String(text3 ?? "");
  if (source.trim().length === 0) return [];
  if (limit <= 0) throw new RangeError("limit must be positive");
  const chunks = [];
  let rest = source;
  while (rest.length > limit) {
    let cut = -1;
    const window = rest.slice(0, limit);
    for (const marker of ["\n\n", "\n", " "]) {
      const at = window.lastIndexOf(marker);
      if (at > limit * 0.5) {
        cut = at + marker.length;
        break;
      }
    }
    if (cut <= 0) cut = safeCut(rest, limit);
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest.length > 0) chunks.push(rest);
  return chunks.filter((chunk) => chunk.length > 0);
}
function safeCut(text3, limit) {
  const code = text3.charCodeAt(limit - 1);
  return code >= 55296 && code <= 56319 ? limit - 1 : limit;
}
function parseCommand(text3) {
  const trimmed = typeof text3 === "string" ? text3.trim() : "";
  const withoutSlash = trimmed.startsWith("/") ? trimmed.slice(1) : trimmed;
  const space = withoutSlash.search(/\s/);
  const head = (space < 0 ? withoutSlash : withoutSlash.slice(0, space)).split("@")[0].toLowerCase();
  const argument = space < 0 ? "" : withoutSlash.slice(space + 1).trim();
  return { name: head, argument };
}

// src/features/telegram-remote.ts
var DATA_DIR_NAME2 = "personal-hub";
var TELEGRAM_DATA_DIR = "telegram-remote";
var PLACEHOLDER = "\u23F3 \u0110ang x\u1EED l\xFD\u2026";
var SESSION_PAGE_SIZE = 8;
var TOKEN_CREDENTIAL_REF = "DSH_TELEGRAM_BOT_TOKEN";
var HELP_TEXT = [
  "\u0110i\u1EC1u khi\u1EC3n DeepSeek Harness t\u1EEB xa.",
  "",
  "G\u1EEDi tin nh\u1EAFn v\u0103n b\u1EA3n \u0111\u1EC3 chuy\u1EC3n th\xE0nh prompt cho phi\xEAn DSH \u0111ang g\u1EAFn v\u1EDBi chat n\xE0y.",
  "M\u1ED7i l\u01B0\u1EE3t tr\u1EA3 l\u1EDDi \u0111\u01B0\u1EE3c \u0111\u1EA9y v\u1EC1 chat th\xE0nh nhi\u1EC1u tin: \u{1F4AC} ph\u1EA3n h\u1ED3i trung gian, \u{1F527} thay \u0111\u1ED5i ch\xEDnh, \u2705 ph\u1EA3n h\u1ED3i cu\u1ED1i.",
  "",
  "/new [th\u01B0-m\u1EE5c] \u2013 t\u1EA1o phi\xEAn m\u1EDBi (m\u1EB7c \u0111\u1ECBnh d\xF9ng workspace ho\u1EB7c th\u01B0 m\u1EE5c \u0111ang ch\u1ECDn)",
  "/sessions [trang] \u2013 li\u1EC7t k\xEA phi\xEAn g\u1EA7n \u0111\xE2y, ch\u1EA1m \u0111\u1EC3 g\u1EAFn ho\u1EB7c l\u01B0u tr\u1EEF",
  "/session <s\u1ED1|sessionId> \u2013 g\u1EAFn chat n\xE0y v\xE0o m\u1ED9t phi\xEAn c\xF3 s\u1EB5n",
  "/archived [trang] \u2013 phi\xEAn \u0111\xE3 l\u01B0u tr\u1EEF, ch\u1EA1m \u0111\u1EC3 kh\xF4i ph\u1EE5c",
  "/archive [s\u1ED1|sessionId] \u2013 l\u01B0u tr\u1EEF phi\xEAn (m\u1EB7c \u0111\u1ECBnh phi\xEAn \u0111ang g\u1EAFn)",
  "/restore <s\u1ED1|sessionId> \u2013 kh\xF4i ph\u1EE5c phi\xEAn \u0111\xE3 l\u01B0u tr\u1EEF",
  "/workspaces \u2013 li\u1EC7t k\xEA workspace (c\xF3 n\xFAt b\u1EA5m \u0111\u1EC3 ch\u1ECDn)",
  "/workspace <s\u1ED1|id|\u0111\u01B0\u1EDDng-d\u1EABn> \u2013 ch\u1ECDn workspace cho phi\xEAn m\u1EDBi",
  "/models \u2013 li\u1EC7t k\xEA provider v\xE0 model (c\xF3 n\xFAt b\u1EA5m \u0111\u1EC3 ch\u1ECDn)",
  "/model <s\u1ED1|provider/model[@effort]> \u2013 \u0111\u1ED5i model cho phi\xEAn n\xE0y",
  "/status \u2013 phi\xEAn \u0111ang g\u1EAFn, workspace, model, tr\u1EA1ng th\xE1i ch\u1EA1y",
  "/cancel \u2013 d\u1EEBng l\u01B0\u1EE3t \u0111ang ch\u1EA1y",
  "/unbind \u2013 b\u1ECF g\u1EAFn phi\xEAn, tin nh\u1EAFn sau s\u1EBD t\u1EA1o phi\xEAn m\u1EDBi",
  "/use <sessionId> \u2013 g\u1EAFn chat n\xE0y v\xE0o m\u1ED9t phi\xEAn c\xF3 s\u1EB5n",
  "/whoami \u2013 id chat c\u1EE7a b\u1EA1n",
  "/help \u2013 danh s\xE1ch l\u1EC7nh"
].join("\n");
function mountTelegramRemote(ctx, config, deps) {
  const logger = deps.logger;
  const dataDir = deps.dataDir ?? join10(pluginDataDir(DATA_DIR_NAME2), TELEGRAM_DATA_DIR);
  const stateFile = join10(dataDir, "state.json");
  const statusFile = join10(dataDir, "status.json");
  const store = new JsonStateStore(stateFile, {
    version: 1,
    offset: 0,
    allowedChatIds: [],
    bindings: {},
    prefs: {},
    lists: {}
  });
  const controller = new AbortController();
  const chatQueues = /* @__PURE__ */ new Map();
  const activeTurns = /* @__PURE__ */ new Map();
  const turnSinks = /* @__PURE__ */ new Map();
  let observeSessionEvents = typeof ctx.on === "function";
  const fetchImpl = deps.fetchImpl;
  const sessionController = requiredService(ctx, "sessionController");
  const clientTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const staticAllowed = (Array.isArray(config.allowedChatIds) ? config.allowedChatIds : []).map((id) => String(id).trim()).filter((id) => id.length > 0);
  let stopped = false;
  let identity;
  let identityToken = "";
  let currentState = "starting";
  let lastStatusText = "";
  let published = {};
  let lastPollAt = 0;
  logger.info("telegram-remote: mounted, data directory %s", dataDir);
  let detachSessionEvents;
  if (observeSessionEvents) {
    try {
      const register = ctx.on;
      detachSessionEvents = register("session/event", (session, event) => {
        const sessionId = session?.id;
        if (typeof sessionId !== "string" || !event || typeof event.seq !== "number") return;
        const sinks = turnSinks.get(sessionId);
        if (!sinks || sinks.size === 0) return;
        for (const sink of [...sinks]) enqueueSinkEvent(sink, event);
      });
    } catch (error) {
      observeSessionEvents = false;
      logger.warn("telegram-remote: cannot observe session events, falling back to polling: %s", errorMessage3(error));
    }
  }
  async function publishStatus(patch) {
    const patchedState = patch?.state;
    if (typeof patchedState === "string") currentState = patchedState;
    const next = {
      ...published,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      state: currentState,
      tokenSource: published.tokenSource ?? "none",
      lastPollAt: lastPollAt > 0 ? new Date(lastPollAt).toISOString() : published.lastPollAt ?? null,
      lastError: published.lastError ?? null,
      bot: identity ? { id: identity.id, username: identity.username } : published.bot ?? null,
      allowedChatIds: staticAllowed.length > 0 ? staticAllowed : store.state.allowedChatIds ?? [],
      bindings: store.state.bindings ?? {},
      ...patch
    };
    const comparable = JSON.stringify({ ...next, updatedAt: "" });
    if (comparable === lastStatusText) return;
    lastStatusText = comparable;
    published = next;
    try {
      await writeJsonFile(statusFile, next);
    } catch (error) {
      logger.warn("telegram-remote: cannot write status file: %s", errorMessage3(error));
    }
  }
  function sleep2(ms) {
    return new Promise((resolve9) => {
      const timer = setTimeout(done, ms);
      function done() {
        clearTimeout(timer);
        controller.signal.removeEventListener("abort", done);
        resolve9();
      }
      controller.signal.addEventListener("abort", done, { once: true });
    });
  }
  async function resolveToken2() {
    const fromConfig = typeof config.token === "string" ? config.token.trim() : "";
    if (fromConfig.length > 0) return { token: fromConfig, source: "config" };
    const credentials = ctx.get("credentials");
    if (credentials) {
      try {
        const hit = await credentials.resolve(TOKEN_CREDENTIAL_REF);
        if (typeof hit?.value === "string" && hit.value.trim().length > 0) {
          return { token: hit.value.trim(), source: `credential:${TOKEN_CREDENTIAL_REF}` };
        }
      } catch (error) {
        logger.warn("telegram-remote: cannot read credential: %s", errorMessage3(error));
      }
    }
    const envName = typeof config.tokenEnv === "string" ? config.tokenEnv.trim() : "";
    const fromEnv = envName.length > 0 ? (process.env[envName] ?? "").trim() : "";
    if (fromEnv.length > 0) return { token: fromEnv, source: `env:${envName}` };
    const tokenFile = config.tokenFile ? expandHome(String(config.tokenFile)) : join10(dataDir, "token");
    try {
      const raw = (await readFile6(tokenFile, "utf8")).trim();
      if (raw.length > 0) return { token: raw, source: `file:${tokenFile}` };
    } catch (error) {
      if (error?.code !== "ENOENT") logger.warn("telegram-remote: cannot read token file: %s", errorMessage3(error));
    }
    return { token: "", source: "none", tokenFile };
  }
  function resolveCwd() {
    if (typeof config.cwd === "string" && config.cwd.trim().length > 0) return expandHome(config.cwd.trim());
    const workingDirectory = ctx.get("workingDirectory");
    const defaultDirectory = workingDirectory?.defaultDirectory;
    if (defaultDirectory) return defaultDirectory;
    return process.cwd();
  }
  function isAllowed(chatId) {
    if (staticAllowed.length > 0) return staticAllowed.includes(chatId);
    return (store.state.allowedChatIds ?? []).includes(chatId);
  }
  function canPair() {
    return staticAllowed.length === 0 && (store.state.allowedChatIds ?? []).length === 0;
  }
  async function reply(api, chatId, text3, options = {}) {
    const { keyboard, ...rest } = options;
    const chunks = chunkText(text3);
    for (let index = 0; index < chunks.length; index += 1) {
      const isLast = index === chunks.length - 1;
      await api.sendMessage(chatId, chunks[index], isLast && keyboard ? { ...rest, keyboard } : rest);
    }
  }
  function cachedList(chatId, kind) {
    return store.state.lists?.[chatId]?.[kind] ?? [];
  }
  async function saveListing(chatId, kind, items) {
    await store.update((state) => {
      const lists = state.lists ?? {};
      state.lists = { ...lists, [chatId]: { ...lists[chatId] ?? {}, [kind]: items } };
    });
  }
  function shorten2(value, max) {
    const text3 = String(value ?? "");
    return text3.length <= max ? text3 : `${text3.slice(0, max - 1)}\u2026`;
  }
  function workspaceKeyboard(chatId, workspaces) {
    const chosen = preferencesOf(chatId).workspaceId;
    return {
      inline_keyboard: workspaces.map((workspace, index) => [{
        text: `${workspace.id === chosen ? "\u2705 " : ""}${index + 1}. ${shorten2(workspace.title, 44)}`,
        callback_data: `w:${index}`
      }])
    };
  }
  function modelKeyboard(chatId, models) {
    const current = preferencesOf(chatId).model;
    const rows = [];
    let row = [];
    models.forEach((entry, index) => {
      const chosen = current?.provider === entry.provider && current?.model === entry.model;
      row.push({
        text: `${chosen ? "\u2705 " : ""}${shorten2(`${entry.provider} \xB7 ${entry.model}`, 46)}`,
        callback_data: `m:${index}`
      });
      if (row.length === 2) {
        rows.push(row);
        row = [];
      }
    });
    if (row.length > 0) rows.push(row);
    return { inline_keyboard: rows };
  }
  async function editQuietly(api, chatId, messageId, text3, options = {}) {
    try {
      await api.editMessageText(chatId, messageId, text3, options);
    } catch (error) {
      if (error instanceof TelegramError) {
        if (error.status === 400 && /not modified/i.test(error.description)) return;
        if (error.status === 429) {
          await sleep2(Math.min(5e3, (error.retryAfter ?? 1) * 1e3));
          return;
        }
      }
      logger.warn("telegram-remote: edit failed: %s", errorMessage3(error));
    }
  }
  async function forgetBinding(chatId) {
    await store.update((state) => {
      if (state.bindings) delete state.bindings[chatId];
    });
  }
  function listWorkspaces() {
    const registry = ctx.get("workspaceRegistry");
    if (!registry || typeof registry.list !== "function") return [];
    try {
      return registry.list().map((workspace) => ({
        id: workspace.id,
        title: workspace.title ?? workspaceDirectory(registry, workspace),
        path: workspaceDirectory(registry, workspace)
      }));
    } catch (error) {
      logger.warn("telegram-remote: cannot list workspaces: %s", errorMessage3(error));
      return [];
    }
  }
  function workspaceDirectory(registry, workspace) {
    const environmentId = workspace.defaultEnvironmentId;
    if (typeof environmentId === "string" && environmentId.length > 0) {
      try {
        const directory = registry.environments?.mainDirectory(environmentId);
        if (typeof directory === "string" && directory.length > 0) return directory;
      } catch (error) {
        logger.warn("telegram-remote: cannot read workspace environment %s: %s", environmentId, errorMessage3(error));
      }
    }
    return typeof workspace.path === "string" ? workspace.path : "";
  }
  function archiveRegistry() {
    const registry = ctx.get("workspaceRegistry");
    if (!registry) return void 0;
    if (typeof registry.archiveSession !== "function" || typeof registry.unarchiveSession !== "function") return void 0;
    return registry;
  }
  function canArchiveSessions() {
    return archiveRegistry() !== void 0;
  }
  function archivedSessionIds() {
    const registry = ctx.get("workspaceRegistry");
    const ids = registry?.archivedSessionIds;
    return new Set(Array.isArray(ids) ? ids.map((id) => String(id)) : []);
  }
  function shortSessionId(value) {
    const id = String(value ?? "");
    return id.length <= 12 ? id : `#${id.slice(-8)}`;
  }
  function fallbackSessionTitle(cwd, sessionId) {
    if (typeof cwd === "string" && cwd.length > 0) {
      const base = cwd.split(/[\\/]+/).filter((part) => part.length > 0).at(-1);
      if (base) return `Phi\xEAn \u1EDF ${base}`;
    }
    return `Phi\xEAn ${shortSessionId(sessionId)}`;
  }
  function sessionItemOf(summary) {
    const sessionId = String(summary.sessionId);
    const projected = summary.projections?.values?.title;
    const title = typeof projected === "string" ? projected.replace(/\s+/g, " ").trim() : "";
    const cwd = typeof summary.cwd === "string" ? summary.cwd : "";
    return {
      sessionId,
      title: title || fallbackSessionTitle(cwd, sessionId),
      cwd,
      updatedAt: Number.isFinite(summary.updatedAt) ? summary.updatedAt : 0,
      running: summary.running === true,
      blank: summary.blank === true
    };
  }
  async function loadSessionIndex() {
    if (typeof sessionController.list !== "function") {
      throw new Error("B\u1EA3n DSH n\xE0y kh\xF4ng h\u1ED7 tr\u1EE3 li\u1EC7t k\xEA phi\xEAn.");
    }
    let value;
    try {
      value = await sessionController.list({}, controller.signal);
    } catch (error) {
      throw new Error(`Kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c danh s\xE1ch phi\xEAn: ${errorMessage3(error)}`);
    }
    const rows = Array.isArray(value?.items) ? value.items : [];
    return rows.filter((summary) => summary && String(summary.sessionId ?? "").length > 0 && summary.origin !== "subagent").map((summary) => sessionItemOf(summary));
  }
  function formatSessionWhen(ms) {
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return "";
    try {
      return new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: clientTimeZone
      }).format(new Date(ms));
    } catch {
      return new Date(ms).toISOString().slice(0, 16).replace("T", " ");
    }
  }
  function sessionPage(items, wanted) {
    const total = Math.max(1, Math.ceil(items.length / SESSION_PAGE_SIZE));
    const current = Math.min(Math.max(1, Number(wanted) || 1), total);
    const offset = (current - 1) * SESSION_PAGE_SIZE;
    return { current, total, offset, entries: items.slice(offset, offset + SESSION_PAGE_SIZE) };
  }
  async function sendOrEdit(api, chatId, text3, keyboard, editMessageId) {
    if (editMessageId !== void 0) {
      await editQuietly(api, chatId, editMessageId, text3, { keyboard: keyboard ?? { inline_keyboard: [] } });
      return;
    }
    await reply(api, chatId, text3, keyboard ? { keyboard } : {});
  }
  function sessionRowKeyboard(chatId, entries, offset) {
    const bound = store.state.bindings?.[chatId]?.sessionId;
    const archive = canArchiveSessions();
    return entries.map((item, index) => {
      const globalIndex = offset + index;
      const marks = `${item.sessionId === bound ? "\u2705 " : ""}${item.running ? "\u25B6\uFE0F " : ""}`;
      const row = [{
        text: `${marks}${globalIndex + 1}. ${shorten2(item.title, 32)}`,
        callback_data: `s:${globalIndex}`
      }];
      if (archive) row.push({ text: "\u{1F4E6}", callback_data: `x:${globalIndex}` });
      return row;
    });
  }
  async function showSessionList(api, chatId, wantedPage = 1, options = {}) {
    const all = Array.isArray(options.items) ? options.items : cachedList(chatId, "sessions");
    if (all.length === 0) {
      await sendOrEdit(
        api,
        chatId,
        "Ch\u01B0a c\xF3 phi\xEAn DSH n\xE0o. G\u1EEDi m\u1ED9t tin nh\u1EAFn ho\u1EB7c /new \u0111\u1EC3 t\u1EA1o phi\xEAn m\u1EDBi.",
        void 0,
        options.editMessageId
      );
      return;
    }
    const page = sessionPage(all, wantedPage);
    const bound = store.state.bindings?.[chatId]?.sessionId;
    const lines = [`\u{1F5C2} Phi\xEAn DSH (trang ${page.current}/${page.total}, ${all.length} phi\xEAn):`, ""];
    page.entries.forEach((item, index) => {
      const globalIndex = page.offset + index;
      const marks = [];
      if (item.sessionId === bound) marks.push("\u2705 \u0111ang g\u1EAFn");
      if (item.running) marks.push("\u25B6\uFE0F \u0111ang ch\u1EA1y");
      if (item.blank) marks.push("tr\u1ED1ng");
      const suffix = marks.length > 0 ? ` \xB7 ${marks.join(" \xB7 ")}` : "";
      lines.push(`${globalIndex + 1}. ${shorten2(item.title, 64)}${suffix}`);
      const when = formatSessionWhen(item.updatedAt);
      lines.push(`   ${shortSessionId(item.sessionId)}${when ? ` \xB7 ${when}` : ""}`);
    });
    lines.push("", "Ch\u1EA1m s\u1ED1 \u0111\u1EC3 g\u1EAFn phi\xEAn n\xE0y; \u{1F4E6} \u0111\u1EC3 l\u01B0u tr\u1EEF.");
    if (!canArchiveSessions()) lines.push("B\u1EA3n DSH n\xE0y kh\xF4ng h\u1ED7 tr\u1EE3 l\u01B0u tr\u1EEF phi\xEAn.");
    const rows = sessionRowKeyboard(chatId, page.entries, page.offset);
    const navigation = [];
    if (page.current > 1) navigation.push({ text: "\u25C0\uFE0F Trang tr\u01B0\u1EDBc", callback_data: `p:${page.current - 1}` });
    if (page.current < page.total) navigation.push({ text: "Trang sau \u25B6\uFE0F", callback_data: `p:${page.current + 1}` });
    if (navigation.length > 0) rows.push(navigation);
    await sendOrEdit(api, chatId, lines.join("\n"), { inline_keyboard: rows }, options.editMessageId);
  }
  async function showArchivedList(api, chatId, wantedPage = 1, options = {}) {
    const all = Array.isArray(options.items) ? options.items : cachedList(chatId, "archived");
    if (all.length === 0) {
      await sendOrEdit(api, chatId, "\u{1F4E6} Kh\xF4ng c\xF3 phi\xEAn n\xE0o \u0111\xE3 l\u01B0u tr\u1EEF.", void 0, options.editMessageId);
      return;
    }
    const page = sessionPage(all, wantedPage);
    const lines = [`\u{1F4E6} Phi\xEAn \u0111\xE3 l\u01B0u tr\u1EEF (trang ${page.current}/${page.total}, ${all.length} phi\xEAn):`, ""];
    const rows = [];
    page.entries.forEach((item, index) => {
      const globalIndex = page.offset + index;
      lines.push(`${globalIndex + 1}. ${shorten2(item.title, 64)}`);
      const when = formatSessionWhen(item.updatedAt);
      lines.push(`   ${shortSessionId(item.sessionId)}${when ? ` \xB7 ${when}` : ""}`);
      rows.push([{
        text: `\u267B\uFE0F ${globalIndex + 1}. ${shorten2(item.title, 32)}`,
        callback_data: `u:${globalIndex}`
      }]);
    });
    lines.push("", "Ch\u1EA1m m\u1ED9t phi\xEAn \u0111\u1EC3 kh\xF4i ph\u1EE5c.");
    if (!canArchiveSessions()) lines.push("B\u1EA3n DSH n\xE0y kh\xF4ng h\u1ED7 tr\u1EE3 kh\xF4i ph\u1EE5c phi\xEAn.");
    const navigation = [];
    if (page.current > 1) navigation.push({ text: "\u25C0\uFE0F Trang tr\u01B0\u1EDBc", callback_data: `P:${page.current - 1}` });
    if (page.current < page.total) navigation.push({ text: "Trang sau \u25B6\uFE0F", callback_data: `P:${page.current + 1}` });
    if (navigation.length > 0) rows.push(navigation);
    await sendOrEdit(api, chatId, lines.join("\n"), { inline_keyboard: rows }, options.editMessageId);
  }
  async function bindSession(chatId, target) {
    if (archivedSessionIds().has(target.sessionId)) {
      throw new Error("Phi\xEAn n\xE0y \u0111ang \u0111\u01B0\u1EE3c l\u01B0u tr\u1EEF. G\u1EEDi /archived r\u1ED3i ch\u1EA1m \u0111\u1EC3 kh\xF4i ph\u1EE5c tr\u01B0\u1EDBc.");
    }
    await readSessionState(target.sessionId);
    await store.update((state) => {
      state.bindings = {
        ...state.bindings ?? {},
        [chatId]: {
          sessionId: target.sessionId,
          ...target.cwd ? { cwd: target.cwd } : {},
          createdAt: Date.now()
        }
      };
    });
  }
  function resolveSessionArgument(chatId, argument, kind) {
    const value = String(argument ?? "").trim();
    if (value.length === 0) return void 0;
    if (/^\d+$/.test(value)) return cachedList(chatId, kind)[Number(value) - 1];
    const normalized = value.replace(/^#/, "");
    const bySuffix = cachedList(chatId, kind).find((item) => item.sessionId.endsWith(normalized));
    return bySuffix ?? { sessionId: value.split(/\s+/)[0], title: "", cwd: "" };
  }
  async function archiveSessionById(sessionId) {
    const registry = archiveRegistry();
    if (!registry) throw new Error("B\u1EA3n DSH n\xE0y kh\xF4ng h\u1ED7 tr\u1EE3 l\u01B0u tr\u1EEF phi\xEAn.");
    try {
      await registry.archiveSession(sessionId);
    } catch (error) {
      if (error?.name === "WorkspaceActiveSessionError" || /session is active/i.test(errorMessage3(error))) {
        throw new Error("Phi\xEAn \u0111ang ch\u1EA1y. G\u1EEDi /cancel r\u1ED3i th\u1EED l\u1EA1i, ho\u1EB7c \u0111\u1EE3i l\u01B0\u1EE3t hi\u1EC7n t\u1EA1i xong.");
      }
      if (error?.name === "WorkspaceUnknownSessionError") {
        throw new Error("Kh\xF4ng t\xECm th\u1EA5y phi\xEAn n\xE0y trong DSH (c\xF3 th\u1EC3 phi\xEAn \u0111\xE3 b\u1ECB x\xF3a).");
      }
      throw error;
    }
  }
  async function unarchiveSessionById(sessionId) {
    const registry = archiveRegistry();
    if (!registry) throw new Error("B\u1EA3n DSH n\xE0y kh\xF4ng h\u1ED7 tr\u1EE3 kh\xF4i ph\u1EE5c phi\xEAn.");
    await registry.unarchiveSession(sessionId);
  }
  async function dropFromListing(chatId, kind, sessionId) {
    await store.update((state) => {
      const current = state.lists?.[chatId]?.[kind];
      if (!Array.isArray(current)) return;
      const remaining = current.filter((item) => {
        const entry = item;
        return entry?.sessionId !== sessionId;
      });
      if (remaining.length === current.length) return;
      const lists = state.lists ?? {};
      state.lists = {
        ...lists,
        [chatId]: { ...lists[chatId] ?? {}, [kind]: remaining }
      };
    });
  }
  function preferencesOf(chatId) {
    return store.state.prefs?.[chatId] ?? {};
  }
  async function savePreferences(chatId, patch) {
    await store.update((state) => {
      const prefs = state.prefs ?? {};
      state.prefs = { ...prefs, [chatId]: { ...prefs[chatId] ?? {}, ...patch } };
    });
  }
  async function applyModel(sessionId, selection) {
    const applied = await sessionController.selectModel({
      sessionId,
      provider: selection.provider,
      model: selection.model,
      ...selection.reasoningEffort ? { reasoningEffort: selection.reasoningEffort } : {}
    }, controller.signal);
    return applied?.selected ?? selection;
  }
  async function createSession(chatId, { cwd, workspaceId } = {}) {
    const prefs = preferencesOf(chatId);
    const wantedWorkspace = workspaceId ?? (cwd ? void 0 : prefs.workspaceId);
    let request;
    if (cwd) request = { cwd };
    else if (wantedWorkspace) request = { workspaceId: wantedWorkspace };
    else request = { cwd: resolveCwd() };
    let note;
    let created;
    try {
      created = await sessionController.create(request);
    } catch (error) {
      if (request.workspaceId === void 0) throw error;
      note = `\u26A0 Kh\xF4ng m\u1EDF \u0111\u01B0\u1EE3c workspace ${request.workspaceId} (${errorMessage3(error)}); \u0111\xE3 d\xF9ng th\u01B0 m\u1EE5c m\u1EB7c \u0111\u1ECBnh.`;
      request = { cwd: resolveCwd() };
      created = await sessionController.create(request);
    }
    const model = prefs.model;
    if (model) {
      try {
        await applyModel(created.sessionId, model);
      } catch (error) {
        note = `${note ? `${note}
` : ""}\u26A0 Kh\xF4ng \u0111\u1EB7t \u0111\u01B0\u1EE3c model ${model.provider}/${model.model}: ${errorMessage3(error)}`;
      }
    }
    const binding = {
      sessionId: created.sessionId,
      ...request.cwd ? { cwd: request.cwd } : {},
      ...request.workspaceId ? { workspaceId: request.workspaceId } : {},
      ...model ? { model } : {},
      createdAt: Date.now()
    };
    await store.update((state) => {
      state.bindings = { ...state.bindings ?? {}, [chatId]: binding };
    });
    return { binding, note };
  }
  function readSessionState(sessionId) {
    return sessionController.state({ sessionId }, controller.signal);
  }
  function flattenModels(catalog) {
    const groups = Array.isArray(catalog?.groups) ? catalog.groups : [];
    return groups.flatMap((group) => (group.models ?? []).map((model) => ({
      provider: group.id,
      providerName: group.name ?? group.id,
      model: model.id,
      modelName: model.name ?? model.id
    })));
  }
  function modelLabel(selection) {
    if (!selection?.provider || !selection?.model) return "m\u1EB7c \u0111\u1ECBnh c\u1EE7a DSH";
    const effort = selection.reasoningEffort ? `@${selection.reasoningEffort}` : "";
    return `${selection.provider}/${selection.model}${effort}`;
  }
  async function loadModelCatalog() {
    try {
      return await readHostModelCatalog(ctx, sessionController);
    } catch (error) {
      logger.warn("telegram-remote: cannot read model catalog: %s", errorMessage3(error));
      return { groups: [], failures: [] };
    }
  }
  function resolveWorkspaceArgument(chatId, argument) {
    const all = listWorkspaces();
    const value = argument.trim();
    if (/^\d+$/.test(value)) {
      const cached = cachedList(chatId, "workspaces");
      const pool = cached.length > 0 ? cached : all;
      return pool[Number(value) - 1];
    }
    const lowered = value.toLowerCase();
    const expanded = expandHome(value).toLowerCase();
    return all.find((workspace) => workspace.id === value) ?? all.find((workspace) => workspace.path.toLowerCase() === expanded) ?? all.find((workspace) => workspace.path.toLowerCase().endsWith(lowered)) ?? { id: value, title: value, path: value };
  }
  function resolveModelArgument(chatId, argument, catalog) {
    const value = argument.trim();
    const flat = flattenModels(catalog);
    if (/^\d+$/.test(value)) {
      const cached = cachedList(chatId, "models");
      const pool = cached.length > 0 ? cached : flat;
      return pool[Number(value) - 1];
    }
    const at = value.indexOf("@");
    const head = at < 0 ? value : value.slice(0, at);
    const reasoningEffort = at < 0 ? void 0 : value.slice(at + 1);
    const slash = head.indexOf("/");
    if (slash > 0) {
      return {
        provider: head.slice(0, slash),
        model: head.slice(slash + 1),
        ...reasoningEffort ? { reasoningEffort } : {}
      };
    }
    const matches = flat.filter((entry) => entry.model === head);
    if (matches.length !== 1) return void 0;
    return {
      provider: matches[0].provider,
      model: matches[0].model,
      ...reasoningEffort ? { reasoningEffort } : {}
    };
  }
  function beginTurn(sessionId, startSeq, reporter) {
    const sink = { startSeq, reporter, chain: Promise.resolve(), seen: /* @__PURE__ */ new Set(), closed: false };
    if (observeSessionEvents) {
      const sinks = turnSinks.get(sessionId) ?? /* @__PURE__ */ new Set();
      sinks.add(sink);
      turnSinks.set(sessionId, sinks);
    }
    return sink;
  }
  async function endTurn(sessionId, sink) {
    sink.closed = true;
    const sinks = turnSinks.get(sessionId);
    if (sinks) {
      sinks.delete(sink);
      if (sinks.size === 0) turnSinks.delete(sessionId);
    }
    await sink.chain;
  }
  function enqueueSinkEvent(sink, event) {
    const seq = event.seq;
    if (sink.closed || seq <= sink.startSeq || sink.seen.has(seq)) return;
    sink.seen.add(seq);
    sink.chain = sink.chain.then(async () => {
      await sink.reporter.handle(event);
      await sink.reporter.tick();
    }).catch((error) => logger.warn("telegram-remote: cannot report session event: %s", errorMessage3(error)));
  }
  async function runPrompt(api, chatId, text3) {
    let binding = store.state.bindings?.[chatId];
    if (!binding?.sessionId) {
      const created = await createSession(chatId, {});
      binding = created.binding;
      if (created.note) await reply(api, chatId, created.note);
    }
    const sessionId = binding.sessionId;
    const deadline = Date.now() + config.requestTimeoutMs;
    let before;
    try {
      before = await readSessionState(sessionId);
    } catch (error) {
      await forgetBinding(chatId);
      throw new Error(`Kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c phi\xEAn ${sessionId}: ${errorMessage3(error)}`);
    }
    const placeholder = await api.sendMessage(chatId, PLACEHOLDER);
    activeTurns.set(chatId, sessionId);
    const reporter = createTurnReporter({
      send: (text4) => reply(api, chatId, text4),
      updateStatus: (statusText) => editQuietly(api, chatId, placeholder.message_id, statusText),
      resolveChanges: (seq) => {
        const changes = ctx.get("workspaceChanges");
        return typeof changes?.summary === "function" ? changes.summary(sessionId, seq) : void 0;
      },
      config,
      placeholder: PLACEHOLDER,
      cwd: binding.cwd ?? "",
      onError: (error) => logger.warn("telegram-remote: cannot push turn message: %s", errorMessage3(error))
    });
    const sink = beginTurn(sessionId, before.cursor, reporter);
    try {
      try {
        await api.sendChatAction(chatId, "typing").catch(() => {
        });
        await sessionController.prompt({
          requestId: randomUUID2(),
          sessionId,
          mode: "queue",
          content: [{ type: "text", text: text3 }],
          clientTimeZone
        }, controller.signal);
        const outcome = await pump(sessionId, before.cursor, deadline, reporter, sink);
        await endTurn(sessionId, sink);
        await finishTurn(api, chatId, placeholder.message_id, outcome);
      } catch (error) {
        await endTurn(sessionId, sink);
        await retirePlaceholder(api, chatId, placeholder.message_id);
        throw error;
      }
    } finally {
      activeTurns.delete(chatId);
    }
  }
  async function pump(sessionId, startSeq, deadline, reporter, sink) {
    let afterSeq = startSeq;
    while (!controller.signal.aborted) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) return { reporter, pendingInput: [], timedOut: true };
      const wait = await sessionController.wait({
        sessionId,
        timeoutMs: Math.min(15e3, Math.max(1e3, remaining)),
        afterSeq,
        maxMessages: 50
      }, controller.signal);
      if (observeSessionEvents) {
        await sink.chain;
        for (const record4 of [...wait.output?.records ?? []].reverse()) {
          if (record4?.event) enqueueSinkEvent(sink, record4.event);
        }
        await sink.chain;
      } else {
        const events = await readEventsSince(sessionId, afterSeq, wait.state?.cursor);
        if (events === void 0) {
          const records = [...wait.output?.records ?? []].reverse();
          for (const record4 of records) {
            const event = record4?.event;
            if (!event || typeof event.seq !== "number" || event.seq <= afterSeq) continue;
            afterSeq = event.seq;
            await reporter.handle(event);
          }
        } else {
          for (const record4 of events) {
            const event = record4?.event;
            if (!event || typeof event.seq !== "number" || event.seq <= afterSeq) continue;
            afterSeq = event.seq;
            await reporter.handle(event);
          }
        }
      }
      await reporter.tick();
      if (typeof wait.state?.cursor === "number") afterSeq = wait.state.cursor;
      const pendingInput = wait.state?.pendingInput ?? [];
      if (wait.reason === "idle") return { reporter, pendingInput, timedOut: false };
      if (wait.reason === "input-required") return { reporter, pendingInput, timedOut: false };
    }
    return { reporter, pendingInput: [], timedOut: true };
  }
  async function readEventsSince(sessionId, afterSeq, throughSeq) {
    if (typeof sessionController.events !== "function") return void 0;
    try {
      const pages = [];
      let beforeSeq;
      let cut = typeof throughSeq === "number" ? throughSeq : void 0;
      for (let page = 0; page < 4; page += 1) {
        const result = await sessionController.events({
          address: { kind: "session", sessionId },
          maxMessages: 100,
          ...cut === void 0 ? {} : { throughSeq: cut },
          ...beforeSeq === void 0 ? {} : { beforeSeq }
        }, controller.signal);
        const records = Array.isArray(result?.records) ? result.records : [];
        if (records.length === 0) break;
        pages.unshift(records);
        const oldest = records[0]?.event?.seq;
        if (typeof oldest !== "number" || oldest <= afterSeq + 1 || result?.hasMore !== true) break;
        beforeSeq = oldest;
        cut = void 0;
      }
      const seen = /* @__PURE__ */ new Set();
      return pages.flat().filter(isSequencedRecord).sort((left, right) => left.event.seq - right.event.seq).filter((record4) => {
        if (record4.event.seq <= afterSeq || seen.has(record4.event.seq)) return false;
        seen.add(record4.event.seq);
        return true;
      });
    } catch (error) {
      logger.warn("telegram-remote: cannot read session events: %s", errorMessage3(error));
      return void 0;
    }
  }
  async function finishTurn(api, chatId, placeholderId, outcome) {
    const notes = [];
    if (outcome.timedOut) notes.push("\u23F1 H\u1EBFt th\u1EDDi gian ch\u1EDD. L\u01B0\u1EE3t ch\u1EA1y c\xF3 th\u1EC3 v\u1EABn ti\u1EBFp t\u1EE5c trong DSH \u2013 g\u1EEDi /status \u0111\u1EC3 ki\u1EC3m tra.");
    if (outcome.pendingInput.length > 0) {
      notes.push("\u23F8 DSH \u0111ang ch\u1EDD b\u1EA1n ph\xEA duy\u1EC7t ho\u1EB7c tr\u1EA3 l\u1EDDi c\xE2u h\u1ECFi trong \u1EE9ng d\u1EE5ng.");
    }
    const finalText = await outcome.reporter.finish();
    const body = [
      finalText.length > 0 ? `${FINAL_LABEL} ${finalText}` : "",
      ...notes
    ].filter((part) => part.length > 0).join("\n\n") || "\u2705 Xong, nh\u01B0ng l\u01B0\u1EE3t n\xE0y kh\xF4ng sinh ra n\u1ED9i dung v\u0103n b\u1EA3n.";
    await retirePlaceholder(api, chatId, placeholderId);
    await reply(api, chatId, body);
  }
  async function retirePlaceholder(api, chatId, messageId) {
    try {
      await api.deleteMessage(chatId, messageId);
    } catch (error) {
      logger.warn("telegram-remote: cannot delete placeholder: %s", errorMessage3(error));
      await editQuietly(api, chatId, messageId, "\u2705 Xong");
    }
  }
  async function handleCommand(api, chatId, text3) {
    const { name: name2, argument } = parseCommand(text3);
    switch (name2) {
      case "start": {
        if (canPair()) {
          await store.update((state) => {
            state.allowedChatIds = [chatId];
            state.pairedAt = Date.now();
          });
          await reply(api, chatId, `\u2705 \u0110\xE3 gh\xE9p n\u1ED1i chat n\xE0y v\u1EDBi DSH.

${HELP_TEXT}`);
          return;
        }
        if (!isAllowed(chatId)) {
          await reply(api, chatId, `\u26D4 Chat ${chatId} kh\xF4ng n\u1EB1m trong danh s\xE1ch cho ph\xE9p.`);
          return;
        }
        await reply(api, chatId, HELP_TEXT);
        return;
      }
      case "help":
        await reply(api, chatId, HELP_TEXT);
        return;
      case "whoami":
        await reply(api, chatId, [
          `Chat id: ${chatId}`,
          `Bot: @${identity?.username ?? "?"}`,
          `Phi\xEAn \u0111ang g\u1EAFn: ${store.state.bindings?.[chatId]?.sessionId ?? "ch\u01B0a c\xF3"}`
        ].join("\n"));
        return;
      case "ping":
        await reply(api, chatId, "\u{1F3D3} pong");
        return;
      case "new": {
        const created = await createSession(chatId, argument.length > 0 ? { cwd: expandHome(argument) } : {});
        const lines = [`\u{1F195} Phi\xEAn m\u1EDBi: ${created.binding.sessionId}`];
        if (created.binding.cwd) lines.push(`\u{1F4C1} ${created.binding.cwd}`);
        if (created.binding.workspaceId) lines.push(`\u{1F5C2} workspace: ${created.binding.workspaceId}`);
        if (created.binding.model) lines.push(`\u{1F916} ${modelLabel(created.binding.model)}`);
        if (created.note) lines.push(created.note);
        await reply(api, chatId, lines.join("\n"));
        return;
      }
      case "sessions": {
        let items;
        try {
          const index = await loadSessionIndex();
          const archived = archivedSessionIds();
          items = index.filter((item) => !archived.has(item.sessionId));
          await saveListing(chatId, "sessions", items);
        } catch (error) {
          await reply(api, chatId, `\u274C ${errorMessage3(error)}`);
          return;
        }
        await showSessionList(api, chatId, argument, { items });
        return;
      }
      case "session": {
        const binding = store.state.bindings?.[chatId];
        if (argument.length === 0) {
          await reply(api, chatId, binding?.sessionId ? [
            `Phi\xEAn \u0111ang g\u1EAFn: ${binding.sessionId}`,
            ...binding.cwd ? [`\u{1F4C1} ${binding.cwd}`] : [],
            "G\u1EEDi /sessions \u0111\u1EC3 ch\u1ECDn phi\xEAn kh\xE1c."
          ].join("\n") : "Ch\u01B0a g\u1EAFn phi\xEAn n\xE0o. G\u1EEDi /sessions \u0111\u1EC3 ch\u1ECDn, ho\u1EB7c g\u1EEDi tin nh\u1EAFn \u0111\u1EC3 t\u1EA1o phi\xEAn m\u1EDBi.");
          return;
        }
        const target = resolveSessionArgument(chatId, argument, "sessions");
        if (!target) {
          await reply(api, chatId, `Kh\xF4ng t\xECm th\u1EA5y phi\xEAn "${argument}". G\u1EEDi /sessions \u0111\u1EC3 xem danh s\xE1ch.`);
          return;
        }
        try {
          await bindSession(chatId, target);
        } catch (error) {
          await reply(api, chatId, `\u274C ${errorMessage3(error)}`);
          return;
        }
        await reply(api, chatId, [
          `\u{1F517} \u0110\xE3 g\u1EAFn chat n\xE0y v\u1EDBi phi\xEAn ${target.sessionId}`,
          ...target.title ? [`\u{1F4DD} ${target.title}`] : [],
          "Tin nh\u1EAFn ti\u1EBFp theo s\u1EBD v\xE0o phi\xEAn n\xE0y."
        ].join("\n"));
        return;
      }
      case "archived": {
        let items;
        try {
          const index = await loadSessionIndex();
          const archived = archivedSessionIds();
          items = index.filter((item) => archived.has(item.sessionId));
          await saveListing(chatId, "archived", items);
        } catch (error) {
          await reply(api, chatId, `\u274C ${errorMessage3(error)}`);
          return;
        }
        await showArchivedList(api, chatId, argument, { items });
        return;
      }
      case "archive": {
        let target;
        if (argument.length === 0) {
          const binding = store.state.bindings?.[chatId];
          if (!binding?.sessionId) {
            await reply(api, chatId, "C\xFA ph\xE1p: /archive <s\u1ED1|sessionId>. G\u1EEDi /sessions \u0111\u1EC3 xem danh s\xE1ch.");
            return;
          }
          target = cachedList(chatId, "sessions").find((item) => item.sessionId === binding.sessionId) ?? { sessionId: binding.sessionId, title: "", cwd: binding.cwd ?? "" };
        } else {
          target = resolveSessionArgument(chatId, argument, "sessions");
          if (!target) {
            await reply(api, chatId, `Kh\xF4ng t\xECm th\u1EA5y phi\xEAn "${argument}". G\u1EEDi /sessions \u0111\u1EC3 xem danh s\xE1ch.`);
            return;
          }
        }
        const wasBound = store.state.bindings?.[chatId]?.sessionId === target.sessionId;
        try {
          await archiveSessionById(target.sessionId);
        } catch (error) {
          await reply(api, chatId, `\u274C Kh\xF4ng l\u01B0u tr\u1EEF \u0111\u01B0\u1EE3c: ${errorMessage3(error)}`);
          return;
        }
        if (wasBound) await forgetBinding(chatId);
        await dropFromListing(chatId, "sessions", target.sessionId);
        await reply(api, chatId, [
          `\u{1F4E6} \u0110\xE3 l\u01B0u tr\u1EEF phi\xEAn ${shortSessionId(target.sessionId)}${target.title ? ` \u2014 ${target.title}` : ""}.`,
          ...wasBound ? ["Chat \u0111\xE3 \u0111\u01B0\u1EE3c b\u1ECF g\u1EAFn."] : [],
          "D\xF9ng /archived \u0111\u1EC3 kh\xF4i ph\u1EE5c."
        ].join("\n"));
        return;
      }
      case "restore": {
        if (argument.length === 0) {
          await reply(api, chatId, "C\xFA ph\xE1p: /restore <s\u1ED1|sessionId>. G\u1EEDi /archived \u0111\u1EC3 xem danh s\xE1ch.");
          return;
        }
        const target = resolveSessionArgument(chatId, argument, "archived");
        if (!target) {
          await reply(api, chatId, `Kh\xF4ng t\xECm th\u1EA5y phi\xEAn "${argument}". G\u1EEDi /archived \u0111\u1EC3 xem danh s\xE1ch.`);
          return;
        }
        try {
          await unarchiveSessionById(target.sessionId);
        } catch (error) {
          await reply(api, chatId, `\u274C Kh\xF4ng kh\xF4i ph\u1EE5c \u0111\u01B0\u1EE3c: ${errorMessage3(error)}`);
          return;
        }
        await dropFromListing(chatId, "archived", target.sessionId);
        await reply(api, chatId, [
          `\u267B\uFE0F \u0110\xE3 kh\xF4i ph\u1EE5c phi\xEAn ${shortSessionId(target.sessionId)}${target.title ? ` \u2014 ${target.title}` : ""}.`,
          "D\xF9ng /sessions \u0111\u1EC3 ch\u1ECDn l\u1EA1i."
        ].join("\n"));
        return;
      }
      case "workspaces": {
        const workspaces = listWorkspaces();
        await saveListing(chatId, "workspaces", workspaces);
        if (workspaces.length === 0) {
          await reply(api, chatId, "DSH ch\u01B0a c\xF3 workspace n\xE0o. D\xF9ng /new <th\u01B0-m\u1EE5c> \u0111\u1EC3 m\u1EDF phi\xEAn trong m\u1ED9t th\u01B0 m\u1EE5c.");
          return;
        }
        const chosen = preferencesOf(chatId).workspaceId;
        const lines = ["\u{1F5C2} Workspace c\u1EE7a DSH:"];
        workspaces.forEach((workspace, index) => {
          const mark = workspace.id === chosen ? " \u2705" : "";
          lines.push(`${index + 1}. ${workspace.title} \u2014 ${workspace.path}${mark}`);
        });
        lines.push("", "Ch\u1EA1m n\xFAt b\xEAn d\u01B0\u1EDBi \u0111\u1EC3 ch\u1ECDn, ho\u1EB7c g\xF5 /workspace <s\u1ED1|id|\u0111\u01B0\u1EDDng-d\u1EABn>.");
        await reply(api, chatId, lines.join("\n"), { keyboard: workspaceKeyboard(chatId, workspaces) });
        return;
      }
      case "workspace": {
        if (argument.length === 0) {
          const chosen = preferencesOf(chatId).workspaceId;
          await reply(api, chatId, chosen ? `Workspace \u0111ang ch\u1ECDn: ${chosen}
G\u1EEDi /workspaces \u0111\u1EC3 xem danh s\xE1ch, /new \u0111\u1EC3 m\u1EDF phi\xEAn trong workspace n\xE0y.` : "Ch\u01B0a ch\u1ECDn workspace. G\u1EEDi /workspaces \u0111\u1EC3 xem danh s\xE1ch.");
          return;
        }
        const target = resolveWorkspaceArgument(chatId, argument);
        if (!target) {
          await reply(api, chatId, `Kh\xF4ng t\xECm th\u1EA5y workspace "${argument}". G\u1EEDi /workspaces \u0111\u1EC3 xem danh s\xE1ch.`);
          return;
        }
        await savePreferences(chatId, { workspaceId: target.id });
        await reply(api, chatId, [
          `\u{1F5C2} \u0110\xE3 ch\u1ECDn workspace: ${target.title} \u2014 ${target.path}`,
          `Id: ${target.id}`,
          "Phi\xEAn hi\u1EC7n t\u1EA1i kh\xF4ng \u0111\u1ED5i; g\u1EEDi /new \u0111\u1EC3 m\u1EDF phi\xEAn trong workspace n\xE0y."
        ].join("\n"));
        return;
      }
      case "models": {
        const catalog = await loadModelCatalog();
        const flat = flattenModels(catalog);
        await saveListing(chatId, "models", flat);
        if (flat.length === 0) {
          await reply(api, chatId, "Kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c model n\xE0o \u0111ang d\xF9ng \u0111\u01B0\u1EE3c. Ki\u1EC3m tra provider trong DSH.");
          return;
        }
        const current = preferencesOf(chatId).model;
        const defaultSelection = catalog.default;
        const lines = ["\u{1F916} Model \u0111ang d\xF9ng \u0111\u01B0\u1EE3c:"];
        let lastProvider;
        flat.forEach((entry, index) => {
          if (entry.provider !== lastProvider) {
            lines.push(`
${entry.providerName} (${entry.provider})`);
            lastProvider = entry.provider;
          }
          const marks = [];
          if (defaultSelection?.provider === entry.provider && defaultSelection?.model === entry.model) marks.push("\u2B50 m\u1EB7c \u0111\u1ECBnh");
          if (current?.provider === entry.provider && current?.model === entry.model) marks.push("\u2705 \u0111ang ch\u1ECDn");
          const suffix = marks.length > 0 ? `  ${marks.join(" \xB7 ")}` : "";
          lines.push(`${index + 1}. ${entry.model}${suffix}`);
        });
        for (const failure5 of catalog.failures ?? []) {
          lines.push(`\u26A0 ${failure5.name ?? failure5.id}: ${failure5.message}`);
        }
        lines.push("", "Ch\u1EA1m n\xFAt b\xEAn d\u01B0\u1EDBi \u0111\u1EC3 ch\u1ECDn, ho\u1EB7c g\xF5 /model <s\u1ED1> hay /model provider/model[@effort].");
        await reply(api, chatId, lines.join("\n"), { keyboard: modelKeyboard(chatId, flat) });
        return;
      }
      case "model": {
        const current = preferencesOf(chatId).model;
        if (argument.length === 0) {
          await reply(api, chatId, [
            `Model \u0111ang ch\u1ECDn: ${modelLabel(current)}`,
            "G\u1EEDi /models \u0111\u1EC3 xem danh s\xE1ch, r\u1ED3i /model <s\u1ED1> ho\u1EB7c /model provider/model."
          ].join("\n"));
          return;
        }
        const catalog = await loadModelCatalog();
        const selection = resolveModelArgument(chatId, argument, catalog);
        if (!selection) {
          await reply(api, chatId, `Kh\xF4ng x\xE1c \u0111\u1ECBnh \u0111\u01B0\u1EE3c model "${argument}". G\u1EEDi /models \u0111\u1EC3 xem danh s\xE1ch.`);
          return;
        }
        const binding = store.state.bindings?.[chatId];
        let applied = selection;
        if (binding?.sessionId) {
          try {
            applied = await applyModel(binding.sessionId, selection);
          } catch (error) {
            await reply(api, chatId, `\u274C Kh\xF4ng \u0111\u1ED5i \u0111\u01B0\u1EE3c model: ${errorMessage3(error)}`);
            return;
          }
        }
        await savePreferences(chatId, { model: applied });
        if (binding?.sessionId) {
          await store.update((state) => {
            state.bindings = { ...state.bindings ?? {}, [chatId]: { ...binding, model: applied } };
          });
        }
        await reply(api, chatId, `\u{1F916} \u0110\xE3 ch\u1ECDn ${modelLabel(applied)}${binding?.sessionId ? "" : " cho phi\xEAn k\u1EBF ti\u1EBFp"}`);
        return;
      }
      case "use": {
        if (argument.length === 0) {
          await reply(api, chatId, "C\xFA ph\xE1p: /use <sessionId>");
          return;
        }
        const sessionId = argument.split(/\s+/)[0];
        await readSessionState(sessionId);
        await store.update((state) => {
          state.bindings = {
            ...state.bindings ?? {},
            [chatId]: { sessionId, cwd: resolveCwd(), createdAt: Date.now() }
          };
        });
        await reply(api, chatId, `\u{1F517} \u0110\xE3 g\u1EAFn chat n\xE0y v\u1EDBi phi\xEAn ${sessionId}`);
        return;
      }
      case "unbind":
        await forgetBinding(chatId);
        await reply(api, chatId, "\u0110\xE3 b\u1ECF g\u1EAFn. Tin nh\u1EAFn ti\u1EBFp theo s\u1EBD t\u1EA1o phi\xEAn m\u1EDBi (gi\u1EEF workspace v\xE0 model \u0111\xE3 ch\u1ECDn).");
        return;
      case "cancel": {
        const sessionId = activeTurns.get(chatId) ?? store.state.bindings?.[chatId]?.sessionId;
        if (!sessionId) {
          await reply(api, chatId, "Ch\u01B0a c\xF3 phi\xEAn n\xE0o \u0111\u1EC3 d\u1EEBng.");
          return;
        }
        sessionController.cancel({ sessionId });
        await reply(api, chatId, `\u23F9 \u0110\xE3 y\xEAu c\u1EA7u d\u1EEBng ${sessionId}`);
        return;
      }
      case "status": {
        const binding = store.state.bindings?.[chatId];
        const prefs = preferencesOf(chatId);
        const lines = [];
        if (binding?.sessionId) {
          const state = await readSessionState(binding.sessionId);
          lines.push(`Phi\xEAn: ${binding.sessionId}`);
          if (binding.cwd) lines.push(`Th\u01B0 m\u1EE5c: ${binding.cwd}`);
          if (binding.workspaceId) lines.push(`Workspace: ${binding.workspaceId}`);
          lines.push(`Model: ${modelLabel(binding.model ?? prefs.model)}`);
          lines.push(`\u0110ang ch\u1EA1y: ${state.running ? "c\xF3" : "kh\xF4ng"}`);
          lines.push(`H\xE0ng \u0111\u1EE3i: ${state.queue?.length ?? 0}`);
          lines.push(`Ch\u1EDD ph\xEA duy\u1EC7t: ${(state.pendingInput ?? []).join(", ") || "kh\xF4ng"}`);
        } else {
          lines.push("Ch\u01B0a g\u1EAFn phi\xEAn n\xE0o. G\u1EEDi m\u1ED9t tin nh\u1EAFn ho\u1EB7c /new.");
          lines.push(`Workspace \u0111\xE3 ch\u1ECDn: ${prefs.workspaceId ?? "m\u1EB7c \u0111\u1ECBnh"}`);
          lines.push(`Model \u0111\xE3 ch\u1ECDn: ${modelLabel(prefs.model)}`);
        }
        await reply(api, chatId, lines.join("\n"));
        return;
      }
      default:
        await reply(api, chatId, `L\u1EC7nh /${name2} ch\u01B0a \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3. G\u1EEDi /help \u0111\u1EC3 xem danh s\xE1ch.`);
    }
  }
  async function handleMessage(api, message3) {
    if (!message3?.chat) return;
    const chatId = String(message3.chat.id);
    const text3 = typeof message3.text === "string" ? message3.text.trim() : "";
    if (message3.chat.type !== "private") {
      await api.sendMessage(chatId, "Bot n\xE0y ch\u1EC9 \u0111i\u1EC1u khi\u1EC3n DSH trong chat ri\xEAng.");
      return;
    }
    const command = text3.startsWith("/") ? parseCommand(text3) : void 0;
    if (!isAllowed(chatId) && !(command?.name === "start" && canPair())) {
      if (!command) return;
      await reply(api, chatId, canPair() ? `\u{1F44B} G\u1EEDi /start \u0111\u1EC3 gh\xE9p n\u1ED1i chat n\xE0y v\u1EDBi DSH (chat id ${chatId}).` : `\u26D4 Chat ${chatId} kh\xF4ng n\u1EB1m trong danh s\xE1ch cho ph\xE9p.`);
      return;
    }
    if (command) {
      await handleCommand(api, chatId, text3);
      return;
    }
    if (text3.length === 0) {
      await reply(api, chatId, "Hi\u1EC7n ch\u1EC9 h\u1ED7 tr\u1EE3 tin nh\u1EAFn v\u0103n b\u1EA3n.");
      return;
    }
    void enqueue(chatId, async () => {
      try {
        await runPrompt(api, chatId, text3);
      } catch (error) {
        logger.error("telegram-remote: prompt failed: %s", errorMessage3(error));
        await reply(api, chatId, `\u274C ${errorMessage3(error)}`).catch(() => {
        });
      }
    });
  }
  async function handleCallback(api, query) {
    const message3 = query?.message;
    const data = typeof query?.data === "string" ? query.data : "";
    const answer = async (text3, showAlert = false) => {
      try {
        await api.answerCallbackQuery(query.id, text3 ? { text: text3, showAlert } : {});
      } catch (error) {
        logger.warn("telegram-remote: answerCallbackQuery failed: %s", errorMessage3(error));
      }
    };
    if (!message3?.chat) return;
    const chatId = String(message3.chat.id);
    if (message3.chat.type !== "private" || !isAllowed(chatId)) {
      await answer("Chat n\xE0y ch\u01B0a \u0111\u01B0\u1EE3c gh\xE9p n\u1ED1i v\u1EDBi DSH.");
      return;
    }
    if (data === "c") {
      await answer("\u0110\xE3 h\u1EE7y");
      await editQuietly(api, chatId, message3.message_id, "\u21A9\uFE0F \u0110\xE3 h\u1EE7y l\u01B0u tr\u1EEF.", {
        keyboard: { inline_keyboard: [] }
      });
      return;
    }
    const match = /^([wmxsupPA]):(\d+)$/.exec(data);
    if (!match) {
      await answer();
      return;
    }
    const action = match[1];
    const index = Number(match[2]);
    const messageId = message3.message_id;
    if (action === "p" || action === "P") {
      const kind = action === "p" ? "sessions" : "archived";
      if (cachedList(chatId, kind).length === 0) {
        await answer("Danh s\xE1ch \u0111\xE3 c\u0169, g\u1EEDi l\u1EA1i l\u1EC7nh nh\xE9.", true);
        return;
      }
      if (kind === "sessions") await showSessionList(api, chatId, index, { editMessageId: messageId });
      else await showArchivedList(api, chatId, index, { editMessageId: messageId });
      await answer();
      return;
    }
    if (action === "w") {
      const target = cachedList(chatId, "workspaces")[index];
      if (!target) {
        await answer("Danh s\xE1ch \u0111\xE3 c\u0169, g\u1EEDi /workspaces l\u1EA1i nh\xE9.", true);
        return;
      }
      await savePreferences(chatId, { workspaceId: target.id });
      await answer("\u0110\xE3 ch\u1ECDn workspace");
      await editQuietly(api, chatId, messageId, [
        `\u{1F5C2} \u0110\xE3 ch\u1ECDn workspace: ${target.title} \u2014 ${target.path}`,
        `Id: ${target.id}`,
        "Phi\xEAn hi\u1EC7n t\u1EA1i kh\xF4ng \u0111\u1ED5i; g\u1EEDi /new \u0111\u1EC3 m\u1EDF phi\xEAn trong workspace n\xE0y."
      ].join("\n"), { keyboard: { inline_keyboard: [] } });
      return;
    }
    if (action === "s") {
      const target = cachedList(chatId, "sessions")[index];
      if (!target) {
        await answer("Danh s\xE1ch \u0111\xE3 c\u0169, g\u1EEDi /sessions l\u1EA1i nh\xE9.", true);
        return;
      }
      try {
        await bindSession(chatId, target);
      } catch (error) {
        await answer(errorMessage3(error), true);
        return;
      }
      await answer("\u0110\xE3 g\u1EAFn phi\xEAn");
      await editQuietly(api, chatId, messageId, [
        `\u{1F517} \u0110\xE3 g\u1EAFn chat n\xE0y v\u1EDBi phi\xEAn ${target.sessionId}`,
        ...target.title ? [`\u{1F4DD} ${target.title}`] : [],
        "Tin nh\u1EAFn ti\u1EBFp theo s\u1EBD v\xE0o phi\xEAn n\xE0y."
      ].join("\n"), { keyboard: { inline_keyboard: [] } });
      return;
    }
    if (action === "x") {
      const target = cachedList(chatId, "sessions")[index];
      if (!target) {
        await answer("Danh s\xE1ch \u0111\xE3 c\u0169, g\u1EEDi /sessions l\u1EA1i nh\xE9.", true);
        return;
      }
      if (!canArchiveSessions()) {
        await answer("B\u1EA3n DSH n\xE0y kh\xF4ng h\u1ED7 tr\u1EE3 l\u01B0u tr\u1EEF phi\xEAn.", true);
        return;
      }
      await answer();
      await editQuietly(api, chatId, messageId, [
        "\u{1F4E6} L\u01B0u tr\u1EEF phi\xEAn n\xE0y?",
        "",
        `${index + 1}. ${shorten2(target.title, 64)}`,
        shortSessionId(target.sessionId),
        "",
        "Phi\xEAn s\u1EBD \u1EA9n kh\u1ECFi danh s\xE1ch nh\u01B0ng d\u1EEF li\u1EC7u v\u1EABn c\xF2n; kh\xF4i ph\u1EE5c b\u1EB1ng /archived."
      ].join("\n"), {
        keyboard: {
          inline_keyboard: [[
            { text: "\u{1F4E6} L\u01B0u tr\u1EEF", callback_data: `A:${index}` },
            { text: "\u21A9\uFE0F H\u1EE7y", callback_data: "c" }
          ]]
        }
      });
      return;
    }
    if (action === "A") {
      const target = cachedList(chatId, "sessions")[index];
      if (!target) {
        await answer("Danh s\xE1ch \u0111\xE3 c\u0169, g\u1EEDi /sessions l\u1EA1i nh\xE9.", true);
        return;
      }
      const wasBound = store.state.bindings?.[chatId]?.sessionId === target.sessionId;
      try {
        await archiveSessionById(target.sessionId);
      } catch (error) {
        await answer("Kh\xF4ng l\u01B0u tr\u1EEF \u0111\u01B0\u1EE3c", true);
        await editQuietly(api, chatId, messageId, `\u274C ${errorMessage3(error)}`, {
          keyboard: { inline_keyboard: [] }
        });
        return;
      }
      if (wasBound) await forgetBinding(chatId);
      await dropFromListing(chatId, "sessions", target.sessionId);
      await answer("\u0110\xE3 l\u01B0u tr\u1EEF");
      await editQuietly(api, chatId, messageId, [
        `\u{1F4E6} \u0110\xE3 l\u01B0u tr\u1EEF phi\xEAn ${shortSessionId(target.sessionId)}${target.title ? ` \u2014 ${target.title}` : ""}.`,
        ...wasBound ? ["Chat \u0111\xE3 \u0111\u01B0\u1EE3c b\u1ECF g\u1EAFn."] : [],
        "D\xF9ng /archived \u0111\u1EC3 kh\xF4i ph\u1EE5c."
      ].join("\n"), { keyboard: { inline_keyboard: [] } });
      return;
    }
    if (action === "u") {
      const target = cachedList(chatId, "archived")[index];
      if (!target) {
        await answer("Danh s\xE1ch \u0111\xE3 c\u0169, g\u1EEDi /archived l\u1EA1i nh\xE9.", true);
        return;
      }
      try {
        await unarchiveSessionById(target.sessionId);
      } catch (error) {
        await answer("Kh\xF4ng kh\xF4i ph\u1EE5c \u0111\u01B0\u1EE3c", true);
        await editQuietly(api, chatId, messageId, `\u274C ${errorMessage3(error)}`, {
          keyboard: { inline_keyboard: [] }
        });
        return;
      }
      await dropFromListing(chatId, "archived", target.sessionId);
      await answer("\u0110\xE3 kh\xF4i ph\u1EE5c");
      await editQuietly(api, chatId, messageId, [
        `\u267B\uFE0F \u0110\xE3 kh\xF4i ph\u1EE5c phi\xEAn ${shortSessionId(target.sessionId)}${target.title ? ` \u2014 ${target.title}` : ""}.`,
        "D\xF9ng /sessions \u0111\u1EC3 ch\u1ECDn l\u1EA1i."
      ].join("\n"), { keyboard: { inline_keyboard: [] } });
      return;
    }
    const entry = cachedList(chatId, "models")[index];
    if (!entry) {
      await answer("Danh s\xE1ch \u0111\xE3 c\u0169, g\u1EEDi /models l\u1EA1i nh\xE9.", true);
      return;
    }
    const binding = store.state.bindings?.[chatId];
    const selection = { provider: entry.provider, model: entry.model };
    let applied = selection;
    if (binding?.sessionId) {
      try {
        applied = await applyModel(binding.sessionId, selection);
      } catch (error) {
        await answer(`Kh\xF4ng \u0111\u1ED5i \u0111\u01B0\u1EE3c: ${errorMessage3(error)}`, true);
        return;
      }
    }
    await savePreferences(chatId, { model: applied });
    if (binding?.sessionId) {
      await store.update((state) => {
        state.bindings = { ...state.bindings ?? {}, [chatId]: { ...binding, model: applied } };
      });
    }
    await answer("\u0110\xE3 ch\u1ECDn model");
    await editQuietly(
      api,
      chatId,
      messageId,
      `\u{1F916} \u0110\xE3 ch\u1ECDn ${modelLabel(applied)}${binding?.sessionId ? "" : " cho phi\xEAn k\u1EBF ti\u1EBFp"}`,
      { keyboard: { inline_keyboard: [] } }
    );
  }
  function enqueue(chatId, task) {
    const previous = chatQueues.get(chatId) ?? Promise.resolve();
    const next = previous.then(task, task);
    chatQueues.set(chatId, next);
    const clear = () => {
      if (chatQueues.get(chatId) === next) chatQueues.delete(chatId);
    };
    next.then(clear, clear);
    return next;
  }
  async function probeCapabilities() {
    const workspaces = listWorkspaces().length;
    let providers = 0;
    let models = 0;
    let modelError;
    try {
      const catalog = await readHostModelCatalog(ctx, sessionController);
      const flat = flattenModels(catalog);
      models = flat.length;
      providers = new Set(flat.map((entry) => entry.provider)).size;
    } catch (error) {
      modelError = errorMessage3(error);
    }
    await publishStatus({
      capabilities: {
        workspaces,
        ...modelError === void 0 ? { providers, models } : { modelError }
      }
    });
  }
  async function pollLoop() {
    await mkdir5(dataDir, { recursive: true });
    await store.load();
    let backoff = 1e3;
    let probed = false;
    while (!stopped) {
      const { token, source, tokenFile } = await resolveToken2();
      if (token.length === 0) {
        await publishStatus({
          state: "waiting-token",
          tokenSource: source,
          hint: `\u0110\u1EB7t token v\xE0o ${tokenFile ?? join10(dataDir, "token")}, ho\u1EB7c \u0111\u1EB7t bi\u1EBFn m\xF4i tr\u01B0\u1EDDng ${config.tokenEnv}. T\u1EC7p token \u0111\u01B0\u1EE3c \u0111\u1ECDc l\u1EA1i m\u1ED7i v\xF2ng n\xEAn kh\xF4ng c\u1EA7n kh\u1EDFi \u0111\u1ED9ng l\u1EA1i.`
        });
        if (!probed) {
          probed = true;
          void probeCapabilities().catch(() => {
          });
        }
        await sleep2(3e3);
        continue;
      }
      const api = new TelegramApi(token, { fetchImpl });
      if (identityToken !== token) {
        identity = void 0;
        identityToken = token;
      }
      try {
        if (!identity) {
          identity = await api.getMe(controller.signal);
          logger.info("telegram-remote: connected as @%s", identity.username);
          await api.setMyCommands([
            { command: "new", description: "T\u1EA1o phi\xEAn DSH m\u1EDBi" },
            { command: "sessions", description: "Li\u1EC7t k\xEA v\xE0 ch\u1ECDn phi\xEAn" },
            { command: "archived", description: "Phi\xEAn \u0111\xE3 l\u01B0u tr\u1EEF" },
            { command: "archive", description: "L\u01B0u tr\u1EEF phi\xEAn" },
            { command: "workspaces", description: "Li\u1EC7t k\xEA workspace" },
            { command: "workspace", description: "Ch\u1ECDn workspace cho phi\xEAn m\u1EDBi" },
            { command: "models", description: "Li\u1EC7t k\xEA provider v\xE0 model" },
            { command: "model", description: "\u0110\u1ED5i model cho phi\xEAn" },
            { command: "status", description: "Tr\u1EA1ng th\xE1i phi\xEAn \u0111ang g\u1EAFn" },
            { command: "cancel", description: "D\u1EEBng l\u01B0\u1EE3t \u0111ang ch\u1EA1y" },
            { command: "unbind", description: "B\u1ECF g\u1EAFn phi\xEAn" },
            { command: "help", description: "Danh s\xE1ch l\u1EC7nh" }
          ]).catch(() => {
          });
        }
        await publishStatus({ state: "polling", tokenSource: source, hint: null });
        if (!probed) {
          probed = true;
          void probeCapabilities().catch(() => {
          });
        }
        const updates = await api.getUpdates({
          offset: store.state.offset,
          timeoutSeconds: config.pollTimeoutSec
        }, controller.signal);
        backoff = 1e3;
        lastPollAt = Date.now();
        for (const update of updates) {
          await store.update((state) => {
            state.offset = update.update_id + 1;
          });
          if (update.callback_query) {
            void handleCallback(api, update.callback_query).catch((error) => {
              logger.error("telegram-remote: callback failed: %s", errorMessage3(error));
            });
            continue;
          }
          void handleMessage(api, update.message).catch((error) => {
            logger.error("telegram-remote: update failed: %s", errorMessage3(error));
          });
        }
        await publishStatus({
          state: "polling",
          lastPollAt: new Date(lastPollAt).toISOString(),
          lastError: null
        });
      } catch (error) {
        if (stopped || controller.signal.aborted) break;
        if (isTokenFailure(error)) {
          identity = void 0;
          logger.error("telegram-remote: token rejected: %s", errorMessage3(error));
          await publishStatus({ state: "invalid-token", tokenSource: source, lastError: errorMessage3(error) });
          await sleep2(15e3);
          continue;
        }
        const wait = error instanceof TelegramError && error.retryAfter ? Math.min(6e4, error.retryAfter * 1e3) : backoff;
        logger.warn("telegram-remote: poll failed (%s), retrying in %dms", errorMessage3(error), wait);
        await publishStatus({ state: "error", tokenSource: source, lastError: errorMessage3(error) });
        await sleep2(wait);
        backoff = Math.min(backoff * 2, 3e4);
      }
    }
    await publishStatus({ state: "stopped" });
    logger.info("telegram-remote: stopped");
  }
  const loopPromise = pollLoop();
  loopPromise.catch((error) => {
    logger.error("telegram-remote: loop crashed: %s", errorMessage3(error));
  });
  return () => {
    if (stopped) return;
    stopped = true;
    controller.abort();
    if (typeof detachSessionEvents === "function") detachSessionEvents();
    turnSinks.clear();
  };
}
function isSequencedRecord(record4) {
  return record4?.event !== void 0 && typeof record4.event.seq === "number";
}
function requiredService(ctx, name2) {
  return ctx.get(name2);
}
function errorMessage3(error) {
  if (error instanceof Error) return error.message;
  return String(error);
}

// src/features/web-remote.ts
import { mkdir as mkdir7, readFile as readFile8, writeFile as writeFile6 } from "node:fs/promises";
import { hostname } from "node:os";
import { join as join12 } from "node:path";

// src/lib/remote-device.ts
import {
  createHash as createHash2,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes as randomBytes2,
  sign,
  verify
} from "node:crypto";
import { chmod, mkdir as mkdir6, readFile as readFile7, writeFile as writeFile5 } from "node:fs/promises";
import { join as join11 } from "node:path";
var HELLO_CONTEXT = "dsh-remote-hello";
function helloSigningText({ v = 1, deviceId, ts, nonce }) {
  return `${HELLO_CONTEXT}|${v}|${deviceId}|${ts}|${nonce}`;
}
function makeNonce() {
  return randomBytes2(16).toString("base64url");
}
function deviceIdFor(publicKeyBase64) {
  const digest = createHash2("sha256").update(Buffer.from(publicKeyBase64, "base64")).digest("hex");
  return `dev_${digest.slice(0, 16)}`;
}
function fingerprintFor(publicKeyBase64) {
  const digest = createHash2("sha256").update(Buffer.from(publicKeyBase64, "base64")).digest("hex");
  const pairs = digest.slice(0, 32).toUpperCase().match(/.{2}/g) ?? [];
  return `SHA256:${pairs.join(":")}`;
}
function publicKeyBase64Of(publicKey) {
  return publicKey.export({ type: "spki", format: "der" }).toString("base64");
}
async function loadOrCreateIdentity({ dir, keyFile = join11(dir, "device.key") }) {
  await mkdir6(dir, { recursive: true, mode: 448 });
  let pem;
  try {
    pem = await readFile7(keyFile, "utf8");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  if (pem === void 0 || pem.trim().length === 0) {
    const { privateKey: privateKey2 } = generateKeyPairSync("ed25519");
    pem = privateKey2.export({ type: "pkcs8", format: "pem" });
    try {
      await writeFile5(keyFile, pem, { encoding: "utf8", mode: 384, flag: "wx" });
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;
      pem = await readFile7(keyFile, "utf8");
    }
    await chmod(keyFile, 384).catch(() => {
    });
  }
  const privateKey = createPrivateKey(pem);
  if (privateKey.asymmetricKeyType !== "ed25519") {
    throw new Error(`device key at ${keyFile} is not Ed25519`);
  }
  const publicKey = createPublicKey(privateKey);
  const publicKeyBase64 = publicKeyBase64Of(publicKey);
  return {
    deviceId: deviceIdFor(publicKeyBase64),
    keyFile,
    privateKey,
    publicKey,
    publicKeyBase64,
    fingerprint: fingerprintFor(publicKeyBase64)
  };
}
function signHello(identity, { ts = Date.now(), nonce = makeNonce(), deviceId = identity.deviceId, v = 1 } = {}) {
  const text3 = helloSigningText({ v, deviceId, ts, nonce });
  const sig = sign(null, Buffer.from(text3, "utf8"), identity.privateKey).toString("base64url");
  return { v, deviceId, ts, nonce, sig };
}

// src/lib/remote-pairing.ts
var PairingError = class extends Error {
  code;
  constructor(code, message3, options = {}) {
    super(message3, options.cause === void 0 ? void 0 : { cause: options.cause });
    this.name = "PairingError";
    this.code = code;
  }
};
function relayEndpoints(relayUrl) {
  const raw = typeof relayUrl === "string" ? relayUrl.trim() : "";
  if (raw.length === 0) throw new PairingError("pair/invalid-url", "relayUrl is empty");
  let url;
  try {
    url = new URL(raw);
  } catch (error) {
    throw new PairingError("pair/invalid-url", `relayUrl is not a URL: ${raw}`, { cause: error });
  }
  const secure = url.protocol === "https:" || url.protocol === "wss:";
  if (!["http:", "https:", "ws:", "wss:"].includes(url.protocol)) {
    throw new PairingError("pair/invalid-url", `relayUrl must be http(s) or ws(s): ${raw}`);
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new PairingError("pair/invalid-url", "relayUrl must not carry a query or fragment");
  }
  const path = url.pathname.replace(/\/+$/, "");
  const basePath = path.endsWith("/ws") ? path.slice(0, -3) : path;
  const apiBase = `${secure ? "https" : "http"}://${url.host}${basePath}`;
  const wsUrl = `${secure ? "wss" : "ws"}://${url.host}${basePath}/ws`;
  return { apiBase, wsUrl };
}
function isObject2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function asRecord4(value) {
  return isObject2(value) ? value : {};
}
function errorCodeOf(body) {
  const error = asRecord4(body).error;
  if (typeof error === "string") return error;
  if (isObject2(error) && typeof error.code === "string") return error.code;
  return void 0;
}
function messageOf15(body, fallback) {
  const error = asRecord4(body).error;
  if (isObject2(error) && typeof error.message === "string" && error.message.length > 0) return error.message;
  return fallback;
}
async function readBody2(response) {
  const text3 = await response.text();
  if (text3.length === 0) return void 0;
  try {
    return JSON.parse(text3);
  } catch {
    return void 0;
  }
}
async function requestJson(url, options = {}) {
  const {
    method = "GET",
    body,
    token,
    signal,
    timeoutMs = 15e3,
    fetchImpl = globalThis.fetch
  } = options;
  if (typeof fetchImpl !== "function") {
    throw new PairingError("pair/network", "fetch is not available in this runtime");
  }
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal === void 0 ? timeout : AbortSignal.any([signal, timeout]);
  const headers = { accept: "application/json" };
  if (body !== void 0) headers["content-type"] = "application/json";
  if (typeof token === "string" && token.length > 0) headers.authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetchImpl(url, {
      method,
      headers,
      body: body === void 0 ? void 0 : JSON.stringify(body),
      signal: combined
    });
  } catch (error) {
    if (error?.name === "AbortError" && signal?.aborted) {
      throw new PairingError("pair/aborted", "request was cancelled", { cause: error });
    }
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw new PairingError("pair/network", `request timed out after ${timeoutMs} ms`, { cause: error });
    }
    throw new PairingError("pair/network", `cannot reach ${url}: ${error?.message ?? error}`, { cause: error });
  }
  return { status: response.status, body: await readBody2(response) };
}
function sleep(ms, signal) {
  return new Promise((resolve9, reject) => {
    if (signal?.aborted) {
      reject(new PairingError("pair/aborted", "pairing was cancelled"));
      return;
    }
    const timer = setTimeout(done, Math.max(0, ms));
    function done() {
      cleanup();
      resolve9();
    }
    function onAbort() {
      cleanup();
      reject(new PairingError("pair/aborted", "pairing was cancelled"));
    }
    function cleanup() {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
function hasAccessToken(body) {
  return isObject2(body) && typeof body.access_token === "string";
}
async function pairDevice(options) {
  const {
    relayUrl,
    name: name2,
    platform = process.platform,
    pubkey,
    deviceId,
    scopes = ["chat", "approval"],
    onCode,
    onStatus,
    signal,
    fetchImpl,
    now = Date.now,
    pollIntervalMs
  } = options;
  const { apiBase } = relayEndpoints(relayUrl);
  if (typeof pubkey !== "string" || pubkey.length === 0) {
    throw new PairingError("pair/invalid-pubkey", "pairing requires an Ed25519 public key");
  }
  const authorized = await requestJson(`${apiBase}/v1/device/authorize`, {
    method: "POST",
    body: {
      name: name2,
      platform,
      pubkey,
      scopes,
      ...typeof deviceId === "string" && deviceId.length > 0 ? { device_id: deviceId } : {}
    },
    signal,
    fetchImpl
  });
  if (authorized.status !== 200 && authorized.status !== 201) {
    const code = errorCodeOf(authorized.body) ?? "pair/authorize-failed";
    throw new PairingError(code, messageOf15(authorized.body, `relay answered HTTP ${authorized.status}`));
  }
  const authorizedBody = asRecord4(authorized.body);
  const deviceCode = authorizedBody.device_code;
  const userCode = authorizedBody.user_code;
  const expiresIn = Number(authorizedBody.expires_in);
  if (typeof deviceCode !== "string" || deviceCode.length === 0) {
    throw new PairingError("pair/invalid-response", "relay did not return device_code");
  }
  if (typeof userCode !== "string" || userCode.length === 0) {
    throw new PairingError("pair/invalid-response", "relay did not return user_code");
  }
  const verificationUri = typeof authorizedBody.verification_uri === "string" ? authorizedBody.verification_uri : `${apiBase}/pair`;
  const serverInterval = Number(authorizedBody.interval);
  let intervalMs = typeof pollIntervalMs === "number" && Number.isFinite(pollIntervalMs) && pollIntervalMs > 0 ? pollIntervalMs : Math.max(1, Number.isFinite(serverInterval) ? serverInterval : 5) * 1e3;
  const effectiveExpiresIn = Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 600;
  const deadline = now() + effectiveExpiresIn * 1e3;
  onCode?.({
    userCode,
    verificationUri,
    expiresIn: effectiveExpiresIn,
    intervalMs
  });
  for (; ; ) {
    if (now() >= deadline) {
      throw new PairingError("pair/expired", "the pairing code expired before it was approved");
    }
    await sleep(intervalMs, signal);
    const polled = await requestJson(`${apiBase}/v1/device/token`, {
      method: "POST",
      body: { device_code: deviceCode },
      signal,
      fetchImpl
    });
    if (polled.status === 200 && hasAccessToken(polled.body)) {
      if (typeof polled.body.refresh_token !== "string") {
        throw new PairingError("pair/invalid-response", "relay did not return refresh_token");
      }
      return polled.body;
    }
    const code = errorCodeOf(polled.body);
    if (code === "authorization_pending" || code === "device/pending") {
      onStatus?.({ code: "authorization_pending", message: "waiting for approval on the web" });
      continue;
    }
    if (code === "slow_down") {
      intervalMs += 5e3;
      onStatus?.({ code: "slow_down", message: "relay asked the device to poll more slowly" });
      continue;
    }
    if (code === "access_denied" || code === "device/denied") {
      throw new PairingError("pair/denied", "the pairing request was denied");
    }
    if (code === "expired_token" || code === "pair/expired") {
      throw new PairingError("pair/expired", "the pairing code expired");
    }
    if (polled.status === 429) {
      throw new PairingError("rate/limited", messageOf15(polled.body, "relay rate-limited pairing"));
    }
    throw new PairingError(
      code ?? "pair/token-failed",
      messageOf15(polled.body, `relay answered HTTP ${polled.status} while polling for a token`)
    );
  }
}
async function refreshAccessToken({
  relayUrl,
  refreshToken,
  fetchImpl,
  signal,
  timeoutMs
} = { relayUrl: "" }) {
  if (typeof refreshToken !== "string" || refreshToken.length === 0) {
    throw new PairingError("auth/invalid-token", "no refresh token is stored");
  }
  const { apiBase } = relayEndpoints(relayUrl);
  const response = await requestJson(`${apiBase}/v1/token/refresh`, {
    method: "POST",
    body: { refresh_token: refreshToken },
    fetchImpl,
    signal,
    timeoutMs
  });
  if (response.status !== 200 || !hasAccessToken(response.body)) {
    const code = errorCodeOf(response.body) ?? "auth/invalid-token";
    throw new PairingError(code, messageOf15(response.body, `token refresh failed with HTTP ${response.status}`));
  }
  return response.body;
}

// src/lib/remote-transport.ts
import { randomUUID as randomUUID3 } from "node:crypto";
var READY_STATES = { connecting: 0, open: 1, closing: 2, closed: 3 };
var NOOP_LOGGER = { info() {
}, warn() {
}, error() {
} };
var RemoteTransport = class {
  url;
  identity;
  getAccessToken;
  WebSocketImpl;
  onRequest;
  onStream;
  onStatus;
  onAuthRequired;
  logger;
  now;
  random;
  setTimeoutImpl;
  clearTimeoutImpl;
  setIntervalImpl;
  clearIntervalImpl;
  maxFrameBytes;
  maxStreams;
  maxInflight;
  heartbeatMs;
  helloTimeoutMs;
  requestTimeoutMs;
  reconnect;
  #status;
  #started;
  #stopped;
  #attempt;
  #generation;
  #inflight;
  #lastSeen;
  #socket;
  #pending;
  #streams;
  #helloTimer;
  #heartbeatTimer;
  #reconnectTimer;
  #counter = 0;
  /**
   * @param options transport configuration; `url` is required.
   */
  constructor(options) {
    if (typeof options?.url !== "string" || options.url.length === 0) {
      throw new TypeError("RemoteTransport requires a url");
    }
    this.url = options.url;
    this.identity = options.identity;
    this.getAccessToken = options.getAccessToken ?? (() => null);
    this.WebSocketImpl = options.WebSocket ?? globalThis.WebSocket;
    this.onRequest = options.onRequest;
    this.onStream = options.onStream;
    this.onStatus = options.onStatus;
    this.onAuthRequired = options.onAuthRequired;
    this.logger = options.logger ?? NOOP_LOGGER;
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
    this.setTimeoutImpl = options.setTimeout ?? setTimeout;
    this.clearTimeoutImpl = options.clearTimeout ?? clearTimeout;
    this.setIntervalImpl = options.setInterval ?? setInterval;
    this.clearIntervalImpl = options.clearInterval ?? clearInterval;
    this.maxFrameBytes = options.maxFrameBytes ?? DEFAULT_LIMITS.maxFrameBytes;
    this.maxStreams = options.maxStreams ?? DEFAULT_LIMITS.maxStreams;
    this.maxInflight = options.maxInflight ?? DEFAULT_LIMITS.maxInflight;
    this.heartbeatMs = options.heartbeatMs ?? DEFAULT_LIMITS.heartbeatMs;
    this.helloTimeoutMs = options.helloTimeoutMs ?? 1e4;
    this.requestTimeoutMs = options.requestTimeoutMs ?? DEFAULT_LIMITS.requestTimeoutMs;
    this.reconnect = {
      minMs: 1e3,
      maxMs: 3e4,
      ...options.reconnect ?? {}
    };
    this.#status = "idle";
    this.#started = false;
    this.#stopped = false;
    this.#attempt = 0;
    this.#generation = 0;
    this.#inflight = 0;
    this.#lastSeen = 0;
    this.#pending = /* @__PURE__ */ new Map();
    this.#streams = /* @__PURE__ */ new Map();
  }
  get status() {
    return this.#status;
  }
  get ready() {
    return this.#status === "ready";
  }
  /** Open the socket; reconnects automatically until `stop()`. */
  start() {
    if (this.#started) return;
    this.#started = true;
    this.#stopped = false;
    this.#attempt = 0;
    void this.#connect();
  }
  /** Stop reconnecting and close the socket. */
  stop(reason = "stopped") {
    this.#stopped = true;
    this.#generation += 1;
    this.#clearTimers();
    this.#rejectPending("transport/closed", "transport stopped");
    this.#closeStreams(reason);
    const socket = this.#socket;
    this.#socket = void 0;
    if (socket !== void 0) this.#closeSocket(socket);
    this.#setStatus("stopped", { reason });
  }
  /**
   * Send one unary request and await its response.
   * @param op operation name, `<namespace>.<verb>`
   * @param args arguments forwarded verbatim
   * @param options deadline override and cancellation
   */
  request(op, args = {}, options = {}) {
    if (this.#status !== "ready") {
      return Promise.reject(new ProtocolError("transport/not-ready", "the relay connection is not ready"));
    }
    if (this.#pending.size >= this.maxInflight) {
      return Promise.reject(new ProtocolError("rate/limited", "too many requests are waiting for a response"));
    }
    const id = `d_${randomUUID3()}`;
    const timeoutMs = options.timeoutMs ?? this.requestTimeoutMs;
    const signal = options.signal;
    return new Promise((resolve9, reject) => {
      const settle = (action) => {
        if (!this.#pending.has(id)) return;
        this.#pending.delete(id);
        if (timer !== void 0) this.clearTimeoutImpl(timer);
        signal?.removeEventListener("abort", onAbort);
        action();
      };
      const timer = this.setTimeoutImpl(() => {
        settle(() => reject(new ProtocolError("transport/timeout", `no response to ${op} within ${timeoutMs} ms`)));
      }, timeoutMs);
      timer?.unref?.();
      const onAbort = () => {
        settle(() => reject(new ProtocolError("transport/cancelled", "request was cancelled")));
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      this.#pending.set(id, {
        op,
        resolve: (value) => settle(() => resolve9(value)),
        reject: (error) => settle(() => reject(error))
      });
      try {
        this.#send(requestFrame(id, op, args));
      } catch (error) {
        settle(() => reject(error));
      }
    });
  }
  /** Resolves once a `hello.ok` arrived. */
  async #connect() {
    if (this.#stopped) return;
    const generation = ++this.#generation;
    this.#setStatus(this.#attempt === 0 ? "connecting" : "reconnecting");
    let token;
    try {
      token = await this.getAccessToken();
    } catch (error) {
      this.#authFailure(error, generation);
      return;
    }
    if (this.#stopped || generation !== this.#generation) return;
    if (typeof token !== "string" || token.length === 0) {
      this.#authFailure(new ProtocolError("auth/invalid-token", "no access token is available"), generation);
      return;
    }
    const protocols = ["dsh-remote.v1", `bearer.${token}`];
    if (typeof this.identity?.deviceId === "string") protocols.push(`device.${this.identity.deviceId}`);
    let socket;
    try {
      socket = new this.WebSocketImpl(this.url, protocols);
    } catch (error) {
      this.logger.warn("web-remote: cannot construct WebSocket: %s", error instanceof Error ? error.message : error);
      this.#retry(generation);
      return;
    }
    if (this.#stopped || generation !== this.#generation) {
      this.#closeSocket(socket);
      return;
    }
    this.#socket = socket;
    this.#lastSeen = this.now();
    socket.addEventListener("open", () => {
      if (generation !== this.#generation || this.#stopped) return;
      this.#sendHello();
    });
    socket.addEventListener("message", (event) => {
      if (generation !== this.#generation || this.#stopped) return;
      this.#receive(event?.data);
    });
    socket.addEventListener("close", (event) => {
      if (generation !== this.#generation || this.#stopped) return;
      this.logger.info("web-remote: socket closed (%s)", event?.code ?? "no-code");
      this.#lost("socket closed");
    });
    socket.addEventListener("error", (event) => {
      if (generation !== this.#generation || this.#stopped) return;
      this.logger.warn("web-remote: socket error: %s", event?.message ?? event?.error?.message ?? "unknown");
    });
  }
  #sendHello() {
    try {
      const hello = helloFrame(signHello(this.identity, { ts: this.now() }));
      this.#rawSend(hello);
    } catch (error) {
      this.logger.warn("web-remote: cannot send hello: %s", error instanceof Error ? error.message : error);
      this.#lost("hello send failed");
      return;
    }
    this.#helloTimer = this.setTimeoutImpl(() => {
      if (this.#status !== "ready") this.#lost("hello timed out");
    }, this.helloTimeoutMs);
    this.#helloTimer?.unref?.();
  }
  #receive(data) {
    let frame;
    try {
      frame = decodeFrame(normalizeIncoming(data), { maxFrameBytes: this.maxFrameBytes });
    } catch (error) {
      this.logger.warn("web-remote: dropped a frame: %s", error instanceof Error ? error.message : error);
      if (error?.code === "stream/overflow") this.#lost("frame overflow");
      return;
    }
    this.#lastSeen = this.now();
    switch (frame.t) {
      case "hello.ok":
        this.#onHelloOk(frame);
        return;
      case "ping":
        this.#safeSend(pongFrame(frame.nonce));
        return;
      case "pong":
        return;
      case "res":
        this.#onResponse(frame);
        return;
      case "req":
        this.#onIncomingRequest(frame);
        return;
      case "open":
        this.#onIncomingStream(frame);
        return;
      case "item":
        this.#onStreamItem(frame);
        return;
      case "end":
        this.#onStreamEnd(frame, frame.reason ?? "complete");
        return;
      case "cancel":
        this.#onStreamEnd(frame, "cancelled");
        return;
      case "error":
        this.logger.warn("web-remote: relay error %s: %s", frame.code, frame.message);
        if (frame.code === "auth/invalid-token" || frame.code === "device/revoked") {
          this.#lost(frame.code);
        }
        return;
      /* v8 ignore next -- closed frame union. */
      default:
        return;
    }
  }
  #onHelloOk(frame) {
    if (this.#helloTimer !== void 0) {
      this.clearTimeoutImpl(this.#helloTimer);
      this.#helloTimer = void 0;
    }
    const maxFrameBytes = frame.limits?.maxFrameBytes;
    const maxStreams = frame.limits?.maxStreams;
    const maxInflight = frame.limits?.maxInflight;
    if (typeof maxFrameBytes === "number") {
      this.maxFrameBytes = Math.min(this.maxFrameBytes, maxFrameBytes);
    }
    if (typeof maxStreams === "number") {
      this.maxStreams = Math.min(this.maxStreams, maxStreams);
    }
    if (typeof maxInflight === "number") {
      this.maxInflight = Math.min(this.maxInflight, maxInflight);
    }
    this.#attempt = 0;
    this.#setStatus("ready", { serverTime: frame.serverTime });
    this.#startHeartbeat();
  }
  #onResponse(frame) {
    const pending = this.#pending.get(frame.id);
    if (pending === void 0) return;
    if (frame.ok === true) {
      pending.resolve(frame.value);
      return;
    }
    const error = frame.error;
    pending.reject(new ProtocolError(
      typeof error?.code === "string" ? error.code : "internal",
      typeof error?.message === "string" ? error.message : "remote request failed",
      { retryable: error?.retryable }
    ));
  }
  #onIncomingRequest(frame) {
    if (this.#inflight >= this.maxInflight) {
      this.#safeSend(errorResponseFrame(frame.id, "rate/limited", "too many requests are in flight"));
      return;
    }
    const onRequest = this.onRequest;
    if (typeof onRequest !== "function") {
      this.#safeSend(errorResponseFrame(frame.id, "unsupported", `${frame.op} is not supported`));
      return;
    }
    this.#inflight += 1;
    Promise.resolve().then(() => onRequest(frame.op, frame.args ?? {})).then((value) => this.#safeSend(responseFrame(frame.id, value))).catch((error) => this.#safeSend(errorResponseFrame(frame.id, ...wireErrorTuple(error)))).finally(() => {
      this.#inflight -= 1;
    });
  }
  #onIncomingStream(frame) {
    if (this.#streams.size >= this.maxStreams) {
      this.#safeSend(endFrame(frame.id, "overflow"));
      return;
    }
    const onStream = this.onStream;
    if (typeof onStream !== "function") {
      this.#safeSend(endFrame(frame.id, "error"));
      return;
    }
    const record4 = {
      id: frame.id,
      closed: false,
      cancelHandlers: /* @__PURE__ */ new Set()
    };
    this.#streams.set(frame.id, record4);
    const stream = {
      id: frame.id,
      get closed() {
        return record4.closed;
      },
      push: (item, seq) => {
        if (record4.closed) return false;
        try {
          this.#send(itemFrame(frame.id, item, seq));
          return true;
        } catch (error) {
          this.logger.warn("web-remote: cannot push stream item: %s", error instanceof Error ? error.message : error);
          return false;
        }
      },
      end: (reason = "complete") => {
        this.#finishStream(frame.id, reason, true);
      },
      onCancel: (listener) => {
        record4.cancelHandlers.add(listener);
        return () => record4.cancelHandlers.delete(listener);
      }
    };
    try {
      Promise.resolve(onStream(frame.op, frame.args ?? {}, stream)).catch((error) => {
        this.logger.warn("web-remote: stream handler failed: %s", error instanceof Error ? error.message : error);
        stream.end("error");
      });
    } catch (error) {
      this.logger.warn("web-remote: stream handler threw: %s", error instanceof Error ? error.message : error);
      stream.end("error");
    }
  }
  #onStreamItem(frame) {
    const record4 = this.#streams.get(frame.id);
    if (record4 === void 0 || record4.closed) return;
    this.logger.warn("web-remote: unexpected item for stream %s", frame.id);
  }
  #onStreamEnd(frame, reason) {
    const record4 = this.#streams.get(frame.id);
    if (record4 === void 0) return;
    record4.closed = true;
    this.#streams.delete(frame.id);
    for (const listener of [...record4.cancelHandlers]) {
      try {
        listener(reason);
      } catch (error) {
        this.logger.warn("web-remote: stream cancel listener failed: %s", error instanceof Error ? error.message : error);
      }
    }
  }
  #finishStream(id, reason, sendEnd) {
    const record4 = this.#streams.get(id);
    if (record4 === void 0) return;
    record4.closed = true;
    this.#streams.delete(id);
    if (sendEnd) this.#safeSend(endFrame(id, reason));
  }
  #startHeartbeat() {
    this.#clearHeartbeat();
    this.#heartbeatTimer = this.setIntervalImpl(() => {
      if (this.#status !== "ready") return;
      if (this.now() - this.#lastSeen > this.heartbeatMs * 2.5) {
        this.#lost("heartbeat timeout");
        return;
      }
      this.#safeSend(pingFrame(makeNonce()));
    }, this.heartbeatMs);
    this.#heartbeatTimer?.unref?.();
  }
  #lost(reason) {
    if (this.#stopped) return;
    const generation = ++this.#generation;
    this.#clearTimers();
    const socket = this.#socket;
    this.#socket = void 0;
    if (socket !== void 0) this.#closeSocket(socket);
    this.#rejectPending("transport/closed", `connection lost: ${reason}`);
    this.#closeStreams("cancelled");
    if (reason === "device/revoked") {
      this.#setStatus("revoked", { reason });
      return;
    }
    if (reason === "auth/invalid-token") {
      this.#setStatus("auth-required", { reason });
      this.onAuthRequired?.(new ProtocolError("auth/invalid-token", "the relay rejected the access token"));
      return;
    }
    this.#setStatus("reconnecting", { reason });
    this.#retry(generation);
  }
  #retry(generation) {
    if (this.#stopped || generation !== this.#generation) return;
    const delay2 = this.#nextDelay();
    this.#reconnectTimer = this.setTimeoutImpl(() => {
      this.#reconnectTimer = void 0;
      void this.#connect();
    }, delay2);
    this.#reconnectTimer?.unref?.();
    this.logger.info("web-remote: reconnecting in %d ms", delay2);
  }
  #nextDelay() {
    const { minMs, maxMs } = this.reconnect;
    const ceiling = Math.min(maxMs, minMs * 2 ** this.#attempt);
    this.#attempt += 1;
    return Math.max(minMs, Math.floor(this.random() * ceiling));
  }
  #authFailure(error, generation) {
    if (generation !== this.#generation || this.#stopped) return;
    const code = error instanceof ProtocolError ? error.code : "auth/invalid-token";
    this.#setStatus(code === "device/revoked" ? "revoked" : "auth-required", {
      error: error instanceof Error ? error.message : String(error)
    });
    this.onAuthRequired?.(error);
  }
  #rejectPending(code, message3) {
    for (const pending of [...this.#pending.values()]) {
      pending.reject(new ProtocolError(code, message3));
    }
  }
  #closeStreams(reason) {
    for (const [id, record4] of [...this.#streams]) {
      record4.closed = true;
      this.#streams.delete(id);
      for (const listener of [...record4.cancelHandlers]) {
        try {
          listener(reason);
        } catch {
        }
      }
    }
  }
  #clearTimers() {
    if (this.#helloTimer !== void 0) {
      this.clearTimeoutImpl(this.#helloTimer);
      this.#helloTimer = void 0;
    }
    if (this.#reconnectTimer !== void 0) {
      this.clearTimeoutImpl(this.#reconnectTimer);
      this.#reconnectTimer = void 0;
    }
    this.#clearHeartbeat();
  }
  #clearHeartbeat() {
    if (this.#heartbeatTimer !== void 0) {
      this.clearIntervalImpl(this.#heartbeatTimer);
      this.#heartbeatTimer = void 0;
    }
  }
  #send(frame) {
    if (this.#status !== "ready") throw new ProtocolError("transport/not-ready", "the relay connection is not ready");
    this.#rawSend(frame);
  }
  #safeSend(frame) {
    try {
      this.#send(frame);
    } catch {
    }
  }
  #rawSend(frame) {
    const socket = this.#socket;
    if (socket === void 0) throw new ProtocolError("transport/closed", "the socket is closed");
    if (typeof socket.readyState === "number" && socket.readyState !== READY_STATES.open) {
      throw new ProtocolError("transport/closed", "the socket is not open");
    }
    socket.send(encodeFrame(frame, { maxFrameBytes: this.maxFrameBytes }));
  }
  #closeSocket(socket) {
    try {
      if (typeof socket.readyState === "number" && socket.readyState >= READY_STATES.closing) return;
      socket.close();
    } catch {
    }
  }
  #setStatus(status, detail = {}) {
    if (this.#status === status && Object.keys(detail).length === 0) return;
    this.#status = status;
    try {
      this.onStatus?.({ status, ...detail });
    } catch (error) {
      this.logger.warn("web-remote: status listener failed: %s", error instanceof Error ? error.message : error);
    }
  }
};
function normalizeIncoming(data) {
  if (typeof data === "string") return data;
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString("utf8");
  if (ArrayBuffer.isView(data)) return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString("utf8");
  return String(data);
}
function wireErrorTuple(error) {
  const wire = toWireError(error);
  return [wire.code, wire.message, { retryable: wire.retryable }];
}

// src/lib/web-remote-bridge.ts
import { randomUUID as randomUUID4 } from "node:crypto";
var PROMPT_TEXT_LIMIT = 1e5;
var APPROVAL_OUTCOME_LIST = APPROVAL_OUTCOMES;
var WebRemoteBridge = class {
  sessionController;
  modelController;
  transport;
  approvalTimeoutMs;
  questionTimeoutMs;
  defaultCwd;
  logger;
  now;
  clientTimeZone;
  /** Cancels every service call that accepts a signal. */
  #lifecycle;
  /** sessionId -> number of open follow streams */
  #watched;
  /** AbortControllers for every open stream, so dispose can stop them all. */
  #followers;
  /**
   * @param options session controller, transport, and optional config/logger/clock.
   */
  constructor({ sessionController, modelController, transport, config = {}, logger = console, now = Date.now }) {
    this.sessionController = sessionController;
    this.modelController = modelController;
    this.transport = transport;
    this.approvalTimeoutMs = config.approvalTimeoutMs ?? 3e5;
    this.questionTimeoutMs = config.questionTimeoutMs ?? 3e5;
    this.defaultCwd = config.defaultCwd;
    this.logger = logger;
    this.now = now;
    this.clientTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    this.#lifecycle = new AbortController();
    this.#watched = /* @__PURE__ */ new Map();
    this.#followers = /* @__PURE__ */ new Set();
  }
  /** Session IDs a web client is currently following. */
  get watchedSessions() {
    return [...this.#watched.keys()];
  }
  /** Stop every open stream. */
  dispose() {
    try {
      this.#lifecycle.abort();
    } catch {
    }
    for (const controller of [...this.#followers]) {
      try {
        controller.abort();
      } catch {
      }
    }
    this.#followers.clear();
    this.#watched.clear();
  }
  /**
   * Serve one unary operation requested by the web client.
   * @param op operation name
   * @param args validated arguments read off the wire
   */
  async handleOp(op, args = {}) {
    const controller = this.sessionController;
    switch (op) {
      case "relay.ping":
        return { time: this.now() };
      case "session.list":
        return controller.list({}, this.#lifecycle.signal);
      case "session.state":
        return controller.state({ sessionId: requireSessionId(args) }, this.#lifecycle.signal);
      case "session.create": {
        const request = {};
        if (nonEmptyString(args.cwd)) request.cwd = args.cwd;
        if (nonEmptyString(args.workspaceId)) request.workspaceId = args.workspaceId;
        if (nonEmptyString(args.agentPreset)) request.agentPreset = args.agentPreset;
        if (nonEmptyString(args.sessionId)) request.sessionId = args.sessionId;
        if (request.cwd === void 0 && request.workspaceId === void 0) {
          request.cwd = this.defaultCwd ?? process.cwd();
        }
        return controller.create(request);
      }
      case "session.rename":
        return controller.rename({
          sessionId: requireSessionId(args),
          title: requireString2(args.title, "title", 1, 200)
        });
      case "session.prompt":
        return this.#prompt(args);
      case "session.cancel":
        return controller.cancel({ sessionId: requireSessionId(args) });
      case "session.events": {
        const request = { address: { kind: "session", sessionId: requireSessionId(args) } };
        if (isInteger(args.maxMessages)) request.maxMessages = args.maxMessages;
        if (isInteger(args.throughSeq)) request.throughSeq = args.throughSeq;
        if (isInteger(args.beforeSeq)) request.beforeSeq = args.beforeSeq;
        return controller.events(request, this.#lifecycle.signal);
      }
      case "session.modelCatalog":
        return await readModelCatalogFrom(this.modelController, controller);
      case "session.selectModel": {
        const request = {
          sessionId: requireSessionId(args),
          provider: requireString2(args.provider, "provider", 1, 200),
          model: requireString2(args.model, "model", 1, 200)
        };
        if (nonEmptyString(args.reasoningEffort)) request.reasoningEffort = args.reasoningEffort;
        return controller.selectModel(request, this.#lifecycle.signal);
      }
      default:
        throw new ProtocolError("unsupported", `${op} is not supported by this bridge`);
    }
  }
  /**
   * Serve one stream the web client opened.
   * @param op stream operation name
   * @param args validated arguments read off the wire
   * @param stream the stream the handler pushes into
   */
  handleStream(op, args = {}, stream) {
    if (op === "session.follow") {
      this.#follow(args, stream);
      return;
    }
    if (op === "session.control") {
      this.#control(stream);
      return;
    }
    stream.end("error");
  }
  /**
   * Answerer for `approval/request`: forward to the web only while a client is
   * following the asking Session; otherwise delegate to the desktop answerer.
   * A timeout or a malformed answer also delegates, so the local UI still gets
   * its chance and the request never fails open.
   */
  async handleApproval(payload, next) {
    const request = payloadObject(payload);
    const sessionId = request?.agent?.session?.id;
    if (!this.#canForward(sessionId)) return delegate(next);
    const approvalId = `ap_${randomUUID4()}`;
    const toolName = typeof request.toolName === "string" ? request.toolName : "unknown";
    const callId = request.callId;
    const reason = request.reason;
    const displayReason = request.displayReason;
    const args = {
      approvalId,
      sessionId,
      toolName,
      ...nonEmptyString(callId) ? { callId } : {},
      ...nonEmptyString(reason) ? { reason } : {},
      ...displayReason && typeof displayReason === "object" ? { displayReason } : {}
    };
    try {
      const value = await this.transport.request("approval.ask", args, { timeoutMs: this.approvalTimeoutMs });
      const outcome = isRecord4(value) ? value.outcome : void 0;
      if (typeof outcome === "string" && APPROVAL_OUTCOME_LIST.includes(outcome)) return outcome;
      this.logger.warn("web-remote: approval.ask returned an unknown outcome, delegating");
      return delegate(next);
    } catch (error) {
      this.#logDelegation("approval", error);
      return delegate(next);
    }
  }
  /**
   * Answerer for `user-questions/request`. The web returns the same answer
   * batch the DSH tool expects; anything malformed falls back to the desktop.
   */
  async handleQuestion(payload, next) {
    const request = payloadObject(payload);
    const sessionId = request?.agent?.session?.id;
    if (!this.#canForward(sessionId)) return delegate(next);
    const questions = sanitizeQuestions(request.questions);
    if (questions === void 0) return delegate(next);
    const waitCallId = request.wait?.callId;
    const args = {
      questionId: `q_${randomUUID4()}`,
      sessionId,
      questions,
      ...nonEmptyString(waitCallId) ? { callId: waitCallId } : {}
    };
    try {
      const value = await this.transport.request("question.ask", args, { timeoutMs: this.questionTimeoutMs });
      const answers = normalizeAnswers(questions, isRecord4(value) ? value.answers : void 0);
      if (answers !== void 0) return { answers };
      this.logger.warn("web-remote: question.ask returned a malformed answer, delegating");
      return delegate(next);
    } catch (error) {
      this.#logDelegation("question", error);
      return delegate(next);
    }
  }
  async #prompt(args) {
    const sessionId = requireSessionId(args);
    const text3 = requireString2(args.text, "text", 1, PROMPT_TEXT_LIMIT);
    if (text3.trim().length === 0) throw new ProtocolError("bad-request", '"text" must not be blank');
    const request = {
      requestId: nonEmptyString(args.requestId) ? args.requestId : randomUUID4(),
      sessionId,
      mode: args.mode === "steer" ? "steer" : "queue",
      content: [{ type: "text", text: text3 }],
      clientTimeZone: this.clientTimeZone
    };
    return this.sessionController.prompt(request, this.#lifecycle.signal);
  }
  async #follow(args, stream) {
    const sessionId = requireSessionId(args);
    const abort = new AbortController();
    this.#followers.add(abort);
    this.#watch(sessionId);
    stream.onCancel(() => abort.abort());
    const request = {
      address: { kind: "session", sessionId },
      activate: args.activate === true,
      assistantStream: args.assistantStream === true
    };
    if (isInteger(args.maxMessages)) request.maxMessages = args.maxMessages;
    try {
      for await (const frame of this.sessionController.follow(request, abort.signal)) {
        if (stream.closed) break;
        const seq = frame?.type === "event" && isInteger(frame.event?.seq) ? frame.event?.seq : void 0;
        if (!stream.push(frame, seq)) break;
      }
      if (!stream.closed) stream.end("complete");
    } catch (error) {
      if (abort.signal.aborted) {
        if (!stream.closed) stream.end("cancelled");
      } else if (stream.closed) {
      } else {
        this.logger.warn("web-remote: follow failed: %s", error instanceof Error ? error.message : error);
        stream.end("error");
      }
    } finally {
      this.#followers.delete(abort);
      this.#unwatch(sessionId);
    }
  }
  async #control(stream) {
    const abort = new AbortController();
    this.#followers.add(abort);
    stream.onCancel(() => abort.abort());
    try {
      for await (const frame of this.sessionController.control(abort.signal)) {
        if (stream.closed) break;
        if (!stream.push(frame)) break;
      }
      if (!stream.closed) stream.end("complete");
    } catch (error) {
      if (abort.signal.aborted) {
        if (!stream.closed) stream.end("cancelled");
      } else if (!stream.closed) {
        this.logger.warn("web-remote: control failed: %s", error instanceof Error ? error.message : error);
        stream.end("error");
      }
    } finally {
      this.#followers.delete(abort);
    }
  }
  #canForward(sessionId) {
    if (!nonEmptyString(sessionId)) return false;
    if (!this.#watched.has(sessionId)) return false;
    return this.transport?.status === "ready";
  }
  #watch(sessionId) {
    this.#watched.set(sessionId, (this.#watched.get(sessionId) ?? 0) + 1);
  }
  #unwatch(sessionId) {
    const count = this.#watched.get(sessionId);
    if (count === void 0) return;
    if (count <= 1) this.#watched.delete(sessionId);
    else this.#watched.set(sessionId, count - 1);
  }
  #logDelegation(kind, error) {
    if (error instanceof ProtocolError && error.code === "transport/timeout") {
      this.logger.info("web-remote: %s timed out on the web, delegating to the desktop", kind);
      return;
    }
    this.logger.warn(
      "web-remote: %s forwarding failed (%s), delegating to the desktop",
      kind,
      error instanceof Error ? error.message : error
    );
  }
};
function delegate(next) {
  return typeof next === "function" ? next() : "unavailable";
}
function payloadObject(value) {
  return value !== null && typeof value === "object" ? value : {};
}
function isRecord4(value) {
  return value !== null && typeof value === "object";
}
function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function isInteger(value) {
  return typeof value === "number" && Number.isInteger(value);
}
function requireString2(value, field2, min, max) {
  if (typeof value !== "string") throw new ProtocolError("bad-request", `"${field2}" must be a string`);
  const length = value.length;
  if (length < min || length > max) {
    throw new ProtocolError("bad-request", `"${field2}" must be ${min}-${max} characters`);
  }
  return value;
}
function requireSessionId(args) {
  return requireString2(args?.sessionId, "sessionId", 1, 200);
}
function sanitizeQuestions(questions) {
  if (!Array.isArray(questions) || questions.length === 0) return void 0;
  const list = questions;
  const result = [];
  for (const question of list) {
    if (!isRecord4(question) || typeof question.id !== "string" || typeof question.question !== "string") {
      return void 0;
    }
    const options = Array.isArray(question.options) ? question.options.filter((option) => isRecord4(option) && typeof option.label === "string").map((option) => ({
      label: option.label,
      ...typeof option.description === "string" ? { description: option.description } : {}
    })) : void 0;
    result.push({
      id: question.id,
      question: question.question,
      ...typeof question.header === "string" ? { header: question.header } : {},
      ...typeof question.detail === "string" ? { detail: question.detail } : {},
      ...options === void 0 ? {} : { options },
      ...question.multiSelect === true ? { multiSelect: true } : {}
    });
  }
  return result;
}
function normalizeAnswers(questions, answers) {
  if (!Array.isArray(answers) || answers.length !== questions.length) return void 0;
  const list = answers;
  const byId = new Map(questions.map((question) => [question.id, question]));
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const answer of list) {
    if (!isRecord4(answer) || typeof answer.id !== "string" || !byId.has(answer.id) || seen.has(answer.id)) {
      return void 0;
    }
    if (!Array.isArray(answer.selected)) return void 0;
    const selected = answer.selected;
    if (!selected.every((item) => typeof item === "string")) {
      return void 0;
    }
    const question = byId.get(answer.id);
    if (question === void 0) return void 0;
    const labels = new Set((question.options ?? []).map((option) => option.label));
    if (labels.size > 0 && !selected.every((item) => labels.has(item))) return void 0;
    if (answer.custom !== void 0 && typeof answer.custom !== "string") return void 0;
    const custom = typeof answer.custom === "string" ? answer.custom : void 0;
    seen.add(answer.id);
    result.push({
      id: answer.id,
      selected: [...selected],
      ...custom === void 0 ? {} : { custom }
    });
  }
  return result.length === questions.length ? result : void 0;
}

// src/features/web-remote-routes.ts
var WEB_REMOTE_PATH_PREFIX = "/api/personal-hub-web-remote";
var WEB_REMOTE_ENDPOINTS = ["state", "settingsSet", "pair", "pairCancel", "unpair"];
var ROW_PACKAGE3 = "@onetwoten/doct-dsh-plugin";
var MAX_DEVICE_NAME = 80;
var MAX_RELAY_URL = 2048;
function mountWebRemoteRoutes(ctx, deps) {
  const connection = ctx.get("connection");
  if (connection?.fetch !== void 0 && typeof connection.fetch.register === "function") {
    return registerRoutes3(ctx, connection.fetch.register.bind(connection.fetch), deps);
  }
  if (typeof ctx.inject !== "function") {
    deps.logger.info("web-remote: the connection service is absent, so the settings card has no Host side");
    return () => {
    };
  }
  let routeDisposer;
  let fiber;
  try {
    fiber = ctx.inject(["connection"], (scoped) => {
      const scopedConnection = scoped.get("connection");
      if (scopedConnection?.fetch === void 0 || typeof scopedConnection.fetch.register !== "function") {
        deps.logger.warn("web-remote: the connection service exposes no Fetch routes; the settings card has no Host side");
        return;
      }
      routeDisposer = registerRoutes3(ctx, scopedConnection.fetch.register.bind(scopedConnection.fetch), deps);
    });
  } catch (error) {
    deps.logger.warn("web-remote: cannot wait for the connection service: %s", messageOf16(error));
    return () => {
    };
  }
  return () => {
    try {
      routeDisposer?.();
    } catch (error) {
      deps.logger.warn("web-remote: route disposal failed: %s", messageOf16(error));
    }
    routeDisposer = void 0;
    try {
      fiber?.dispose?.();
    } catch {
    }
  };
}
function registerRoutes3(ctx, register, deps) {
  const disposers = [];
  for (const endpoint of WEB_REMOTE_ENDPOINTS) {
    const route = {
      path: `${WEB_REMOTE_PATH_PREFIX}/${endpoint}`,
      methods: ["POST"],
      requestBody: "buffered",
      fetch: async (request) => {
        const payload = await readJsonPayload(request);
        if (payload === void 0) {
          return jsonResponse(failure4("input/invalid", "The request body is not valid JSON"));
        }
        return jsonResponse(await dispatch3(ctx, deps, endpoint, payload));
      }
    };
    try {
      disposers.push(register(route));
    } catch (error) {
      deps.logger.error("web-remote: cannot register %s: %s", route.path, messageOf16(error));
    }
  }
  if (disposers.length === 0) {
    deps.logger.error("web-remote: no card route could be registered");
  } else {
    deps.logger.info("web-remote: %d status routes are open under %s for this browser", disposers.length, WEB_REMOTE_PATH_PREFIX);
  }
  return () => {
    for (const dispose of disposers) {
      try {
        dispose();
      } catch (error) {
        deps.logger.warn("web-remote: route dispose failed: %s", messageOf16(error));
      }
    }
  };
}
async function dispatch3(ctx, deps, endpoint, payload) {
  try {
    switch (endpoint) {
      case "state":
        return { ok: true, value: cardState3(ctx, deps) };
      case "settingsSet":
        return { ok: true, value: await settingsSet3(ctx, deps, payload) };
      case "pair":
        await deps.pair();
        return { ok: true, value: actionResult(deps) };
      case "pairCancel":
        await deps.cancelPairing();
        return { ok: true, value: actionResult(deps) };
      case "unpair":
        await deps.unpair();
        return { ok: true, value: actionResult(deps) };
      default:
        return failure4("input/unknown-endpoint", `Unknown Web Remote route "${String(endpoint)}"`);
    }
  } catch (error) {
    deps.logger.warn("web-remote: %s failed: %s", endpoint, messageOf16(error));
    return failureOf4(error);
  }
}
function cardState3(ctx, deps) {
  return {
    writable: editorOf3(ctx) !== void 0,
    settings: deps.settings(),
    status: deps.status()
  };
}
function actionResult(deps) {
  return { state: deps.status().state };
}
async function settingsSet3(ctx, deps, payload) {
  const editor = editorOf3(ctx);
  if (editor === void 0) {
    throw new ProtocolError("config/unavailable", "This build cannot edit configuration from the UI");
  }
  const current = deps.settings();
  const next = mergeSettings3(current, payload);
  if (sameSettings3(current, next)) return { settings: current };
  const entry = editor.entries().find((row) => row?.options?.name === ROW_PACKAGE3);
  if (entry === void 0) {
    throw new ProtocolError("config/unknown-entry", "The plugin row is missing from this profile configuration");
  }
  await editor.edit(entry, (raw) => writeRow3(raw, next));
  return { settings: next };
}
function editorOf3(ctx) {
  const service = ctx.get("configEditor");
  return service !== void 0 && typeof service.edit === "function" && typeof service.entries === "function" ? service : void 0;
}
function mergeSettings3(current, payload) {
  let enabled = current.enabled;
  if (payload.enabled !== void 0) {
    if (typeof payload.enabled !== "boolean") {
      throw new ProtocolError("input/invalid", "enabled must be true or false");
    }
    enabled = payload.enabled;
  }
  const relayUrl = payload.relayUrl === void 0 ? current.relayUrl : text2(payload.relayUrl, "relayUrl", MAX_RELAY_URL);
  if (relayUrl.length > 0) relayEndpoints(relayUrl);
  const rawName = payload.deviceName === void 0 ? current.deviceName : text2(payload.deviceName, "deviceName", MAX_DEVICE_NAME);
  const deviceName = rawName.trim();
  let autoPair = current.autoPair;
  if (payload.autoPair !== void 0) {
    if (typeof payload.autoPair !== "boolean") {
      throw new ProtocolError("input/invalid", "autoPair must be true or false");
    }
    autoPair = payload.autoPair;
  }
  return {
    enabled,
    relayUrl,
    deviceName,
    effectiveDeviceName: deviceName.length > 0 ? deviceName : current.effectiveDeviceName,
    autoPair
  };
}
function text2(value, name2, max) {
  if (typeof value !== "string") throw new ProtocolError("input/invalid", `${name2} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw new ProtocolError("input/invalid", `${name2} is longer than ${max} characters`);
  }
  return trimmed;
}
function sameSettings3(left, right) {
  return left.enabled === right.enabled && left.relayUrl === right.relayUrl && left.deviceName === right.deviceName && left.autoPair === right.autoPair;
}
function writeRow3(raw, settings) {
  const row = record3(raw);
  return {
    ...row,
    webRemote: {
      ...record3(row.webRemote),
      enabled: settings.enabled,
      relayUrl: settings.relayUrl,
      deviceName: settings.deviceName,
      autoPair: settings.autoPair
    }
  };
}
function record3(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function failure4(code, message3) {
  return { ok: false, error: { code, message: message3 } };
}
function failureOf4(error) {
  if (error instanceof ProtocolError || error instanceof PairingError) {
    return failure4(error.code, error.message);
  }
  return failure4("system/failed", messageOf16(error));
}
function messageOf16(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/features/web-remote.ts
var REFRESH_CREDENTIAL = "DSH_WEB_REMOTE_REFRESH_TOKEN";
var SUPPORTED_METHODS = ["list", "state", "create", "prompt", "cancel", "follow", "control"];
function mountWebRemote(ctx, config, deps = {}) {
  const logger = deps.logger ?? console;
  const resolvedController = ctx.get("sessionController");
  if (resolvedController === void 0) {
    logger.warn("web-remote: sessionController is absent; feature not mounted");
    return () => {
    };
  }
  const sessionController = resolvedController;
  const modelController = ctx.get("modelController");
  const now = deps.now ?? Date.now;
  const dataDir = config.dataDir ? expandHome(config.dataDir) : join12(pluginDataDir("personal-hub"), "web-remote");
  const statusFile = join12(dataDir, "status.json");
  const tokenFile = join12(dataDir, "refresh-token.json");
  const stateStore = new JsonStateStore(join12(dataDir, "state.json"), {
    deviceId: "",
    relayUrl: "",
    pairedAt: 0
  });
  const deviceName = config.deviceName || hostname();
  const lifecycle = new AbortController();
  const disposers = [];
  let identity;
  let transport;
  let bridge;
  let bridgeRegistered = false;
  let refreshToken = "";
  let accessToken = "";
  let accessExpiresAt = 0;
  let stopped = false;
  let published = { state: "starting" };
  let lastPublished = "";
  let writeChain = Promise.resolve();
  let pairingAttempt = 0;
  let pairingController;
  let rewriteTimer;
  let rewriteAttempts = 0;
  logger.info("web-remote: mounted, data directory %s", dataDir);
  const missing = SUPPORTED_METHODS.filter((method) => typeof sessionController[method] !== "function");
  if (missing.length > 0) {
    logger.warn("web-remote: sessionController is missing %s; some operations will fail", missing.join(", "));
  }
  const ready = initialize().catch((error) => {
    reportError("initialization failed", error);
  });
  const routesDisposer = mountWebRemoteRoutes(ctx, {
    logger,
    settings: settingsView,
    status: statusView,
    pair: pairNow,
    cancelPairing: async () => {
      cancelPairing();
    },
    unpair
  });
  function publish(patch) {
    published = { ...published, ...patch, updatedAt: new Date(now()).toISOString() };
    const snapshot = { ...published };
    const text3 = JSON.stringify(snapshot);
    if (text3 === lastPublished) return;
    lastPublished = text3;
    writeChain = writeChain.then(() => writeJsonFile(statusFile, snapshot)).then(() => {
      rewriteAttempts = 0;
    }).catch((error) => {
      logger.warn("web-remote: cannot write status file: %s", message(error));
      lastPublished = "";
      scheduleRewrite();
    });
  }
  function scheduleRewrite() {
    if (stopped || rewriteTimer !== void 0 || rewriteAttempts >= 3) return;
    rewriteAttempts += 1;
    const wait = 250 * rewriteAttempts;
    rewriteTimer = setTimeout(() => {
      rewriteTimer = void 0;
      if (stopped) return;
      publish({});
    }, wait);
    rewriteTimer.unref?.();
  }
  async function initialize() {
    await mkdir7(dataDir, { recursive: true, mode: 448 });
    if (config.enabled) {
      identity = deps.identity ?? await loadOrCreateIdentity({ dir: dataDir });
    }
    await stateStore.load();
    const previousRelay = stateStore.state.relayUrl;
    if (previousRelay !== config.relayUrl && previousRelay !== "") {
      await clearRefreshToken();
    }
    await stateStore.update((state) => {
      if (identity !== void 0) state.deviceId = identity.deviceId;
      state.relayUrl = config.relayUrl;
    });
    publish({
      state: config.enabled ? config.relayUrl.length > 0 ? "starting" : "waiting-relay" : "disabled",
      deviceId: identity?.deviceId,
      fingerprint: identity?.fingerprint,
      deviceName,
      relayUrl: config.relayUrl
    });
    if (!config.enabled) {
      logger.info("web-remote: disabled by configuration; the settings card can turn it on");
      return;
    }
    if (config.relayUrl.length === 0) {
      logger.info("web-remote: no relayUrl configured; waiting for one in the plugin settings");
      return;
    }
    try {
      relayEndpoints(config.relayUrl);
    } catch (error) {
      publish({ state: "error", lastError: message(error) });
      logger.error("web-remote: invalid relayUrl: %s", message(error));
      return;
    }
    refreshToken = await readRefreshToken();
    if (refreshToken.length === 0) {
      if (!config.autoPair) {
        publish({ state: "waiting-pairing" });
        logger.info("web-remote: no credential yet; set webRemote.autoPair or pair explicitly");
        return;
      }
      const paired = await pair();
      if (!paired) return;
    }
    await connect();
  }
  async function pair() {
    if (stopped) return;
    const device = identity;
    if (device === void 0) {
      logger.warn("web-remote: cannot pair while the feature is disabled");
      return false;
    }
    if (pairingController !== void 0) return false;
    const attempt = new AbortController();
    pairingController = attempt;
    const signal = AbortSignal.any([lifecycle.signal, attempt.signal]);
    pairingAttempt += 1;
    publish({ state: "pairing", pairing: void 0, pairingStatus: "authorize", lastError: null });
    logger.info(
      "web-remote: pairing device %s (%s) with %s",
      deviceName,
      device.deviceId,
      config.relayUrl
    );
    try {
      const tokens = await pairDevice({
        relayUrl: config.relayUrl,
        name: deviceName,
        platform: process.platform,
        pubkey: device.publicKeyBase64,
        deviceId: device.deviceId,
        scopes: config.scopes,
        fetchImpl: deps.fetchImpl,
        signal,
        now,
        ...typeof deps.pairingPollMs === "number" && deps.pairingPollMs > 0 ? { pollIntervalMs: deps.pairingPollMs } : {},
        onCode: (code) => {
          logger.info(
            "web-remote: open %s and enter code %s (expires in %d minutes)",
            code.verificationUri,
            code.userCode,
            Math.round(code.expiresIn / 60)
          );
          publish({
            state: "pairing",
            pairing: {
              code: code.userCode,
              uri: code.verificationUri,
              expiresAt: new Date(now() + code.expiresIn * 1e3).toISOString()
            }
          });
        },
        onStatus: (issue) => {
          publish({ pairingStatus: issue.code, lastError: null });
        }
      });
      refreshToken = tokens.refresh_token;
      await writeRefreshToken(refreshToken);
      accessToken = tokens.access_token;
      accessExpiresAt = now() + (Number(tokens.expires_in) || 900) * 1e3;
      await stateStore.update((state) => {
        state.pairedAt = now();
        state.deviceId = device.deviceId;
        state.relayUrl = config.relayUrl;
      });
      publish({
        state: "paired",
        pairedAt: new Date(now()).toISOString(),
        pairing: void 0,
        pairingStatus: null,
        lastError: null
      });
      logger.info("web-remote: paired; connecting to relay");
      return true;
    } catch (error) {
      if (stopped || error?.code === "pair/aborted") return false;
      reportError("pairing failed", error);
      publish({ state: "pairing-required", pairing: void 0 });
      return false;
    } finally {
      if (pairingController === attempt) pairingController = void 0;
    }
  }
  async function pairNow() {
    if (stopped) throw new ProtocolError("transport/closed", "the Web Remote feature is shutting down");
    if (!config.enabled) {
      throw new PairingError("pair/disabled", "Web Remote is turned off in the profile configuration");
    }
    if (config.relayUrl.length === 0) {
      throw new PairingError("pair/no-relay", "Set a relay URL before pairing this device");
    }
    relayEndpoints(config.relayUrl);
    if (pairingController !== void 0) return;
    transport?.stop("pairing");
    await clearRefreshToken();
    pairingAttempt = 0;
    void pair().then((paired) => paired === true ? connect() : void 0).catch((error) => reportError("pairing failed", error));
  }
  function cancelPairing() {
    if (stopped || pairingController === void 0) return;
    pairingController.abort();
    pairingAttempt = 0;
    publish({
      state: "pairing-required",
      pairing: void 0,
      pairingStatus: "cancelled",
      connectedAt: void 0,
      watching: []
    });
  }
  async function unpair() {
    if (stopped) throw new ProtocolError("transport/closed", "the Web Remote feature is shutting down");
    pairingController?.abort();
    pairingAttempt = 0;
    await clearRefreshToken();
    try {
      transport?.stop("unpaired");
    } catch (error) {
      logger.warn("web-remote: transport stop failed: %s", message(error));
    }
    publish({
      state: "pairing-required",
      pairing: void 0,
      pairingStatus: "unpaired",
      connectedAt: void 0,
      watching: [],
      lastError: null
    });
    logger.info("web-remote: unpaired; the web client lost access to this device");
  }
  function settingsView() {
    return {
      enabled: config.enabled,
      relayUrl: config.relayUrl,
      deviceName: config.deviceName,
      effectiveDeviceName: deviceName,
      autoPair: config.autoPair
    };
  }
  function statusView() {
    return {
      state: published.state,
      deviceId: published.deviceId ?? "",
      deviceName: published.deviceName ?? deviceName,
      fingerprint: published.fingerprint ?? identity?.fingerprint ?? "",
      relayUrl: published.relayUrl ?? config.relayUrl,
      paired: refreshToken.length > 0,
      pairedAt: published.pairedAt ?? null,
      connectedAt: published.connectedAt ?? null,
      pairing: published.pairing ?? null,
      pairingStatus: published.pairingStatus ?? null,
      watching: [...published.watching ?? []],
      lastError: published.lastError ?? null,
      updatedAt: published.updatedAt ?? null
    };
  }
  const transportProxy = {
    get status() {
      return transport?.status ?? "idle";
    },
    request(op, args, options) {
      if (transport === void 0) {
        return Promise.reject(new ProtocolError("transport/not-ready", "the relay connection is not ready"));
      }
      return transport.request(op, args, options);
    }
  };
  function ensureBridge() {
    if (bridge === void 0) {
      bridge = new WebRemoteBridge({
        sessionController,
        modelController,
        transport: transportProxy,
        config: {
          ...config,
          defaultCwd: ctx.get("workingDirectory")?.defaultDirectory ?? process.cwd()
        },
        logger,
        now
      });
    }
    if (!bridgeRegistered) {
      const active = bridge;
      register(ctx, "approval/request", (request, next) => active.handleApproval(request, next));
      register(ctx, "user-questions/request", (request, next) => active.handleQuestion(request, next));
      bridgeRegistered = true;
    }
    return bridge;
  }
  async function connect() {
    if (stopped) return;
    if (identity === void 0) {
      reportError("cannot connect", new Error("the device key was never loaded; enable Web Remote first"));
      return;
    }
    transport?.stop("reconnecting");
    const endpoints = relayEndpoints(config.relayUrl);
    const transportOptions = {
      url: endpoints.wsUrl,
      identity,
      getAccessToken,
      WebSocket: deps.WebSocket,
      heartbeatMs: config.heartbeatMs,
      requestTimeoutMs: config.requestTimeoutMs,
      reconnect: { minMs: config.reconnectMinMs, maxMs: config.reconnectMaxMs },
      logger,
      onRequest: (op, args) => ensureBridge().handleOp(op, args),
      onStream: (op, args, stream) => ensureBridge().handleStream(op, args, stream),
      onStatus: (state) => onTransportStatus(state),
      onAuthRequired: (error) => onAuthRequired(error)
    };
    transport = deps.createTransport ? deps.createTransport(transportOptions) : new RemoteTransport(transportOptions);
    ensureBridge();
    publish({ state: "connecting" });
    transport.start();
  }
  function register(context, event, listener) {
    if (typeof context.on !== "function") {
      logger.warn("web-remote: ctx.on is unavailable; cannot listen to %s", event);
      return;
    }
    try {
      const subscribe = context.on;
      const dispose2 = subscribe(event, listener);
      if (typeof dispose2 === "function") disposers.push(dispose2);
    } catch (error) {
      logger.warn("web-remote: cannot listen to %s: %s", event, message(error));
    }
  }
  function onTransportStatus(state) {
    const status = state.status;
    if (status === "ready") {
      publish({
        state: "connected",
        connectedAt: new Date(now()).toISOString(),
        lastError: null,
        pairingStatus: null,
        watching: bridge?.watchedSessions ?? []
      });
      return;
    }
    if (status === "connecting" || status === "reconnecting") {
      publish({ state: status, connectedAt: void 0, watching: bridge?.watchedSessions ?? [] });
      return;
    }
    if (status === "auth-required") {
      publish({ state: "auth-required", lastError: state.error ?? "relay rejected the access token" });
      return;
    }
    if (status === "revoked") {
      publish({ state: "revoked", lastError: "this device was revoked from the web" });
      return;
    }
    if (status === "stopped") publish({ state: "stopped" });
  }
  async function onAuthRequired(error) {
    accessToken = "";
    accessExpiresAt = 0;
    if (error instanceof ProtocolError && error.code === "device/revoked") return;
    if (!config.autoPair || stopped) return;
    if (pairingAttempt >= 2) {
      publish({ state: "auth-required", lastError: "pairing failed twice; not retrying automatically" });
      return;
    }
    await clearRefreshToken();
    const attempt = pairingAttempt;
    setTimeout(() => {
      if (stopped) return;
      void pair().then((paired) => paired ? connect() : void 0).catch((failure5) => reportError("re-pairing failed", failure5));
    }, Math.min(3e4, 1500 * Math.max(1, attempt))).unref?.();
  }
  async function getAccessToken() {
    if (accessToken.length > 0 && now() < accessExpiresAt - 6e4) return accessToken;
    if (refreshToken.length === 0) refreshToken = await readRefreshToken();
    if (refreshToken.length === 0) {
      throw new ProtocolError("auth/invalid-token", "no refresh token is stored");
    }
    const refreshed = await refreshAccessToken({
      relayUrl: config.relayUrl,
      refreshToken,
      fetchImpl: deps.fetchImpl
    });
    accessToken = refreshed.access_token;
    accessExpiresAt = now() + (Number(refreshed.expires_in) || 900) * 1e3;
    if (typeof refreshed.refresh_token === "string" && refreshed.refresh_token !== refreshToken) {
      refreshToken = refreshed.refresh_token;
      await writeRefreshToken(refreshToken);
    }
    return accessToken;
  }
  async function readRefreshToken() {
    const credentials = ctx.get("credentials");
    if (credentials?.resolve) {
      try {
        const hit = await credentials.resolve(REFRESH_CREDENTIAL);
        if (typeof hit?.value === "string" && hit.value.trim().length > 0) return hit.value.trim();
      } catch (error) {
        logger.warn("web-remote: cannot read credential: %s", message(error));
      }
    }
    try {
      const stored = JSON.parse(await readFile8(tokenFile, "utf8"));
      if (isRecord5(stored) && typeof stored.refresh_token === "string" && stored.refresh_token.length > 0) {
        return stored.refresh_token;
      }
    } catch (error) {
      if (error?.code !== "ENOENT") logger.warn("web-remote: cannot read token file: %s", message(error));
    }
    return "";
  }
  async function writeRefreshToken(token) {
    const credentials = ctx.get("credentials");
    if (credentials?.set) {
      try {
        await credentials.set(REFRESH_CREDENTIAL, token);
        return;
      } catch (error) {
        logger.warn("web-remote: cannot write credential, falling back to file: %s", message(error));
      }
    }
    await writeFile6(tokenFile, `${JSON.stringify({ refresh_token: token })}
`, {
      encoding: "utf8",
      mode: 384
    });
  }
  async function clearRefreshToken() {
    refreshToken = "";
    accessToken = "";
    accessExpiresAt = 0;
    const credentials = ctx.get("credentials");
    if (credentials?.unset) {
      try {
        await credentials.unset(REFRESH_CREDENTIAL);
      } catch {
      }
    }
    try {
      await writeFile6(tokenFile, "", { encoding: "utf8", mode: 384 });
    } catch {
    }
  }
  function reportError(context, error) {
    const text3 = message(error);
    publish({ state: "error", lastError: `${context}: ${text3}` });
    logger.error("web-remote: %s: %s", context, text3);
  }
  function dispose() {
    if (stopped) return;
    stopped = true;
    if (rewriteTimer !== void 0) {
      clearTimeout(rewriteTimer);
      rewriteTimer = void 0;
    }
    try {
      routesDisposer();
    } catch (error) {
      logger.warn("web-remote: route disposal failed: %s", message(error));
    }
    lifecycle.abort();
    try {
      transport?.stop("plugin-disposed");
    } catch (error) {
      logger.warn("web-remote: transport stop failed: %s", message(error));
    }
    try {
      bridge?.dispose();
    } catch {
    }
    for (const disposeListener of disposers) {
      try {
        disposeListener();
      } catch (error) {
        logger.warn("web-remote: listener dispose failed: %s", message(error));
      }
    }
    publish({ state: "stopped" });
  }
  void ready;
  return dispose;
}
function isRecord5(value) {
  return value !== null && typeof value === "object";
}
function message(error) {
  if (error instanceof PairingError || error instanceof ProtocolError) return `${error.code}: ${error.message}`;
  return error instanceof Error ? error.message : String(error);
}

// src/index.ts
var name = "personal-hub";
var inject = ["sessionController"];
var FEATURES = [
  { key: "telegram", label: "Telegram remote control" },
  { key: "git", label: "Git panel" },
  { key: "webRemote", label: "Web Remote", mountWhenDisabled: true },
  { key: "autoArchive", label: "Automatic archive", mountWhenDisabled: true },
  { key: "opencodeSubagent", label: "Live OpenCode Go subagent models" },
  { key: "mcp", label: "MCP server", mountWhenDisabled: true }
];
function mountFeature(ctx, settings, key, deps) {
  switch (key) {
    case "telegram":
      return mountTelegramRemote(ctx, settings.telegram, deps);
    case "git":
      return mountGit(ctx, settings.git, deps);
    case "webRemote":
      return mountWebRemote(ctx, settings.webRemote, deps);
    case "autoArchive":
      return mountAutoArchive(ctx, settings.autoArchive, deps);
    case "opencodeSubagent":
      return mountOpencodeSubagent(ctx, settings.opencodeSubagent, deps);
    case "mcp":
      return mountMcpServer(ctx, settings.mcp, deps);
  }
}
function apply(ctx, config) {
  const settings = normalizeConfig(config);
  const logger = makeLogger(ctx);
  if (ctx.get("sessionController") === void 0) {
    logger.warn("personal-hub: sessionController is absent; no feature can mount");
    return;
  }
  ctx.effect(() => {
    const disposers = [];
    for (const feature of FEATURES) {
      const featureConfig = settings[feature.key];
      if (featureConfig.enabled === false && feature.mountWhenDisabled !== true) {
        logger.info("personal-hub: %s disabled by configuration", feature.label);
        continue;
      }
      try {
        disposers.push(mountFeature(ctx, settings, feature.key, { logger }));
        logger.info("personal-hub: %s mounted", feature.label);
      } catch (error) {
        logger.error("personal-hub: %s failed to mount: %s", feature.label, message2(error));
      }
    }
    return () => {
      for (const dispose of disposers) {
        try {
          dispose();
        } catch (error) {
          logger.warn("personal-hub: feature dispose failed: %s", message2(error));
        }
      }
    };
  });
}
function makeLogger(ctx) {
  if (typeof ctx.logger === "function") {
    const logger = ctx.logger("personal-hub");
    return {
      info: (...args) => logger.info(...args),
      warn: (...args) => logger.warn(...args),
      error: (...args) => logger.error(...args)
    };
  }
  return {
    info: (...args) => console.info("[personal-hub]", ...args),
    warn: (...args) => console.warn("[personal-hub]", ...args),
    error: (...args) => console.error("[personal-hub]", ...args)
  };
}
function message2(error) {
  return error instanceof Error ? error.message : String(error);
}
export {
  apply,
  inject,
  name
};
