/**
 * The plugin row's MCP card: the server switch, the local bearer token, and
 * the default model every MCP task runs.
 *
 * The card lives in the row's configuration slot, so it reads the settings and
 * the Host model catalog through the exact POST routes under
 * `/api/personal-hub-mcp`, and writes an edit through the configuration editor.
 * It renders even while the server is off, so a model can be picked and the
 * local token copied before the loopback door is opened with the switch.
 */
import { h, useCallback, useEffect, useState } from './runtime.ts'
import type { Translate } from './i18n.ts'
import type {
  McpApi,
  McpCardState,
  McpCatalogGroup,
  McpCatalogModel,
  McpCatalogView,
  McpCleanupSettingsView,
  McpSettingsView,
} from '../shared/protocol.ts'
import { codeOf, messageOf } from './api.ts'
import { copyText, useDocumentVisible } from './hooks.ts'

/** The three fields the card edits. */
export interface McpDraft {
  provider: string
  model: string
  reasoningEffort: string
}

/** A snapshot used before the first answer arrives. */
export function emptyMcpCardState(): McpCardState {
  return {
    writable: false,
    settings: { enabled: false, provider: '', model: '', reasoningEffort: '' },
    server: {
      enabled: false,
      state: 'disabled',
      transport: null,
      url: null,
      lastError: null,
      tasks: { total: 0, running: 0 },
    },
    token: null,
    cleanup: {
      pending: 0,
      settings: {
        enabled: false,
        afterHours: 0,
        archiveSession: true,
        removeWorktree: true,
        deleteBranch: true,
      },
      last: null,
    },
  }
}

/** The draft a loaded snapshot suggests. */
export function draftOf(settings: McpSettingsView): McpDraft {
  return {
    provider: settings.provider,
    model: settings.model,
    reasoningEffort: settings.reasoningEffort,
  }
}

/** The `<option>` value for one route. */
export function modelValue(provider: string, model: string): string {
  return `${provider}/${model}`
}

/**
 * Split one `<option>` value back into its route.
 * @param value `provider/model`, or an empty string for the Session default.
 */
export function splitModelValue(value: string): { provider: string; model: string } | undefined {
  const slash = value.indexOf('/')
  if (slash <= 0 || slash === value.length - 1) return undefined
  return { provider: value.slice(0, slash), model: value.slice(slash + 1) }
}

/** Longest cleanup delay the Host accepts, in hours. */
const MAX_CLEANUP_HOURS = 8760

/**
 * Clamp one cleanup delay into the Host's accepted range.
 * @param value the field's text as a number.
 */
function clampHours(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(MAX_CLEANUP_HOURS, Math.max(0, Math.round(value)))
}

/** Find one route's catalog entry. */
function findModel(groups: readonly McpCatalogGroup[], provider: string, model: string): McpCatalogModel | undefined {
  return groups.find((group) => group.id === provider)?.models.find((candidate) => candidate.id === model)
}

