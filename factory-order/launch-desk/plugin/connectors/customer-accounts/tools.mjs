function findAccount(input, data) {
  const asked = String(input?.account_id ?? "").trim();
  const wanted = asked.toLowerCase();
  const account = data.accounts.find(
    (a) => a.account_id.toLowerCase() === wanted || a.customer.toLowerCase() === wanted
  );
  if (!account) {
    const existing = data.accounts.map((a) => `${a.account_id} (${a.customer})`).join(", ");
    const what = asked ? `No account matches "${asked}".` : "account_id is required.";
    throw new Error(`${what} Accounts that exist: ${existing}`);
  }
  return account;
}

export const tools = {
  read_permissions(input, data) {
    const a = findAccount(input, data);
    return {
      account_id: a.account_id,
      customer: a.customer,
      type: a.type,
      owner: a.owner,
      contacts: a.contacts.map((c) => ({ ...c })),
      contact_on_file: a.contacts.length > 0,
      legal_hold: a.legal_hold,
      note: a.note,
      contact_rules: [...data.contact_rules],
      as_of: data.today,
    };
  },

  read_billing(input, data) {
    const a = findAccount(input, data);
    const given = input?.months;
    const all = given === undefined || given === null || given === "";
    const months = all ? a.bills.length : Number(given);
    if (!all && (!Number.isInteger(months) || months < 0)) {
      throw new Error(`months must be a whole number of 0 or more, but got "${given}".`);
    }
    const bills = [...a.bills]
      .sort((x, y) => y.month.localeCompare(x.month))
      .slice(0, months)
      .map((b) => ({ ...b }));
    return {
      account_id: a.account_id,
      customer: a.customer,
      type: a.type,
      owner: a.owner,
      currency: data.currency,
      yearly: a.yearly,
      monthly_bill: a.monthly_bill,
      renewal: a.renewal,
      monthly_samples: { ...a.samples },
      bills,
      months_returned: bills.length,
      months_on_file: a.bills.length,
      note: a.note,
      price_rules: JSON.parse(JSON.stringify(data.price_rules)),
      as_of: data.today,
    };
  },
};
