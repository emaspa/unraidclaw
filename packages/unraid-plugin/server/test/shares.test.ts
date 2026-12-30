import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Fastify from "fastify";
import type { GraphQLClient } from "../src/graphql-client.js";

const root = await mkdtemp(join(tmpdir(), "shares-"));
process.env.FLASH_BASE = root;
const { loadPermissions } = await import("../src/config.js");
const { registerArrayRoutes } = await import("../src/routes/array.js");
const { registerShareRoutes } = await import("../src/routes/shares.js");
await writeFile(join(root, "permissions.json"), JSON.stringify({ "share:read": true, "array:read": true }));
loadPermissions();
after(() => rm(root, { recursive: true, force: true }));

const section = (name: string, useCache: string, cachePool: string, cachePool2?: string) => [
  `["${name}"]`, `name="${name}"`, `nameOrig="${name}"`, 'comment="useCache=\\"no\\""', 'allocator="highwater"',
  'splitLevel=""', 'floor="0"', 'include=""', 'exclude=""', `useCache="${useCache}"`, `cachePool="${cachePool}"`,
  ...(cachePool2 === undefined ? [] : [`cachePool2="${cachePool2}"`]), 'cow="auto"', 'size="0"', 'free="1"', "",
].join("\n");

const INI = [
  section("media", "yes", "cache", ""), section("appdata", "only", "nvme"), section("domains", "prefer", "nvme", "bulk"),
  section("archive", "no", "cache"), section("odd [1]", "yes", "cache"), section("blank", "", ""),
].join("");

async function setup(names: string[], ini: string | null) {
  const path = join(root, `${names.length}-${ini === null ? "missing" : "present"}.ini`);
  if (ini !== null) await writeFile(path, ini);
  const app = Fastify();
  const queries: string[] = [];
  const gql = { query: async (query: string) => {
    queries.push(query);
    return { shares: names.map((name) => ({ name, include: ["disk1"], exclude: ["disk2"], free: 1024000000, size: 0 })) };
  } } as unknown as GraphQLClient;
  registerShareRoutes(app, gql, root, path);
  const get = async (name: string) => (await app.inject({ url: `/api/shares/${encodeURIComponent(name)}` })).json().data;
  return { app, queries, get };
}

test("share pool settings come from emhttp's share state", async (t) => {
  const names = ["media", "appdata", "domains", "archive", "odd [1]", "blank", "absent"];
  const { app, get } = await setup(names, INI);
  t.after(() => app.close());
  const expected: Record<string, unknown[]> = {
    media: [true, "yes", "cache", null], appdata: [true, "only", "nvme", null], domains: [true, "prefer", "nvme", "bulk"],
    archive: [false, "no", "cache", null], "odd [1]": [true, "yes", "cache", null],
    blank: [null, null, null, null], absent: [null, null, null, null],
  };
  const pick = (s: Record<string, unknown>) => [s.cache, s.useCache, s.cachePool, s.cachePool2];
  for (const name of names) assert.deepEqual(pick(await get(name)), expected[name], name);
  const list = (await app.inject({ url: "/api/shares" })).json().data as Record<string, unknown>[];
  assert.deepEqual(Object.fromEntries(list.map((s) => [s.name, pick(s)])), expected);
});

test("a missing share state file reports unknown, not uncached", async (t) => {
  const { app, get } = await setup(["media"], null);
  t.after(() => app.close());
  const share = await get("media");
  assert.equal(share.cache, null);
  assert.equal(share.useCache, null);
  assert.equal(share.name, "media");
});

test("included and excluded disks are requested and returned", async (t) => {
  const { app, get, queries } = await setup(["media"], INI);
  t.after(() => app.close());
  const share = await get("media");
  assert.deepEqual([share.include, share.exclude], [["disk1"], ["disk2"]]);
  assert.match(queries[0], /\binclude\b/);
  assert.match(queries[0], /\bexclude\b/);
});

test("share sizes are KB of 1000 bytes", async (t) => {
  const { app, get } = await setup(["media"], INI);
  t.after(() => app.close());
  const share = await get("media");
  assert.equal(share.free, 1024000000);
  assert.equal(share.freeHuman, "953.7 GiB");
  assert.equal(share.sizeHuman, "0 KiB");
});

test("array capacity is KB of 1000 bytes while disk sizes are KiB", async (t) => {
  const app = Fastify();
  t.after(() => app.close());
  registerArrayRoutes(app, { query: async () => ({ array: {
    capacity: { kilobytes: { free: "1024000000", used: "0", total: "1024000000" } },
    disks: [{ name: "disk1", size: 1000000000 }], parities: [],
  } }) } as unknown as GraphQLClient);
  const data = (await app.inject({ url: "/api/array/status" })).json().data;
  assert.deepEqual(data.capacity.human, { free: "953.7 GiB", used: "0 KiB", total: "953.7 GiB" });
  assert.equal(data.capacity.kilobytes.free, "1024000000");
  assert.equal(data.disks[0].sizeHuman, "953.7 GiB");
});