/** The card itself: it loads, polls while visible, and saves one edit. */
export function McpCard(props: McpCardProps): ReturnType<typeof h> {
  const { t, api } = props
  const [loaded, setLoaded] = useState<McpCardState | undefined>(undefined)
  const [catalog, setCatalog] = useState<McpCatalogView | undefined>(undefined)
  const [catalogError, setCatalogError] = useState('')
  const [draft, setDraft] = useState<McpDraft | undefined>(undefined)
  const [dirty, setDirty] = useState(false)
  const [cleanupDraft, setCleanupDraft] = useState<McpCleanupSettingsView | undefined>(undefined)
  const [cleanupDirty, setCleanupDirty] = useState(false)
  const [busy, setBusy] = useState('')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const visible = useDocumentVisible()

  const reload = useCallback(async (): Promise<void> => {
    try {
      const snapshot = await api.state({})
      setLoaded(snapshot)
      setLoadError('')
    } catch (failure) {
      // A save reloads the plugin row, so a gap here is expected; the card keeps
      // the last snapshot on screen.
      setLoadError(messageOf(failure))
    }
  }, [api])

  const reloadCatalog = useCallback(async (): Promise<void> => {
    try {
      const answer = await api.catalog({})
      setCatalog(answer)
      setCatalogError('')
    } catch (failure) {
      setCatalogError(messageOf(failure))
    }
  }, [api])

  useEffect(() => {
    void reloadCatalog()
  }, [reloadCatalog])

  useEffect(() => {
    let alive = true
    const load = async (): Promise<void> => {
      await reload()
      if (!alive) return
    }
    void load()
    if (!visible) {
      return () => {
        alive = false
      }
    }
    const timer = setInterval(() => void load(), 5000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [reload, visible])

  // A save reloads the row; once the fresh settings arrive the untouched form
  // follows them. A dirty form keeps the reader's choice.
  useEffect(() => {
    if (loaded === undefined || dirty) return
    setDraft(draftOf(loaded.settings))
  }, [loaded, dirty])

  // The cleanup rules follow the same rule, with their own dirty flag so a
  // model edit never discards an unsaved schedule edit.
  useEffect(() => {
    if (loaded === undefined || cleanupDirty) return
    setCleanupDraft(loaded.cleanup.settings)
  }, [loaded, cleanupDirty])

  const changeDraft = (patch: Partial<McpDraft>): void => {
    setDraft((current) => ({ ...(current ?? draftOf(emptyMcpCardState().settings)), ...patch }))
    setDirty(true)
    setNotice('')
    setError('')
  }

  const changeCleanupDraft = (patch: Partial<McpCleanupSettingsView>): void => {
    setCleanupDraft((current) => ({
      ...(current ?? loaded?.cleanup.settings ?? emptyMcpCardState().cleanup.settings),
      ...patch,
    }))
    setCleanupDirty(true)
    setNotice('')
    setError('')
  }

  const save = (): void => {
    const value = draft ?? draftOf(emptyMcpCardState().settings)
    setBusy('save')
    setError('')
    setNotice('')
    void (async () => {
      try {
        const answer = await api.settingsSet(value)
        setLoaded((current) => (current === undefined
          ? current
          : { ...current, settings: { ...current.settings, ...answer.settings } }))
        setDraft(draftOf(answer.settings))
        setNotice(t('mcpSaved'))
        setDirty(false)
      } catch (failure) {
        // The save reloads the plugin row, so this request is often cut short.
        // Anything else — a half-filled route, a read-only row — is real.
        const code = codeOf(failure)
        if (code === 'connection/failed' || code === 'connection/empty') {
          setDirty(false)
          setNotice(t('mcpSaved'))
        } else {
          setError(t('mcpSaveFailed', { message: messageOf(failure) }))
        }
      } finally {
        setBusy('')
      }
    })()
  }

  const saveCleanup = (): void => {
    const value = cleanupDraft ?? loaded?.cleanup.settings
    if (value === undefined) return
    setBusy('cleanupSettings')
    setError('')
    setNotice('')
    void (async () => {
      try {
        const answer = await api.cleanupSet({
          enabled: value.enabled,
          afterHours: value.afterHours,
        })
        setLoaded((current) => (current === undefined
          ? current
          : { ...current, cleanup: answer.cleanup }))
        setCleanupDraft(answer.cleanup.settings)
        setCleanupDirty(false)
        setNotice(t('mcpCleanupSaved'))
      } catch (failure) {
        // The save reloads the plugin row, so this request is often cut short;
        // the new settings arrive with the remount.
        const code = codeOf(failure)
        if (code === 'connection/failed' || code === 'connection/empty') {
          setCleanupDirty(false)
          setNotice(t('mcpCleanupSaved'))
        } else {
          setError(t('mcpCleanupSaveFailed', { message: messageOf(failure) }))
        }
      } finally {
        setBusy('')
      }
    })()
  }

  const toggleServer = (enabled: boolean): void => {
    setBusy(enabled ? 'serverOn' : 'serverOff')
    setError('')
    setNotice('')
    const switched = enabled ? t('mcpServerEnabled') : t('mcpServerDisabled')
    void (async () => {
      try {
        const answer = await api.settingsSet({ enabled })
        const nextEnabled = answer.settings.enabled
        setLoaded((current) => (current === undefined
          ? current
          : {
              ...current,
              settings: { ...current.settings, enabled: nextEnabled },
              server: nextEnabled
                ? {
                    ...current.server,
                    enabled: true,
                    state: current.server.enabled ? current.server.state : 'starting',
                    lastError: null,
                  }
                : {
                    ...current.server,
                    enabled: false,
                    state: 'disabled',
                    transport: null,
                    url: null,
                    lastError: null,
                  },
            }))
        setNotice(switched)
        // The restarted row opens or withdraws the listener asynchronously.
        await reload()
      } catch (failure) {
        // Rewriting the profile reloads the plugin row, so the request that
        // switched the server is often cut short; the poll reads the new state.
        const code = codeOf(failure)
        if (code === 'connection/failed' || code === 'connection/empty') {
          setLoaded((current) => (current === undefined
            ? current
            : {
                ...current,
                settings: { ...current.settings, enabled },
                server: {
                  ...current.server,
                  enabled,
                  state: enabled ? 'starting' : 'disabled',
                  transport: enabled ? current.server.transport : null,
                  url: enabled ? current.server.url : null,
                  lastError: null,
                },
              }))
          setNotice(switched)
          await reload()
        } else {
          setError(t('mcpServerToggleFailed', { message: messageOf(failure) }))
        }
      } finally {
        setBusy('')
      }
    })()
  }

  const copyToken = (): void => {
    const token = loaded?.token ?? ''
    if (token.length === 0) return
    setError('')
    void copyText(token).then((ok) => {
      setCopied(ok)
      if (ok) setTimeout(() => setCopied(false), 2000)
      else setError(t('mcpTokenCopyFailed'))
    })
  }

  const runCleanup = (): void => {
    setBusy('cleanup')
    setError('')
    setNotice('')
    void (async () => {
      try {
        const report = await api.cleanup({})
        setNotice(t('mcpCleanupDone', { count: report.cleaned }))
        await reload()
      } catch (failure) {
        setError(t('mcpCleanupFailed', { message: messageOf(failure) }))
      } finally {
        setBusy('')
      }
    })()
  }

  if (props.view === 'summary') return h('span', null, t('mcpSummary'))

  if (loaded === undefined) {
    return h('div', { 'data-personal-hub-mcp': true, style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
      h('div', { className: 'ph-setting-head' }, t('mcpTitle')),
      h('p', { className: 'ph-hint' }, loadError.length > 0 ? t('mcpUnavailable') : t('mcpLoading')))
  }

  return h(McpSettingsForm, {
    t,
    state: loaded,
    catalog,
    catalogError,
    draft: draft ?? draftOf(loaded.settings),
    dirty,
    busy,
    error,
    notice,
    stale: loadError.length > 0,
    copied,
    onDraft: changeDraft,
    onSave: save,
    onReloadCatalog: () => void reloadCatalog(),
    onToggleServer: toggleServer,
    onCopyToken: copyToken,
    cleanupDraft: cleanupDraft ?? loaded.cleanup.settings,
    cleanupDirty,
    onCleanupDraft: changeCleanupDraft,
    onCleanupSave: saveCleanup,
    onCleanup: runCleanup,
  })
}

/** Props of the card. */
export interface McpCardProps {
  api: McpApi
  t: Translate
  /** `summary` renders the one-line row description instead of the form. */
  view?: string
}

/** Props of the presentational form. */
export interface McpSettingsFormProps {
  t: Translate
  state: McpCardState
  catalog: McpCatalogView | undefined
  catalogError: string
  draft: McpDraft
  dirty: boolean
  busy: string
  error: string
  notice: string
  /** The last poll failed, so the snapshot may be older than it looks. */
  stale: boolean
  /** The local token was just written to the clipboard. */
  copied?: boolean
  onDraft(patch: Partial<McpDraft>): void
  onSave(): void
  onReloadCatalog(): void
  /** Flip the persisted on/off switch; the Host restarts the loopback server. */
  onToggleServer?(enabled: boolean): void
  /** Copy the local bearer token shown in the card. */
  onCopyToken?(): void
  /** The cleanup rules being edited; defaults to the last snapshot. */
  cleanupDraft?: McpCleanupSettingsView
  /** The cleanup form differs from the last saved rules. */
  cleanupDirty?: boolean
  onCleanupDraft?(patch: Partial<McpCleanupSettingsView>): void
  onCleanupSave?(): void
  onCleanup(): void
}

/** The card's whole visible surface, pure so tests can render it directly. */
export function McpSettingsForm(props: McpSettingsFormProps): ReturnType<typeof h> {
  const { t, state, catalog, draft } = props
  const groups = catalog?.groups ?? []
  const configured = draft.provider.length > 0 && draft.model.length > 0
  const selectedValue = configured ? modelValue(draft.provider, draft.model) : ''
  const selectedModel = configured ? findModel(groups, draft.provider, draft.model) : undefined
  const knownRoute = selectedModel !== undefined
  const efforts = selectedModel?.reasoning?.efforts ?? []
  const effortKnown = draft.reasoningEffort.length === 0
    || efforts.some((effort) => effort.id === draft.reasoningEffort)
  const disabled = !state.writable || props.busy.length > 0
  const cleanup = state.cleanup ?? emptyMcpCardState().cleanup
  const cleanupSettings = props.cleanupDraft ?? cleanup.settings
  const cleanupChanged = props.cleanupDirty === true
  const cleanupSaving = props.busy === 'cleanupSettings'
  const cleanupBusy = props.busy === 'cleanup'

  const status = describeServer(state, t)
  const token = state.token ?? ''
  const switching = props.busy === 'serverOn' || props.busy === 'serverOff'

  const chooseModel = (event: { target?: { value?: unknown } }): void => {
    const route = splitModelValue(String(event?.target?.value ?? ''))
    if (route === undefined) {
      props.onDraft({ provider: '', model: '', reasoningEffort: '' })
      return
    }
    // Effort ids differ per route, so a new model starts on its own default.
    props.onDraft({ provider: route.provider, model: route.model, reasoningEffort: '' })
  }

  const chooseEffort = (event: { target?: { value?: unknown } }): void => {
    props.onDraft({ reasoningEffort: String(event?.target?.value ?? '') })
  }

  return h('div', {
    'data-personal-hub-mcp': true,
    className: 'ph-setting',
    style: { display: 'flex', flexDirection: 'column', gap: '8px' },
  },
  h('div', { className: 'ph-setting-head' }, t('mcpTitle')),
  h('p', { className: 'ph-hint' }, status),
  state.server.enabled ? null : h('p', { className: 'ph-hint' }, t('mcpDisabledHint')),
  h('div', { className: 'ph-row' },
    h('button', {
      className: state.server.enabled ? 'ph-button' : 'ph-primary',
      type: 'button',
      'aria-pressed': state.server.enabled,
      disabled: disabled || switching,
      onClick: () => {
        if (!disabled && !switching) props.onToggleServer?.(!state.server.enabled)
      },
    }, switching
      ? t('mcpServerSwitching')
      : state.server.enabled ? t('mcpServerDisable') : t('mcpServerEnable'))),

  token.length > 0
    ? h('div', { 'data-personal-hub-mcp-token': true, className: 'ph-field' },
        h('label', { className: 'ph-field-label' }, t('mcpTokenLabel')),
        h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } },
          h('input', {
            className: 'ph-input',
            type: 'text',
            readOnly: true,
            value: token,
            'aria-label': t('mcpTokenLabel'),
            spellCheck: false,
            autoComplete: 'off',
            style: { flex: '1', minWidth: '0', fontFamily: 'monospace' },
          }),
          h('button', {
            className: 'ph-button',
            type: 'button',
            onClick: () => props.onCopyToken?.(),
          }, props.copied === true ? t('mcpTokenCopied') : t('mcpCopyToken'))),
        h('p', { className: 'ph-hint' }, t('mcpTokenHint')))
    : h('p', { className: 'ph-hint' }, state.server.enabled ? t('mcpTokenPending') : t('mcpTokenNotCreated')),

  h('label', { className: 'ph-field' },
    h('span', { className: 'ph-field-label' }, t('mcpModelLabel')),
    h('select', {
      className: 'ph-select',
      value: selectedValue,
      disabled,
      'aria-label': t('mcpModelLabel'),
      onChange: (event: { target?: { value?: unknown } }) => {
        if (!disabled) chooseModel(event)
      },
    },
    h('option', { value: '' }, t('mcpModelSessionDefault')),
    ...groups.map((group) => h('optgroup', { label: group.name },
      ...group.models.map((model) => h('option', {
        value: modelValue(group.id, model.id),
        title: model.description ?? model.name,
      }, model.name)))),
    configured && !knownRoute
      ? h('option', { value: selectedValue },
        catalog === undefined ? selectedValue : t('mcpModelMissing', { route: selectedValue }))
      : null)),

  h('p', { className: 'ph-hint' }, t('mcpModelHint')),

  h('label', { className: 'ph-field' },
    h('span', { className: 'ph-field-label' }, t('mcpEffortLabel')),
    h('select', {
      className: 'ph-select',
      value: draft.reasoningEffort,
      disabled: disabled || !configured || (efforts.length === 0 && draft.reasoningEffort.length === 0),
      'aria-label': t('mcpEffortLabel'),
      onChange: (event: { target?: { value?: unknown } }) => {
        if (!disabled) chooseEffort(event)
      },
    },
    h('option', { value: '' }, t('mcpEffortModelDefault')),
    ...efforts.map((effort) => h('option', {
      value: effort.id,
      title: effort.description ?? effort.name,
    }, effort.name)),
    draft.reasoningEffort.length > 0 && !effortKnown
      ? h('option', { value: draft.reasoningEffort }, t('mcpEffortUnknown', { effort: draft.reasoningEffort }))
      : null),
    knownRoute && efforts.length === 0 && catalog !== undefined
      ? h('p', { className: 'ph-hint' }, t('mcpEffortNone'))
      : null),

  props.catalogError.length > 0
    ? h('p', { className: 'ph-hint' }, t('mcpCatalogFailed', { message: props.catalogError }))
    : null,
  ...(catalog?.failures ?? []).map((failure) => h('p', { className: 'ph-hint' },
    `${failure.name}: ${failure.message}`)),
  catalog === undefined || groups.length > 0
    ? null
    : h('p', { className: 'ph-hint' }, t('mcpCatalogEmpty')),

  h('div', { className: 'ph-row' },
    h('button', {
      className: 'ph-primary',
      type: 'button',
      disabled: disabled || !props.dirty,
      onClick: () => {
        if (!disabled) props.onSave()
      },
    }, props.busy === 'save' ? t('saving') : t('mcpSave')),
    h('button', {
      className: 'ph-button',
      type: 'button',
      disabled,
      onClick: () => {
        if (!disabled) props.onReloadCatalog()
      },
    }, t('mcpRefreshCatalog'))),

  h('div', { className: 'ph-setting-head' }, t('mcpCleanupTitle')),
  h('p', { className: 'ph-hint' },
    cleanup.pending === 0
      ? t('mcpCleanupEmpty')
      : t('mcpCleanupPending', { count: cleanup.pending })),
  h('p', { className: 'ph-hint' },
    cleanupSettings.enabled
      ? t('mcpCleanupAuto', { hours: cleanupSettings.afterHours })
      : t('mcpCleanupAutoOff')),
  h('label', { className: 'ph-check-row' },
    h('input', {
      type: 'checkbox',
      checked: cleanupSettings.enabled,
      disabled,
      onChange: (event: { target?: { checked?: unknown } }) => {
        if (!disabled) props.onCleanupDraft?.({ enabled: event?.target?.checked === true })
      },
    }),
    h('span', null, t('mcpCleanupAutoLabel'))),
  h('label', { className: 'ph-field' },
    h('span', { className: 'ph-field-label' }, t('mcpCleanupAfterHours')),
    h('input', {
      className: 'ph-input',
      type: 'number',
      min: 0,
      max: MAX_CLEANUP_HOURS,
      value: cleanupSettings.afterHours,
      disabled: disabled || !cleanupSettings.enabled,
      onChange: (event: { target?: { value?: unknown } }) => {
        if (!disabled) props.onCleanupDraft?.({ afterHours: clampHours(Number(event?.target?.value)) })
      },
    }),
    h('span', { className: 'ph-hint' }, t('mcpCleanupAfterHoursHint'))),
  h('p', { className: 'ph-hint' }, t('mcpCleanupHint')),
  h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
    h('button', {
      className: 'ph-primary',
      type: 'button',
      disabled: disabled || !cleanupChanged,
      onClick: () => {
        if (!disabled && cleanupChanged) props.onCleanupSave?.()
      },
    }, cleanupSaving ? t('saving') : t('mcpCleanupSave')),
    h('button', {
      className: 'ph-button',
      type: 'button',
      disabled: cleanup.pending === 0 || props.busy.length > 0,
      onClick: () => {
        if (cleanup.pending > 0 && props.busy.length === 0) props.onCleanup()
      },
    }, cleanupBusy ? t('mcpCleanupRunning') : t('mcpCleanupRun'))),
  cleanup.last !== null && cleanup.last.dry_run !== true
    ? h('p', { className: 'ph-hint' }, t('mcpCleanupLast', {
      cleaned: cleanup.last.cleaned,
      skipped: cleanup.last.skipped,
      failed: cleanup.last.failed,
    }))
    : null,

  props.notice.length > 0 ? h('p', { className: 'ph-ok' }, props.notice) : null,
  props.error.length > 0 ? h('p', { className: 'ph-error-text' }, props.error) : null,
  !state.writable ? h('p', { className: 'ph-hint' }, t('mcpReadOnly')) : null,
  props.stale ? h('p', { className: 'ph-hint' }, t('mcpStale')) : null,
  )
}

/** The one-line server status the card shows. */
function describeServer(state: McpCardState, t: Translate): string {
  const server = state.server
  if (!server.enabled) return t('mcpStateDisabled')
  switch (server.state) {
    case 'listening':
      return t('mcpStateListening', { url: server.url ?? '—' })
    case 'error':
      return t('mcpStateError', { message: server.lastError ?? '' })
    case 'starting':
      return t('mcpStateStarting')
    case 'stopped':
      return t('mcpStateStopped')
    default:
      return t('mcpStateDisabled')
  }
}
