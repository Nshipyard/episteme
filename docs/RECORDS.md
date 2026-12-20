# Collection checklist · provisional v2

The local schema follows the December 19 brief. The referenced v02 plan was unavailable.
Confirm the provisional meanings before accepting verification. Never infer a verified field from a draft import.
Run the trusted operator command `node scripts/records.js import data/records-v2.json` with DATABASE_URL.
Run without arguments for computed status. Imports are atomic and idempotent. For more evidence run `node scripts/records.js revise pairs.json`. Increment revision on each changed record, starting at 2.
The importer archives the previous JSON and rejects changed pins. New sources need new IDs.
C6, C7 and C8 require passed, audited and matched respectively, each with the proof digest and an HTTPS evidence source.
For each human check run `node scripts/records.js sample PROOF_ID HUMAN pass|fail PAIR_PIN` with the current reported pin.
Only trusted operators may import independently checked evidence. This tool cannot authenticate a checker's assertion.

- Slice 0 has ten source pairs and zero ready proofs. Original questions come from each linked Erdős page's content block.
  The quote hash covers trimmed, entity-decoded text. The first import omitted HTML line break tags.
  The formal pin uses the linked Formal Conjectures revision and lean-toolchain.
  All ten downloaded proof files matched the existing SHA-256 pins. These checks leave semantics and replay open.
  For 189 the pinned theorem negates the parallelogram variant. Check polarity before adopting the older summary.
- Slice 1 froze 35 pending proof entries on 2026-12-20 UTC from https://lefttosolve.com/api/solved.
  The selection uses pending outcomes and IDs beginning with Erdos or erdos-. The queue file records each gap.
  Visible automatic hints come from https://lefttosolve.com/review. Unknown means unavailable in that view.
  Known alerts come first, then oldest. This snapshot alone cannot supply 80 ready records.
- Slice 2 has ten provisional pairs in data/named-drafts.json. All need original quotations and independent checks. The Dittert bundle is unavailable. No external report was filed.
- Hold slice 3 until launch. New arrivals then precede the remaining backlog.

A1 identifies the problem. A3 stores its quotation and hash.
B1 through B4 hold the formal reference, declaration, file digest and environment.
C1, C2 and C4 hold the proof URL, pinned statement and digest.
C6 through C8 require kernel, axiom and match evidence.
D1, D3 and D4 describe target, comparison and disputed relation. An unresolved objection blocks readiness.
E1 selects earlier result or none found. Supply E2 with a dated citation or E3 with source/query pairs.
F1 records credit. Independent checkers must supply field-level identity, group, source and date.
Sample only ready proofs. Record human decisions in record_samples. The last 50 must cover distinct proofs with at most one failure.

See [Local result audits](AUDITS.md) for the Davis and Left to Solve operator workflows. These records are independent of upload receipts and the v2 readiness gate.
