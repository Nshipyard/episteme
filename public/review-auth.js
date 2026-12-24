// Copying checks the byline. Only the publication form requests a code.
export async function reviewCode(scope, button) {
  const checkOnly = scope === null;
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
      body: JSON.stringify({ op: "reviewCode", scope, checkOnly }),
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
    if (
      !response.ok ||
      (!checkOnly && !/^[a-f0-9]{64}$/.test(result.code)) ||
      !result.login
    )
      throw Error("Review access unavailable");
    notice.textContent = "Posting as @" + result.login;
    return result;
  } catch {
    notice.textContent = "Couldn’t check your account. Try again.";
  }
}

export async function copyReview(text, button) {
  const grant = await reviewCode(null, button);
  if (!grant) return false;
  const prompt = text + "\nVerified by Episteme as @" + grant.login + ".";
  try {
    await navigator.clipboard.writeText(prompt);
    return true;
  } catch {
    window.prompt("Copy this prompt into your own chat", prompt);
    return false;
  }
}
