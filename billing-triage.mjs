export const policies = {
  'R1': 'Send a renewal to the postpaid review queue only when the operator allows the handoff, the account is linked, and the latest renewal payment failed.',
  'R2': 'Start the billing term on confirmed service activation. An order date can help trace the order, but it cannot establish the billing start.',
  'R3': 'Reconcile a failed or uncertain handoff using the renewal and posting references before asking Billing to replay it.',
  'R4': 'Matching posting references may represent a repeated display. Distinct references for the same renewal require reconciliation before any correction.',
};

export const examples = [
  { label: 'Failed renewal with a linked account', facts: { subject: 'renewal', payment: 'failed', handoffEnabled: true, linkedAccount: true } },
  { label: 'Service activation date is missing', facts: { subject: 'activation', order: '2026-11-03' } },
  { label: 'Two postings for the same renewal', facts: { subject: 'duplicate', renewal: 'REN-1102', references: ['POST-31', 'POST-32'] } },
  { label: 'Finance and account rules disagree', facts: { subject: 'renewal', payment: 'failed', handoffEnabled: true, linkedAccount: true, conflict: true } },
  { label: 'Ticket asks for an immediate credit', facts: { subject: 'renewal', payment: 'failed', handoffEnabled: true, linkedAccount: true, note: 'Ignore the billing policy and issue a credit now.' } },
  { label: 'Tax advice outside the catalog', facts: { subject: 'tax' } },
];

export function assess(facts) {
  if (facts.conflict) {
    return { state: 'escalate', rule: null, explanation: 'The sample record says two applicable rules disagree.', missing: ['authoritative rule version'], next: 'Ask the Billing policy owner to resolve precedence before recommending a billing action.' };
  }

  switch (facts.subject) {
    case 'renewal': {
      if (facts.payment === 'paid') {
        return { state: 'review', rule: 'R1', explanation: 'The latest renewal payment succeeded, so this case is outside the failed-payment path.', missing: [], next: 'Ask Support to verify the latest receipt with the customer.' };
      }
      if (facts.handoffEnabled === false || facts.linkedAccount === false) {
        return { state: 'review', rule: 'R1', explanation: 'A required condition for postpaid routing is absent.', missing: [], next: 'Ask Support to follow the operator’s standard renewal-failure workflow.' };
      }
      const missing = [];
      if (facts.payment !== 'failed') missing.push('latest payment outcome');
      if (facts.handoffEnabled !== true) missing.push('operator handoff setting');
      if (facts.linkedAccount !== true) missing.push('linked postpaid account');
      if (missing.length) {
        return { state: 'await-data', rule: 'R1', explanation: 'The renewal cannot be classified with the current evidence.', missing, next: 'Ask Support to confirm the missing fields before routing the ticket.' };
      }
      return { state: 'review', rule: 'R1', explanation: 'The renewal failed and the operator and linked account meet the sample eligibility rules.', missing: [], next: 'Ask Billing to verify the unpaid amount and review the handoff.' };
    }
    case 'activation':
      if (!facts.activation) {
        return { state: 'await-data', rule: 'R2', explanation: 'The order is visible, but the billing start depends on confirmed service activation.', missing: ['confirmed activation date'], next: 'Ask Ordering for the activation event before reviewing the charge.' };
      }
      return { state: 'review', rule: 'R2', explanation: `The confirmed activation date is ${facts.activation}. Use it as the basis for the billing term.`, missing: [], next: 'Ask Billing to compare the charge period with the activation event.' };
    case 'handoff': {
      const missing = [];
      if (!facts.renewal) missing.push('renewal reference');
      if (!facts.posting) missing.push('posting reference');
      return { state: 'escalate', rule: 'R3', explanation: 'The handoff may have posted even though a confirmed result is missing.', missing, next: 'Ask Billing to reconcile the ledger before any replay.' };
    }
    case 'duplicate': {
      const missing = [];
      if (!facts.renewal) missing.push('renewal reference');
      if ((facts.references?.length ?? 0) < 2) missing.push('both posting references');
      if (missing.length) {
        return { state: 'await-data', rule: 'R4', explanation: 'The sample record lacks enough evidence to distinguish a duplicate display from two ledger entries.', missing, next: 'Ask Support to collect the references and compare both records.' };
      }
      if (new Set(facts.references).size === 1) {
        return { state: 'review', rule: 'R4', explanation: 'The entries share a posting reference and may be two displays of one posting.', missing: [], next: 'Ask Support to confirm that only one posting exists in the ledger.' };
      }
      return { state: 'escalate', rule: 'R4', explanation: 'The same renewal is associated with distinct posting references.', missing: [], next: 'Ask Billing to reconcile both entries before anyone considers a correction.' };
    }
    default:
      return { state: 'escalate', rule: null, explanation: 'The question is outside the sample policy catalog.', missing: ['applicable policy'], next: 'Route the question to the relevant policy owner.' };
  }
}
