# EstateHub — a PropTech portal on Salesforce

A real-estate portal built on **Experience Cloud (Enhanced LWR)**: visitors browse and search
properties, see them on a map and request viewings; registered buyers keep favorites, make offers
and follow their requests in a personal dashboard; agents work the leads inside Salesforce.

**Live demo:** [EstateHub on Experience Cloud](https://fun-inspiration-6509-dev-ed.scratch.my.site.com/estatehub) — browse as a guest, or click **Sign up** to try the buyer portal.
The demo runs on a scratch org that is rebuilt every 30 days, so the link may change.

## Highlights

- **Security first:** every query and DML runs in an explicit access mode; guests get least
  privilege; each buyer sees only their own records through a sharing set. A static scan in CI
  keeps these rules from regressing.
- **Spam-resistant lead form:** server-side field allowlist, validation, honeypot, per-address
  rate limit and duplicate protection through a unique key.
- **Accessible:** Lighthouse accessibility 100 on the catalog and the property page; keyboard
  paths, focus management and visible focus throughout.
- **Reproducible:** one command builds a working org from scratch (`npm run org:init`) and stops
  on the first failed step.
- **Optional AI search:** natural-language property search through any OpenAI-compatible provider.

## Architecture

| Layer       | What is used                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| UI          | 37 Lightning Web Components on an Enhanced LWR site, SLDS 2 styling hooks, own design tokens             |
| Apex        | Thin `@AuraEnabled` controllers → services → selectors; trigger handlers for data integrity              |
| Automation  | Record-triggered Flows (offer status follow-up, viewing-request logging, assistant access)               |
| Integration | Named / External Credentials; OpenStreetMap Nominatim geocoding; LLM chat completions                    |
| Content     | Salesforce CMS for buyer guides (optional module)                                                        |
| Quality     | Apex tests, Jest, ESLint, Prettier, SLDS Linter, security scan — all in GitLab CI on a fresh scratch org |

## Data model

- `Property__c` — a listing (price, type, deal, rooms, address, geolocation, sanitized rich-text description, unique URL slug)
- `Property_Image__c` — photos, master-detail to the property, exactly one cover image
- `Viewing_Request__c` — a lead from the public form, owned by a queue
- `Offer__c` — a buyer's offer on a property
- `Favorite__c` — a buyer's saved property
- Buyers are portal users linked to a `Contact`; their records are matched through `Contact__c`

## Getting started

Prerequisites: Salesforce CLI, Node.js 22, Python 3, an authorized Dev Hub.

```bash
npm ci
sf org login web --set-default-dev-hub
npm run org:init -- EstateHub 30          # alias, lifetime in days
```

Optional modules:

```bash
WITH_CMS=true npm run org:init -- EstateHub 30                          # buyer guides
WITH_AI=true LLM_API_KEY=... npm run org:init -- EstateHub 30           # AI search
```

The API key is read from the environment and written into the org's External Credential; it is
never stored in the repository.

Quality checks:

```bash
npm run lint             # ESLint + Prettier + SLDS Linter
npm run scan:security    # sharing, query access mode, secrets
npm run test:unit        # Jest
sf apex run test --code-coverage --result-format human --wait 30
```

## Skills demonstrated

| Skill                                                                               | Where to look                                                                                          |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Apex in user mode, explicit system mode only where intended                         | `PropertySelector`, `OfferController`, `ViewingRequestController.OwnerAssigner`                        |
| Sharing model: private OWD, criteria rule for guests, sharing set for buyers        | `sharingRules/`, `sharingSets/`, `PortalControllerTest`, `PortalIsolationTest`                         |
| Trigger handlers, bulk-safe                                                         | `PropertyTriggerHandler` (unique slugs, SEO URLs), `PropertyImageTriggerHandler` (single cover)        |
| Input hardening                                                                     | `ViewingRequestController` and its tests (allowlist, honeypot, rate limit, duplicates)                 |
| Callouts with Named Credentials and mocks                                           | `GeocodingService`, `NominatimProvider`, `LlmService`, `NominatimMock`                                 |
| LWC: wire and imperative Apex, Lightning Message Service, dialogs, focus management | `estatePropertyCatalog`, `estateFavoritesCounter`, `estateViewingRequestForm`, `estatePropertyGallery` |
| Flows                                                                               | `Offer_Status_Change`, `Assign_Assistant_Access`, `OfferStatusFlowTest`                                |
| Experience Cloud LWR: guest access, self-registration, CMS                          | `digitalExperiences/`, `ManagedContentController`                                                      |
| Testing                                                                             | Apex (88 tests, 88% coverage), Jest for every logic-bearing component                                  |
| CI/CD                                                                               | `.gitlab-ci.yml`, `scripts/orgInit.sh`, `scripts/security-scan.mjs`                                    |

More on the AI search: [`docs/ai-assistant.md`](docs/ai-assistant.md).

## Demo data

All properties, people and requests are synthetic. Map data © OpenStreetMap contributors.
