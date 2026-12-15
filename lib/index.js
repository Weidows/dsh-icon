// Host half: stores the per-location icon theme selection in a local JSON file
// ($DSH_HOME/dsh-icon/config.json, usually ~/.dsh/dsh-icon/config.json) and
// exposes it to the browser half through the profile's web server.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const name = "dsh-icon";
export const inject = ["webServer"];

export const CONFIG_ROUTE = "/plugins/dsh-icon/config.json";
export const LOCATIONS = ["tool", "markdown", "files", "results", "folders"];
export const DEFAULT_THEME = "jetbrains-dark";
const ALLOWED_THEMES = new Set([
  "jetbrains-dark", "jetbrains-light", "material", "vscode-icons",
  "catppuccin-mocha", "catppuccin-latte", "symbols", "off"
]);
const MAX_BODY_BYTES = 16 * 1024;

/**
 * Local configuration file path: $DSH_HOME/dsh-icon/config.json.
 * @param {string|undefined} [home] - override for DSH_HOME (tests).
 * @returns {string} absolute path.
 */
export function configFile(home = process.env.DSH_HOME) {
  const base = typeof home === "string" && home.length > 0 ? home : join(homedir(), ".dsh");
  return join(base, "dsh-icon", "config.json");
}

/**
 * Accept only known locations and themes; missing or invalid entries fall back to the default.
 * @param {unknown} value - parsed JSON or request payload.
 * @returns {Record<string, string>} complete normalized theme map.
 */
export function normalizeThemes(value) {
  const source = value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
  const themes = {};
  for (const location of LOCATIONS) {
    const raw = source[location];
    themes[location] = typeof raw === "string" && ALLOWED_THEMES.has(raw) ? raw : DEFAULT_THEME;
  }
  return themes;
}

/**
 * Read the local configuration file.
 * @param {string} [file] - config path.
 * @returns {Record<string, string>|null} normalized themes, or null when the file does not exist yet.
 */
export function readThemes(file = configFile()) {
  let raw;
  try {
    raw = readFileSync(file, "utf8");
  } catch (error) {
    if (error && error.code === "ENOENT") return null;
    throw new Error("无法读取图标配置文件: " + String(error?.message ?? error));
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new Error("图标配置文件不是有效的 JSON: " + String(error?.message ?? error));
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("图标配置文件必须是按位置保存的对象");
  }
  return normalizeThemes(parsed);
}

/**
 * Write normalized themes to the local configuration file.
 * @param {string} [file] - config path.
 * @param {unknown} value - theme map.
 * @returns {Record<string, string>} the normalized themes written.
 */
export function writeThemes(file = configFile(), value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("图标配置必须是按位置保存的对象");
  }
  const themes = normalizeThemes(value);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(themes, null, 2) + "\n", "utf8");
  return themes;
}

function sendJson(res, status, value) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  res.end(JSON.stringify(value));
}

/**
 * HTTP handler for GET/POST /plugins/dsh-icon/config.json.
 * @param {object} req - incoming request.
 * @param {object} res - outgoing response.
 * @returns {Promise<void>}
 */
export async function handleConfigRequest(req, res) {
  try {
    if (req.method === "GET") {
      const config = readThemes();
      sendJson(res, 200, { ok: true, config, path: configFile() });
      return;
    }
    if (req.method === "POST") {
      let body = "";
      for await (const chunk of req) {
        body += typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
        if (Buffer.byteLength(body) > MAX_BODY_BYTES) throw new Error("请求内容过大");
      }
      let parsed;
      try {
        parsed = JSON.parse(body || "{}");
      } catch (error) {
        throw new Error("图标配置不是有效的 JSON: " + String(error?.message ?? error));
      }
      const config = writeThemes(configFile(), parsed);
      sendJson(res, 200, { ok: true, config, path: configFile() });
      return;
    }
    sendJson(res, 405, { ok: false, error: "method not allowed" });
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
  }
}

export function apply(ctx) {
  ctx.effect(() => {
    let dispose = () => {};
    let webServer;
    try {
      webServer = typeof ctx.get === "function" ? ctx.get("webServer") : undefined;
      if (!webServer) webServer = ctx.webServer;
    } catch (error) {
      webServer = ctx.webServer;
    }
    if (!webServer || typeof webServer.register !== "function") {
      ctx.logger?.warn?.("dsh-icon: webServer is unavailable; icon configuration cannot be loaded or saved");
      return dispose;
    }
    try {
      dispose = webServer.register({
        kind: "exact",
        path: CONFIG_ROUTE,
        handler: handleConfigRequest
      });
    } catch (error) {
      ctx.logger?.warn?.("dsh-icon: failed to register configuration route: " + String(error?.message ?? error));
      dispose = () => {};
    }
    return () => {
      try { dispose?.(); } catch (error) { /* ignore */ }
    };
  }, "dsh-icon: config route");
}
