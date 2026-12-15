import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  CONFIG_ROUTE, apply, configFile, handleConfigRequest, inject, name,
  normalizeThemes, readThemes, writeThemes
} from "../lib/index.js";

function makeRequest(method, body) {
  return {
    method,
    async *[Symbol.asyncIterator]() {
      if (body !== undefined) yield Buffer.from(body);
    }
  };
}

function makeResponse() {
  const response = { status: 0, headers: {}, body: "" };
  response.writeHead = (status, headers) => { response.status = status; response.headers = headers; };
  response.end = (body) => { response.body = body; };
  return response;
}

test("configFile lives under DSH_HOME/dsh-icon/config.json", () => {
  assert.equal(configFile("C:\\home"), path.join("C:\\home", "dsh-icon", "config.json"));
  const previous = process.env.DSH_HOME;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "dsh-icon-home-"));
  try {
    process.env.DSH_HOME = root;
    assert.equal(configFile(), path.join(root, "dsh-icon", "config.json"));
  } finally {
    if (previous === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = previous;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("normalizeThemes accepts known locations and themes with defaults", () => {
  assert.deepEqual(normalizeThemes({ tool: "symbols", folders: "material", markdown: "bogus", extra: "x" }), {
    tool: "symbols", markdown: "jetbrains-dark", files: "jetbrains-dark", results: "jetbrains-dark", folders: "material"
  });
  assert.deepEqual(normalizeThemes(null), {
    tool: "jetbrains-dark", markdown: "jetbrains-dark", files: "jetbrains-dark", results: "jetbrains-dark", folders: "jetbrains-dark"
  });
  assert.equal(normalizeThemes({ tool: "off" }).tool, "off");
});

test("readThemes and writeThemes round-trip a local JSON file", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "dsh-icon-file-"));
  try {
    const file = path.join(root, "nested", "config.json");
    assert.equal(readThemes(file), null, "missing file reads as null");
    const written = writeThemes(file, { tool: "symbols", folders: "material", markdown: "vscode-icons" });
    assert.deepEqual(written, {
      tool: "symbols", markdown: "vscode-icons", files: "jetbrains-dark", results: "jetbrains-dark", folders: "material"
    });
    assert.deepEqual(readThemes(file), written);
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    assert.equal(raw.tool, "symbols");
    assert.ok(fs.readFileSync(file, "utf8").endsWith("\n"), "file ends with a newline");
    fs.writeFileSync(file, "{bad json", "utf8");
    assert.throws(() => readThemes(file), /不是有效的 JSON/);
    fs.writeFileSync(file, "[]", "utf8");
    assert.throws(() => readThemes(file), /必须是按位置保存的对象/);
    assert.throws(() => writeThemes(file, []), /必须是按位置保存的对象/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("handleConfigRequest GET/POST read and write $DSH_HOME/dsh-icon/config.json", async () => {
  const previous = process.env.DSH_HOME;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "dsh-icon-route-"));
  process.env.DSH_HOME = root;
  try {
    let res = makeResponse();
    await handleConfigRequest(makeRequest("GET"), res);
    assert.equal(res.status, 200);
    const first = JSON.parse(res.body);
    assert.equal(first.ok, true);
    assert.equal(first.config, null, "missing file reports no saved config yet");
    assert.equal(first.path, path.join(root, "dsh-icon", "config.json"));

    res = makeResponse();
    await handleConfigRequest(makeRequest("POST", JSON.stringify({ tool: "symbols", folders: "material" })), res);
    assert.equal(res.status, 200);
    const saved = JSON.parse(res.body);
    assert.equal(saved.ok, true);
    assert.equal(saved.config.tool, "symbols");
    assert.equal(saved.config.folders, "material");
    assert.equal(saved.config.markdown, "jetbrains-dark");
    const file = path.join(root, "dsh-icon", "config.json");
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), saved.config);

    res = makeResponse();
    await handleConfigRequest(makeRequest("GET"), res);
    assert.deepEqual(JSON.parse(res.body).config, saved.config, "next GET reads the saved file");

    res = makeResponse();
    await handleConfigRequest(makeRequest("POST", "{bad"), res);
    assert.equal(res.status, 400);
    assert.equal(JSON.parse(res.body).ok, false);

    res = makeResponse();
    await handleConfigRequest(makeRequest("DELETE"), res);
    assert.equal(res.status, 405);
    assert.equal(JSON.parse(res.body).ok, false);
  } finally {
    if (previous === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = previous;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("host apply registers the exact config route and disposes it", () => {
  assert.equal(name, "dsh-icon");
  assert.ok(inject.includes("webServer"));
  let registered;
  let disposed = false;
  const effects = [];
  const ctx = {
    logger: { warn() {} },
    get(service) {
      if (service !== "webServer") return undefined;
      return { register(options) { registered = options; return () => { disposed = true; }; } };
    },
    effect(fn) { effects.push(fn()); }
  };
  apply(ctx);
  assert.equal(effects.length, 1);
  assert.equal(registered.kind, "exact");
  assert.equal(registered.path, CONFIG_ROUTE);
  assert.equal(registered.handler, handleConfigRequest);
  effects[0]();
  assert.equal(disposed, true, "cleanup unregisters the route");
});
