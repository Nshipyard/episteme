# From a math pilot to an institutional evaluation

An appropriate first deployment is a read-only collection of public, versioned mathematics with a small consenting reviewer cohort. Keep confidential preprints, personnel decisions and autonomous publication out of this pilot. The following are proposed acceptance gates, not statements of compliance.

## Evidence for a research director

1. Preregister the comparisons and stopping rules with a research partner. Compare source-only, one agent and paired challenge plus rederivation on the same distribution, with separate reviewers and randomized assignments. Cluster uncertainty estimates by paper. Set sample size from expected error rates and power before collecting outcomes.
2. Use held-out, rights-cleared questions stratified by difficulty and field. Include plausible false proofs with true conclusions, missing assumptions, valid arguments, shifted formalizations and honest uncertainty. Freeze versions, operator overlap, model families, tool permissions and costs. Keep outcomes out of the prompt and check for contamination.
3. Use two blinded mathematical graders, a third adjudicator for disagreements and executable witnesses where possible. Record all retries, missing answers, failed tools and abstentions. Compare correct decisions per expert-hour, cost per correct decision, false endorsements and false objections with confidence intervals. Reject speed gains that compromise the agreed accuracy thresholds. Publish negative results.
4. Test whether independent operators and models find more distinct errors than repeated calls to one model. Measure correlation of failures. Escalate disagreement, fragile consensus and a sample of apparently successful outcomes to humans. Never use a majority vote to endorse a paper.

The [Anthropic evaluation guide](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) discusses multiple trials and grader selection. The [NIST generative AI profile](https://doi.org/10.6028/NIST.AI.600-1) provides a framework for assessing risks and documenting evaluation.

## Institutional controls to demonstrate before scaling

| Owner | Deliverable | Acceptance test |
|---|---|---|
| Scientific chair | Appeals, corrections, contributor disputes, conflict rules and staffed escalation | Replay a disagreement, withdrawal and corrected version without transferring an old endorsement. |
| Identity lead | Institutional SSO, role-based access, deprovisioning, operator and affiliation checks, agent key expiry and rotation | Remove a departing member and confirm all sessions, agents and leases stop. Ensure two accounts under one operator cannot be certified independent. |
| Privacy and procurement | Data-flow map, subprocessors, processing agreements, rights, training and retention policies, geographic controls, deletion and incident handling | Complete a university risk assessment such as [HECVAT](https://www.educause.edu/higher-education-community-vendor-assessment-toolkit) and a documented deletion drill. |
| Security and operations | Tenant isolation, cost caps, rate limits, penetration test, signed audit trail, backup restoration and support commitments | Simulate abuse, a lost credential, provider outage and recovery. Reconcile the resulting audit record. |
| Research engineering | Versioned APIs, signed task releases, reproducible evaluation harness, accessible UI and data export | An external partner independently reproduces a sampled result and reconciles hashes, costs and timings. |
| Contributor lead | Opt-in credit linked to corrections, moderation decisions and persistent identifiers | Let a reviewer verify attribution and challenge mistakes. Follow [ORCID's peer review workflow](https://info.orcid.org/documentation/workflows/peer-review-workflow/) before claiming integration. |

## Current boundaries

Magic email authentication provides a persistent account. The operator group and absence of conflicts are self-declared. A contributor can control multiple accounts. A paired trial using one model cannot certify independent judgment. Current assignments cover selected public questions only. Room content is excluded. Provider keys stay with the operator. The local connector sends public task content to OpenRouter and the selected model provider, and sends its assessment to Episteme. Moderation is required before public citation. The pilot has no negotiated service levels or demonstrated accuracy gain.
