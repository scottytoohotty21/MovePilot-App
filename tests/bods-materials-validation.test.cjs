const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
const slice = (from, to) => {
    const a = app.indexOf(from); const b = app.indexOf(to, a);
    assert(a >= 0 && b > a, from);
    return app.slice(a, b);
};
const ctx = vm.createContext({});
vm.runInContext(
    app.match(/const BODS_API_BASE_URL\s*=\s*"[^"]+";/)[0] + "\n" +
    slice("const BOX_VOLUMES =", "// -----------------------------------------------------------------------------\n// Inventory catalogue data") +
    slice("function getJobCrmId(", "function mergeCRMJobs(") +
    slice("const BODS_DRAFT_BOX_TYPES =", "function refreshBodsBoxVolumePreview(") +
    slice("function getListedBoxOrder(", "function sortListedRoomEntries(") +
    fs.readFileSync(path.join(root, "bods-postjob.js"), "utf8"), ctx);
const job = {
    crmId:"00000000-0000-4000-8000-000000000001", ref:"DUMMY-ONLY",
    sequences:[
        { id:101, bodquoteguid:"00000000-0000-4000-8000-000000000011" },
        { id:202, bodquoteguid:"00000000-0000-4000-8000-000000000022" }
    ],
    inventory:{items:[
        {sequenceId:101,itemName:"AP BOX",kind:"box",qty:3,unitVolume:4,totalVolume:12},
        {sequenceId:101,itemName:"CG BOX",kind:"box",qty:2,unitVolume:4,totalVolume:8},
        {sequenceId:101,itemName:"SOFA 3 SEAT",kind:"item",qty:1,unitVolume:60,totalVolume:60},
        {sequenceId:101,itemName:"BOOK BOX",kind:"box",qty:4,unitVolume:2,totalVolume:8},
        {sequenceId:101,itemName:"WR BOX",kind:"box",qty:1,unitVolume:10,totalVolume:10},
        {sequenceId:202,itemName:"LINEN BOX",kind:"box",qty:2,unitVolume:5,totalVolume:10},
        {sequenceId:202,itemName:"ARMCHAIR",kind:"item",qty:2,unitVolume:20,totalVolume:40},
        {sequenceId:202,itemName:"AP BOX",kind:"box",qty:10,totalVolume:40,excluded:true}
    ]},
    customer:{email:"dummy@example.invalid"},
    photos:[{id:"not-transmitted"}]
};
async function main() {
    const original = JSON.stringify(job);
    const sampleA = JSON.parse(JSON.stringify(ctx.validateBodsMaterialsWrite(job,101)));
    const sampleB = JSON.parse(JSON.stringify(ctx.validateBodsMaterialsWrite(job,202)));
    assert.deepEqual(sampleA.boxesByType,{Odds:3,China:2,Book:4,Linen:0,Wardrobe:1});
    assert.deepEqual(sampleB.boxesByType,{Odds:0,China:0,Book:0,Linen:2,Wardrobe:0});
    assert.equal(sampleA.furnitureVolumeCuFt,60);
    assert.equal(sampleB.furnitureVolumeCuFt,40);
    assert.notEqual(sampleA.bodquoteguid,sampleB.bodquoteguid);
    assert.deepEqual(Object.keys(sampleA),["schemaVersion","crmId","ref","bodquoteguid","boxesByType","furnitureVolumeCuFt"]);
    const copy = () => JSON.parse(original);
    let bad=copy(); bad.sequences[0].bodquoteguid="";
    assert.throws(()=>ctx.validateBodsMaterialsWrite(bad,101),/bodquoteguid/);
    bad=copy(); bad.sequences[1].bodquoteguid=bad.sequences[0].bodquoteguid;
    assert.throws(()=>ctx.validateBodsMaterialsWrite(bad,101),/same BODS quote/);
    bad=copy(); bad.crmId=""; assert.throws(()=>ctx.validateBodsMaterialsWrite(bad,101),/crmId/);
    bad=copy(); bad.inventory.items.push({sequenceId:101,itemName:"PICTURE PACK",qty:1,unitVolume:0,totalVolume:0});
    assert.throws(()=>ctx.validateBodsMaterialsWrite(bad,101),/PICTURE PACK/);
    bad=copy(); bad.inventory.materials={TV_CARTON:1};
    assert.throws(()=>ctx.validateBodsMaterialsWrite(bad,101),/job-level materials/);
    bad=copy(); bad.inventory.items.push({sequenceId:999,itemName:"AP BOX",qty:1,totalVolume:4});
    assert.throws(()=>ctx.validateBodsMaterialsWrite(bad,101),/unassigned/);
    assert.equal(JSON.stringify(job),original);
    console.log("PASS: v1 materials mapping retained as validation; correct values, ID and mapping guards, no job mutation.");
    console.log(JSON.stringify([sampleA,sampleB],null,2));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
