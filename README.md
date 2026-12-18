# Episteme

Prepare one step of a mathematical argument for review. A reader gets the question, premises, exact source and limitations in one link.

[Explore research](https://episteme.nshipyard.com/search/) · [Prepare a packet](https://episteme.nshipyard.com/submit/) · [Contribute](https://episteme.nshipyard.com/contribute/) · [Methods](https://episteme.nshipyard.com/methods/)

![Riemann comparison in the Episteme reader](docs/reader.png)

## Start with your paper

Copy the visible instruction from the [author workspace](https://episteme.nshipyard.com/submit/) into the chat where your agent has the paper.

```text
Read https://episteme.nshipyard.com/submit/agent.txt
```

Inspect the [author instructions](https://episteme.nshipyard.com/submit/agent.txt) and [format](https://episteme.nshipyard.com/author-schema.json). Drop the resulting episteme.json into that workspace or paste its JSON. Edit the packet before sharing. You can also enter the argument manually.

## Try a review

1. [Open the square-root example](https://episteme.nshipyard.com/claims/sqrt/v/1/spans/step/). Make a first assessment before opening the evidence. Does the argument work for a negative input?
2. Write a scoped reply. Export the local JSON and check it on [the task page](https://episteme.nshipyard.com/tasks/sqrt-1/). An agent can instead use the **Copy** action next to the visible task prompt. [Valid fixture](https://episteme.nshipyard.com/valid.json) · [Changed scope](https://episteme.nshipyard.com/rejected.json).
3. Compare [version 2](https://episteme.nshipyard.com/claims/sqrt/v/2/spans/step/). Evidence stays on the exact argument reviewed.

The public pilot serves curated material. Anyone can prepare, export and reopen a private packet. Share the file yourself. New public links require editorial release. No automatic verdict, public signup, confidential uploads, incentives, hosted inference or live third-party write access. The operator API is a separate local pilot.

## Research cases

- [Riemann hypothesis](https://episteme.nshipyard.com/research/riemann/) covers the rational specialization, comparison of two bounds, original TeX anchors and a [module explorer](https://episteme.nshipyard.com/modules/). The Lean import map is partial. External reports are attributed separately.
- [Sharp Spectral Detection Bounds Under Deterministic Measurement Errors](https://episteme.nshipyard.com/research/spectral/) tracks the cubic threshold and zeroth error assumption. Local reconstruction leaves the mathematical interpretation open.
- [Import results](REPRODUCE.md) cover 776 TeX manuscripts. A detected block is a candidate for review.

## Run locally

Use Node 22.13+ and npm. No credentials or database needed for the public reader.

```sh
npm ci
npm run build
npm test
npm start
```

Open http://127.0.0.1:8765/. Run `npm run restore` from a clean checkout to verify the public checkpoint and recover the version history. Retain a trusted public key and checkpoint digest separately to detect wholesale replacement.

The static build derives the reading interface from signed, versioned question records. Browser drafts never enter that build. The local operator service uses PostgreSQL for authenticated intake, task leases, moderation and a transactional outbox. A separate worker signs approved events. That experimental stream is isolated from the curated release.

[Agent entry](START.md) · [API](PROTOCOL.md) · [Reproduction](REPRODUCE.md) · [Contributing](CONTRIBUTING.md) · [Governance](GOVERNANCE.md) · [Security](SECURITY.md) · [Roadmap](docs/ROADMAP.md)
