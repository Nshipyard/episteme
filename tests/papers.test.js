import { hash, canonical } from "../server/archive.js";
import pg from "pg";
import fs from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes } from "node:crypto";
import { network } from "../server/network.js";
test(
  "paper requests, blind matching, withdrawal and rolling budget",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const schema = "agents_" + randomBytes(10).toString("hex");
    const db = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: "-c search_path=" + schema,
    });
    await db.query("CREATE SCHEMA " + schema);
    t.after(async () => {
      await db.query("DROP SCHEMA " + schema + " CASCADE");
      await db.end();
    });
    for (const f of ["links", "network"])
      await db.query(fs.readFileSync("server/" + f + ".sql", "utf8"));
    let github = 10000;
    const run = (op, auth = {}, params = {}) =>
      network(db, { op, once: op === "next", ...params }, auth);
    const { briefs } = await import("../data/briefs.js");
    const body = { ...briefs.spectral, steps: [briefs.spectral.steps[0]] };
    const user = (alias) =>
      run("signup", { issuer: alias, proof: alias }, { alias });
    const owner = await user("Author");
    const req = { body, consent: true };
    await assert.rejects(run("stagePaper", {}, { body }), { status: 422 });
    await assert.rejects(run("requestPaper", {}, req), { status: 401 });
    const token = (await run("stagePaper", { ip: "test" }, req)).url.split(
      "#",
    )[1];
    assert.deepEqual((await run("draftPaper", {}, { token })).body, body);
    const { preview } = await run("draftPaper", {}, { token });
    assert.notEqual(preview, token);
    assert.deepEqual(
      (await run("previewPaper", {}, { token: preview })).body,
      body,
    );
    await assert.rejects(run("draftPaper", {}, { token: preview }), {
      status: 404,
    });
    const { reader, id: paperId } = await run("requestPaper", owner, {
      ...req,
      token,
    });
    await assert.rejects(run("draftPaper", {}, { token }), { status: 404 });
    await assert.rejects(run("previewPaper", {}, { token: preview }), {
      status: 404,
    });
    assert.equal((await run("requestPaper", owner, req)).reader, reader);
    const review = await run("readPaper", {}, { token: reader });
    assert.equal((await run("me", owner)).team, null);
    assert.equal(review.body.authors, body.authors);
    async function pair(account, name, team = name, community = true) {
      const me = await run("me", account);
      await db.query(
        "UPDATE contributors SET github_id=coalesce(github_id,$1),github_login=alias WHERE id=$2",
        [++github, me.id],
      );
      const { code } = await run("connect", account, {
        name,
        team,
        daily: 1,
        topic: "both",
        consent: true,
        community,
      });
      return run("pair", {}, { code });
    }
    assert.equal((await run("myPapers", owner)).activeLimit, 5);
    const ownerId = (await run("me", owner)).id;
    await db.query("UPDATE contributors SET active_review_limit=1 WHERE id=$1",[ownerId]);
    await assert.rejects(run("requestPaper", owner, { ...req, body: briefs.spectral, activeLimit: 40 }), { status: 429 });
    assert.equal((await run("requestPaper", owner, req)).reader, reader);
    await db.query("UPDATE contributors SET active_review_limit=40 WHERE id=$1",[ownerId]);
    assert.equal((await run("myPapers", owner)).activeLimit, 40);
    assert.equal((await run("myPapers", await user("DefaultLimit"))).activeLimit, 5);
    const full = await run("requestPaper", owner, {
      ...req,
      body: briefs.spectral,
    });
    assert.equal(full.group, "spectral");
    assert.equal(
      (await run("readPaper", {}, { token: full.reader })).group,
      "spectral",
    );
    assert.equal(
      (await run("readPaper", {}, { token: reader })).group,
      undefined,
    );
    assert.equal(
      (await run("myPapers", owner)).papers.find((x) => x.id === full.id).group,
      "spectral",
    );
    await run("withdrawPaper", owner, { id: full.id });
    const q = body.steps[0].question;
    for (const auth of [
      await pair(owner, "Author"),
      await pair(await user("Coworker"), "Coworker", "Au-thor"),
      await pair(await user("Other"), "Other", "Other", false),
    ]) {
      const other = await run("next", auth);
      assert.notEqual(other.target.question, q);
      await run("decline", auth, { id: other.id, digest: other.digest });
    }
    const first = await user("First"),
      a = await pair(first, "First");
    const job = await run("next", a);
    assert.equal(job.role, "challenge");
    assert.equal(job.target.question, q);
    const result = {
      outcome: "gap",
      method: "test",
      reasoning: "secret observation",
      limits: "one step",
      model: "fixture",
      exposure: "fresh",
    };
    const submit = (auth, j) =>
      run("finish", auth, { id: j.id, digest: j.digest, result });
    const hint = { issue: "Missing endpoint", next: "Check the zero case" };
    await assert.rejects(
      run("finish", a, {
        id: job.id,
        digest: job.digest,
        result: { ...result, note: { issue: "invalid" } },
      }),
      { status: 422 },
    );
    await run("finish", a, {
      id: job.id,
      digest: job.digest,
      result: { ...result, note: hint },
    });
    const more = await run("requestPaper", owner, {
      ...req,
      body: { ...body, title: "Second paper" },
    });
    const priority = await pair(await user("Priority"), "Priority");
    const priorityJob = await run("next", priority, { acceptNotes: true });
    assert.equal(priorityJob.target.source, "Second paper");
    await run("withdrawPaper", owner, { id: more.id });
    for (const role of ["challenge", "rederive"]) {
      const code = randomBytes(32).toString("hex");
      const { hash } = await import("../server/archive.js");
      await db.query(
        "INSERT INTO agents(member,name,topic,daily,pairing,until_at,project_paper,project_role) SELECT owner,'Pilot','both',2,$1,now()+interval '5 minutes',id,$2 FROM papers WHERE id=$3",
        [hash(code), role, paperId],
      );
      const auth = await run("pair", {}, { code });
      const task = await run("next", auth);
      assert.equal(task.role, role);
      assert.equal(task.digest, job.digest);
      await submit(auth, task);
      assert.equal((await run("next", auth)).status, "waiting");
    }
    const live = await run("readPaper", {}, { token: reader });
    assert.equal(live.steps[0].project.length, 2);
    assert.equal(live.steps[0].checks.length, 1);
    assert.equal((await run("pulse")).project_checks, 2);
    const peer = await pair(await user("Partner"), "Partner", "First");
    assert.notEqual((await run("next", peer)).target.question, q);
    const b = await pair(await user("Second"), "Second");
    const next = await run("next", b, { acceptNotes: true });
    assert.equal(next.role, "rederive");
    assert.deepEqual(next.target, job.target);
    assert.ok(!JSON.stringify(next).includes(reader));
    await submit(b, next);
    const note = {
      token: reader,
      step: 0,
      note: "check the endpoint",
      consent: true,
    };
    await assert.rejects(run("notePaper", {}, note), { status: 401 });
    const third = await pair(await user("Third"), "Third");
    const informed = await run("next", third, { acceptNotes: true });
    assert.equal(informed.role, "followup");
    assert.equal(informed.target.handoff.length, 1);
    assert.deepEqual(informed.target.handoff[0].note, hint);
    assert.ok(!JSON.stringify(informed).includes("secret observation"));
    await assert.rejects(submit(third, informed), { status: 422 });
    await run("finish", third, {
      id: informed.id,
      digest: informed.digest,
      result: { ...result, exposure: "informed" },
    });
    const p = await run("readPaper", {}, note);
    assert.equal(p.steps[0].notes[0].next, hint.next);
    assert.equal(p.steps[0].followup.result.exposure, "informed");
    assert.equal(p.steps[0].checks.length, 2);
    assert.equal((await run("pulse")).checks, 2);
    await assert.rejects(run("readPaper", {}, { token }), { status: 404 });
    const { id } = (await run("myPapers", owner)).papers[0];
    await assert.rejects(run("withdrawPaper", first, { id }), { status: 404 });
    await assert.rejects(run("publishPaper",owner,{id,consent:true}),{status:409});
    await run("withdrawPaper", owner, { id });
    await assert.rejects(run("readPaper", {}, note), { status: 404 });
    await assert.rejects(submit(a, job), { status: 409 });
    assert.equal((await run("next", a)).status, "limit");
    const balance=async account=>(await run("me",account)).credits;
    assert.equal((await balance(owner)).balance,0);
    await assert.rejects(run("requestPaper",owner,req),{status:409});
    const writer=await user("Writer"), auditor=await user("Auditor");
    await pair(writer,"Writer");
    await pair(auditor,"Auditor");
    process.env.EPISTEME_EDITORS=(await run("me",auditor)).github_id;
    assert.equal((await balance(writer)).balance,3);
    const author = await run("save", owner, {alias:"Author", listed:true});
    const paid=[];
    for(let i=0;i<2;i++){
      const paper=await run("requestPaper",writer,{...req,team:"Writer",body:{...body,url:"https://example.org/"+i}});
      paid.push(paper);
      assert.equal((await balance(writer)).balance,2-i);
      await run("publishPaper",writer,{id:paper.id,consent:true});
      paper.fingerprint=(await run("readPaper",{},{publicId:paper.id})).fingerprint;
      const review={id:paper.id,digest:paper.fingerprint,step:0,consent:true,result:{method:"Inspection",reasoning:"Check the endpoint",limits:"One step",outcome:"gap"}};
      await assert.rejects(run("humanReview",writer,review),{status:403});
      const colleague=await user("ColleagueTest"+i);
      await pair(colleague,"ColleagueTest"+i,"Writer");
      await assert.rejects(run("humanReview",colleague,review),{status:403});
      for(const outcome of ["supported","counterexample","already known"])
        await assert.rejects(run("humanReview",owner,{...review,result:{...review.result,outcome}}),{status:422});
      const receipt=await run("humanReview",owner,review);
      const history = await run("profile", {}, {id:author.id, includeChecks:true});
      assert.ok(history.checks.some(c => c.id === receipt.id && c.task === "human"));
      const quality={id:receipt.id,digest:paper.fingerprint,pass:true,reason:"The boundary check covers this step."};
      await assert.rejects(run("spotCheck",owner,quality),{status:403});
      await run("spotCheck",auditor,quality);
      await assert.rejects(run("spotCheck",auditor,quality),{status:409});
      assert.equal((await balance(owner)).earned,i+1);
    }
    delete process.env.EPISTEME_EDITORS;
    const fresh = await run("requestPaper",owner,req);
    const pub = {id:fresh.id, consent:true};
    const lookup = {publicId:fresh.id};
    assert.equal((await run("publicPapers")).papers.length,2);
    await assert.rejects(run("readPaper",{},lookup),{status:404});
    await assert.rejects(run("publishPaper",owner,{id:fresh.id}),{status:422});
    await assert.rejects(run("publishPaper",first,pub),{status:404});
    assert.deepEqual(await run("publishPaper",owner,pub),lookup);
    assert.deepEqual(await run("publishPaper",owner,pub),lookup);
    assert.equal((await run("readPaper",{},{token:fresh.reader})).publicId,fresh.id);
    assert.equal((await run("readPaper",{},lookup)).expires,null);
    assert.equal((await run("publicPapers")).papers[0].publicId,fresh.id);
    assert.ok(!JSON.stringify(await run("publicPapers")).includes(fresh.reader));
    await assert.rejects(run("withdrawPaper",owner,pub),{status:404});
    await assert.rejects(run("humanReview",writer,{id:fresh.id,digest:fresh.fingerprint,consent:true,step:0,result}),{status:403});
    const external = await user("External");
    const {id: reviewer} = await run("save", external, {alias:"External", listed:true});
    const eligible = await pair(external,"External");
    await assert.rejects(run("next",eligible,lookup),{status:422});
    const target = {...lookup,publicConsent:true};
    const otherGroup=await pair(await user("Colleague"),"Colleague","Author");
    assert.equal((await run("next",otherGroup,target)).status,"waiting");
    const item=await run("next",eligible,target);
    assert.equal(item.target.question,q);
    assert.ok(!JSON.stringify(item).includes(fresh.reader));
    await submit(eligible,item);
    const profile = await run("profile", {}, {id:reviewer, includeChecks:true});
    assert.deepEqual(profile.checks.map(c => c.paper), [fresh.id]);
    assert.equal((await run("readPaper",{},lookup)).steps[0].checks[0].profile_id, reviewer);
    assert.equal((await run("publicPapers")).papers[0].checks,1);
    assert.equal((await run("readPaper",{},lookup)).steps[0].checks[0].result.outcome,"gap");
    const revision={...req,body:{...body,version:"v2",previous:fresh.id,authors:"A | Lab | 0000-0002-1825-0097",abstract:"A public abstract"}};
    await assert.rejects(run("requestPaper",external,{...revision,team:"External"}),{status:422});
    const revised=await run("requestPaper",owner,revision);
    assert.equal((await run("readPaper",{},lookup)).revisions.length,1);
    await run("publishPaper",owner,{id:revised.id,consent:true});
    assert.deepEqual((await run("readPaper",{},lookup)).revisions.map(r=>r.id),[fresh.id,revised.id]);
    const editor=await user("Editor");
    await pair(editor,"Editor");
    const decision={id:fresh.id,independent:true,decision:"listed",reason:"Source rights, version and scope checked for this fixture."};
    await assert.rejects(run("editorialDecision",editor,decision),{status:403});
    process.env.EPISTEME_EDITORS=[(await run("me",editor)).github_id,(await run("me",external)).github_id].join(",");
    await assert.rejects(run("editorialDecision",external,decision),{status:403});
    await run("editorialDecision",editor,decision);
    await run("spotCheck",editor,{id:item.id,digest:item.digest,pass:true,reason:"Structured reasoning on the pinned scope."});
    assert.equal((await balance(external)).balance,4);
    assert.equal((await balance(external)).history[0].model,"fixture");
    assert.equal((await balance(owner)).spent,5);
    const failed=await user("FailedReview");
    await pair(failed,"FailedReview");
    const rejected=await run("humanReview",failed,{id:fresh.id,digest:(await run("readPaper",{},lookup)).fingerprint,step:0,consent:true,result});
    await run("spotCheck",editor,{id:rejected.id,digest:(await run("readPaper",{},lookup)).fingerprint,pass:false,reason:"Missing justification for the endpoint."});
    assert.equal((await balance(failed)).balance,3);
    assert.equal((await balance(failed)).history[0].event,"failed");
    const reviewed=await run("readPaper",{},lookup);
    assert.equal(reviewed.editorial[0].decision,"listed");
    assert.equal(reviewed.steps[0].checks[0].result.outcome,"gap");
    assert.deepEqual((await run("readPaper",{},{publicId:revised.id})).editorial,[]);
    // A specific public step must never fall through to unrelated work.
    const curated = () => run("curatedChecks", {}, { group: "spectral" });
    const original = (await curated()).steps;
    for (const index of [2, 3]) {
      const paired = await pair(await user("Step" + index), "Step" + index);
      const reviewStep = { index, group: "spectral", pin: original[index].pin };
      const request = { draftOnly: true, reviewStep };
      await assert.rejects(run("next", paired, { reviewStep }), { status: 422 });
      assert.equal((await run("next", paired, { ...request, reviewStep: { ...reviewStep, index: 1 } })).status, "waiting");
      const assigned = await run("next", paired, request);
      assert.equal(assigned.approvalRequired, true);
      assert.match(assigned.target.question, index === 2 ? /doubling/ : /moment zero/);
      assert.equal((await run("next", paired)).status, "busy");
      const draft = { id: assigned.id, digest: assigned.digest, result, tool: "Codex CLI" };
      const approval = hash(canonical(draft));
      await assert.rejects(run("finish", paired, draft), { status: 403 });
      await assert.rejects(run("finish", paired, { ...draft, approval, result: { ...result, outcome: "supported" } }), { status: 403 });
      assert.deepEqual((await curated()).steps[index], {
        pin: original[index].pin, inProgress: 1, checks: [],
      });
      if (index === 3) {
        await run("decline", paired, draft);
        assert.deepEqual((await curated()).steps[index], {
          pin: original[index].pin, inProgress: 0, checks: [],
        });
      } else {
        for (let n = 0; n < 2; n++)
          assert.equal((await run("finish", paired, { ...draft, approval })).status, "submitted");
        assert.deepEqual((await curated()).steps.map(s => s.checks.length), [0, 0, 1, 0]);
        assert.equal((await curated()).steps[index].inProgress, 0);
        assert.equal((await curated()).steps[index].checks[0].result.outcome, "gap");
      }
    }
    const liveAgent = await pair(await user("StepLive"), "StepLive");
    const liveLookup = { publicId: revised.id };
    const pin = (await run("readPaper", {}, liveLookup)).steps[0].agentPin;
    const assigned = await run("next", liveAgent, { ...liveLookup, draftOnly: true, reviewStep: { index: 0, pin } });
    assert.equal(assigned.target.id, revised.id + "/0");
    const draft = { id: assigned.id, digest: assigned.digest, result, tool: "OpenRouter" };
    await assert.rejects(run("finish", liveAgent, draft), { status: 403 });
    await run("finish", liveAgent, { ...draft, approval: hash(canonical(draft)) });
    assert.equal((await run("readPaper", {}, liveLookup)).steps[0].checks[0].result.outcome, "gap");
    delete process.env.EPISTEME_EDITORS;
  },
);

test("A scoped interval check distinguishes touching from disjoint without asserting the parent theorem", () => {
  const radius = 2;
  for (const [m, n, expected] of [
    [0, 4, true],
    [0, 5, false],
  ]) {
    const midpoint = (m + n) / 2;
    assert.equal(
      Math.max(Math.abs(midpoint - m), Math.abs(midpoint - n)) <= radius,
      expected,
    );
    assert.equal(Math.abs(m - n) <= 2 * radius, expected);
  }
});
