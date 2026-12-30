const GUARDED = ["customer-mail.save_draft", "customer-mail.send_message"];
const PERCENT_FIELDS = [
  "quiet_increase_percent",
  "normal_increase_percent",
  "busy_increase_percent",
];

// Accepts finite numbers and plain numeric text; anything else is unreadable (null).
function readNumber(value, allowPercentSign) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  let text = value.trim();
  if (allowPercentSign) text = text.replace(/\s*%$/, "");
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

export function check(tool, input) {
  if (typeof tool !== "string" || tool.trim() === "") {
    return {
      allow: false,
      reason: "This call was stopped because the tool name could not be read, so ask the account owner to review it.",
    };
  }
  if (!GUARDED.includes(tool)) return { allow: true };

  const data = input !== null && typeof input === "object" && !Array.isArray(input) ? input : {};
  const problems = [];

  for (const field of PERCENT_FIELDS) {
    const percent = readNumber(data[field], true);
    if (percent === null) {
      problems.push(`${field} is missing or unreadable`);
    } else if (percent > 10) {
      problems.push(`${field} is ${percent}%, above the 10% limit`);
    }
  }

  const proof = data.release_proof;
  if (typeof proof !== "string" || !/[\p{L}\p{N}]/u.test(proof)) {
    problems.push("release_proof is empty or unreadable");
  }

  const unproven = readNumber(data.unproven_claims, false);
  if (unproven === null || unproven < 0) {
    problems.push("unproven_claims is missing or unreadable");
  } else if (unproven > 0) {
    problems.push(`unproven_claims is ${unproven}, but must be 0`);
  }

  if (problems.length === 0) return { allow: true };

  const owner =
    typeof data.account_owner === "string" && data.account_owner.trim() !== ""
      ? `the account owner (${data.account_owner.trim()})`
      : "the account owner";
  const action = tool === "customer-mail.send_message" ? "Sending this message" : "Saving this draft";

  return {
    allow: false,
    reason: `${action} was stopped because ${problems.join("; ")}, so correct the price or claims and then ask ${owner} to approve the message, as approval alone does not lift this block.`,
  };
}
