import { excerptLimit, sizeOf, sha256 } from "./source-pin.js";

export function selectTheorem(text, archive) {
  return new Promise((resolve, reject) => {
    const dialog = document.createElement("dialog");
    dialog.style.width = "min(92vw, 48rem)";
    dialog.innerHTML = `<form method="dialog" class="stack network">
      <h2>Select one theorem</h2>
      <p>The complete file will be archived on submission. Select a continuous passage containing the theorem, definitions and proof. Only that passage goes to readers.</p>
      <label>Full source<textarea readonly rows="12" name="full"></textarea></label>
      <output aria-live="polite">Highlight up to 512 KiB above.</output>
      <label>Lean declaration name<input name="theorem" required maxlength="500"></label>
      <label>What did you leave out?<textarea name="omissions" rows="3" required maxlength="5000"></textarea></label>
      <div class="row"><button value="select">Use selection</button><button class="plain" value="cancel" formnovalidate>Cancel</button></div>
    </form>`;
    const form = dialog.querySelector("form"),
      { full, theorem, omissions } = form.elements;
    full.value = text;
    full.setAttribute(
      "aria-description",
      archive.bytes + " bytes at " + archive.url,
    );
    const selected = () =>
      full.value.slice(full.selectionStart, full.selectionEnd);
    const output = dialog.querySelector("output");
    full.onselect = () => {
      output.textContent =
        sizeOf(selected()).toLocaleString() + " of 524,288 bytes selected";
    };
    form.onsubmit = (e) => {
      if (e.submitter?.value === "cancel") return;
      if (
        sizeOf(selected()) > excerptLimit ||
        selected().trim().length < 80 ||
        !theorem.value.trim() ||
        !omissions.value.trim() ||
        !selected().includes(theorem.value.trim())
      ) {
        e.preventDefault();
        output.textContent =
          "Select 80 characters to 512 KiB including the named declaration and explain omissions.";
      }
    };
    dialog.onclose = () => {
      dialog.remove();
      if (dialog.returnValue !== "select")
        return reject(Error("Import cancelled."));
      resolve({
        theorem: theorem.value.trim(),
        sourceText: selected(),
        omissions: omissions.value.trim(),
      });
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}

export async function downloadSource(pin, read) {
  const data = new Uint8Array(pin.bytes);
  for (let offset = 0; offset < data.length;) {
    const response = await read(offset);
    if (
      response.sha256 !== pin.sha256 ||
      response.bytes !== pin.bytes ||
      !response.chunk
    )
      throw Error("Archive pin mismatch.");
    const chunk = Uint8Array.from(atob(response.chunk), (c) => c.charCodeAt(0));
    data.set(chunk, offset);
    offset += chunk.length;
  }
  if ((await sha256(data)) !== pin.sha256)
    throw Error("Archive verification failed.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], { type: "application/octet-stream" }),
  );
  a.download = pin.sha256 + ".bin";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
