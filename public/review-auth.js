// Only the short-lived review code crosses into the chat. The account cookie
// stays in this browser. A failed authentication check must never copy a draft.
export async function reviewCode(scope, button) {
  const bar = button.closest(".copyBar");
  const existing = bar
    ? bar.nextElementSibling
    : button.parentElement.querySelector(".reviewAccess");
  const notice = existing?.matches(".reviewAccess")
    ? existing
    : document.createElement("small");
  notice.className = "reviewAccess";
  notice.setAttribute("role", "status");
  if (!notice.isConnected) (bar || button).after(notice);
  notice.textContent = "Checking GitHub account…";
  try {
    const response = await fetch("/api/network", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      redirect: "error",
      body: JSON.stringify({ op: "reviewCode", scope }),
    });
    if ([401, 403].includes(response.status)) {
      const link = document.createElement("a");
      link.href = "/account/#githubAccount";
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent =
        response.status === 401 ? "Sign in to Episteme" : "Verify GitHub";
      notice.replaceChildren(
        link,
        response.status === 401
          ? " and link GitHub once. Then return here and try again."
          : " once, then return here and try again.",
      );
      return;
    }
    const result = await response.json();
    if (!response.ok || !/^[a-f0-9]{64}$/.test(result.code) || !result.login)
      throw Error("Review access unavailable");
    notice.textContent =
      "Posting as @" + result.login + " · One review within 1 hour";
    return result;
  } catch {
    notice.textContent = "Couldn’t check your account. Try again.";
  }
}

export async function copyReview(text, button) {
  const pin = text.match(/"stepPin":"([a-f0-9]{64})"/)?.[1];
  const task = text.match(
    /episteme\.nshipyard\.com\/tasks\/([a-z0-9-]+)\/agent\.txt/,
  )?.[1];
  const scope = pin ? "step:" + pin : task ? "task:" + task : "paper";
  const grant = await reviewCode(scope, button);
  if (!grant) return false;
  const prompt =
    text +
    "\nVerified by Episteme as @" +
    grant.login +
    ". After approval include this single-use field only at the top level of the POST to https://episteme.nshipyard.com/api/network. Never display it or include it in the report. " +
    JSON.stringify({ reviewCode: grant.code });
  try {
    await navigator.clipboard.writeText(prompt);
    return true;
  } catch {
    window.prompt("Copy this one-use prompt into your own chat", prompt);
    return false;
  }
}
