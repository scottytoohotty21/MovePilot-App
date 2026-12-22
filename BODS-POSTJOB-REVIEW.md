# BODS full write-back packet — v2 proposal

Peter / Scott: The first POST sender only covered cartons and furniture. This review branch expands it to the complete survey scope from the 21 December checklist, using current MovePilot records and existing calculations. It has not been connected to live Upload. No real BODS requests were sent.

## Files and test

- `bods-full-payload.js` — complete draft mapper, `buildBodsFullPostJobDraft(job, sequenceId)`; returns payload + review warnings. `buildBodsPostJobPayload(job, sequenceId)` enforces guards before POST.
- `bods-postjob.js` — existing transport, `postBodsJob(job, sequenceId, {fetchImpl, signal})`; combines `BODS_API_BASE_URL + "api/MovePilot/postjob"` and JSON-encodes the **full v2** object.
- `bods-postjob-sample.json` — both fictional sequence payloads plus review warnings (wrapper for inspection only).
- `bods-full-postjob-sequence-1.json` / `bods-full-postjob-sequence-2.json` — exact proposed request bodies (fictional, not authorised BODS records).
- `node tests/bods-postjob.test.cjs` — original carton validation and new full-packet mapping tests, mock HTTP success and failure. No network, no actual customer records, no writes to local job data.

Load app.js, then bods-full-payload.js and bods-postjob.js when developing against a test receiver. They are **not** included in the production index or called by live Upload, deliberately.

## Proposed contract

`POST /bodsapiweb/api/MovePilot/postjob` with `Content-Type: application/json`; one object per quote/sequence, no query-string data. Receiver should validate the caller's authority on both record identifiers. This is a proposal, not an agreed live BODS schema. All money expressed as integer GBP **pence**, volume as cubic feet, carry distance separately in metres and sequence mileage in whole miles.

| JSON path | Actual MovePilot data / proposed receiving behavior |
|---|---|
| schemaVersion, crmId, ref, bodquoteguid | v2; BODS enquiry GUID and existing BODS quote GUID, ref informative. Need Peter to return quote GUIDs on import or agree explicit creation. Local sequence ID not a BODS GUID. |
| customer | Salutation/rank as entered, first name, surname, homePhone, mobilePhone, email. Collection form fields take priority over the older customer object; intentional blanks are not backfilled. No separate rank field verified. |
| addresses.collection, addresses.delivery | Address lines 1–4, town separately, county, postcode, country. Line 2 uses editable road, legacy line2 fallback only if absent. Customer email is not a separate delivery contact. A delivery phone matching a customer phone is flagged as possibly imported fallback; do not guess. |
| addresses.*.access | Property/building type, vehicle access, floors, stairs, lift, distanceMetres and distanceText e.g. 20 Metres, parking/instructions. These are the existing risk/access fields; no separate Risk Assessment form or BODS field has been verified. |
| addresses.additionalAddresses | Sequence-linked extra collection/delivery, store and depot addresses with contact details if recorded; addressKey is a local correlation key ONLY. Peter must agree how to map existing/new BODS address rows. |
| sequence | packType, moveType, quoteType ID + label from app's BODS lookups; collectionStops, deliveryStops in order, mileage (whole road miles). These are distinct from costed/travel-leg mileage. |
| boxesByType, furnitureVolumeCuFt | AP→Odds, C/G→China, Book, Linen, Wardrobe; BODS calculates box volume and adds furniture volume. No combined volume and no room-by-room furniture inventory. |
| sequenceMaterials, jobLevelMaterials, unmappedPackaging | Picture pack; mattress bags and sofa covers from inventory; job-level extras keyed by existing material codes incl TV carton, bike box, wine dividers, edging, chips, golf club. Job-level material counts are not multiplied by sequences. Receiver must process job-level fields once/idempotently or require allocation. PBO/MFO/unknown packaging listed by type/count/volume for explicit mapping, not silently added to furniture. |
| exclusions | One grouped Excluded Items line, then What you need to do before the move with individual responsibility lines (standard, custom and automatic). Plain newline-separated text, BODS can render bullets. No quote-preview temporary edits persisted. |
| specialInstructions, quoteNotes | Dismantle/reassemble, export wrapping, crating, disconnection, included item notes and Crew Notes with headings; separately stored quote notes when present. Job-level crew/customer notes appear in sequence previews; Peter to confirm enquiry vs sequence write location, avoid duplication. |
| schedule | Operating branch; grouped day number/date, method type lookup ID where known, method/remarks, day part, vans/staff/hours, completion-day flag, nights out and overtime. Delivery access day/date/time separate; travel legs with stop references, miles, road type, minutes (confirm detailed route required). |
| costing.coreCosts, coreCostTotalPence | Existing cost lines with label, quantity, unit cost, line total; proposed BODS cost-type IDs when present from app lookup. Overtime/custom need confirmation. Vans, crew, mileage, consumables, cartons including picture packs, export wrap, nights out, overtime, crates and admin fees. Costing uses existing linked calculations on clone; no new core ledger for an uncosted survey. |
| costing.removalPriceBeforeVatPence | Saved removal price excluding VAT. Not a margin recommendation; availability and competitor data are not sent. |
| costing.moveProtect, costing.cpp | Adjustable rate and/or amount before VAT, defaults 12%/15%, manual override retained. No inferred acceptance, no automatic policy cap assumed. |
| costing.storageRental | Into Store only, selected container count, weekly rate per container and total before VAT. Modern BODS Into Store choice recognised in draft; live storage UI retains its legacy trigger and needs separate check. Storage remains separate from removal. |
| costing.optionalAddOns | Description, quantity 1, net, VAT %, VAT amount and gross; proposed Domestic/HHGDS/Rem defaults. Late Key Waiver / Settling In included when saved as priced add-ons; no separate preset fields verified. Existing nonstandard legacy VAT or unpriced items flagged. |

### Receiver decisions before live sending

- Confirm GUIDs, exact names/types, units, lookup IDs, add-on/insurance/cost type codes, VAT handling and missing-field behavior; omitted blank values mean **do not write/clear** in this proposal. Explicit zero numeric values are preserved when recorded; zero carton counts are intentional counts in a nonempty sequence, not delete commands. Never apply a default or null for omitted fields. Empty lists are review data and should not delete existing rows until replacement semantics are agreed.
- Customer/core addresses and job-level materials may be repeated for each sequence: upsert by enquiry; schedule, costs, inventory summary and quote text by quote GUID. Local addressKey is only for relating stops within the packet, not a persistent BODS address identifier. A second sequence must not overwrite first sequence data.
- Picture packs have a local cost but no confirmed BODS materials code; PBO/MFO/other packaging, job-level extras and volume overrides need mapping. The full sample includes such items to illustrate scope and carries explicit warnings. Strict POST blocks all unresolved material warnings and incomplete IDs. Do not silently omit unsupported items.
- Confirm signed-in authentication, authority for the record, CORS including JSON POST/OPTIONS, and response body identifying affected records and fields. HTTP 2xx alone is not proof BODS updated the intended row. No auto retry, no local uploaded flag set.
- Do not send the entire inventory, photos, signature or PDF in the JSON. SharePoint workflow stays unchanged. No personal or real job data has been used in these example files.

Once Peter agrees the contract, test an imported dummy enquiry with two quote GUIDs. Confirm address/customer edits, separate sequence boxes+furniture, schedule, quote and storage fields, optional charges, and change only sequence 2; verify sequence 1 unchanged. Only then connect live Upload.
