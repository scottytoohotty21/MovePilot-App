// Proposed complete BODS write-back draft. Load after app.js, before bods-postjob.js.
// Review only: no network access, no persisted changes. All field names are proposed.
function bodsText(value) {
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
function bodsNumber(value) {
    if (value === "" || value == null || !["number","string"].includes(typeof value)) return undefined;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
}
function bodsMoneyPence(value) {
    const n = bodsNumber(value);
    const p = n === undefined ? undefined : Math.round(n * 100);
    return Number.isSafeInteger(p) ? p : undefined;
}
function bodsCompact(object) {
    return Object.fromEntries(Object.entries(object).filter(([,value]) => value !== undefined));
}
function bodsLookup(id, lookup) {
    const text = bodsText(id);
    if (!text) return undefined;
    const match = Object.entries(lookup).find(([key,label]) =>
        key.toLowerCase() === text.toLowerCase() || label.toLowerCase() === text.toLowerCase());
    return match ? { id:match[0], label:match[1] } : { label:text };
}
function bodsMethodType(task) {
    const text = bodsText(task);
    if (!text) return undefined;
    const key = BODS_METHOD_TYPE_ORDER.find(id =>
        (BODS_METHOD_TYPE_TASK_VALUES[id] || BODS_METHOD_TYPES[id]) === text ||
        BODS_METHOD_TYPES[id] === text);
    return key ? { id:key, label:BODS_METHOD_TYPES[key] } : {label:text};
}
function bodsAddressKey(prop) { return String(prop.id); }
function bodsWriteAddress(prop, role, customer, warnings) {
    if (!prop) return undefined;
    const distance = bodsNumber(prop.distance);
    // Primary delivery's imported phone can be a fallback from the customer.
    // Don't assume it is a delivery-specific phone merely because the form displays it.
    const phone = bodsText(prop.contactPhone);
    const isFallback = role === "delivery" && phone &&
        [customer.homePhone,customer.mobilePhone].includes(phone);
    if (isFallback) warnings.push("Primary delivery phone matches a customer phone; confirm separate delivery contact field before write-back.");
    return bodsCompact({
        addressKey:bodsAddressKey(prop), role, label:bodsText(prop.label),
        line1:bodsText(prop.line1), line2:bodsText(prop.road ?? prop.line2),
        line3:bodsText(prop.line3), line4:bodsText(prop.line4),
        town:bodsText(prop.town), county:bodsText(prop.county),
        postcode:bodsText(prop.postcode), country:bodsText(prop.country),
        contactPhone:role === "collection" || isFallback ? undefined : phone,
        contactName:["additional","store","depot"].includes(role) ? bodsText(prop.contactName) : undefined,
        access:bodsCompact({
            propertyType:bodsText(prop.type), vehicleAccess:bodsText(prop.access),
            floors:bodsText(prop.floor), stairs:bodsText(prop.stairs), lift:bodsText(prop.lift),
            distanceMetres:distance, distanceText:distance === undefined ? undefined : distance + " Metres",
            parkingAndInstructions:bodsText(prop.parking)
        })
    });
}
function bodsCoreType(label) {
    const proposed = {Vans:"Vehicles",Crew:"Staff",Cartons:"Materials",Consumables:"Materials",
        "Export Wrap":"Materials",Crates:"Crates / Cases"};
    const name = proposed[label] || label;
    return Object.keys(BODS_COST_TYPES).find(id => BODS_COST_TYPES[id].trim() === name);
}
function bodsQuoteCharge(state, key, basePence) {
    const override = state.optionalCustomerChargesPence?.[key];
    if (Number.isSafeInteger(override) && override >= 0) {
        return bodsCompact({amountBeforeVatPence:override,manualAmount:true,
            ratePercent:basePence > 0 ? Math.round(override/basePence*10000)/100 : undefined});
    }
    const saved = state.optionalCustomerChargeRatesBps?.[key];
    const bps = Number.isInteger(saved) && saved >= 0 && saved <= 10000
        ? saved : OPTIONAL_QUOTE_DEFAULT_BPS[key];
    const amount = basePence > 0 && Number.isSafeInteger(basePence*bps+5000)
        ? Math.floor((basePence*bps+5000)/10000) : undefined;
    return bodsCompact({ratePercent:bps/100,amountBeforeVatPence:amount,manualAmount:false});
}
function bodsBuildCosting(seq,warnings) {
    const state = currentJob.costingQuote?.bySequence?.[String(seq.id)];
    if (!state) {
        warnings.push("No saved Costing state for this sequence; no values invented.");
        return undefined;
    }
    let coreCosts;
    if (Array.isArray(state.pricingLines) && state.pricingLines.length) {
        // Same linked-quantity calculations as Costing, on the cloned survey only.
        coreCosts = getQuotePricingLines(seq.id).map(line => {
            const qty = line.qtyEntered === false && !quoteUsesLinkedQuantity(line)
                ? undefined : bodsNumber(line.qty);
            const cost = line.unitCostEntered === false || (line.needsCostEntry && !Number(line.unitCost))
                ? undefined : bodsMoneyPence(line.unitCost);
            const label = bodsText(line.label);
            const total = qty !== undefined && cost !== undefined ? Math.round(qty*cost) : undefined;
            if (line.needsCostEntry && cost === undefined) warnings.push((label || "A core row") + " needs a cost.");
            return bodsCompact({costType:label,description:label==="Custom" ? bodsText(line.customLabel) : label,
                proposedBodsCostTypeId:bodsCoreType(label),quantity:qty,unitCostPence:cost,totalCostPence:total});
        });
    } else warnings.push("Core costs have not been entered; no default ledger sent.");
    syncQuotePianoSpecialistAdditionalCost(seq.id);
    const additional = getQuoteAdditionalCostLines(seq.id);
    const addOns = additional.map(line => {
        const label = line.label === "Custom" ? bodsText(line.customLabel) : bodsText(line.label);
        const amounts = getQuoteAddonAmounts(line);
        if (amounts && ![0,20].includes(amounts.vatRatePercent)) warnings.push("An optional add-on has a legacy VAT rate; confirm before writing.");
        if (!label || !amounts) warnings.push("An optional add-on is incomplete or unpriced.");
        return bodsCompact({description:label,quantity:1,
            ...(amounts || {}),
            proposedBodsDefaults:{itemType:"Domestic",department:"HHGDS",costCentre:"Rem"}});
    });
    const price = state.customerPriceEntered === true || (state.customerPriceEntered !== false && Number(state.customerPrice)>0)
        ? bodsMoneyPence(state.customerPrice) : undefined;
    const intoStore = bodsLookup(seq.bodsMoveTypeId,BODS_MOVE_TYPE_OPTIONS)?.label === "Into Store" ||
        getLoadingScenarioFromMoveType(seq.moveType) === "intoStore";
    // Current app storage trigger still understands a legacy quote-type string.
    // Reuse the maths for the selected modern move type without changing the live record.
    const storageSeq = intoStore ? {...seq,moveType:"Dom-To Store"} : seq;
    const storageRental = intoStore ? buildBodsStorageRentalDraft(storageSeq) || undefined : undefined;
    if (intoStore && !storageRental) warnings.push("Into Store selected; complete storage container/rate/destination details.");
    return bodsCompact({
        currency:"GBP", coreCosts, coreCostTotalPence:coreCosts && coreCosts.every(row=>row.totalCostPence!==undefined)
            ? coreCosts.reduce((sum,row)=>sum+row.totalCostPence,0) : undefined,
        removalPriceBeforeVatPence:price,
        moveProtect:bodsQuoteCharge(state,"moveProtect",price),
        cpp:bodsQuoteCharge(state,"cpp",price),
        storageRental, optionalAddOns:addOns
    });
}
function bodsBuildSchedule(seq, warnings, addressKeys) {
    const schedule=seq.schedule;
    if (!schedule || !Array.isArray(schedule.manualDays)) return undefined;
    const rows=schedule.manualDays;
    const groupKeys=[...new Set(rows.map(row=>String(row.groupId ?? row.id)))];
    const dayNumber=row=>groupKeys.indexOf(String(row.groupId ?? row.id))+1;
    const stop=value=>{
        const key = String(value ?? "");
        return !key ? undefined : key==="Depot" ? {kind:"depot"} :
            addressKeys.has(key) ? {addressKey:key} : {label:key};
    };
    const days=rows.map(row=>{
        const methodType=bodsMethodType(row.task);
        if (methodType && methodType.id===undefined) warnings.push("Unmapped schedule method type: "+methodType.label);
        return bodsCompact({
            dayNumber:dayNumber(row),date:bodsText(getScheduleRowDateValue(row)),dayPart:bodsText(row.dayPart),
            methodType,method:bodsText(row.method),remarks:bodsText(row.remarks),
            vans:bodsNumber(row.vans),staff:bodsNumber(row.men),hours:bodsNumber(row.hours),
            completionDay:row.completionWindow === "Completion Day",nightsOut:typeof row.nightsOut === "boolean" ? row.nightsOut : undefined,
            overtimeHours:bodsNumber(row.overtimeHours),operatingBranch:bodsText(row.operatingBranch)||bodsText(schedule.operatingBranch),
            travelLegs:(row.legs || []).map(leg=>bodsCompact({from:stop(leg.from),to:stop(leg.to),miles:bodsNumber(leg.miles),
                minutes:bodsNumber(leg.minutes),roadType:bodsText(leg.roadType)}))
        });
    });
    const delivery=schedule.deliveryAccess;
    const match=delivery && rows.find(row=>String(row.groupId ?? row.id)===String(delivery.groupId));
    const access=match && Object.hasOwn(DELIVERY_ACCESS_TIMES,delivery.time) ?
        bodsCompact({dayNumber:dayNumber(match),date:bodsText(getScheduleRowDateValue(match)),time:delivery.time}) : undefined;
    if (delivery && !access) warnings.push("Delivery access day/time incomplete.");
    return bodsCompact({operatingBranch:bodsText(schedule.operatingBranch),deliveryAccess:access,days});
}
function bodsBuildText(seq,items,warnings) {
    const seqItems=items.filter(item=>String(item.sequenceId)===String(seq.id));
    const services=getBodsSpecialInstructionOptions(seq.id,items).map(row=>row.text);
    const crewNotes=ensureCrewInstructionNotes().flatMap(note=>String(note||"").split(/\r?\n/)).map(line=>line.trim()).filter(Boolean);
    const itemNotes=seqItems.filter(item=>!item.excluded && bodsText(item.note) && !item.handyman && !entryRequiresPianoSpecialist(item))
        .map(item=>(bodsText(item.roomName)?item.roomName+": ":"")+String(item.itemName||"Item")+": "+item.note.trim());
    const state=currentJob.costingQuote?.bySequence?.[String(seq.id)];
    const sequenceNotes=bodsText(state?.quoteNotes);
    return bodsCompact({
        exclusions:bodsText(buildBodsExclusionsPreview(seq.id,items,false)),
        specialInstructions:bodsText(buildBodsSpecialInstructionsPreview([
            ...services,...(itemNotes.length?["Item Notes",...itemNotes]:[]),
            ...(crewNotes.length?["Crew Notes",...crewNotes]:[])
        ].join("\n"),false)),
        quoteNotes:sequenceNotes
    });
}
function buildBodsFullPostJobDraft(job,sequenceId) {
    if (!job || !Array.isArray(job.sequences) || sequenceId == null || sequenceId === "") throw new Error("Select a job and sequence.");
    const copy=JSON.parse(JSON.stringify(job));
    const sequence=copy.sequences.find(row=>String(row.id)===String(sequenceId));
    if (!sequence) throw new Error("Selected sequence does not exist.");
    const previous=currentJob;
    const warnings=[];
    currentJob=copy;
    try {
        copy.properties=Array.isArray(copy.properties)?copy.properties:(copy.addresses||[]);
        const props=copy.properties;
        const primary=props[0] || {};
        const contact=copy.customer||{};
        const customer=bodsCompact(Object.fromEntries(["salutation","firstName","surname","homePhone","mobilePhone","email"]
            .map(key=>[key,bodsText(primary[key] ?? contact[key])])));
        const keys=new Set(props.map(p=>String(p.id)));
        const linked=new Set([...(sequence.collections||[]),...(sequence.deliveries||[])].map(String));
        for(const key of linked) if(!keys.has(key)) warnings.push("Sequence references an unknown address.");
        const additionalAddresses=props.slice(2).filter(prop=>linked.has(String(prop.id)))
            .map(prop=>bodsWriteAddress(prop,/depot/i.test(prop.label||"")?"depot":/store/i.test(prop.label||"")?"store":"additional",customer,warnings));
        const addresses=bodsCompact({collection:bodsWriteAddress(props[0],"collection",customer,warnings),
            delivery:bodsWriteAddress(props[1],"delivery",customer,warnings),additionalAddresses});
        const items=Array.isArray(copy.inventory?.items)?copy.inventory.items:[];
        const knownSequenceIds=new Set(copy.sequences.map(row=>String(row.id)));
        if(items.some(item=>item && !item.excluded && !knownSequenceIds.has(String(item.sequenceId)))) warnings.push("Some inventory lines are not assigned to a sequence.");
        if(!Array.isArray(copy.inventory?.items)) warnings.push("Inventory is missing.");
        const {draft,warnings:materialsWarnings}=buildBodsBoxVolumeDraft(items,sequence.id);
        warnings.push(...materialsWarnings);
        const jobMaterials=copy.inventory?.materials||{};
        const jobLevelMaterials=bodsCompact(Object.fromEntries(Object.keys(INVENTORY_MATERIAL_LABELS)
            .map(key=>[key,bodsNumber(jobMaterials[key])]).filter(([,n])=>n!==undefined && n>0)));
        if(Object.keys(jobLevelMaterials).length) warnings.push("Job-level materials are not allocated to a sequence. Receiver must handle these once per job or agree sequence allocation.");
        const seqItems=items.filter(item=>String(item.sequenceId)===String(sequence.id));
        // buildMaterialsSummary normally adds the whole job store; exclude it from each sequence.
        copy.inventory=copy.inventory||{};
        copy.inventory.materials={};
        const {apBoxes,cgBoxes,bookBoxes,linenBoxes,wrBoxes,...sequenceMaterials}=buildMaterialsSummary(seqItems);
        copy.inventory.materials=jobMaterials;
        const unmappedPackaging=[];
        for(const item of seqItems){
            const name=String(item.itemName||"").trim().toUpperCase();
            if(item.excluded || BODS_DRAFT_BOX_TYPES.has(name) || name==="PICTURE PACK") continue;
            if(item.kind==="box" || isListedBoxItem(name) || name==="MFO" || name==="PBO (PACKED BY OWNER BOX)" ||
                /^(BOX\b|PACK [2346]\b|CRATE\b|PLASTIC CRATE\b)|\b(BOX|CARTON)$/.test(name)){
                let row=unmappedPackaging.find(row=>row.name===name);
                if(!row){row={name,quantity:0,volumeCuFt:0};unmappedPackaging.push(row);}
                row.quantity+=bodsNumber(item.qty)||0;
                row.volumeCuFt+=bodsNumber(item.totalVolume ?? (Number(item.qty)*Number(item.unitVolume)))||0;
            }
        }
        const types=bodsCompact({packType:bodsLookup(sequence.packOption,BODS_PACK_TYPE_OPTIONS),
            moveType:bodsLookup(sequence.bodsMoveTypeId,BODS_MOVE_TYPE_OPTIONS),
            quoteType:bodsLookup(sequence.moveType,BODS_QUOTE_TYPE_OPTIONS)});
        for(const [key,value] of Object.entries(types)) if(!value.id) warnings.push("Confirm BODS lookup ID for "+key+": "+value.label);
        const crmId=bodsText(getJobCrmId(copy));
        const quoteGuid=bodsText(sequence.bodquoteguid);
        if(!crmId || !quoteGuid) warnings.push("BODS enquiry and existing quote GUID are required before sending.");
        const payload=bodsCompact({
            schemaVersion:2,crmId,ref:bodsText(copy.ref),bodquoteguid:quoteGuid,
            customer,addresses,
            jobLevelMaterials,
            sequence:bodsCompact({...types,
                collectionStops:(sequence.collections||[]).map((key,index)=>({order:index+1,addressKey:String(key)})),
                deliveryStops:(sequence.deliveries||[]).map((key,index)=>({order:index+1,addressKey:String(key)})),
                ...buildBodsSequenceMileageDraft(sequence)}),
            ...draft,sequenceMaterials,unmappedPackaging,
            ...bodsBuildText(sequence,items,warnings),
            schedule:bodsBuildSchedule(sequence,warnings,keys),
            costing:bodsBuildCosting(sequence,warnings)
        });
        return {payload:JSON.parse(JSON.stringify(payload)),warnings:[...new Set(warnings)]};
    } finally {currentJob=previous;}
}
function buildBodsPostJobPayload(job,sequenceId) {
    // Keep all v1 identity/material guards until the receiver contract is agreed.
    validateBodsMaterialsWrite(job,sequenceId);
    const {payload,warnings}=buildBodsFullPostJobDraft(job,sequenceId);
    if(warnings.length) throw new Error("Review full packet: "+warnings.join(" "));
    return payload;
}
