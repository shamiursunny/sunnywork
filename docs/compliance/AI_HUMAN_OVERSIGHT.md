# AI human oversight and workflow safeguards

**Status:** Governance requirements and current product gap assessment.

## Current source observations

Sunnywork exposes AI completion, extraction, sentiment, evaluation and agent modules. Workflow outputs can be mapped into HTTP, browser, messaging and other action modules. The source reviewed does not establish a universal human-approval gate between AI output and downstream actions.

The application therefore must not be described as providing guaranteed human oversight for every AI-assisted workflow.

## Minimum oversight design requirements

Before a workflow can be used for consequential or externally visible actions, the product owner should define and test:
1. **Review point:** a human sees the relevant AI input/output and the exact proposed action.
2. **Context:** the reviewer can inspect source material, data provenance and uncertainty/limitations.
3. **Control:** the reviewer can approve, reject or edit before the action executes.
4. **Accountability:** the reviewer identity, time, decision and action outcome are recorded where appropriate.
5. **Override:** a human can stop, correct or reverse an action where feasible.
6. **Escalation:** low-confidence, conflicting, sensitive or high-impact cases route to a qualified person.
7. **Testing:** representative, adversarial and edge cases are tested before release and after material model changes.

## Interim operating rule

Until product-level approval gates are built and tested, customers must keep human review outside the automated workflow before AI-generated content is used for decisions affecting people or triggers a consequential external action. This is an interim policy instruction, not a technical enforcement control.

## Product gaps

- No general AI output approval gate was identified in the reviewed workflow engine.
- No risk-based use-case classification is enforced in the builder.
- No central model/provider registry is enforced at runtime.
- No evidence reviewed establishes systematic bias, robustness or accuracy testing across customer contexts.
- No universal provenance or explanation record is generated for AI-assisted decisions.
- No reliable audit guarantee exists for all workflow events; the current audit helper suppresses write failures.

## Release gate for new AI capabilities

A new AI feature or provider should not be released for high-impact use until intended purpose, user group, data categories, provider, jurisdictional triggers, foreseeable misuse, human oversight, monitoring and incident response have been reviewed and approved.
