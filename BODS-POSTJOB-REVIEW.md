# BODS postjob — proposed first write-back contract (test only)

Peter / Scott — this is the sender for the carton counts + furniture volume agreed on 21 December. The sender source is staged for integration review. It is **not connected to live Upload**.

## Entry points

- `bods-postjob.js`: `buildBodsPostJobPayload(job, sequenceId)`, `buildBodsPostJobRequest(job, sequenceId)`, `postBodsJob(job, sequenceId, {fetchImpl, signal})`.
- `app.js`: the already-merged `buildBodsBoxVolumeDraft` calculates the counts per sequence.
- `bods-postjob-sample.json`: two independent, fabricated requests with different quote GUIDs. The JSON array in the example is **for illustration only** — each object is a separate POST body.
- `node tests/bods-postjob.test.cjs`: runs against the existing app.js calculation, with simulated HTTP success/failure and zero network requests.

## Proposed transport

```http
POST /bodsapiweb/api/MovePilot/postjob
Content-Type: application/json
Accept: application/json
```

The URL is constructed from the existing `BODS_API_BASE_URL + "api/MovePilot/postjob"`. The data goes in the body, not the URL query string. One request updates one BODS quote/sequence.

```json
{
  "schemaVersion": 1,
  "crmId": "00000000-0000-4000-8000-000000000001",
  "ref": "DUMMY-ONLY",
  "bodquoteguid": "00000000-0000-4000-8000-000000000011",
  "boxesByType": {
    "Odds": 3,
    "China": 2,
    "Book": 4,
    "Linen": 0,
    "Wardrobe": 1
  },
  "furnitureVolumeCuFt": 60
}
```

These are proposed key names, not a confirmed BODS contract. All five quantities are integer counts. BODS calculates carton volume using 4/4/2/5/10 cu ft (subject to confirmation) and adds furniture volume. Example A: 38 cu ft of cartons + 60 cu ft of furniture = 98 cu ft; example B: 10 cu ft of cartons + 40 cu ft of furniture = 50 cu ft. **No combined total or itemised furniture inventory is sent.** Inventory PDF/photos continue to go to SharePoint using the current workflow. Other contact/address/schedule/price fields are outside this first packet.

## Before connecting the live sender

1. Confirm the exact request schema, numeric units, carton code/field names and validation.
2. Confirm whether quote rows already exist in BODS and what GUID identifies each sequence. The local `bodquoteguid` field is currently empty for newly created sequences; getjobs does not yet populate it. BODS must supply a valid quote GUID or agree an explicit create-and-return-ID flow. Do not use the local timestamp sequence ID or reference as a record key. The sender blocks missing/conflicting or duplicated GUIDs.
3. Confirm authentication/authorisation for the signed-in surveyor, origin/CORS for the JSON POST and OPTIONS preflight, and permitted records. The explicit fetch adapter is deliberately not wired to live Upload; the current code sends no credentials by default. Do not trust a client-supplied email or GUID alone.
4. Confirm treatment of PBO/MFO, picture packs, non-standard carton volumes, and job-level materials; the draft refuses to send when the existing calculation reports unmapped entries or warning conditions. Empty sequences also block pending clear/zero rules; explicit zeros inside a nonempty sequence are proposed counts, not delete commands.
5. Confirm the success response including affected enquiry/quote GUID and accepted fields, error responses, and idempotency/retry semantics. HTTP 2xx alone is not proof of a BODS record update. The sender never changes the local uploaded flag or auto-retries (even after a timeout).
6. Then test with two dummy quote rows and changing only the second. Verify the first row is untouched, volumes agree, no personal data is used, and the BODS and SharePoint stages report success independently.

No live endpoint has been called. No production button is connected to the POST sender.
