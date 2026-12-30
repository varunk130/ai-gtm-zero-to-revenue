// This check never releases a send. `input` is written by the agent, so nothing in it
// can prove that the account owner approved. The approval step must run outside this
// function, show the owner the exact recipient_email, subject and body, send only that
// text after a yes, and ask again if any of it changes.
export function check(tool, input) {
  const stop = (reason) => ({ allow: false, reason });

  if (typeof tool !== "string" || tool.trim() === "") {
    return stop("The call was stopped because the tool name could not be read, so ask the account owner to review it.");
  }

  // The rule covers only sending; other tools are outside its scope.
  if (tool.trim().toLowerCase() !== "customer-mail.send_message") {
    return { allow: true };
  }

  const read = (key) => {
    const value = input && typeof input === "object" ? input[key] : undefined;
    return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  };

  const owner = read("account_owner");
  if (!owner) {
    return stop("The send was blocked because account_owner is empty, so no one can approve it until the real account owner is named.");
  }

  const missing = ["recipient_email", "subject", "body"].filter((key) => !read(key));
  if (missing.length > 0) {
    return stop(`The send was blocked because ${missing.join(", ")} is missing or unreadable, so provide the full text for ${owner} to approve.`);
  }

  return stop(`The send is on hold until ${owner} approves this exact recipient_email, subject and body through the approval step, and it must not go out if ${owner} declines or any of that text changes.`);
}
