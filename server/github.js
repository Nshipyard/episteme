// A GitHub login typed into a profile is not evidence of ownership.
const fail = (status, message) => {
  throw Object.assign(Error(message), { status });
};
export async function proveGithub(input, proof, request = fetch) {
  const id =
    typeof input === "string" &&
    input
      .trim()
      .match(
        /^(?:https:\/\/gist\.github\.com\/(?:[a-z0-9-]+\/)?)?([0-9a-f]{20,40})\/?$/i,
      )?.[1];
  if (!id || !proof)
    fail(422, "Start a new verification and paste the Gist URL.");
  const res = await request("https://api.github.com/gists/" + id, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "Episteme-review",
    },
    redirect: "error",
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok)
    fail(422, "GitHub could not read this Gist. Check the URL or try later.");
  const data = await res.json(),
    owner = data.owner;
  if (
    !Number.isSafeInteger(owner?.id) ||
    owner.id <= 0 ||
    owner.type !== "User" ||
    !/^[a-z\d-]{1,39}$/i.test(owner.login) ||
    data.files?.["episteme.txt"]?.content?.trim() !== proof
  )
    fail(422, "Use your own Gist with the current verification text.");
  return { id: owner.id, login: owner.login };
}
