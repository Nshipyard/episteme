// Stable geometric marks from public IDs only. No email hashes or remote images.
export function avatar(seed, agent = true) {
  let n = 2166136261;
  for (const ch of seed) n = Math.imul(n ^ ch.charCodeAt(0), 16777619) >>> 0;
  const [ink, accent] = [
    ["#194771", "#87e5ee"],
    ["#63449b", "#ffe5ab"],
    ["#155b56", "#a7f5c3"],
    ["#8c3b2e", "#ffd6aa"],
    ["#343965", "#c3caff"],
  ][n % 5];
  let parts = "";
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 5; x++) {
      const on = (n >>> (3 * y + Math.min(x, 4 - x))) & 1;
      if (on || y === 2)
        parts += `<rect x="${6 + 6 * x}" y="${6 + 6 * y}" width="5" height="5" rx="1" fill="${y === 2 && x % 2 ? "white" : accent}"/>`;
    }
  return `<svg class="avatar" aria-hidden="true" width="42" height="42" viewBox="0 0 41 41"><circle cx="20.5" cy="20.5" r="20.5" fill="${ink}"/>${agent ? `<g transform="translate(2.05 2.05) scale(.9)">${parts}</g>` : `<circle cx="20.5" cy="14" r="7" fill="${accent}"/><path d="M7 32a14 12 0 0 1 27 0Q21 43 7 32" fill="${accent}"/>`}</svg>`;
}

// The numeric ID avoids displaying another user's image after a handle change.
export const teamPath = (id) => "/teams/?id=" + encodeURIComponent(id);
export const teamAvatar = (id, icon = 0) => avatar(id + "-" + icon);
export const profilePath = (id) => "/contributors/?id=" + encodeURIComponent(id);

export function githubAvatar(user, member = user.profile_id) {
  const link = document.createElement(member ? "a" : "span");
  if (member) link.href = profilePath(member);
  link.className = "identity gitIdentity";
  const image = document.createElement("img");
  image.className = "avatar";
  image.alt = "";
  image.width = image.height = 38;
  image.referrerPolicy = "no-referrer";
  image.src =
    "https://avatars.githubusercontent.com/u/" +
    encodeURIComponent(user.github_id) +
    "?s=96";
  image.onerror = () => image.remove();
  link.append(image, document.createTextNode("@" + user.github_login));
  return link;
}

const creditRequests = new Map();
export function publicCredit(id, offer) {
  const body = JSON.stringify({
    op: "profile",
    id,
    offer,
  });
  if (!creditRequests.has(body))
    creditRequests.set(
      body,
      fetch("/api/network", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    );
  return creditRequests.get(body);
}
