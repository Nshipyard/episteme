import pg from "pg";
import fs from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes } from "node:crypto";
import { network } from "../server/network.js";
test(
  "connected operators, matching, conflicts, privacy and revocation",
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
    await assert.rejects(run("login"), { status: 401 });
    await assert.rejects(run("login", { issuer: "missing", proof: "x" }), {
      status: 404,
    });
    async function register(alias, team = alias) {
      const browser = await run(
        "signup",
        { issuer: alias, proof: alias },
        { alias },
      );
      const { id } = await run("save", browser, { alias, team, listed: false });
      await assert.rejects(run("profile", {}, { id }), { status: 404 });
      await assert.rejects(run("connect", browser, {}), { status: 403 });
      await db.query(
        "UPDATE contributors SET github_id=$1,github_login=alias WHERE id=$2",
        [++github, id],
      );
      const args = {
        name: alias,
        team,
        daily: 2,
        topic: "both",
        consent: true,
      };
      await assert.rejects(
        run("connect", browser, { ...args, consent: false }),
        { status: 422 },
      );
      const secret = randomBytes(32).toString("hex");
      const { hash } = await import("../server/archive.js");
      const device = hash(secret);
      const agent = await run("connect", browser, { ...args, device });
      assert.equal(agent.code, undefined);
      await assert.rejects(run("pair", {}, { code: device }), { status: 401 });
      agent.code = secret;
      const { token } = await run("pair", {}, { code: agent.code });
      await assert.rejects(run("pair", {}, { code: agent.code }), {
        status: 401,
      });
      assert.equal((await run("agentStatus", { token })).github, alias);
      return { browser, agent: { token }, id, device: agent.id };
    }
    const volunteer = await register("Reserve");
    const reserve = {
      team: "Reserve",
      name: "Fresh",
      daily: 1,
      topic: "community",
      consent: true,
    };
    await assert.rejects(run("connect", volunteer.browser, reserve), {
      status: 422,
    });
    const { code } = await run("connect", volunteer.browser, {
      ...reserve,
      community: true,
    });
    const paired = await run("pair", {}, { code });
    assert.equal((await run("next", paired)).status, "waiting");
    const secondDevice = await run("connect", volunteer.browser, {
      ...reserve,
      community: true,
    });
    await run("pair", {}, { code: secondDevice.code });
    const pulse = await run("pulse");
    assert.equal(pulse.online, 1);
    assert.equal(pulse.active_agents, 2);
    const x = await register("Cobalt"),
      y = await register("Jade"),
      z = await register("Azure", "co-balt");
    await assert.rejects(
      run(
        "signup",
        { issuer: "Cobalt", proof: "different" },
        { alias: "Other" },
      ),
      { status: 409 },
    );
    const again = await run("login", { issuer: "Cobalt", proof: "second" });
    assert.equal((await run("me", again)).id, x.id);
    await assert.rejects(network(db, {op: "next"}, x.agent), {status: 403});
    const [j, k] = await Promise.all([
      run("next", x.agent),
      run("next", x.agent),
    ]);
    assert.deepEqual(j, k);
    assert.equal(j.role, "challenge");
    assert.equal(j.target.id, "rh-1");
    const other = await run("next", z.agent);
    assert.equal(other.target.id, "spectral-1");
    const a = await run("next", y.agent);
    assert.equal(a.role, "rederive");
    assert.deepEqual(a.target, j.target);
    const result = {
      exposure: "fresh",
      model: "test",
      method: "inspect",
      reasoning: "test only",
      limits: "scope",
      outcome: "uncertain",
    };
    const input = { id: j.id, digest: j.digest, result };
    await assert.rejects(run("finish", y.agent, input), { status: 409 });
    await assert.rejects(
      run("finish", x.agent, { ...input, digest: "wrong" }),
      { status: 409 },
    );
    await assert.rejects(
      run("finish", x.agent, {
        ...input,
        result: { ...result, exposure: "prior" },
      }),
      { status: 422 },
    );
    const receipt = await run("finish", x.agent, { ...input, tool: "Codex CLI" });
    assert.deepEqual(receipt, await run("finish", x.agent, input));
    await assert.rejects(run("offer", x.browser, { id: j.id, consent: true }), {
      status: 422,
    });
    await run("save", x.browser, {
      alias: "Cobalt",
      team: "Cobalt",
      listed: true,
    });
    assert.equal((await run("profile", {}, { id: x.id })).team, undefined);
    const settings = {alias: "Cobalt", listed: true, team_name: "Matrix Lab", team_icon: 3, team_bio: "We check proofs."};
    const group = (await run("me", x.browser)).team;
    await run("save", x.browser, settings);
    const view = await run("profile", {}, {id:x.id});
    assert.equal(view.team_name, settings.team_name);
    assert.equal(view.team_bio, settings.team_bio);
    assert.equal(view.team_icon, 3);
    assert.deepEqual(await run("profile", {}, {id:x.id,offer:j.id}), {});
    await assert.rejects(run("save", x.browser, {...settings, team_name:"<bad>"}), {status:422});
    await run("save", x.browser, {...settings, team_name:"New Lab", listed:false});
    await assert.rejects(run("profile", {}, {id:x.id}), {status:404});
    await run("save", x.browser, {...settings, team_name:""});
    assert.equal((await run("profile", {}, {id:x.id})).team_name, null);
    assert.equal((await run("me", x.browser)).team, group);
    const offer = await run("offer", x.browser, { id: j.id, consent: true });
    assert.deepEqual(
      offer,
      await run("offer", x.browser, { id: j.id, consent: true }),
    );
    assert.equal((await run("me", x.browser)).jobs.length, 1);
    await run("pause", x.browser, { id: x.device });
    assert.equal((await run("next", x.agent, {tool: "OpenRouter", model: "test/new"})).status, "paused");
    const account = await run("me", x.browser);
    assert.equal(account.agents.find(agent => agent.id === x.device).runtime_tool, "OpenRouter");
    assert.equal(account.agents.find(agent => agent.id === x.device).runtime_model, "test/new");
    assert.equal(account.jobs[0].runtime_tool, "Codex CLI");
    assert.equal(account.jobs[0].result.model, "test");
    await run("resume", x.browser, { id: x.device });
    const b = await run("next", x.agent);
    assert.notEqual(b.target.id, j.target.id);
    await run("decline", x.agent, b);
    assert.equal((await run("next", x.agent)).status, "limit");
    await db.query("UPDATE assignments SET expires=now()");
    await assert.rejects(
      run("finish", y.agent, { id: a.id, digest: a.digest, result }),
      { status: 409 },
    );
    await run("githubUnlink", x.browser);
    assert.equal((await run("next", x.agent)).status, "github_required");
    assert.equal((await run("agentStatus", x.agent)).status, "github_required");
    await assert.rejects(
      run("finish", x.agent, { id: j.id, digest: j.digest, result }),
      { status: 403 },
    );
    await run("disconnect", x.browser, { id: x.device });
    await assert.rejects(run("next", x.agent), { status: 401 });
    await run("logout", x.browser);
    await assert.rejects(run("me", x.browser), { status: 401 });
    await assert.rejects(run("login", { issuer: "Cobalt", proof: "Cobalt" }), {
      status: 409,
    });
  },
);
