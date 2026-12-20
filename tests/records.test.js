import test from "node:test";
import assert from "node:assert/strict";
import {gates,launch} from "../server/records.js";
import rows from "../data/records-v2.json" with {type:"json"};
import queue from "../data/queue-slice1.json" with {type:"json"};
test("Frozen collection stays draft until both records have independent checks",()=>{
 assert.equal(queue.count,queue.queue.length);
 assert.equal(rows.length,10);
 for(const {problem,proof} of rows){
   const result=gates(problem,proof);
   assert.equal(result.status,"draft");
   assert.ok(!result.missing.includes("quotation hash"));
 }
 assert.equal(launch(rows,[]).launch,false);
});
test("Reject stale text, conflicts, disputed scope and conditional evidence gaps",()=>{
 const {problem,proof}=structuredClone(rows[0]);
 for(const r of [problem,proof])for(const f of Object.values(r.fields))
   Object.assign(f,{value:f.value||"test observation",checker:"Checker",group:"Outside",status:"verified"});
 const {D4,E1}=proof.fields;
 D4.disputed=false;
 E1.value="none found";
 const state=()=>gates(problem,proof).status;
 assert.equal(state(),"draft");
 proof.fields.E3={...E1,value:[{source:"index",query:""}]};
 assert.equal(state(),"draft");
 proof.fields.E3.value[0].query="literal search";
 assert.equal(state(),"ready");
 E1.value="earlier result";
 assert.equal(state(),"draft");
 proof.fields.E2={...E1,value:"Smith (2020) result 5"};
 assert.equal(state(),"ready");
 D4.disputed=true;
 assert.equal(state(),"draft");
 D4.disputed=false;
 problem.fields.B4.group="EPIS-TEME";
 assert.equal(state(),"draft");
 problem.fields.B4.group="External";
 problem.fields.A3.value+=".";
 assert.equal(state(),"draft");
});
