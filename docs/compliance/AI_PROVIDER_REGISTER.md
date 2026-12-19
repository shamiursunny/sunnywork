# AI provider and model register

**Status:** Partially populated from source code. Production configuration and provider contracts have not been verified.

Use one record per provider/model/endpoint configuration. Do not put API keys, tokens, passwords or customer prompts in this register.

## Source-observed provider paths

| Provider path | Source-observed configuration | Evidence | Status |
|---|---|---|---|
| Maia / Pollinations | Server-side Pollinations chat endpoints; optional `POLLINATIONS_API_KEY`; default model identifier `openai` | `src/lib/make/server-fns.ts` | Endpoint observed; exact upstream model, account settings and contract evidence pending. |
| OpenAI-compatible | User-configured URI, model and API key; default URI points to OpenAI chat completions | `src/lib/make/server-fns.ts`, `src/lib/make/catalog.ts` | Configurable by customer; no single provider or model can be assumed. |
| Google Gemini | Gemini generateContent endpoint, user-configured key/model/URI | Same files | Endpoint observed; project-level settings and contract evidence pending. |
| Custom endpoint | User-configured OpenAI-compatible URI, model and key | Same files | Operator and data practices vary by endpoint; treat as unverified. |

## Required provider record

For every provider or endpoint used in production, complete:

- Legal provider name and service/product.
- Model name, version, region and deployment identifier where available.
- Sunnywork role and customer role for this processing.
- Data categories sent and purposes.
- Data location, transfer destinations and transfer mechanism.
- Retention, deletion, abuse monitoring and support-access terms.
- Whether prompts/outputs are used for training or service improvement, and opt-out status.
- DPA, subprocessor list, security documentation and contract owner.
- Rate limits, incident reporting contact and service continuity arrangements.
- Human oversight and customer-facing disclosures required.
- Date verified, source evidence, reviewer and next review date.

## Verification rule

Do not mark a provider as approved merely because a request succeeds. Approval requires current contract and configuration evidence, a data-protection assessment appropriate to the data and use case, and owner sign-off. A user-configured endpoint cannot be centrally approved by Sunnywork without knowing the endpoint operator and customer configuration.
