import {hash} from "./archive.js";
const problemKeys=["A1","A3","B1","B2","B3","B4"];
const proofKeys=["C1","C2","C4","C6","C7","C8","D1","D3","D4","E1","F1"];
const text=x=>typeof x==="string" && !!x.trim() && x.length<=16000;
const group=s=>text(s)?s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,""):"";
function date(s){
  return text(s)&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)&&Date.parse(s)<=Date.now();
}
function verified(f,author){
  return f?.status==="verified" && text(f.source) && date(f.date) && text(f.checker)
    && group(author) && group(f.group) && group(author)!==group(f.group)
    && (text(f.value)||Array.isArray(f.value)&&f.value.length);
}
export function gates(problem,proof){
  const missing=[];
  function check(r,keys){
    for(const k of keys){
      const f=r?.fields?.[k];
      if(!verified(f,r?.authorGroup) || (k!=="E3"&&!text(f.value))) missing.push(k);
    }
  }
  check(problem,problemKeys);
  if(!text(problem?.id)||problem?.fields?.A1?.value!==problem?.id) missing.push("problem id");
  const q=problem?.fields?.A3;
  if(!text(q?.value)||hash(q.value)!==q.sha256) missing.push("quotation hash");
  if(proof){
    if(!text(proof.id)||proof.problem!==problem?.id) missing.push("problem link");
    check(proof,proofKeys);
    const f=proof.fields||{};
    if(f.D4?.disputed!==false) missing.push("relation unresolved");
    if(f.E1?.value==="earlier result"){
      check(proof,["E2"]);
      if(!/\b[12]\d{3}\b/.test(f.E2?.value)||!/[a-z]{3}/i.test(f.E2?.value)) missing.push("dated citation");
    }else if(f.E1?.value==="none found"){
      check(proof,["E3"]);
      const searches=f.E3?.value;
      if(!Array.isArray(searches)||!searches.length||!searches.every(s=>text(s?.source)&&text(s?.query))) missing.push("search log");
    }else missing.push("prior art decision");
  }
  return {status:missing.length?"draft":"ready",missing};
}
export function launch(records,sample){
  const ready=new Map();
  for(const {problem,proof} of records)
    if(proof && gates(problem,proof).status==="ready") ready.set(proof.id,proof);
  const counts=[0,1,2].map(i=>[...ready.values()].filter(p=>p.slice===i).length);
  const recent=sample.slice(-50);
  const ids=new Set(recent.filter(s=>ready.has(s.proof)&&text(s.human)&&date(s.date)&&typeof s.pass==="boolean").map(s=>s.proof));
  const failures=recent.filter(s=>s.pass!==true).length;
  const complete=["74","189","211","344","387","473","889","1032","1042","1066"].every(id=>[...ready.values()].some(p=>p.slice===0&&p.problem==="erdos-"+id));
  return {counts,failures,launch:complete&&counts[1]>=80&&counts[2]>=10&&ids.size===50&&failures<=1};
}
