// Smoke test: the generated bundle must register, install, decorate a file-link row,
// and emit a data-URI rule without touching React's tree.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

function makeRow(className, textContent, initialAttrs = {}) {
  return {
    className,
    textContent,
    attrs: { ...initialAttrs },
    children: [],
    getAttribute(name) { return name === "class" ? this.className : (this.attrs[name] ?? null); },
    setAttribute(name, value) { this.attrs[name] = value; },
    removeAttribute(name) { delete this.attrs[name]; },
    appendChild(child) { this.children.push(child); return child; },
    removeChild(child) {
      const index = this.children.indexOf(child);
      if (index >= 0) this.children.splice(index, 1);
      return child;
    }
  };
}

function makeSource(getSnapshot) {
  const listeners = new Set();
  return {
    getSnapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    emit() { for (const listener of [...listeners]) listener(); }
  };
}

function makeWorkspaceRow(workspaceId, expanded, titleText) {
  const folder = makeRow("hKdVjq_slot hKdVjq_folder", "");
  const chevron = makeRow("hKdVjq_slot hKdVjq_chevron", "");
  const title = makeRow("hKdVjq_title", titleText || "");
  const row = makeRow("hKdVjq_projectRow", titleText || "", {
    "data-row-key": "workspace:" + workspaceId,
    "aria-expanded": expanded ? "true" : "false"
  });
  row.children = [folder, chevron, title];
  return { row, folder, title };
}

