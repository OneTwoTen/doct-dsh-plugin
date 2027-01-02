/**
 * Review controls on one open change request: approval, request for changes,
 * a conversation comment, and taking a draft out of draft state.
 *
 * Every control is a user action through the Host. The code host still decides
 * whether the signed-in account may record it, so a refusal is shown verbatim
 * instead of being hidden with client-side guesses.
 */
import { h, useState } from '../runtime.ts'
import { Icon } from '../icons.tsx'
import { messageOf } from '../api.ts'
import type { GitApi } from '../api.ts'
import type { Translate } from '../i18n.ts'
import type { PullReviewAction } from '../../shared/protocol.ts'

/** Props of the review controls. */
export interface ReviewActionsProps {
  api: GitApi
  t: Translate
  sessionId?: string
  cwd?: string
  number: number
  /** The normalized state, `open` or `draft`. */
  state: string
  isDraft: boolean
  provider: string
  /** Refresh the detail after a write so checks, review, and comments update. */
  onChanged?(): void
}

/** The review controls for one open change request. */
export function ReviewActions(props: ReviewActionsProps): ReturnType<typeof h> | null {
  const { t, api } = props
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState<PullReviewAction | 'ready' | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [noticeTone, setNoticeTone] = useState<'success' | 'info'>('success')

  if (props.state !== 'open' && props.state !== 'draft') return null
  const draft = props.isDraft || props.state === 'draft'

  const markReady = async (): Promise<void> => {
    setBusy('ready')
    setError('')
    setNotice('')
    try {
      const result = await api.markPullReady({
        sessionId: props.sessionId,
        cwd: props.cwd,
        number: props.number,
      })
      setNoticeTone(result.alreadyReady ? 'info' : 'success')
      setNotice(result.alreadyReady ? t('gitReviewReadyAlready') : t('gitReviewReadyDone'))
      props.onChanged?.()
    } catch (failure) {
      setError(`${t('gitReviewReadyFailed')}: ${messageOf(failure)}`)
    } finally {
      setBusy(null)
    }
  }

  const submit = async (action: PullReviewAction): Promise<void> => {
    const text = body.trim()
    if ((action === 'comment' || action === 'request_changes') && text.length === 0) {
      setNotice('')
      setError(t('gitReviewBodyRequired'))
      return
    }
    setBusy(action)
    setError('')
    setNotice('')
    try {
      await api.reviewPull({
        sessionId: props.sessionId,
        cwd: props.cwd,
        number: props.number,
        action,
        body: text,
      })
      setBody('')
      setNoticeTone('success')
      setNotice(t(
        action === 'approve'
          ? 'gitReviewApproveDone'
          : action === 'request_changes' ? 'gitReviewChangesDone' : 'gitReviewCommentDone',
      ))
      props.onChanged?.()
    } catch (failure) {
      setError(`${t('gitReviewFailed')}: ${messageOf(failure)}`)
    } finally {
      setBusy(null)
    }
  }

  if (draft) {
    return h('div', { className: 'ph-card', 'data-review-actions': 'draft' },
      h('div', { className: 'ph-card-title' }, h(Icon, { name: 'check', size: 12 }), t('gitReviewActionsTitle')),
      h('p', { className: 'ph-hint' }, t('gitReviewActionsHint')),
      error.length > 0 ? h('p', { className: 'ph-error-text' }, error) : null,
      notice.length > 0
        ? h('div', { className: noticeTone === 'success' ? 'ph-success' : 'ph-notice' },
            h(Icon, { name: noticeTone === 'success' ? 'check' : 'info', size: 13 }),
            h('span', { className: 'ph-success-text' }, notice))
        : null,
      h('div', { className: 'ph-toolbar', style: { padding: '4px 0 0' } },
        h('span', { className: 'ph-spacer' }),
        h('button', {
          type: 'button',
          className: 'ph-primary',
          disabled: busy !== null,
          onClick: () => void markReady(),
        }, h(Icon, { name: 'check', size: 12 }), busy === 'ready' ? t('gitReviewReadyBusy') : t('gitReviewReady'))))
  }

  const gitlab = props.provider === 'gitlab'
  return h('div', { className: 'ph-card', 'data-review-actions': 'open' },
    h('div', { className: 'ph-card-title' }, h(Icon, { name: 'comment', size: 12 }), t('gitReviewActionsTitle')),
    h('p', { className: 'ph-hint' }, t('gitReviewActionsHint')),
    h('label', { className: 'ph-field' },
      h('span', { className: 'ph-field-label' }, t('gitReviewBodyLabel')),
      h('textarea', {
        className: 'ph-textarea',
        value: body,
        rows: 3,
        placeholder: t('gitReviewBodyPlaceholder'),
        disabled: busy !== null,
        onInput: (event: { target: { value: string } }) => setBody(event.target.value),
        onChange: (event: { target: { value: string } }) => setBody(event.target.value),
      })),
    error.length > 0 ? h('p', { className: 'ph-error-text' }, error) : null,
    notice.length > 0
      ? h('div', { className: noticeTone === 'success' ? 'ph-success' : 'ph-notice' },
          h(Icon, { name: noticeTone === 'success' ? 'check' : 'info', size: 13 }),
          h('span', { className: 'ph-success-text' }, notice))
      : null,
    h('div', { className: 'ph-toolbar', style: { padding: '4px 0 0' } },
      h('span', { className: 'ph-spacer' }),
      gitlab
        ? null
        : h('button', {
            type: 'button',
            className: 'ph-button',
            disabled: busy !== null,
            onClick: () => void submit('request_changes'),
          }, h(Icon, { name: 'alert', size: 12 }), busy === 'request_changes' ? t('gitReviewSubmitting') : t('gitReviewRequestChanges')),
      h('button', {
        type: 'button',
        className: 'ph-button',
        disabled: busy !== null,
        onClick: () => void submit('comment'),
      }, h(Icon, { name: 'comment', size: 12 }), busy === 'comment' ? t('gitReviewSubmitting') : t('gitReviewComment')),
      h('button', {
        type: 'button',
        className: 'ph-primary',
        disabled: busy !== null,
        onClick: () => void submit('approve'),
      }, h(Icon, { name: 'check', size: 12 }), busy === 'approve' ? t('gitReviewSubmitting') : t('gitReviewApprove'))))
}
