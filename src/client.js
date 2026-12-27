// dsh-icon client bundle template. Edit this file, then run: node scripts/build-icons.mjs
// The generated lib/client.js replaces __RESOLVER__ and __ICON_DATA__.
(function () {
  "use strict";

  /* __RESOLVER__ */

  var ICONS = /* __ICON_DATA__ */ {};
  var CONFIG_API = "/plugins/dsh-icon/config.json";
  var LEGACY_THEMES_KEY = "dsh-icon.themes";
  var LEGACY_THEME_KEY = "dsh-icon.theme";
  var DEFAULT_THEME = "jetbrains-dark";
  var ATTR = "data-dsh-icon";
  var FOLDER_ATTR = "data-dsh-folder-icon";
  var UNREAD_ATTR = "data-dsh-unread";
  var RUNNING_ATTR = "data-dsh-running";
  var STYLE_ID = "dsh-icon-style";
  var OPTIONS = [
    ["jetbrains-dark", "JetBrains 暗色"],
    ["jetbrains-light", "JetBrains 亮色"],
    ["material", "Material Icon Theme"],
    ["vscode-icons", "VSCode Icons"],
    ["catppuccin-mocha", "Catppuccin Mocha"],
    ["catppuccin-latte", "Catppuccin Latte"],
    ["symbols", "Symbols"],
    ["off", "关闭"]
  ];
  var LOCATIONS = [
    ["tool", "工具调用行"],
    ["markdown", "Markdown 链接"],
    ["files", "文件卡片/列表"],
    ["results", "工具结果/路径"],
    ["folders", "工作区目录"]
  ];
  var PREVIEW_FILES = ["app.ts", "index.js", "style.css", "data.json", "README.md", "package.json", "Dockerfile", "config.yml"];
  var BASE_CSS = "[data-dsh-icon]::before{content:\"\";display:inline-block;width:1em;height:1em;margin-right:5px;vertical-align:-0.15em;background-position:center;background-repeat:no-repeat;background-size:contain}";
  var FOLDER_BASE_CSS = "[data-dsh-folder-icon]{position:relative;background-position:center;background-repeat:no-repeat;background-size:contain}[data-dsh-folder-icon]>svg{display:none}";
  var FLAG_CSS = ".dsh-icon-flag{position:absolute;top:-5px;right:-7px;display:inline-flex;align-items:center;justify-content:center;gap:1px;min-width:12px;height:12px;padding:0 3px;box-sizing:border-box;border-radius:9px;background:var(--dsw-alias-state-success-primary,#22c55e);color:#fff;font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:9px;font-weight:600;line-height:12px;pointer-events:none;z-index:2}.dsh-icon-flag[data-running=\"true\"]::before{content:\"\";display:inline-block;width:7px;height:7px;box-sizing:border-box;border:1.2px solid currentColor;border-top-color:transparent;border-right-color:transparent;border-radius:50%;animation:dsh-icon-spin .8s linear infinite;flex:none}.dsh-icon-flag[data-running=\"true\"][data-count=\"0\"]{background:transparent;min-width:0;padding:0;color:var(--dsw-alias-state-business-primary,#4c8dff)}.dsh-icon-flag[data-running=\"true\"][data-count=\"0\"]::before{width:11px;height:11px;border-width:1.5px}@keyframes dsh-icon-spin{to{transform:rotate(360deg)}}";

  var listeners = [];
  var state = {
    themes: readLegacyThemes() || defaultThemes(),
    configPath: "",
    saveError: ""
  };
  var services = { sessions: null, workspaces: null, statuses: null };

  function normalizeTheme(theme) {
    return theme === "off" || ICONS[theme] ? theme : DEFAULT_THEME;
  }

  function defaultThemes() {
    var themes = {};
    for (var i = 0; i < LOCATIONS.length; i++) themes[LOCATIONS[i][0]] = DEFAULT_THEME;
    return themes;
  }

  function normalizeThemesMap(stored) {
    var themes = {};
    for (var i = 0; i < LOCATIONS.length; i++) {
      var id = LOCATIONS[i][0];
      themes[id] = stored && typeof stored[id] === "string" ? normalizeTheme(stored[id]) : DEFAULT_THEME;
    }
    return themes;
  }

  // Browser storage from older versions is only read once to seed the local
  // config file, then removed so the file is the single source of truth.
  function readLegacyThemes() {
    var single = null;
    var stored = null;
    try { single = localStorage.getItem(LEGACY_THEME_KEY); } catch (error) { /* private mode */ }
    try { stored = localStorage.getItem(LEGACY_THEMES_KEY); } catch (error) { /* private mode */ }
    if (single === null && stored === null) return null;
    if (stored) {
      try {
        var parsed = JSON.parse(stored);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return normalizeThemesMap(parsed);
      } catch (error) { /* corrupt legacy value */ }
    }
    if (single !== null) {
      var initial = normalizeTheme(single);
      var themes = {};
      for (var i = 0; i < LOCATIONS.length; i++) themes[LOCATIONS[i][0]] = initial;
      return themes;
    }
    return null;
  }

  function clearLegacyStorage() {
    try {
      localStorage.removeItem(LEGACY_THEMES_KEY);
      localStorage.removeItem(LEGACY_THEME_KEY);
    } catch (error) { /* private mode */ }
  }

  function setThemeFor(location, theme) {
    var value = normalizeTheme(theme);
    var next = {};
    for (var i = 0; i < LOCATIONS.length; i++) {
      var id = LOCATIONS[i][0];
      next[id] = location === "all" || location === id ? value : state.themes[id];
    }
    state.themes = next;
    notifyListeners();
    return persistConfig();
  }

  function notifyListeners() {
    for (var i = 0; i < listeners.length; i++) listeners[i]();
  }

  function fetchJson(url, options) {
    if (typeof fetch !== "function") return Promise.reject(new Error("当前环境不支持 fetch"));
    return fetch(url, options).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (!response.ok || !data || data.ok === false) {
          throw new Error(data && data.error ? String(data.error) : "HTTP " + response.status);
        }
        return data;
      });
    });
  }

  function persistConfig() {
    return fetchJson(CONFIG_API, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(state.themes)
    }).then(function (data) {
      if (typeof data.path === "string") state.configPath = data.path;
      if (data.config && typeof data.config === "object") state.themes = normalizeThemesMap(data.config);
      state.saveError = "";
      clearLegacyStorage();
      return { ok: true, path: state.configPath, config: state.themes };
    }).catch(function (error) {
      state.saveError = String(error && error.message ? error.message : error);
      return { ok: false, error: state.saveError };
    });
  }

  function loadConfig() {
    return fetchJson(CONFIG_API, { headers: { accept: "application/json" }, cache: "no-store" }).then(function (data) {
      if (typeof data.path === "string") state.configPath = data.path;
      if (data.config && typeof data.config === "object") {
        state.themes = normalizeThemesMap(data.config);
        state.saveError = "";
        clearLegacyStorage();
        notifyListeners();
        return { ok: true, migrated: false };
      }
      // First run: create the config file from the legacy selection or defaults.
      return persistConfig().then(function (result) {
        return { ok: result.ok, migrated: result.ok, error: result.error };
      });
    }).catch(function (error) {
      state.saveError = String(error && error.message ? error.message : error);
      return { ok: false, error: state.saveError };
    });
  }

  function themeCss() {
    var active = {};
    for (var l = 0; l < LOCATIONS.length; l++) {
      var themeId = state.themes[LOCATIONS[l][0]];
      if (ICONS[themeId]) active[themeId] = true;
    }
    var activeIds = Object.keys(active);
    if (!activeIds.length) return "";
    var parts = [BASE_CSS, FOLDER_BASE_CSS, FLAG_CSS];
    for (var t = 0; t < activeIds.length; t++) {
      var activeId = activeIds[t];
      var theme = ICONS[activeId];
      for (var id in theme.icons) {
        parts.push("[" + ATTR + "=\"" + activeId + ":" + id + "\"]::before{background-image:url(\"data:image/svg+xml;base64," + theme.icons[id] + "\")}");
      }
      for (var i = 0; i < theme.folderIds.length; i++) {
        var folderId = theme.folderIds[i];
        parts.push("[" + FOLDER_ATTR + "=\"" + activeId + ":" + folderId + "\"]{background-image:url(\"data:image/svg+xml;base64," + theme.icons[folderId] + "\")}");
      }
    }
    return parts.join("\n");
  }

  function iconDataUri(themeId, fileName) {
    var theme = ICONS[themeId];
    if (!theme) return "";
    var data = theme.icons[iconIdFor(fileName, theme)];
    return data ? "data:image/svg+xml;base64," + data : "";
  }

  function classTokens(el) {
    var raw = "";
    if (el && typeof el.getAttribute === "function") raw = el.getAttribute("class") || "";
    else if (el && typeof el.className === "string") raw = el.className;
    return raw.split(/\s+/);
  }

  function matchToken(el, pattern) {
    var tokens = classTokens(el);
    for (var i = 0; i < tokens.length; i++) {
      if (pattern.test(tokens[i])) return true;
    }
    return false;
  }

  // CSS Modules names look like hKdVjq_fileLink / GRA1Wq_fileLink; older builds
  // put the hash last (_fileLink_abc123). Match both, never the fileLinks wrapper.
  var FILE_LINK_TOKEN = /(?:^|_)file(?:Target)?Link(?:_[A-Za-z0-9-]+)?$/;
  function tokenPattern(name) {
    return new RegExp("(?:^|_)" + name + "(?:_[A-Za-z0-9-]+)?$");
  }

  var PATH_TOKEN = tokenPattern("path");
  var FILE_PATH_TOKEN = tokenPattern("filePath");
  var ITEM_PATH_TOKEN = tokenPattern("itemPath");
  var LINE_TOKEN = tokenPattern("line");
  var TITLE_TOKEN = tokenPattern("title");
  var FOLDER_TOKEN = tokenPattern("folder");
  var FILE_MENTION_TOKEN = tokenPattern("fileMention");

  function isFileLink(el) {
    return matchToken(el, FILE_LINK_TOKEN);
  }

  // File-path surfaces DSH renders without its own FileTypeIcon. Each rule is
  // scoped by a stable data attribute or a CSS Modules class token, so adding a
  // new file list only needs one entry here.
  var DECORATE_RULES = [
    { location: "tool", selector: "[data-tool] [class*=\"_fileLink\"],[data-tool] [class*=\"_fileTargetLink\"]", match: function (el) { return isFileLink(el) && !matchToken(el, FILE_MENTION_TOKEN); } },
    { location: "markdown", selector: "[class*=\"_fileMention\"]", match: isFileLink },
    { location: "files", selector: "[data-changed-files] [class*=\"_path\"]", match: function (el) { return matchToken(el, PATH_TOKEN); } },
    { location: "files", selector: "[data-changes-preview-path]" },
    { location: "files", selector: "[data-changes-review] [data-review-file]" },
    { location: "files", selector: "[role=\"menu\"] [class*=\"_itemPath\"]", match: function (el) { return matchToken(el, ITEM_PATH_TOKEN); } },
    { location: "files", selector: "[data-textpreview-path]" },
    { location: "results", selector: "[data-context-files] [class*=\"_filePath\"]", match: function (el) { return matchToken(el, FILE_PATH_TOKEN); } },
    { location: "results", selector: "[data-search] [class*=\"_filePath\"]", match: function (el) { return matchToken(el, FILE_PATH_TOKEN); } },
    { location: "results", selector: "[data-search=\"paths\"] [class*=\"_line\"]", match: function (el) { return matchToken(el, LINE_TOKEN); } },
    { location: "results", selector: "[data-diff] [class*=\"_path\"]", match: function (el) { return matchToken(el, PATH_TOKEN); } },
    { location: "results", selector: "[data-read] [data-code-block-banner] [class*=\"_title\"]", match: function (el) { return matchToken(el, TITLE_TOKEN); } },
    { location: "results", selector: "[data-tool] button[class*=\"_path\"]", match: function (el) { return matchToken(el, PATH_TOKEN); } },
    { location: "results", selector: "[data-tool] [class*=\"_imageMeta\"] > div:first-child" }
  ];

  function clearAttributes(selector, attribute) {
    var nodes = document.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) nodes[i].removeAttribute(attribute);
  }

  function clearFolderSlot(folder) {
    removeFlag(folder);
    folder.removeAttribute(FOLDER_ATTR);
    folder.removeAttribute(UNREAD_ATTR);
    folder.removeAttribute(RUNNING_ATTR);
  }

  function clearDecorations() {
    clearAttributes("[" + ATTR + "]", ATTR);
    var rows = document.querySelectorAll("[data-row-key^=\"workspace:\"]");
    for (var i = 0; i < rows.length; i++) {
      var folder = findChildByToken(rows[i], FOLDER_TOKEN);
      if (folder) clearFolderSlot(folder);
    }
  }

  function decorateFilePaths() {
    for (var r = 0; r < DECORATE_RULES.length; r++) {
      var rule = DECORATE_RULES[r];
      var themeId = state.themes[rule.location];
      var theme = ICONS[themeId];
      var rows = document.querySelectorAll(rule.selector);
      for (var i = 0; i < rows.length; i++) {
        var el = rows[i];
        if (rule.match && !rule.match(el)) continue;
        if (!theme) {
          el.removeAttribute(ATTR);
          continue;
        }
        var base = baseNameOf(el.textContent);
        if (!base) {
          el.removeAttribute(ATTR);
          continue;
        }
        el.setAttribute(ATTR, themeId + ":" + iconIdFor(base, theme));
      }
    }
  }

  function safeSnapshot(source) {
    if (!source || typeof source.getSnapshot !== "function") return null;
    try { return source.getSnapshot(); } catch (error) { return null; }
  }

  function folderPath(path) {
    var windows = /^[A-Za-z]:[/\\]/.test(path) || path.indexOf("\\\\") === 0;
    return (windows ? path.replace(/\\/g, "/") : path).replace(/\/+$/, "");
  }

  function owningParentFolder(path, parents) {
    var child = folderPath(path);
    var owner;
    var length = -1;
    for (var i = 0; i < parents.length; i++) {
      var root = folderPath(parents[i]);
      if (root.length > length && child !== root && child.indexOf(root + "/") === 0) {
        owner = parents[i];
        length = root.length;
      }
    }
    return owner;
  }

  function readWorkspaceState() {
    var wsSnap = safeSnapshot(services.workspaces && services.workspaces.list);
    var sessSnap = safeSnapshot(services.sessions && services.sessions.list);
    var statusMap = safeSnapshot(services.statuses);
    var items = wsSnap && wsSnap.items ? wsSnap.items : [];
    var archived = {};
    var archivedIds = wsSnap && wsSnap.archivedSessionIds ? wsSnap.archivedSessionIds : [];
    for (var a = 0; a < archivedIds.length; a++) archived[archivedIds[a]] = true;
    var byId = {};
    var paths = [];
    var pathToId = {};
    for (var i = 0; i < items.length; i++) {
      byId[items[i].workspaceId] = items[i];
      paths.push(items[i].path);
    }
    for (var p = 0; p < items.length; p++) pathToId[items[p].path] = items[p].workspaceId;
    var children = {};
    for (var k = 0; k < items.length; k++) {
      var parentPath = owningParentFolder(items[k].path, paths);
      if (parentPath === undefined) continue;
      var parentId = pathToId[parentPath];
      if (parentId === undefined) continue;
      if (!children[parentId]) children[parentId] = [];
      children[parentId].push(items[k].workspaceId);
    }
    var unreadOf = function (sessionId) {
      if (archived[sessionId]) return false;
      var summary = sessSnap && sessSnap.byId ? sessSnap.byId[sessionId] : undefined;
      if (summary && summary.blank) return false;
      if (!statusMap) return false;
      var status = typeof statusMap.get === "function" ? statusMap.get(sessionId) : statusMap[sessionId];
      return status ? status.completionUnread === true : false;
    };
    var runningOf = function (sessionId) {
      if (archived[sessionId]) return false;
      var summary = sessSnap && sessSnap.byId ? sessSnap.byId[sessionId] : undefined;
      if (summary && summary.blank) return false;
      var status = null;
      if (statusMap) status = typeof statusMap.get === "function" ? statusMap.get(sessionId) : statusMap[sessionId];
      if (status && typeof status.running === "boolean") return status.running;
      return !!(summary && summary.running === true);
    };
    var ownUnread = {};
    var ownRunning = {};
    var grouped = {};
    for (var w = 0; w < items.length; w++) {
      var ids = items[w].sessionIds || [];
      var count = 0;
      var running = false;
      for (var s = 0; s < ids.length; s++) {
        grouped[ids[s]] = true;
        if (unreadOf(ids[s])) count++;
        if (runningOf(ids[s])) running = true;
      }
      ownUnread[items[w].workspaceId] = count;
      ownRunning[items[w].workspaceId] = running ? 1 : 0;
    }
    var ungroupedUnread = 0;
    var ungroupedRunning = false;
    var listed = sessSnap && sessSnap.ids ? sessSnap.ids : [];
    for (var u = 0; u < listed.length; u++) {
      if (grouped[listed[u]]) continue;
      if (unreadOf(listed[u])) ungroupedUnread++;
      if (runningOf(listed[u])) ungroupedRunning = true;
    }
    return {
      byId: byId, children: children, ownUnread: ownUnread, ownRunning: ownRunning,
      ungroupedUnread: ungroupedUnread, ungroupedRunning: ungroupedRunning
    };
  }

  function hiddenSubtreeTotal(workspaceId, own, children, rendered) {
    var total = own[workspaceId] || 0;
    var stack = (children[workspaceId] || []).slice();
    while (stack.length) {
      var childId = stack.pop();
      // A workspace row rendered elsewhere (flat workspace grouping) keeps its
      // own badge; count only descendants this collapsed row actually hides.
      if (rendered["workspace:" + childId]) continue;
      total += own[childId] || 0;
      var kids = children[childId] || [];
      for (var i = 0; i < kids.length; i++) stack.push(kids[i]);
    }
    return total;
  }

  function findFlag(folder) {
    var children = folder && folder.children ? folder.children : [];
    for (var i = 0; i < children.length; i++) {
      var tokens = classTokens(children[i]);
      for (var j = 0; j < tokens.length; j++) {
        if (tokens[j] === "dsh-icon-flag") return children[i];
      }
    }
    return null;
  }

  function removeFlag(folder) {
    var flag = findFlag(folder);
    if (!flag) return;
    if (typeof folder.removeChild === "function") folder.removeChild(flag);
    else if (folder.children) {
      var index = folder.children.indexOf(flag);
      if (index >= 0) folder.children.splice(index, 1);
    }
  }

  function syncFlag(folder, count, running) {
    var flag = findFlag(folder);
    if (!count && !running) {
      removeFlag(folder);
      return;
    }
    if (!flag) {
      flag = document.createElement("span");
      flag.className = "dsh-icon-flag";
      if (typeof flag.setAttribute === "function") flag.setAttribute("aria-hidden", "true");
      if (typeof folder.appendChild === "function") folder.appendChild(flag);
      else {
        if (!folder.children) folder.children = [];
        folder.children.push(flag);
      }
    }
    flag.setAttribute("data-running", running ? "true" : "false");
    flag.setAttribute("data-count", String(count));
    var label = count > 0 ? String(count) : "";
    if (flag.textContent !== label) flag.textContent = label;
  }

  function findChildByToken(row, pattern) {
    var children = row && row.children ? row.children : [];
    for (var i = 0; i < children.length; i++) {
      if (matchToken(children[i], pattern)) return children[i];
    }
    return null;
  }

  function decorateWorkspace() {
    var rows = document.querySelectorAll("[data-row-key^=\"workspace:\"]");
    if (!rows.length) return;
    var folderThemeId = state.themes.folders;
    var theme = ICONS[folderThemeId];
    if (!theme) {
      for (var n = 0; n < rows.length; n++) {
        var slot = findChildByToken(rows[n], FOLDER_TOKEN);
        if (slot) clearFolderSlot(slot);
      }
      return;
    }
    var data = readWorkspaceState();
    var rendered = {};
    for (var i = 0; i < rows.length; i++) {
      var key = rows[i].getAttribute("data-row-key");
      if (key) rendered[key] = true;
    }
    for (var j = 0; j < rows.length; j++) {
      var row = rows[j];
      var workspaceId = String(row.getAttribute("data-row-key") || "").slice("workspace:".length);
      var expanded = row.getAttribute("aria-expanded") === "true";
      var folder = findChildByToken(row, FOLDER_TOKEN);
      if (!folder) continue;
      var info = data.byId[workspaceId];
      var folderName = info && info.path ? baseNameOf(info.path) : "";
      if (!folderName) {
        var title = findChildByToken(row, TITLE_TOKEN);
        if (title && title.textContent) folderName = String(title.textContent).trim();
      }
      var iconId = folderIconIdFor(folderName, expanded, theme);
      if (iconId && theme.icons[iconId]) folder.setAttribute(FOLDER_ATTR, folderThemeId + ":" + iconId);
      else folder.removeAttribute(FOLDER_ATTR);
      var count = 0;
      var running = false;
      if (!expanded) {
        if (workspaceId === "") {
          count = data.ungroupedUnread;
          running = data.ungroupedRunning;
        } else {
          count = hiddenSubtreeTotal(workspaceId, data.ownUnread, data.children, rendered);
          running = hiddenSubtreeTotal(workspaceId, data.ownRunning, data.children, rendered) > 0;
        }
      }
      if (count > 0) folder.setAttribute(UNREAD_ATTR, String(count));
      else folder.removeAttribute(UNREAD_ATTR);
      if (running) folder.setAttribute(RUNNING_ATTR, "true");
      else folder.removeAttribute(RUNNING_ATTR);
      syncFlag(folder, count, running);
    }
  }

  function decorate() {
    decorateFilePaths();
    decorateWorkspace();
  }

  function serviceOf(ctx, name) {
    if (!ctx) return undefined;
    if (typeof ctx.get === "function") {
      try {
        var direct = ctx.get(name);
        if (direct) return direct;
      } catch (error) { /* absent service */ }
    }
    var parts = name.split(/[.:]/);
    var current = ctx;
    for (var i = 0; i < parts.length; i++) {
      if (!current) return undefined;
      current = current[parts[i]];
    }
    return current;
  }

  function install(ctx) {
    var svc = {
      sessions: serviceOf(ctx, "sessions"),
      workspaces: serviceOf(ctx, "workspaces"),
      statuses: serviceOf(ctx, "uiSession:sessionStatus")
    };
    if (!svc.statuses) {
      var uiSession = serviceOf(ctx, "uiSession");
      if (uiSession && uiSession.sessionStatus) svc.statuses = uiSession.sessionStatus;
    }
    services = svc;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
    var refresh = function () {
      style.textContent = themeCss();
      decorate();
    };
    listeners.push(refresh);
    refresh();
    loadConfig();
    var frame = 0;
    var schedule = function () {
      if (frame) return;
      frame = requestAnimationFrame(function () {
        frame = 0;
        decorate();
      });
    };
    var observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    var unsubscribers = [];
    var watch = function (source) {
      if (source && typeof source.subscribe === "function" && typeof source.getSnapshot === "function") {
        try { unsubscribers.push(source.subscribe(schedule)); } catch (error) { /* optional service */ }
      }
    };
    watch(svc.statuses);
    watch(svc.workspaces && svc.workspaces.list);
    watch(svc.sessions && svc.sessions.list);
    if (ctx && typeof ctx.effect === "function") {
      ctx.effect(function () {
        return function () {
          observer.disconnect();
          if (frame) cancelAnimationFrame(frame);
          for (var i = 0; i < unsubscribers.length; i++) {
            try { if (typeof unsubscribers[i] === "function") unsubscribers[i](); } catch (error) { /* ignore */ }
          }
          var index = listeners.indexOf(refresh);
          if (index >= 0) listeners.splice(index, 1);
          style.remove();
          clearDecorations();
          services = { sessions: null, workspaces: null, statuses: null };
        };
      });
    }
  }

  function optionLabel(id) {
    for (var i = 0; i < OPTIONS.length; i++) if (OPTIONS[i][0] === id) return OPTIONS[i][1];
    return id;
  }

  // React/h only exist inside the factory, so the panel is built there.
  function makeSettingsPanel(React, h) {
    return function SettingsPanel() {
      var locationState = React.useState("all");
      var location = locationState[0];
      var setLocation = locationState[1];
      var themesState = React.useState(state.themes);
      var themes = themesState[0];
      var setThemes = themesState[1];
      var saveState = React.useState("");
      var saveMessage = saveState[0];
      var setSaveMessage = saveState[1];
      var targetTheme = "";
      if (location === "all") {
        targetTheme = themes[LOCATIONS[0][0]];
        for (var l = 1; l < LOCATIONS.length; l++) {
          if (themes[LOCATIONS[l][0]] !== targetTheme) { targetTheme = ""; break; }
        }
      } else {
        targetTheme = themes[location];
      }
      var locationLabel = location === "all" ? "全部位置" : location;
      for (var n = 0; n < LOCATIONS.length; n++) if (LOCATIONS[n][0] === location) locationLabel = LOCATIONS[n][1];

      var tabs = [["all", "全部位置"]].concat(LOCATIONS).map(function (entry) {
        var id = entry[0];
        var selected = location === id;
        return h("button", {
          key: id,
          type: "button",
          "aria-pressed": selected,
          onClick: function () { setLocation(id); },
          style: {
            padding: "4px 10px",
            borderRadius: "999px",
            border: "1px solid " + (selected ? "rgba(76,141,255,0.9)" : "rgba(127,127,127,0.35)"),
            background: selected ? "rgba(76,141,255,0.12)" : "transparent",
            color: "inherit",
            font: "inherit",
            fontSize: "12px",
            lineHeight: "18px",
            cursor: "pointer"
          }
        }, entry[1]);
      });

      var cards = OPTIONS.map(function (option) {
        var id = option[0];
        var selected = targetTheme === id;
        var preview;
        if (ICONS[id]) {
          preview = h("div", {
            key: "preview",
            style: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "6px", justifyItems: "center", alignItems: "center" }
          }, PREVIEW_FILES.map(function (file) {
            var uri = iconDataUri(id, file);
            return h("span", {
              key: file,
              title: file,
              style: { display: "inline-block", width: "20px", height: "20px", backgroundImage: uri ? "url(\"" + uri + "\")" : "none", backgroundPosition: "center", backgroundRepeat: "no-repeat", backgroundSize: "contain" }
            });
          }));
        } else {
          preview = h("div", {
            key: "preview",
            style: { display: "flex", alignItems: "center", justifyContent: "center", minHeight: "46px", fontSize: "12px", opacity: 0.5 }
          }, "不显示图标");
        }
        return h("button", {
          key: id,
          type: "button",
          role: "radio",
          "aria-checked": selected,
          onClick: function () {
            return setThemeFor(location, id).then(function (result) {
              setThemes(Object.assign({}, state.themes));
              setSaveMessage(result.ok ? "已保存到本地配置文件" : "保存失败：" + result.error);
              return result;
            });
          },
          style: {
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            padding: "12px",
            borderRadius: "10px",
            border: "2px solid " + (selected ? "#4c8dff" : "rgba(127,127,127,0.3)"),
            background: selected ? "rgba(76,141,255,0.08)" : "transparent",
            color: "inherit",
            font: "inherit",
            textAlign: "left",
            cursor: "pointer"
          }
        }, [
          h("span", {
            key: "head",
            style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", fontSize: "13px", fontWeight: selected ? 600 : 400 }
          }, [
            h("span", { key: "label" }, option[1]),
            h("span", {
              key: "mark",
              "aria-hidden": true,
              style: { width: "14px", height: "14px", flexShrink: 0, borderRadius: "50%", border: "1px solid currentColor", display: "inline-flex", alignItems: "center", justifyContent: "center", opacity: selected ? 1 : 0.35 }
            }, selected ? h("span", { style: { width: "8px", height: "8px", borderRadius: "50%", background: "currentColor" } }) : null)
          ]),
          preview
        ]);
      });

      var summary = location === "all"
        ? (targetTheme ? "全部位置统一使用：" + optionLabel(targetTheme) : "各位置使用不同主题；点击卡片会同时应用到全部位置")
        : locationLabel + "当前主题：" + optionLabel(themes[location]);
      var configText = "配置文件：" + (state.configPath || "$DSH_HOME/dsh-icon/config.json");
      if (saveMessage) configText += " · " + saveMessage;
      else if (state.saveError) configText += " · 保存失败：" + state.saveError;
      return h("div", { style: { display: "flex", flexDirection: "column", gap: "12px", padding: "4px 0" } }, [
        h("div", { key: "row", style: { display: "flex", flexDirection: "column", gap: "8px" } }, [
          h("span", { key: "label", style: { fontSize: "13px" } }, "图标位置"),
          h("div", { key: "tabs", role: "group", "aria-label": "图标位置", style: { display: "flex", flexWrap: "wrap", gap: "6px" } }, tabs)
        ]),
        h("div", { key: "themes", style: { display: "flex", flexDirection: "column", gap: "8px" } }, [
          h("span", { key: "label", style: { fontSize: "13px" } }, location === "all" ? "全部位置主题" : locationLabel + "主题"),
          h("div", {
            key: "grid",
            role: "radiogroup",
            "aria-label": "图标主题",
            style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "10px" }
          }, cards),
          h("div", { key: "summary", style: { fontSize: "12px", opacity: 0.65, lineHeight: 1.5 } }, summary),
          h("div", { key: "config", style: { fontSize: "11px", opacity: 0.5, lineHeight: 1.5, wordBreak: "break-all" } }, configText)
        ]),
        h("div", { key: "hint", style: { fontSize: "12px", opacity: 0.6, lineHeight: 1.6 } },
          "按位置单独选择图标主题，选择会写入本地配置文件（默认 ~/.dsh/dsh-icon/config.json，或 $DSH_HOME/dsh-icon/config.json），不再存到浏览器。折叠目录的图标右上角显示运行中的转圈动画和未读会话数，子目录逐层累加。图标主题来自 JetBrains、Material Icon Theme、VSCode Icons、Catppuccin、Symbols 各开源项目，许可与出处见 README。")
      ]);
    };
  }

  window.__ModuleLoader__.load({
    id: "@weidows/dsh-icon",
    factory: function (require) {
      var React = require("react");
      var h = React.createElement;
      return {
        inject: ["slots", "sessions", "workspaces", "uiSession", "uiSession:sessionStatus"],
        apply: function (ctx) {
          if (!document.body) {
            document.addEventListener("DOMContentLoaded", function () { install(ctx); }, { once: true });
          } else {
            install(ctx);
          }
          var slots = ctx && (typeof ctx.get === "function" ? ctx.get("slots") : undefined) || (ctx && ctx.slots);
          if (!slots || typeof slots.inject !== "function") return;
          slots.inject("settings.section", function () {
            return slots.register({ name: "settings.section", id: "dsh-icon", order: 60, label: "文件图标" }, makeSettingsPanel(React, h));
          });
        }
      };
    }
  });
})();
