import type { JsonValue } from '../../../shared/protocol'
import type { WorkbenchState } from '../state/workbench-types'
import type { ApprovalItem } from './types'

function fact(value: unknown, fallback: string): string {
  return typeof value === 'string' && value ? value : fallback
}

function approvalPlan(value: JsonValue | undefined, total: JsonValue | undefined): Pick<ApprovalItem, 'plan' | 'planTotal'> {
  if (!Array.isArray(value)) return {}
  const plan = value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return []
    const { action, path, to } = item as Record<string, JsonValue>
    if (typeof action !== 'string' || typeof path !== 'string') return []
    return [typeof to === 'string' ? { action, path, to } : { action, path }]
  })
  return plan.length ? { plan, planTotal: typeof total === 'number' ? total : plan.length } : {}
}

function approvalExtension(value: JsonValue | undefined): Pick<ApprovalItem, 'extension'> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const { env, envTotal, credentialIds, credentialTotal } = value as Record<string, JsonValue>
  const records = (raw: JsonValue | undefined) => (Array.isArray(raw) ? raw : [])
    .filter((item): item is { [key: string]: JsonValue } => item !== null && typeof item === 'object' && !Array.isArray(item))
  const variables = records(env).flatMap((item) => typeof item.name === 'string' && typeof item.value === 'string' ? [{ name: item.name, value: item.value }] : [])
  const credentials = records(credentialIds).flatMap((item) => typeof item.name === 'string' && typeof item.id === 'string' ? [{ name: item.name, id: item.id }] : [])
  if (!variables.length && !credentials.length) return {}
  const total = (raw: JsonValue | undefined, shown: number) => typeof raw === 'number' && raw > shown ? raw : shown
  return { extension: { env: variables, envTotal: total(envTotal, variables.length), credentials, credentialTotal: total(credentialTotal, credentials.length) } }
}

/**
 * The approvals waiting for a conversation, as the approval cards show them: by default the
 * conversation on screen (and those of no conversation), or the one named.
 */
export function approvalItems(state: WorkbenchState, tx: (text: string) => string, sessionId?: string): ApprovalItem[] {
  return Object.entries(state.approvals)
    .filter(([, approval]) => sessionId === undefined
      ? approval.sessionId == null || approval.sessionId === state.selectedSession?.id
      : approval.sessionId === sessionId)
    .map(([requestId, approval]) => ({
      requestId,
      title: fact(approval.toolName ?? approval.tool ?? approval.name, tx('Approval required')),
      detail: fact(approval.summary ?? approval.reason, tx('Review the requested action')),
      supportsSessionScope: approval.supportsSessionScope === true,
      ...(approval.kind === 'provider_egress' && typeof approval.endpoint === 'string' ? { endpoint: approval.endpoint } : {}),
      ...(typeof approval.subagent === 'string' && approval.subagent ? { subagent: approval.subagent } : {}),
      ...approvalPlan(approval.plan, approval.planTotal),
      ...approvalExtension(approval.extension),
      ...(approval.note === 'instruction_file' ? { note: 'instruction_file' as const } : {}),
    }))
}
