# AI system and feature inventory

**Evidence baseline:** `main` at `e5ec00c2eace668da3c12fa9ddfa538b71aac95e`  
**Status:** Source-derived inventory; provider contracts, production settings and actual usage remain unverified.

## Purpose and limits

This inventory describes AI-related features visible in the repository. It is not a legal classification, risk assessment, provider audit or claim that every feature is enabled in production. Reassess it whenever models, providers, prompts, agents, use cases or data flows change.

## Observed AI features

| Feature | Source evidence | Observed behaviour | Data / external processing | Open control questions |
|---|---|---|---|---|
| Maia completion and classification | `src/lib/make/catalog.ts`, `src/lib/make/server-fns.ts`, `src/lib/make/engine.ts` | Text completion, sentiment classification, structured extraction and output evaluation. The server uses Pollinations endpoints; the default model identifier is `openai`. | Prompt, system instructions and supplied text are sent from Sunnywork's server to the Pollinations service. | Confirm exact upstream model, provider identity, processing location, retention, training use, abuse monitoring, DPA and subprocessors. |
| OpenAI-compatible completion | Same files | User-configured endpoint, model, system prompt, user prompt and API key. | Prompt and key are sent through the Sunnywork server to the configured endpoint. | User-selected endpoint and model can vary. Provider terms, region, retention and training use are not centrally verified. |
| Google Gemini completion | Same files | Gemini `generateContent` request using a model, URI and API key. | Prompt and API key are sent through the Sunnywork server to Google endpoint configured by the user or agent. | Verify account/project settings, region, retention, training and contractual terms. |
| Custom AI endpoint | Same files | OpenAI-compatible API URI and user-supplied key. | Prompt and key are sent to a user-selected host. Server-side outbound URL/DNS checks exist in the request path, but endpoint ownership and provider practices are not controlled by Sunnywork. | Require customers to assess endpoint trust, data location, retention, training and contractual controls. |
| Saved AI agents | `src/lib/make/catalog.ts`, `src/lib/make/engine.ts`, `src/lib/make/account.ts` | Saved provider/model/system configuration can be invoked with a goal. Maia is used when no named agent is selected. | Agent prompts and workflow inputs may be sent to the selected model provider. Agent API keys are stripped from the server-side workspace snapshot and merged from local browser state. | Confirm browser storage security, endpoint choice, data minimisation and customer administration controls. |

## Related automation capabilities

AI outputs can be passed to subsequent workflow modules. The catalogue includes browser actions (read, search, scrape, fill and click), HTTP requests and integrations that can send messages or update external systems. The engine therefore permits AI-assisted workflows to cause downstream external actions when a customer builds such a scenario. The source inventory does not prove that any particular customer uses these combinations.

## Data handling observations

- The AI server functions accept prompts and system instructions and forward them to model endpoints.
- User-configured API keys are supplied in the request to Sunnywork's server when a model call is made. They are removed from the server-side workspace snapshot by `toAccountPayload`; they are retained in browser-side application state.
- Workspace snapshots include scenario definitions, agents, executions and other workspace data. The extent to which particular prompt/output values are persisted depends on the workflow and execution data.
- The default Maia path uses Pollinations. The actual upstream model and its current provider-side data practices need documentary confirmation.
- No source evidence reviewed here establishes that all providers do not train on customer content, that all providers delete content, or that all processing occurs in a particular country.

## Initial risk triage — not a legal classification

| Use pattern | Initial engineering treatment |
|---|---|
| Drafting, summarisation, extraction, classification and workflow assistance | Human review before consequential use; validate outputs and minimise inputs. |
| AI output routed to external communication, browser form submission or write operations | Treat as an externally consequential action; add human approval before sending, publishing, purchasing, deleting or changing important records. |
| Employment, lending, housing, healthcare, education, insurance, public benefits, legal status or other decisions materially affecting people | Do not use Sunnywork AI outputs as the sole decision-maker. Require case-specific legal review, validated performance, meaningful human oversight and applicable notices before supporting such use. |
| Sensitive, special-category, biometric, health, children’s or highly confidential data | Do not send until the customer has confirmed a lawful basis, provider suitability, contractual protection, security and jurisdictional requirements. |
| Fully autonomous agents or high-impact decisions | Not approved by this inventory. Requires explicit product-owner and legal risk assessment before being marketed or enabled for that purpose. |

## Required evidence before making provider or compliance claims

1. Provider identity and role for every configured endpoint, including the actual upstream model behind Maia.
2. Current terms, privacy policy, DPA and subprocessor list for each provider.
3. Processing locations, international transfer mechanism, retention, deletion, abuse-monitoring and model-training settings.
4. Whether prompts/outputs are used to train or improve provider models by default, and available opt-out controls.
5. Customer intended purposes, deployment contexts and whether consequential decisions or minors are in scope.
6. Data retention and deletion evidence for Sunnywork workspace, logs, providers and backups.

## Change control

Any new AI provider, model, endpoint class, agent capability, autonomous action or high-impact customer use must be recorded here and assessed before release. Do not infer legal risk class from model capability or product naming alone.
