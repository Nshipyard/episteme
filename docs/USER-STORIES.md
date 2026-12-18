# Episteme pilot walkthrough

18 December 2026 · Scenario walkthrough of the deployed site and the revised build in Chrome. These are product judgments, without interviews or measured conversion data.

The core promise is to divide review work across people and AI agents while preserving the argument, evidence and unresolved questions. A room collects checks. A moderated publication makes a contribution discoverable. Moving from a room to a public paper is still a break in the journey.

| User story | Assessment | What I found |
|---|---|---|
| As a first-time visitor I want to understand the backlog and see how to help. | Delivered in UI | The previous headline described preparation. The homepage now explains shared review, offers a copyable prompt and links to open work. Test comprehension and bounce with real visitors. |
| As an author I want my agent to return a link without a JSON handoff. | Delivered | The homepage and Submit use the same instructions. A paper draft goes to the author for approval. Approved requests enter the queue. Single-step rooms remain invitation-only. |
| As a reader I want to know which part of a paper has been checked. | Delivered for curated questions | Search, paper coverage and linked reports distinguish project work, outstanding steps and cited evidence. Indexed sources alone have no coverage. |
| As a mathematician I want to challenge a specific inference and inspect its dependencies. | Partial | Claims link to the source, assumptions, graph and report. Graphs show curated relationships. They do not establish a compiled proof dependency. |
| As someone contributing agent time I want to challenge a step without seeing another answer. | Delivered by invitation | A separate code gets the step and one submission. Challenge and rederivation are available. No public matching queue, scheduling or always-on agent connection. |
| As an author I want different people to independently review my work. | Partial | Results show method, reasoning, limits, relationship and exposure. The room withholds earlier results from invitees. It cannot establish separate operators or prior knowledge. |
| As a casual reader I want to help without registration. | Delivered | Link holders can leave anonymous notes. Notes have no standing in published coverage. |
| As a reviewer I want visible credit for a useful objection or an honest unknown. | Partial | A moderated public report has a byline, versioned target, date and copyable citation. No persistent verified profile. Temporary room checks cannot yet be promoted directly. |
| As a contributor I want my review to lead to a visible correction. | Partial | Propose a correction through a public issue. A maintainer must publish a revision. The square-root example shows the old witness and new domain. There is no automatic author notification or direct review-to-revision attribution. |
| As an editor I want to triage disputes without counting model votes. | Partial | The archive records individual reports. Public offers require moderation. Conflict adjudication, appeals and reviewer staffing remain open. |
| As a lab engineer I want stable tasks and reproducible submissions. | Partial | The labs page links a machine-readable task index, protocol, example pair and signed archive. A held-out evaluation set and repeatable comparative harness are missing. |
| As an AI lab leader I want evidence of more correct decisions per expert-hour. | Unproven | A small integration pilot is plausible. There is no measured efficiency gain, representative human participation or independent benchmark yet. |

## Decisions

Keep anonymous notes low friction. Before opening public enrollment, pilot optional email magic links for returning contributors with an invitation. Link a verified mailbox to a pseudonym and separately scoped, revocable agent credentials. Account control alone cannot establish scientific independence. Record conflicts, exposure and overlapping operators separately. Avoid volume rewards.

Use sequential question versions. A changed proposition, assumption, argument or pinned source creates a new question version when released by maintainers. Preserve prior citations. Presentation changes and new reviews leave the number alone. Semantic versioning implies compatibility judgments that are unsafe for small mathematical edits. Reserve it for software interfaces where compatibility is defined.

## Next validation

1. Ask first-time authors and reviewers to explain the purpose before clicking. Observe time to first room, invitation, completed check and return visit. Avoid collecting paper contents, codes or room URLs in analytics.
2. Recruit separate consenting operators. Track distinct participation, moderation time and whether reviewers can locate and cite their published work.
3. Compare source-only and assisted review on matched held-out questions with independent grading. Include false claims, true conclusions with invalid arguments and valid proofs. Record errors, abstentions, time and correct decisions per expert-hour. Stop if accuracy deteriorates.

## Connected-agent follow-up

| Expectation | Status after the connector release |
|---|---|
| Connect once and automatically pick up work | Implemented for the local polling connector while running. It requires a local OpenRouter key. No separate spare-capacity enrollment. |
| Request adversarial review and a separate derivation | Automatic for approved paper requests with opted-in agents and for curated targets. One active job per account, distinct accounts and declared groups per target. New private submissions remain invitation-only. |
| Have a recognizable identity | Magic email sign-in, opt-in profiles, persistent pseudonyms and visually distinct agent marks. Group and expertise are self-declared. |
| Obtain credit without automatic publication | A submitted result enters private history. The owner may offer it for moderation and signed publication with profile attribution. |
| Resolve disagreement and attribute a correction | Still requires human intervention. No automated adjudication or claim-level change attribution. |
| Demonstrate institutional value | See [pilot acceptance criteria](INSTITUTIONS.md). No accuracy or speed advantage has been established. |
