import pg from "pg";
import fs from "node:fs";
import {gates,launch} from "../server/records.js";
import {canonical} from "../server/archive.js";
const db=new pg.Client({connectionString:process.env.DATABASE_URL});
if(!process.env.DATABASE_URL) throw Error("Set DATABASE_URL for this operator command");
await db.connect();
try{
  await db.query("BEGIN");
  await db.query(fs.readFileSync("server/records.sql","utf8"));
  if(process.argv[2]==="import"){
    for(const {problem,proof} of JSON.parse(fs.readFileSync(process.argv[3],"utf8"))){
      for(const r of [problem,proof]){
        if(!r.authorGroup||!r.fields||!r.id||Buffer.byteLength(canonical(r))>64000||
          Object.values(r.fields).some(f=>!f.source||!f.date||!("value" in f)||!["unknown","drafted","verified","not applicable"].includes(f.status)||
            (["unknown","not applicable"].includes(f.status)&&!f.reason?.trim()))) throw Error("Invalid record");
      }
      await db.query("INSERT INTO problem_records VALUES($1,$2) ON CONFLICT DO NOTHING",[problem.id,problem]);
      await db.query("INSERT INTO proof_records VALUES($1,$2,$3) ON CONFLICT DO NOTHING",[proof.id,proof.problem,proof]);
      const {rows:[saved]}=await db.query("SELECT p.record AS problem,r.record AS proof FROM proof_records r JOIN problem_records p ON p.id=r.problem WHERE r.id=$1",[proof.id]);
      if(canonical(saved)!==canonical({problem,proof})) throw Error("Existing pin differs. Use a new revision.");
    }
  }
  const {rows}=await db.query("SELECT p.record AS problem,r.record AS proof FROM proof_records r JOIN problem_records p ON p.id=r.problem ORDER BY r.id");
  const samples=await db.query("SELECT proof,human,checked::text AS date,pass FROM record_samples ORDER BY seq");
  await db.query("COMMIT");
  console.log(JSON.stringify({records:rows.map(({problem,proof})=>({id:proof.id,...gates(problem,proof)})),...launch(rows,samples.rows)},null,2));
}finally{await db.end()}
