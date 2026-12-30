const GUARDED = ["customer-mail.save_draft", "customer-mail.send_message"];

// One plain address only: no lists, display names or placeholders.
const EMAIL = /^[^\s@,;<>()"]+@[^\s@,;<>()"]+\.[^\s@,;<>()".]+$/;

function stop(problem) {
  return {
    allow: false,
    reason: `Message blocked because ${problem}; ask the account owner to check the customer's records, noting that a legal hold can only be lifted by your legal team and a no-email request only by the customer.`,
  };
}

export function check(tool, input) {
  if (typeof tool !== "string" || tool.trim() === "") {
    return stop("the tool name could not be read");
  }
  if (!GUARDED.includes(tool.trim().toLowerCase())) {
    return { allow: true };
  }

  try {
    if (input === null || typeof input !== "object" || Array.isArray(input)) {
      return stop("the message details could not be read");
    }
    const read = (key) =>
      Object.prototype.hasOwnProperty.call(input, key) ? input[key] : undefined;

    const noEmail = read("no_email_request");
    if (noEmail === true) return stop("the customer or contact asked for no email");
    if (noEmail !== false) return stop("the no-email status is missing or unreadable");

    const hold = read("legal_hold");
    if (hold === true) return stop("the account is under a legal hold");
    if (hold !== false) return stop("the legal hold status is missing or unreadable");

    const email = read("recipient_email");
    if (typeof email !== "string" || !EMAIL.test(email.trim())) {
      return stop("the recipient email is empty or is not a single valid address");
    }

    return { allow: true };
  } catch {
    return stop("the message details could not be read");
  }
}
