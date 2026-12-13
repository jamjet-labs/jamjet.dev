import { LIVE_SCENARIOS } from '../../gate/policy';
import { buildReceipt } from '../../gate/receipt';

// Fixed demo data, prepared at build time. No calls to the playground or GitHub.
const merge = LIVE_SCENARIOS.find(s => s.id === 'merge-pr')!;
const issuedAt = '2026-06-12T00:00:00Z';
export function sample(approved: boolean) {
  return buildReceipt({
    tool: merge.tool,
    capability: merge.tool,
    args: merge.args,
    policyName: 'gate.demo',
    policyVersion: '1',
    receiptId: '00000000-0000-4000-8000-000000000006',
    issuedAt,
    decision: 'require-approval',
    status: approved ? 'success' : 'blocked',
    approval: approved ? { approver: { id: 'human:visitor' }, approved_at: issuedAt } : undefined,
  });
}
