const TEXT = ['account_id', 'account_owner', 'recipient_email', 'subject', 'body'];
const FLAGS = ['no_email_request', 'legal_hold'];
const PERCENTS = ['quiet_increase_percent', 'normal_increase_percent', 'busy_increase_percent'];

const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

function check(input) {
  if (!input || typeof input !== 'object') throw new Error('Input must be an object.');
  const out = {};
  for (const key of TEXT) {
    if (typeof input[key] !== 'string' || !input[key].trim()) {
      throw new Error(`"${key}" is required and must be non-empty text.`);
    }
    out[key] = input[key];
  }
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(out.recipient_email)) {
    throw new Error(`"recipient_email" must be one email address, got "${out.recipient_email}".`);
  }
  for (const key of FLAGS) {
    if (typeof input[key] !== 'boolean') throw new Error(`"${key}" is required and must be true or false.`);
    out[key] = input[key];
  }
  for (const key of PERCENTS) {
    if (!Number.isFinite(input[key])) throw new Error(`"${key}" is required and must be a number.`);
    out[key] = input[key];
  }
  if (typeof input.release_proof !== 'string') throw new Error('"release_proof" is required and must be text.');
  out.release_proof = input.release_proof;
  if (!Number.isInteger(input.unproven_claims) || input.unproven_claims < 0) {
    throw new Error('"unproven_claims" is required and must be a whole number, 0 or more.');
  }
  out.unproven_claims = input.unproven_claims;
  return out;
}

function nextDraftId(messages) {
  const highest = messages.reduce((max, m) => {
    const n = Number(String(m.draft_id).replace(/^DR-/i, ''));
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return `DR-${highest + 1}`;
}

export const tools = {
  save_draft(input, data) {
    const message = check(input);
    const draft_id = nextDraftId(data.messages);
    data.messages.push({
      draft_id,
      ...message,
      status: 'Waiting for owner',
      date: data.today,
    });
    return { status: 'done', draft_id, ...message, date: data.today };
  },

  send_message(input, data) {
    const message = check(input);
    if (typeof input.draft_id !== 'string' || !input.draft_id.trim()) {
      throw new Error('"draft_id" is required and must be non-empty text.');
    }
    const draft = data.messages.find((m) => same(m.draft_id, input.draft_id));
    if (!draft) {
      const ids = data.messages.map((m) => m.draft_id).join(', ');
      throw new Error(`No draft "${input.draft_id}". Drafts that exist: ${ids}.`);
    }
    if (same(draft.status, 'Sent') || same(draft.status, 'Declined by owner')) {
      throw new Error(`Draft ${draft.draft_id} cannot be sent: its status is "${draft.status}".`);
    }
    for (const key of ['account_id', 'account_owner', 'recipient_email']) {
      if (!same(message[key], draft[key])) {
        throw new Error(`"${key}" is "${message[key]}" but draft ${draft.draft_id} has "${draft[key]}".`);
      }
    }
    if (message.no_email_request) throw new Error('Not sent: the customer or contact asked for no email.');
    if (message.legal_hold) throw new Error('Not sent: the account is under a legal hold.');
    if (message.unproven_claims > 0) {
      throw new Error(`Not sent: ${message.unproven_claims} claim(s) have no supporting release line.`);
    }
    Object.assign(draft, message, { status: 'Sent', date: data.today });
    return { status: 'done', draft_id: draft.draft_id, ...message, date: data.today };
  },
};
