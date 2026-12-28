import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { once } from "node:events";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createApp } from "../server.js";

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), "board-"));
  const savedPath = join(dir, "saved.json");
  let server, url;

  async function stop() {
    if (!server?.listening) return;
    const closed = once(server, "close");
    server.close();
    await closed;
  }

  async function start() {
    await stop();
    server = createApp({ savedPath }).listen(0, "127.0.0.1");
    await once(server, "listening");
    url = "http://127.0.0.1:" + server.address().port + "/api/saved";
  }

  t.after(async () => {
    await stop();
    await rm(dir, { recursive: true, force: true });
  });
  await start();
  const post = body => fetch(url, {
    method: "POST", headers: { "content-type": "application/json" }, body
  });
  return {
    post,
    save: jobId => post(JSON.stringify({ jobId })),
    remove: id => fetch(url + "/" + id, { method: "DELETE" }),
    list: async () => {
      const response = await fetch(url);
      assert.equal(response.status, 200);
      return response.json();
    },
    restart: start
  };
}

test("a new list is empty and a repeated save returns one complete job", async t => {
  const api = await fixture(t);
  assert.deepEqual(await api.list(), []);
  const response = await api.save("j1");
  assert.equal(response.status, 200);
  const job = await response.json();
  assert.equal(job.title, "Data Analyst Intern");
  assert.equal(job.id, "j1");
  assert.equal((await api.save("j1")).status, 200);
  assert.deepEqual(await api.list(), [job]);
});

test("saving and removing persist across server restarts", async t => {
  const api = await fixture(t);
  await api.save("j1");
  await api.save("j2");
  await api.restart();
  assert.deepEqual((await api.list()).map(job => job.id), ["j1", "j2"]);
  assert.equal((await api.remove("j1")).status, 204);
  assert.equal((await api.remove("j1")).status, 204);
  await api.restart();
  assert.deepEqual((await api.list()).map(job => job.id), ["j2"]);
});

test("unknown IDs give clear errors without changing the list", async t => {
  const api = await fixture(t);
  await api.save("j3");
  for (const response of [await api.save("unknown"), await api.remove("unknown")]) {
    assert.equal(response.status, 404);
    assert.match((await response.json()).error, /unknown job id/i);
  }
  assert.equal((await api.list())[0].id, "j3");
});

test("invalid JSON and missing or invalid jobId return 400", async t => {
  const api = await fixture(t);
  for (const body of ["{", "{}", "null", '{"jobId":1}', '{"jobId":" "}']) {
    const response = await api.post(body);
    assert.equal(response.status, 400);
    assert.ok((await response.json()).error);
  }
  assert.equal((await api.remove("%zz")).status, 400);
  assert.deepEqual(await api.list(), []);
});

test("overlapping requests keep distinct jobs without duplicates", async t => {
  const api = await fixture(t);
  const responses = await Promise.all(["j1","j2","j1","j3","j2"].map(api.save));
  assert.ok(responses.every(response => response.ok));
  assert.deepEqual((await api.list()).map(job => job.id).sort(), ["j1","j2","j3"]);
});
