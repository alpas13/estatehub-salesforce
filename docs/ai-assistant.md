# Property assistant (optional AI module)

Natural-language property search for signed-in portal users. The core site and catalog do not depend on it.

## How it works

1. `estatePropertyAssistant` (LWC, portal home) sends the query to `PropertyAssistantController.suggest`.
2. `LlmService` calls an OpenAI-compatible chat completions endpoint and asks for structured criteria only
   (deal type, property type, city, max price, min bedrooms). Allowed picklist values are read from the schema
   and unknown values returned by the model are dropped.
3. `PropertyService.searchByCriteria` maps the criteria onto the catalog filters and runs the regular catalog search.
4. The panel shows the matches as property cards. Failures reach the user as one friendly message; the reason is logged server-side.

## Configuration

| What        | Where                                                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Endpoint    | Named Credential `OpenAI_LLM` (any OpenAI-compatible provider)                                                                                   |
| API key     | External Credential `OpenAI_Ext`, principal `OpenAIPrincipal`, parameter `ApiKey` — never in the repository                                      |
| Model       | Custom Metadata `LLM_Setting__mdt`, record `Default`, field `Model__c`                                                                           |
| User access | Permission set `EstateHub_Assistant` (endpoint class + credential principal), assigned to new portal users by the flow `Assign_Assistant_Access` |

Set the key from the environment:

    LLM_API_KEY=<key> npm run ai:credential

or on a fresh org: `WITH_AI=true LLM_API_KEY=<key> bash scripts/orgInit.sh`.

Switching provider = Named Credential URL + `Model__c`; no Apex change.

## Native Salesforce AI (Agentforce / Einstein) — not implemented

- Would provide: a built-in property-matching agent or generated listing descriptions.
- Requires: Agentforce / Einstein licenses and an org that has them; not available in a standard developer or scratch org.
- Status: **not implemented (not licensed)**. Nothing in this project depends on it.
- Extension point: `PropertyAssistantController` could delegate to such a provider behind the same
  `suggest -> {criteria, matches, message}` contract. The panel already has a license-note state
  (`mode = agentforce`) that shows a notice and makes no call.
