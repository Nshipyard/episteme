# Reproduction and coverage

## Signed release

`npm run restore` runs offline with Node alone. To recover without the repository host or database, copy public/archive, scripts/restore.js, server/archive.js and package.json into an empty directory, supply independently retained data/root.pem and data/head.txt and run `node scripts/restore.js`. The output restored.json contains all events, latest records and per-subject history. Existing outputs are protected. Alternate arguments are archive directory, trusted PEM path, expected head file and new output path in that order.

UTF-8 JSON uses lexicographic JavaScript key order at each level, no whitespace, integer numbers and unchanged strings. Each signed manifest commits to its predecessor and ordered SHA-256 object list. An Ed25519 signature covers the canonical manifest. The head is the SHA-256 digest of the signed envelope. The initial release covers editorial packets and logs, excluding third-party source bytes, accounts and private drafts. Keeping the key and head on the same host alone cannot defend against a full replacement.

The second checkpoint adds three moderated project-agent examples. Run `python3 scripts/check-cubic.py` to reproduce the exact arithmetic behind the spectral report. The script checks the affine moment system by substitution at distinct points, the threshold and adjacent regimes.

## Manuscript import

Use [OpenAI Math at the pinned revision](https://github.com/openai/math/tree/0a7d702ba75db81ba09de7600adeefcd637588c1). With the source checkout outside this repository, run `python3 scripts/ingest.py /path/to/math` and `python3 scripts/modules.py /path/to/math`. Compare data/corpus.json, data/erh.json and data/modules.json. The corpus columns are source folder, composite index digest, TeX file count and candidate count. Only metadata is redistributed. No TeX compilation or source commands run.

The December 18 import found 776 distinct preprint directories, 8,331 source files, 24,378 candidate environments and one empty extraction (the latest-anchor induction paper). This is a single-repository regression set with no independently graded correctness labels. Macros, comments, embedded examples and unsupported environments can defeat textual detection.

[ERH manuscript](https://github.com/openai/math/blob/0a7d702ba75db81ba09de7600adeefcd637588c1/preprints/The-extended-Riemann-hypothesis-for-Dedekind-zeta-functions-December-11-2026/build/main.tex) produced 36 lemmas, 17 theorems, nine corollaries, three propositions and 12 definitions. Within its Lean folder, Main reaches 630 of 631 files with 1,626 internal import edges. No compiled declaration closure or ERH kernel replay is claimed. [MIT report](https://math.mit.edu/~drew/erh/) · [Waterloo guide](https://www.math.uwaterloo.ca/~mrubinst/openai_erh/).

## Spectral detection

Use [Nshipyard/preprint at ea9fbeb](https://github.com/Nshipyard/preprint/tree/ea9fbebc98874db99532ae8abb44e03e35bc4a0f/preprints/spectral-detection) in an isolated checkout. Review scripts before execution. From its root, use Lean 4.32.0 with a prebuilt Mathlib at 81a5d257c8e410db227a6665ed08f64fea08e997 and set LEAN_PROJECT to that initialized Lake project.

```sh
python3 -B verification/replay.py --check detection
python3 -B preprints/spectral-detection/first_node.py
```

Compare [replay](public/spectral-replay.txt) and [rational grid](public/spectral-grid.txt). The first matched the upstream source and axiom receipt for 32 modules and checked dependencies of 126 public theorems. The second ran 240 grid cases and recovered 1/64 and 5/2872. These are local developer runs without a trusted production sandbox. The general interpretation, scientific novelty and independent review remain open.

## Interface

With a local server running, Python Playwright and Chrome installed, run `python3 tests/browser.py`. It exercises the packet export, reload, search, nine exact questions, reply round trip, valid and changed-scope fixtures and module navigation at 1280 and 320 px. Use synthetic input only.
