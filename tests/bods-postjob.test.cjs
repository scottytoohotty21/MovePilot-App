// v2 entry point: validate the original materials calculation and the full payload.
const {spawnSync}=require("node:child_process");
const path=require("node:path");
for(const script of ["bods-materials-validation.test.cjs","bods-full-payload.test.cjs"]){
    const result=spawnSync(process.execPath,[path.join(__dirname,script)],{stdio:"inherit"});
    if(result.status!==0) process.exit(result.status||1);
}