function loadBundle(options = {}) {
  const elements = [];
  const style = { id: "", textContent: "", remove() {} };
  const row = makeRow("hKdVjq_fileLink", "dsh-icon/src/client.js:12-30");
  const targetRow = makeRow("hKdVjq_fileTargetLink", "C:\\repo\\package.json");
  const markdownRow = makeRow("hKdVjq_fileMention hKdVjq_fileLink", "docs/guide.md");
  const wrapper = makeRow("hKdVjq_fileLinks", "dsh-icon/src/client.js:12-30, C:\\repo\\package.json");
  const changedRow = makeRow("hKdVjq_path", "lib/client.js");
  const changedWrong = makeRow("hKdVjq_paths", "changed files");
  const previewPath = makeRow("hKdVjq_previewPath", "src/client.js", { "data-changes-preview-path": "" });
  const reviewFile = makeRow("hKdVjq_selectorButton", "src/client.js", { "data-review-file": "src/client.js" });
  const reviewItem = makeRow("hKdVjq_itemPath", "test/client.test.js");
  const previewHeader = makeRow("hKdVjq_path", "README.md", { "data-textpreview-path": "" });
  const contextFile = makeRow("hKdVjq_filePath", ".dsh/AGENTS.md");
  const searchFile = makeRow("hKdVjq_filePath", "lib/client.js");
  const searchPath = makeRow("hKdVjq_line", "docs/guide.md");
  const diffPath = makeRow("hKdVjq_path", "src/client.js");
  const readTitle = makeRow("hKdVjq_title", "C:\\repo\\package.json");
  const detailPath = makeRow("hKdVjq_path", "README.md");
  const imagePath = makeRow("", "assets/logo.png");
  const cwdPath = makeRow("hKdVjq_path", "C:\\repo", { "data-files-path": "" });
  const workspaceRows = options.workspaceRows || [];
  const selectorMap = {
    "[data-tool] [class*=\"_fileLink\"],[data-tool] [class*=\"_fileTargetLink\"]": [row, targetRow, wrapper],
    "[class*=\"_fileMention\"]": [markdownRow],
    "[data-changed-files] [class*=\"_path\"]": [changedRow, changedWrong],
    "[data-changes-preview-path]": [previewPath],
    "[data-changes-review] [data-review-file]": [reviewFile],
    "[role=\"menu\"] [class*=\"_itemPath\"]": [reviewItem],
    "[data-textpreview-path]": [previewHeader],
    "[data-context-files] [class*=\"_filePath\"]": [contextFile],
    "[data-search] [class*=\"_filePath\"]": [searchFile],
    "[data-search=\"paths\"] [class*=\"_line\"]": [searchPath],
    "[data-diff] [class*=\"_path\"]": [diffPath],
    "[data-read] [data-code-block-banner] [class*=\"_title\"]": [readTitle],
    "[data-tool] button[class*=\"_path\"]": [detailPath],
    "[data-tool] [class*=\"_imageMeta\"] > div:first-child": [imagePath],
    "[data-row-key^=\"workspace:\"]": workspaceRows
  };
  const decoratedElements = [row, targetRow, markdownRow, changedRow, previewPath, reviewFile, reviewItem, previewHeader, contextFile, searchFile, searchPath, diffPath, readTitle, detailPath, imagePath];
  const workspaceElements = workspaceRows.flatMap((row) => [row, ...(row.children || [])]);
  const allElements = [...decoratedElements, wrapper, changedWrong, cwdPath, ...workspaceElements];
  const head = { appendChild(el) { elements.push(el); } };
  globalThis.document = {
    body: {},
    head,
    createElement(tag) { return tag === "style" ? style : makeRow("", ""); },
    querySelectorAll(selector) {
      if (selector === "[data-dsh-icon]" || selector === "[data-dsh-folder-icon]" || selector === "[data-dsh-unread]" || selector === "[data-dsh-running]") {
        const attr = selector.slice(1, -1);
        return allElements.filter((el) => el.attrs[attr] !== undefined);
      }
      if (selectorMap[selector]) return selectorMap[selector];
      return [];
    }
  };
  const storedWrites = [];
  const removedKeys = [];
  const storage = { ...(options.storage || {}) };
  globalThis.localStorage = {
    getItem: (key) => (key in storage ? storage[key] : null),
    setItem(key, value) { storedWrites.push([key, value]); storage[key] = value; },
    removeItem(key) { removedKeys.push(key); delete storage[key]; }
  };
  const defaultConfig = () => ({
    tool: "jetbrains-dark", markdown: "jetbrains-dark", files: "jetbrains-dark",
    results: "jetbrains-dark", folders: "jetbrains-dark"
  });
  let configValue = options.config === undefined ? defaultConfig() : options.config;
  const configPath = options.configPath || "C:\\test-home\\dsh-icon\\config.json";
  const configRequests = [];
  globalThis.fetch = async (url, init = {}) => {
    const method = String(init.method || "GET").toUpperCase();
    configRequests.push({ url, method, body: init.body });
    if (method === "GET") {
      return { ok: true, status: 200, json: async () => ({ ok: true, config: configValue, path: configPath }) };
    }
    if (method === "POST") {
      configValue = JSON.parse(init.body || "{}");
      return { ok: true, status: 200, json: async () => ({ ok: true, config: configValue, path: configPath }) };
    }
    return { ok: false, status: 405, json: async () => ({ ok: false, error: "method not allowed" }) };
  };
  globalThis.MutationObserver = class { observe() {} disconnect() {} };
  const rafQueue = [];
  globalThis.requestAnimationFrame = (cb) => { rafQueue.push(cb); return rafQueue.length; };
  globalThis.cancelAnimationFrame = () => {};
  const flushRaf = () => { for (const cb of rafQueue.splice(0)) cb(); };
  let registered;
  globalThis.window = { __ModuleLoader__: { load: (mod) => { registered = mod; } } };

  const source = fs.readFileSync(path.join(root, "lib", "client.js"), "utf8");
  new Function(source)();
  const hookState = [];
  let hookCursor = 0;
  const reactMock = {
      createElement(type, props, children) {
        return {
          type,
          props: props || {},
          children: children == null ? [] : Array.isArray(children) ? children.flat() : [children]
        };
      },
      useState(initial) {
        const index = hookCursor++;
        if (!(index in hookState)) hookState[index] = typeof initial === "function" ? initial() : initial;
        return [hookState[index], (value) => {
          hookState[index] = typeof value === "function" ? value(hookState[index]) : value;
        }];
      }
    };
  const plugin = registered.factory((name) => {
    if (name === "react") return reactMock;
    throw new Error("unexpected require: " + name);
  });
  const effects = [];
  const panels = [];
  const slots = { inject: (name, fn) => fn(), register: (def, component) => { panels.push(component); return { def, component }; } };
  const sources = {
    workspaces: options.workspaces || makeSource(() => ({ items: [], archivedSessionIds: [] })),
    sessions: options.sessions || makeSource(() => ({ ids: [], byId: {} })),
    statuses: options.statuses || makeSource(() => new Map())
  };
  const serviceMap = {
    slots,
    sessions: { list: sources.sessions },
    workspaces: { list: sources.workspaces },
    "uiSession:sessionStatus": sources.statuses
  };
  plugin.apply({ effect: (fn) => effects.push(fn()), get: (name) => serviceMap[name] });
  const renderPanel = () => { hookCursor = 0; return panels[0](); };

  return { plugin, row, targetRow, markdownRow, wrapper, changedRow, changedWrong, previewPath, reviewFile, reviewItem, previewHeader, contextFile, searchFile, searchPath, diffPath, readTitle, detailPath, imagePath, cwdPath, decoratedElements, allElements, workspaceElements, workspaceRows, style, effects, panels, renderPanel, storedWrites, removedKeys, storage, sources, flushRaf, configRequests, getConfig: () => configValue, configPath };
}

