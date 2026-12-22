const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
const ctx=vm.createContext({document:{addEventListener(){},getElementById(){return null},querySelector(){return null},querySelectorAll(){return []}},
  window:{addEventListener(){}},localStorage:{getItem(){return null},setItem(){throw Error("Unexpected save");}},
  console:{warn(){},error(){},log(){}},navigator:{},setTimeout(){},clearTimeout(){},location:{}});
for(const file of ["app.js","bods-full-payload.js","bods-postjob.js"]) vm.runInContext(fs.readFileSync(path.join(root,file),"utf8"),ctx);
const job=vm.runInContext(`(()=>{
const job=createEmptyJob({id:123,crmId:"00000000-0000-4000-8000-000000000001",ref:"DUMMY-FULL-ONLY"});
const [a,b,store]=job.properties;
Object.assign(a,{id:1,salutation:"Mr",firstName:"Sample",surname:"Customer",homePhone:"01632 960001",mobilePhone:"07700 900001",email:"sample@example.invalid",line1:"15",line2:"Old Road",road:"Example Road",line3:"Sample Village",line4:"North Quarter",town:"Sampletown",county:"Example County",postcode:"ZZ1 1ZZ",country:"United Kingdom",type:"House",access:"3 door",floor:"G+1",stairs:"Internal",lift:"No",distance:20,parking:"Keep driveway clear"});
Object.assign(b,{id:2,line1:"20",road:"Sample Avenue",line3:"Example Place",town:"Sampletown",county:"Example County",postcode:"ZZ1 2ZZ",country:"United Kingdom",contactPhone:"01632 960002",type:"Apartment",access:"Shuttle Van",floor:"2",stairs:"Internal",lift:"Yes",distance:0,parking:"Use loading bay"});
Object.assign(store,{id:3,label:"Store",line1:"Example Storage",road:"Demo Lane",postcode:"ZZ1 3ZZ"});
job.properties.push({id:4,label:"Additional Collection",line1:"Rose Cottage",road:"Dummy Lane",postcode:"ZZ1 4ZZ",contactName:"Sample Contact",contactPhone:"01632 960003"});
job.customer={firstName:"Old first name",surname:"Old surname",email:"stale@example.invalid"}; // collection edits win
const direct=Object.keys(BODS_MOVE_TYPE_OPTIONS).find(id=>BODS_MOVE_TYPE_OPTIONS[id]==="Direct Move");
const intoStore=Object.keys(BODS_MOVE_TYPE_OPTIONS).find(id=>BODS_MOVE_TYPE_OPTIONS[id]==="Into Store");
const directQuote=Object.keys(BODS_QUOTE_TYPE_OPTIONS).find(id=>BODS_QUOTE_TYPE_OPTIONS[id]==="Move under 50m");
const storeQuote=Object.keys(BODS_QUOTE_TYPE_OPTIONS).find(id=>BODS_QUOTE_TYPE_OPTIONS[id]==="Local Store");
const fullPack=Object.keys(BODS_PACK_TYPE_OPTIONS).find(id=>BODS_PACK_TYPE_OPTIONS[id]==="Full Packing");
const noPack=Object.keys(BODS_PACK_TYPE_OPTIONS).find(id=>BODS_PACK_TYPE_OPTIONS[id]==="No Packing");
const day=(id,groupId,date,task,method,remarks,extra={})=>({id,groupId,date,dayPart:"Full Day",task,method,remarks,vans:1,men:3,hours:8,completionWindow:"None",nightsOut:false,overtimeHours:0,operatingBranch:"Guildford",legs:[],...extra});
const aSchedule={...createEmptySequenceSchedule(),operatingBranch:"Guildford",manualDays:[
day("r1","g1","2027-01-04","Pack","Pack and prepare","Fragile contents",{legs:[{from:"Depot",to:"1",miles:8,minutes:20,roadType:"Road"}]}),
day("r2","g2","2027-01-05","Load and Deliver","Load and deliver","Keys from agent",{completionWindow:"Completion Day",overtimeHours:1,legs:[{from:"1",to:"2",miles:20,minutes:40,roadType:"Road"},{from:"2",to:"Depot",miles:12,minutes:25,roadType:"Road"}]})
],deliveryAccess:{groupId:"g2",time:"13:00"}};
const bSchedule={...createEmptySequenceSchedule(),operatingBranch:"Guildford",manualDays:[
day("r3","g3","2027-01-06","Load","Load into store","Confirm container allocation",{men:2,nightsOut:true,completionWindow:"Completion Day"})
],deliveryAccess:{groupId:"g3",time:"09:00"}};
job.sequences=[{id:101,bodquoteguid:"00000000-0000-4000-8000-000000000011",packOption:fullPack,bodsMoveTypeId:direct,moveType:directQuote,collections:[1,4],deliveries:[2],routeMileageMiles:20,schedule:aSchedule},
{id:202,bodquoteguid:"00000000-0000-4000-8000-000000000022",packOption:noPack,bodsMoveTypeId:intoStore,moveType:storeQuote,collections:[1],deliveries:[3],routeMileageMiles:0,schedule:bSchedule}];
const line=(sequenceId,itemName,qty,unitVolume,extra={})=>({sequenceId,itemName,qty,unitVolume,totalVolume:qty*unitVolume,deliveryId:sequenceId===101?2:3,roomName:"Lounge",floorName:"Ground",...extra});
job.inventory.items=[
line(101,"AP BOX",3,4,{kind:"box"}),line(101,"CG BOX",2,4,{kind:"box"}),
line(101,"BOOK BOX",4,2,{kind:"box"}),line(101,"WR BOX",1,10,{kind:"box"}),
line(101,"SOFA 3 SEAT",1,60,{expWrap:true,crated:true,note:"Use corner protection"}),
line(101,"DINING TABLE",1,30,{dismantle:true}),line(101,"WASHING MACHINE",1,15,{disconnect:true}),
line(101,"CARPET",1,20,{excluded:true,roomName:"Bedroom 2"}),
line(101,"PICTURE PACK",2,0,{kind:"box"}),
line(202,"LINEN BOX",2,5,{kind:"box"}),line(202,"ARMCHAIR",2,20),line(202,"WARDROBE (2-DOOR)",2,40,{dismantle:true}),
line(202,"BED (DOUBLE)",1,50)
];
job.inventory.materials={TV_CARTON:2,WINE_DIVIDERS:1,BLUE_EDGING:1,POLY_CHIPS:1,GOLF_CLUB:1,BIKE_BOX:1,MATTRESS_BAG_SINGLE:1,MATTRESS_BAG_KINGSIZE:1,SOFA_COVER_2:1,SOFA_COVER_4:1};
job.customerResponsibilityNotes=DEFAULT_CUSTOMER_RESPONSIBILITY_NOTES.concat("Confirm key collection with the estate agent.");
job.crewInstructionNotes=["Check loading bay on arrival."];
const core=(label,qty,unitCost,extra={})=>({id:"row-"+label,label,qty,unitCost,...extra});
const add=(label,customerTotalPricePence,customerVatBps=2000)=>({id:"addon-"+label,label,customerTotalPricePence,customerVatBps,qty:1});
job.costingQuote={selectedSequenceId:"101",bySequence:{
"101":{customerPrice:2000,customerPriceEntered:true,quoteNotes:"Quote based on stated access.",pricingLines:[
core("Vans",2,120),core("Crew",6,200),core("Mileage",40,1.2),core("Consumables",1,60),core("Cartons",12,2.5),
core("Export Wrap",60,0.3),core("Overtime",3,20),core("Nights Out",0,40),core("Crates",1,75),core("Admin Fee",1,25)],
additionalCostLines:[add("Handyman",12500,2000),add("Late Key Waiver",5000,0),add("Settling In",6500,2000)],
optionalCustomerChargeRatesBps:{moveProtect:1200,cpp:1500}},
"202":{customerPrice:500,customerPriceEntered:true,pricingLines:[core("Vans",1,120),core("Crew",2,200),core("Mileage",20,1.2),core("Cartons",2,2.5),core("Nights Out",2,40),core("Consumables",1,60),core("Admin Fee",1,25)],additionalCostLines:[add("Heavy Lifting Team",8500)],optionalCustomerChargesPence:{moveProtect:4000},storageRental:{containerOverride:2,weeklyRatePence:1250}}
}};
return job;
})()`,ctx);
function plain(v){return JSON.parse(JSON.stringify(v));}
(async()=>{
const initial=JSON.stringify(job);
const a=plain(ctx.buildBodsFullPostJobDraft(job,101));
const b=plain(ctx.buildBodsFullPostJobDraft(job,202));
assert.equal(a.payload.customer.email,"sample@example.invalid");
assert.equal(a.payload.addresses.collection.line2,"Example Road");
assert.equal(a.payload.addresses.collection.town,"Sampletown");
assert.equal(a.payload.addresses.collection.access.distanceText,"20 Metres");
assert.equal(a.payload.addresses.delivery.access.distanceText,"0 Metres");
assert.equal(a.payload.addresses.additionalAddresses[0].addressKey,"4");
assert.equal(b.payload.addresses.additionalAddresses[0].addressKey,"3");
assert.equal(a.payload.sequence.mileage,20);
assert.equal(b.payload.sequence.mileage,0);
assert.deepEqual(a.payload.boxesByType,{Odds:3,China:2,Book:4,Linen:0,Wardrobe:1});
assert.equal(a.payload.furnitureVolumeCuFt,105);
assert.equal(b.payload.furnitureVolumeCuFt,170);
assert.equal(a.payload.sequenceMaterials.picturePacks,2);
assert.equal(b.payload.sequenceMaterials.picturePacks,0);
assert.equal(b.payload.sequenceMaterials.doubleMattressBags,1);
assert.equal(a.payload.jobLevelMaterials.TV_CARTON,2);
assert.equal(a.payload.sequenceMaterials.tvCartons,0);
assert.match(a.payload.exclusions,/Excluded Items: Bedroom 2: CARPET/);
assert.match(a.payload.exclusions,/What you need to do before the move/);
assert.match(a.payload.specialInstructions,/Dismantle and reassemble/);
assert.match(a.payload.specialInstructions,/Use corner protection/);
assert.match(a.payload.specialInstructions,/Crew Notes/);
assert.doesNotMatch(b.payload.specialInstructions,/WASHING MACHINE/);
assert.equal(a.payload.schedule.days[1].methodType.id,6);
assert.equal(a.payload.schedule.deliveryAccess.time,"13:00");
assert.equal(a.payload.schedule.deliveryAccess.dayNumber,2);
assert.equal(a.payload.schedule.days[1].completionDay,true);
assert.equal(a.payload.costing.removalPriceBeforeVatPence,200000);
assert.equal(a.payload.costing.moveProtect.amountBeforeVatPence,24000);
assert.equal(a.payload.costing.cpp.amountBeforeVatPence,30000);
assert.equal(b.payload.costing.moveProtect.amountBeforeVatPence,4000);
assert.equal(b.payload.costing.storageRental.weeklyTotalBeforeVatPence,2500);
assert.equal(a.payload.costing.optionalAddOns[0].grossPence,15000);
assert.equal(a.payload.costing.optionalAddOns[1].vatRatePercent,0);
assert.equal(a.payload.costing.coreCosts.find(row=>row.costType==="Cartons").quantity,12);
assert.equal(a.payload.costing.coreCosts.find(row=>row.costType==="Cartons").totalCostPence,3000);
assert(!JSON.stringify(a.payload).includes("totalVolume") && !("inventory" in a.payload));
assert.equal(JSON.stringify(job),initial);
assert(vm.runInContext("currentJob===null",ctx));
const safe=plain(job);safe.inventory.items=safe.inventory.items.filter(i=>i.itemName!=="PICTURE PACK");safe.inventory.materials={};
const calls=[];
await ctx.postBodsJob(safe,101,{fetchImpl:async (url,options)=>{calls.push({url,body:JSON.parse(options.body),method:options.method});return {ok:true,status:200};}});
await ctx.postBodsJob(safe,202,{fetchImpl:async (url,options)=>{calls.push({url,body:JSON.parse(options.body),method:options.method});return {ok:true,status:200};}});
assert.equal(calls.length,2);assert.equal(calls[0].method,"POST");
assert.match(calls[0].url,/api\/MovePilot\/postjob$/);
assert.equal(calls[0].body.schemaVersion,2);
assert.notEqual(calls[0].body.bodquoteguid,calls[1].body.bodquoteguid);
assert.equal(calls[1].body.costing.storageRental.containerCount,2);
let failureCalls=0;
await assert.rejects(ctx.postBodsJob(safe,101,{fetchImpl:async()=>{failureCalls++;return {ok:false,status:500}}}),/HTTP 500/);
assert.equal(failureCalls,1);
failureCalls=0;
await assert.rejects(ctx.postBodsJob(safe,101,{fetchImpl:async()=>{failureCalls++;throw Error("Network offline")}}),/Network offline/);
assert.equal(failureCalls,1);
await assert.rejects(ctx.postBodsJob(job,101,{fetchImpl:()=>{throw Error("must not send")}}),/job-level materials/);
const noId=plain(safe);delete noId.sequences[0].bodquoteguid;
await assert.rejects(ctx.postBodsJob(noId,101,{fetchImpl:()=>{throw Error("must not send")}}),/bodquoteguid/);
await assert.rejects(ctx.postBodsJob(safe,101),/explicit approved transport/);
const changed=plain(job);changed.sequences[1].routeMileageMiles=42;
assert.deepEqual(plain(ctx.buildBodsFullPostJobDraft(changed,101)).payload,a.payload);
const blank=plain(job);blank.properties[0].road="";blank.properties[0].email="";
const blankDraft=plain(ctx.buildBodsFullPostJobDraft(blank,101));
assert(!("line2" in blankDraft.payload.addresses.collection));
assert(!("email" in blankDraft.payload.customer));
assert.equal(JSON.stringify(job),initial);
if(process.argv.includes("--write-sample"))fs.writeFileSync(path.join(root,"bods-full-postjob-sample.json"),JSON.stringify({
  note:"Review only. Each payload is a separate POST body; warnings are not sent. Fictional data only.",
  requests:[a,b]
},null,2)+"\n");
console.log("PASS: complete v2 drafts, both sequence scopes, current collection edits, separate town, zero distance/mileage, method IDs, completion/access, costs/storage/charges, optional VAT, responsibility headings, no stored mutation, blocked incomplete requests and two simulated POST requests.");
})().catch(e=>{console.error(e);process.exitCode=1;});
