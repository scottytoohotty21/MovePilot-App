// REVIEW ONLY – load after app.js when a BODS receiver is ready.
// Not called by Upload, startup, or any other production path.
// Full proposed v2 contract: reuses the per-sequence calculation from PR #16.
// Field names, units, identifiers and authentication are proposed, not an agreed contract.

const BODS_POSTJOB_PATH = "api/MovePilot/postjob";

function requireBodsWriteGuid(value, label) {
    const id = String(value ?? "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
        /^00000000-0000-0000-0000-000000000000$/.test(id)) {
        throw new Error(label + " is missing or invalid. BODS must supply the existing record identifier.");
    }
    return id;
}

function validateBodsMaterialsWrite(job, sequenceId) {
    if (!job || !Array.isArray(job.sequences) || sequenceId == null || sequenceId === "") {
        throw new Error("Select a BODS job and sequence.");
    }
    const matching = job.sequences.filter(seq => String(seq.id) === String(sequenceId));
    if (matching.length !== 1) throw new Error("Select one existing MovePilot sequence.");
    const sequence = matching[0];

    // Ref is informative, not the record key. Never substitute a local ID for a BODS ID.
    const crmId = requireBodsWriteGuid(getJobCrmId(job), "BODS enquiry crmId");
    if (job.crmId && job.sync?.crmId &&
        String(job.crmId).trim().toLowerCase() !== String(job.sync.crmId).trim().toLowerCase()) {
        throw new Error("The saved BODS enquiry identifiers disagree.");
    }
    const bodquoteguid = requireBodsWriteGuid(sequence.bodquoteguid, "BODS sequence bodquoteguid");
    if (job.sequences.some(seq => seq !== sequence &&
        String(seq.bodquoteguid ?? "").trim().toLowerCase() === bodquoteguid.toLowerCase())) {
        throw new Error("Multiple sequences have the same BODS quote identifier.");
    }

    const items = job.inventory?.items;
    if (!Array.isArray(items)) throw new Error("Inventory is missing.");
    const knownIds = new Set(job.sequences.map(seq => String(seq.id)));
    if (items.some(entry => entry && !entry.excluded && !knownIds.has(String(entry.sequenceId)))) {
        throw new Error("Inventory contains an unassigned item. Assign it to a sequence before sending.");
    }
    if (Object.values(job.inventory?.materials || {}).some(count => Number(count) !== 0)) {
        throw new Error("Unassigned job-level materials require a BODS mapping before sending.");
    }

    const {draft, warnings} = buildBodsBoxVolumeDraft(items, sequence.id);
    if (warnings.length) throw new Error("Resolve materials/volume mapping first: " + warnings.join(" "));

    const {boxesByType, furnitureVolumeCuFt} = draft;
    if (Object.values(boxesByType).some(count => !Number.isSafeInteger(count) || count < 0) ||
        !Number.isFinite(furnitureVolumeCuFt) || furnitureVolumeCuFt < 0) {
        throw new Error("Invalid calculated quantity or furniture volume.");
    }
    if (Object.values(boxesByType).every(count => count === 0) && furnitureVolumeCuFt === 0) {
        throw new Error("An empty sequence is not sent until BODS confirms how zero/clear updates work.");
    }

    return {
        schemaVersion: 1,
        crmId,
        ref: String(job.ref ?? "").trim(),
        bodquoteguid,
        boxesByType,
        furnitureVolumeCuFt
    };
}

function buildBodsPostJobRequest(job, sequenceId) {
    return {
        url: BODS_API_BASE_URL + BODS_POSTJOB_PATH,
        payload: buildBodsPostJobPayload(job, sequenceId)
    };
}

// Explicit transport is required so tests cannot accidentally hit BODS.
// Once Peter confirms authentication, CORS, schema, acknowledgement and
// retry rules, the authorised caller can supply an authenticated fetch adapter.
// The function never automatically retries or marks a local survey as uploaded.
async function postBodsJob(job, sequenceId, {fetchImpl, signal} = {}) {
    if (typeof fetchImpl !== "function") {
        throw new Error("An explicit approved transport is required. Live BODS sending is not enabled.");
    }
    const {url, payload} = buildBodsPostJobRequest(job, sequenceId);
    const response = await fetchImpl(url, {
        method: "POST",
        headers: {"Content-Type": "application/json", "Accept": "application/json"},
        body: JSON.stringify(payload),
        mode: "cors",
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        signal
    });
    if (!response || !response.ok) {
        throw new Error("BODS POST failed (HTTP " + (response?.status ?? "unknown") + "). No automatic retry.");
    }
    // HTTP acceptance is not proof of an update; the receiver acknowledgement
    // contract must be implemented before the UI can show a successful upload.
    return {httpStatus: response.status, response};
}