function findAll(node, predicate, out = []) {
  if (!node || typeof node !== "object") return out;
  if (predicate(node)) out.push(node);
  for (const child of node.children || []) findAll(child, predicate, out);
  return out;
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("bundle registers, decorates file rows and multi-file targets, and emits icon css", async () => {
  const { plugin, row, targetRow, wrapper, style, effects, renderPanel } = loadBundle();
  await settle();
  assert.equal(plugin.inject[0], "slots");
  assert.ok(plugin.inject.includes("uiSession:sessionStatus"), "status service uses the colon key");
  assert.match(row.attrs["data-dsh-icon"], /^jetbrains-dark:file_/);
  assert.match(targetRow.attrs["data-dsh-icon"], /^jetbrains-dark:file_/);
  assert.equal(wrapper.attrs["data-dsh-icon"], undefined, "the fileLinks wrapper must not get an icon");
  assert.match(style.textContent, /data:image\/svg\+xml;base64,/);
  assert.ok(style.textContent.includes('[data-dsh-icon="' + row.attrs["data-dsh-icon"] + '"]'), "icon has a css rule");
  assert.equal(effects.length, 1, "uninstall effect registered");
  effects[0]();
  assert.equal(row.attrs["data-dsh-icon"], undefined, "effect removes the attribute");
  assert.equal(targetRow.attrs["data-dsh-icon"], undefined, "effect removes target attributes");
  assert.equal(wrapper.attrs["data-dsh-icon"], undefined);
  assert.equal(typeof renderPanel, "function", "settings panel registered");
  assert.doesNotThrow(() => renderPanel(), "settings panel renders");
});

test("decorates every DSH file path surface without touching wrappers or directories", async () => {
  const loaded = loadBundle();
  await settle();
  const { style, effects } = loaded;
  for (const key of ["row", "targetRow", "markdownRow", "changedRow", "previewPath", "reviewFile", "reviewItem", "previewHeader", "contextFile", "searchFile", "searchPath", "diffPath", "readTitle", "detailPath", "imagePath"]) {
    const el = loaded[key];
    assert.ok(el.attrs["data-dsh-icon"], key + " gets an icon");
    assert.ok(style.textContent.includes('[data-dsh-icon="' + el.attrs["data-dsh-icon"] + '"]'), key + " has a css rule");
  }
  assert.equal(loaded.wrapper.attrs["data-dsh-icon"], undefined, "fileLinks wrapper is skipped");
  assert.equal(loaded.changedWrong.attrs["data-dsh-icon"], undefined, "unrelated path-ish class is skipped");
  assert.equal(loaded.cwdPath.attrs["data-dsh-icon"], undefined, "workspace directory path is skipped");
  assert.equal(loaded.contextFile.attrs["data-dsh-icon"], loaded.detailPath.attrs["data-dsh-icon"], "same filename maps to the same icon");
  assert.equal(loaded.readTitle.attrs["data-dsh-icon"], loaded.targetRow.attrs["data-dsh-icon"], "absolute and relative paths map alike");
  assert.equal(loaded.diffPath.attrs["data-dsh-icon"], loaded.row.attrs["data-dsh-icon"], "same extension maps to the same icon");
  effects[0]();
  assert.equal(loaded.changedRow.attrs["data-dsh-icon"], undefined, "cleanup removes new surface attributes");
  assert.equal(loaded.searchFile.attrs["data-dsh-icon"], undefined, "cleanup removes search attributes");
});

test("settings panel is a grid of theme cards previewing each icon style", async () => {
  const loaded = loadBundle();
  await settle();
  const { renderPanel, storedWrites, style, row, configRequests } = loaded;
  const tree = renderPanel();
  const grid = findAll(tree, (node) => node.props.role === "radiogroup")[0];
  assert.ok(grid, "radiogroup grid exists");
  assert.equal(grid.props.style.display, "grid");
  const cards = findAll(tree, (node) => node.type === "button" && node.props.role === "radio");
  assert.equal(cards.length, 8, "one card per theme plus off");
  const tabs = findAll(tree, (node) => node.type === "button" && node.props["aria-pressed"] !== undefined);
  assert.equal(tabs.length, 6, "all-locations tab plus five locations");
  const textOf = (node) => {
    if (typeof node === "string") return node;
    if (!node || typeof node !== "object") return "";
    return (node.children || []).map(textOf).join(" ");
  };
  const cardByLabel = (label) => cards.find((card) => JSON.stringify(card).includes(label));
  const labels = {
    "jetbrains-dark": "JetBrains 暗色",
    "jetbrains-light": "JetBrains 亮色",
    material: "Material Icon Theme",
    "vscode-icons": "VSCode Icons",
    "catppuccin-mocha": "Catppuccin Mocha",
    "catppuccin-latte": "Catppuccin Latte",
    symbols: "Symbols",
    off: "关闭"
  };
  const byId = {};
  for (const id of Object.keys(labels)) {
    byId[id] = cardByLabel(labels[id]);
    assert.ok(byId[id], "card exists for " + id);
  }
  const dark = byId["jetbrains-dark"];
  const light = byId["jetbrains-light"];
  const off = byId.off;
  assert.equal(dark.props["aria-checked"], true, "default theme is selected");
  assert.equal(light.props["aria-checked"], false);
  assert.equal(off.props["aria-checked"], false);

  const previews = (card) => findAll(card, (node) => typeof node.props.style?.backgroundImage === "string" && node.props.style.backgroundImage.startsWith("url(\"data:image/svg+xml;base64,"))
    .map((node) => node.props.style.backgroundImage);
  const darkPreviews = previews(dark);
  assert.equal(darkPreviews.length, 8, "dark card previews sample file icons");
  for (const id of Object.keys(labels)) {
    if (id === "off") continue;
    const cardPreviews = previews(byId[id]);
    assert.equal(cardPreviews.length, 8, id + " card previews sample file icons");
    if (id !== "jetbrains-dark") assert.notEqual(cardPreviews[0], darkPreviews[0], id + " previews its own icon art");
  }
  assert.equal(previews(off).length, 0, "off card has no icon previews");
  assert.match(textOf(off), /不显示图标/);

  for (const id of Object.keys(labels)) {
    if (id === "off") continue;
    await byId[id].props.onClick();
    const write = configRequests.filter((request) => request.method === "POST").at(-1);
    assert.equal(write.url, "/plugins/dsh-icon/config.json", "clicking " + id + " posts to the config route");
    const stored = JSON.parse(write.body);
    assert.deepEqual(Object.values(stored), [id, id, id, id, id], id + " applies from the all-locations tab");
    assert.match(style.textContent, /data:image\/svg\+xml;base64,/, id + " emits icon css");
    assert.ok(row.attrs["data-dsh-icon"], id + " decorates rows");
    assert.ok(style.textContent.includes('[data-dsh-icon="' + row.attrs["data-dsh-icon"] + '"]'), id + " has a css rule for the chosen icon");
  }
  await byId.off.props.onClick();
  assert.deepEqual(Object.values(loaded.getConfig()), ["off", "off", "off", "off", "off"], "clicking off disables icons everywhere");
  assert.equal(storedWrites.length, 0, "theme choices are not written to browser storage");
});

test("workspace folders use theme folder icons and collapsed trees sum unread descendants", async () => {
  const workspaces = makeSource(() => ({
    items: [
      { workspaceId: "w1", path: "C:\\docs", sessionIds: ["s1", "s6"] },
      { workspaceId: "w2", path: "C:\\docs\\src", sessionIds: ["s2", "s3", "s5"] },
      { workspaceId: "w3", path: "C:\\docs\\src\\components", sessionIds: ["s4"] }
    ],
    archivedSessionIds: ["s5"]
  }));
  const sessions = makeSource(() => ({
    ids: ["s1", "s2", "s3", "s4", "s5", "s6", "u1"],
    byId: {
      s1: { id: "s1", blank: false }, s2: { id: "s2", blank: false },
      s3: { id: "s3", blank: false }, s4: { id: "s4", blank: false },
      s5: { id: "s5", blank: false }, s6: { id: "s6", blank: true },
      u1: { id: "u1", blank: false }
    }
  }));
  const statuses = makeSource(() => new Map([
    ["s1", { completionUnread: true }], ["s2", { completionUnread: true }],
    ["s3", { completionUnread: false }], ["s4", { completionUnread: true }],
    ["s5", { completionUnread: true }], ["s6", { completionUnread: true }],
    ["u1", { completionUnread: true }]
  ]));
  const w1 = makeWorkspaceRow("w1", false, "docs");
  // In workspace-tree mode a collapsed parent hides every descendant row.
  const loaded = loadBundle({ workspaces, sessions, statuses, workspaceRows: [w1.row] });
  await settle();
  assert.equal(w1.folder.attrs["data-dsh-folder-icon"], "jetbrains-dark:folder_docs");
  assert.equal(w1.folder.attrs["data-dsh-unread"], "3", "own unread plus both hidden descendants; archived and blank skipped");
  assert.ok(loaded.style.textContent.includes('[data-dsh-folder-icon="jetbrains-dark:folder_docs"]{background-image:url("data:image/svg+xml;base64,'), "folder icon has a css rule");
  assert.ok(loaded.style.textContent.includes(".dsh-icon-flag"), "badge css is emitted");
  assert.ok(loaded.style.textContent.includes("@keyframes dsh-icon-spin"), "spinner css is emitted");
});

test("collapsed folders with running sessions show a spinner, combined with unread counts", async () => {
  const workspaces = makeSource(() => ({
    items: [
      { workspaceId: "w1", path: "C:\\docs", sessionIds: ["s1", "s2"] },
      { workspaceId: "w2", path: "C:\\docs\\src", sessionIds: ["s3"] },
      { workspaceId: "w3", path: "C:\\other", sessionIds: ["s4"] }
    ],
    archivedSessionIds: []
  }));
  const sessions = makeSource(() => ({
    ids: ["s1", "s2", "s3", "s4"],
    byId: { s1: { blank: false }, s2: { blank: false }, s3: { blank: false }, s4: { blank: false } }
  }));
  let statusMap = new Map([
    ["s1", { completionUnread: true, running: true }],
    ["s2", { completionUnread: true, running: false }],
    ["s3", { completionUnread: false, running: true }],
    ["s4", { completionUnread: false, running: true }]
  ]);
  const statuses = makeSource(() => statusMap);
  const w1 = makeWorkspaceRow("w1", false, "docs");
  const w3 = makeWorkspaceRow("w3", true, "other");
  const loaded = loadBundle({ workspaces, sessions, statuses, workspaceRows: [w1.row, w3.row] });
  await settle();
  const flagOf = (folder) => folder.children.find((child) => child.className === "dsh-icon-flag");

  assert.equal(w1.folder.attrs["data-dsh-running"], "true");
  const combined = flagOf(w1.folder);
  assert.ok(combined, "collapsed folder gets a flag");
  assert.equal(combined.attrs["data-running"], "true");
  assert.equal(combined.attrs["data-count"], "2");
  assert.equal(combined.textContent, "2", "spinner and unread number combine on one flag");

  assert.equal(w3.folder.attrs["data-dsh-running"], undefined, "expanded folders rely on visible session rows");
  assert.equal(flagOf(w3.folder), undefined, "expanded folder keeps no flag");

  statusMap = new Map([
    ["s1", { completionUnread: false, running: false }],
    ["s2", { completionUnread: false, running: false }],
    ["s3", { completionUnread: false, running: true }],
    ["s4", { completionUnread: false, running: true }]
  ]);
  statuses.emit();
  loaded.flushRaf();
  assert.equal(w1.folder.attrs["data-dsh-unread"], undefined);
  assert.equal(w1.folder.attrs["data-dsh-running"], "true", "hidden child workspace running state bubbles up");
  const runningOnly = flagOf(w1.folder);
  assert.equal(runningOnly.attrs["data-running"], "true");
  assert.equal(runningOnly.attrs["data-count"], "0");
  assert.equal(runningOnly.textContent, "");

  statusMap = new Map([
    ["s1", { completionUnread: false, running: false }],
    ["s2", { completionUnread: false, running: false }],
    ["s3", { completionUnread: false, running: false }],
    ["s4", { completionUnread: false, running: false }]
  ]);
  statuses.emit();
  loaded.flushRaf();
  assert.equal(w1.folder.attrs["data-dsh-running"], undefined);
  assert.equal(flagOf(w1.folder), undefined, "finished runs remove the spinner flag");
});

test("expanded parents stay clean while collapsed children show hidden descendant counts", async () => {
  const workspaces = makeSource(() => ({
    items: [
      { workspaceId: "w1", path: "C:\\docs", sessionIds: ["s1"] },
      { workspaceId: "w2", path: "C:\\docs\\src", sessionIds: ["s2", "s3"] },
      { workspaceId: "w3", path: "C:\\docs\\src\\test", sessionIds: ["s4"] }
    ],
    archivedSessionIds: []
  }));
  const sessions = makeSource(() => ({
    ids: ["s1", "s2", "s3", "s4"],
    byId: { s1: { blank: false }, s2: { blank: false }, s3: { blank: false }, s4: { blank: false } }
  }));
  const statuses = makeSource(() => new Map([
    ["s1", { completionUnread: true }], ["s2", { completionUnread: true }],
    ["s3", { completionUnread: false }], ["s4", { completionUnread: true }]
  ]));
  const w1 = makeWorkspaceRow("w1", true, "docs");
  const w2 = makeWorkspaceRow("w2", false, "src");
  const loaded = loadBundle({ workspaces, sessions, statuses, workspaceRows: [w1.row, w2.row] });
  await settle();
  assert.equal(w1.folder.attrs["data-dsh-unread"], undefined, "expanded parent shows no badge");
  assert.equal(w1.folder.attrs["data-dsh-folder-icon"], "jetbrains-dark:folder_docs");
  assert.equal(w2.folder.attrs["data-dsh-folder-icon"], "jetbrains-dark:folder_project", "named folder icon");
  assert.equal(w2.folder.attrs["data-dsh-unread"], "2", "own unread plus hidden child workspace");
  loaded.flushRaf();
  assert.equal(w2.folder.attrs["data-dsh-unread"], "2", "decorating stays idempotent");
});

test("flat workspace rows are not double counted, status updates refresh, and off clears folder decorations", async () => {
  const workspacesSnap = {
    items: [
      { workspaceId: "w1", path: "C:\\docs\\lib", sessionIds: ["s1"] },
      { workspaceId: "w2", path: "C:\\docs\\lib\\test", sessionIds: ["s2"] }
    ],
    archivedSessionIds: []
  };
  const sessionsSnap = {
    ids: ["s1", "s2"],
    byId: { s1: { blank: false }, s2: { blank: false } }
  };
  let statusMap = new Map([["s1", { completionUnread: true }], ["s2", { completionUnread: true }]]);
  const workspaces = makeSource(() => workspacesSnap);
  const sessions = makeSource(() => sessionsSnap);
  const statuses = makeSource(() => statusMap);
  const w1 = makeWorkspaceRow("w1", false, "lib");
  const w2 = makeWorkspaceRow("w2", false, "test");
  const loaded = loadBundle({ workspaces, sessions, statuses, workspaceRows: [w1.row, w2.row] });
  await settle();
  assert.equal(w1.folder.attrs["data-dsh-unread"], "1", "rendered child workspace keeps its own badge");
  assert.equal(w2.folder.attrs["data-dsh-unread"], "1");
  assert.equal(w2.folder.attrs["data-dsh-folder-icon"], "jetbrains-dark:folder_test");

  statusMap = new Map([["s1", { completionUnread: false }], ["s2", { completionUnread: true }]]);
  statuses.emit();
  loaded.flushRaf();
  assert.equal(w1.folder.attrs["data-dsh-unread"], undefined, "service updates remove cleared badges");
  assert.equal(w2.folder.attrs["data-dsh-unread"], "1");

  const tree = loaded.renderPanel();
  const cards = findAll(tree, (node) => node.type === "button" && node.props.role === "radio");
  const material = cards.find((card) => JSON.stringify(card).includes("Material Icon Theme"));
  await material.props.onClick();
  assert.equal(w2.folder.attrs["data-dsh-folder-icon"], "material:folder-test", "folder icons switch with the theme");

  const off = findAll(loaded.renderPanel(), (node) => node.type === "button" && node.props.role === "radio").find((card) => JSON.stringify(card).includes("关闭"));
  await off.props.onClick();
  assert.equal(w2.folder.attrs["data-dsh-folder-icon"], undefined, "off restores the built-in folder icon");
  assert.equal(w2.folder.attrs["data-dsh-unread"], undefined);
  assert.equal(w2.folder.children.find((child) => child.className === "dsh-icon-flag"), undefined, "off removes the flag overlay");
});

test("settings can pick a different theme for each location and scopes attrs and css", async () => {
  const workspaces = makeSource(() => ({
    items: [{ workspaceId: "w1", path: "C:\\docs", sessionIds: [] }], archivedSessionIds: []
  }));
  const sessions = makeSource(() => ({ ids: [], byId: {} }));
  const statuses = makeSource(() => new Map());
  const w1 = makeWorkspaceRow("w1", false, "docs");
  const loaded = loadBundle({ workspaces, sessions, statuses, workspaceRows: [w1.row] });
  await settle();
  const buttonByLabel = (tree, label) => findAll(tree, (node) => node.type === "button").find((button) => JSON.stringify(button).includes(label));
  const cardByLabel = (tree, label) => findAll(tree, (node) => node.type === "button" && node.props.role === "radio").find((card) => JSON.stringify(card).includes(label));

  let tree = loaded.renderPanel();
  buttonByLabel(tree, "工作区目录").props.onClick();
  tree = loaded.renderPanel();
  assert.equal(cardByLabel(tree, "JetBrains 暗色").props["aria-checked"], true, "location tab starts from its current theme");
  await cardByLabel(tree, "Material Icon Theme").props.onClick();
  let stored = JSON.parse(loaded.configRequests.filter((request) => request.method === "POST").at(-1).body);
  assert.equal(stored.folders, "material");
  assert.equal(stored.tool, "jetbrains-dark", "changing one location leaves others alone");
  tree = loaded.renderPanel();
  assert.equal(cardByLabel(tree, "Material Icon Theme").props["aria-checked"], true);
  assert.equal(cardByLabel(tree, "JetBrains 暗色").props["aria-checked"], false);

  buttonByLabel(tree, "工具调用行").props.onClick();
  tree = loaded.renderPanel();
  assert.equal(cardByLabel(tree, "JetBrains 暗色").props["aria-checked"], true, "switching location shows that location's theme");
  assert.equal(cardByLabel(tree, "Material Icon Theme").props["aria-checked"], false);
  await cardByLabel(tree, "Symbols").props.onClick();
  stored = JSON.parse(loaded.configRequests.filter((request) => request.method === "POST").at(-1).body);
  assert.equal(stored.tool, "symbols");
  assert.equal(stored.folders, "material");
  assert.equal(stored.markdown, "jetbrains-dark");
  assert.equal(stored.files, "jetbrains-dark");
  assert.equal(stored.results, "jetbrains-dark");
  assert.match(loaded.row.attrs["data-dsh-icon"], /^symbols:/, "tool row uses tool theme");
  assert.match(loaded.markdownRow.attrs["data-dsh-icon"], /^jetbrains-dark:/, "markdown link keeps its own theme");
  assert.match(loaded.changedRow.attrs["data-dsh-icon"], /^jetbrains-dark:/);
  assert.match(loaded.searchFile.attrs["data-dsh-icon"], /^jetbrains-dark:/);
  assert.match(w1.folder.attrs["data-dsh-folder-icon"], /^material:/, "workspace folder uses folder theme");
  assert.ok(loaded.style.textContent.includes('[data-dsh-icon="' + loaded.row.attrs["data-dsh-icon"] + '"]'), "tool theme css rule emitted");
  assert.ok(loaded.style.textContent.includes('[data-dsh-folder-icon="' + w1.folder.attrs["data-dsh-folder-icon"] + '"]'), "folder theme css rule emitted");

  buttonByLabel(loaded.renderPanel(), "全部位置").props.onClick();
  tree = loaded.renderPanel();
  const allCards = findAll(tree, (node) => node.type === "button" && node.props.role === "radio");
  assert.ok(allCards.every((card) => card.props["aria-checked"] === false), "mixed locations highlight no theme card");
  assert.match(JSON.stringify(tree), /各位置使用不同主题/);

  buttonByLabel(tree, "Markdown 链接").props.onClick();
  tree = loaded.renderPanel();
  await cardByLabel(tree, "关闭").props.onClick();
  assert.equal(loaded.markdownRow.attrs["data-dsh-icon"], undefined, "off location removes its icon attr");
  assert.match(loaded.row.attrs["data-dsh-icon"], /^symbols:/, "other locations keep their icons");
});

test("legacy single-theme storage seeds every location and partial location storage keeps defaults", async () => {
  const legacy = loadBundle({ storage: { "dsh-icon.theme": "material" }, config: null });
  assert.match(legacy.row.attrs["data-dsh-icon"], /^material:/);
  assert.match(legacy.markdownRow.attrs["data-dsh-icon"], /^material:/);
  await settle();
  assert.deepEqual(Object.values(legacy.getConfig()), ["material", "material", "material", "material", "material"], "legacy browser theme is migrated into the local config file");
  assert.ok(legacy.removedKeys.includes("dsh-icon.theme"), "legacy browser key is removed after migration");
  assert.equal(legacy.storedWrites.length, 0, "migration does not write browser storage");
  const partial = loadBundle({ storage: { "dsh-icon.themes": JSON.stringify({ tool: "symbols", folders: "material" }) }, config: { tool: "symbols", folders: "material" } });
  await settle();
  assert.match(partial.row.attrs["data-dsh-icon"], /^symbols:/);
  assert.match(partial.markdownRow.attrs["data-dsh-icon"], /^jetbrains-dark:/, "missing locations fall back to default");
  assert.equal(partial.configRequests.filter((request) => request.method === "POST").length, 0, "existing config file is used without rewriting");
  assert.equal(partial.storedWrites.length, 0, "browser storage is never written");
});
