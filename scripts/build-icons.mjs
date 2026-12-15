// Turns assets/<theme>/theme.json + icons/**/*.svg into lib/client.js.
// Usage: node scripts/build-icons.mjs
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const assets = path.join(root, "assets");
const THEMES = [
  ["jetbrains-dark", "jetbrains", "dark.json"],
  ["jetbrains-light", "jetbrains", "light.json"],
  ["material", "material", "theme.json"],
  ["vscode-icons", "vscode-icons", "theme.json"],
  ["catppuccin-mocha", "catppuccin-mocha", "theme.json"],
  ["catppuccin-latte", "catppuccin-latte", "theme.json"],
  ["symbols", "symbols", "theme.json"]
];

const data = {};
for (const [id, dir, manifest] of THEMES) {
  const themeDir = path.join(assets, dir);
  const theme = JSON.parse(fs.readFileSync(path.join(themeDir, manifest), "utf8"));
  const names = {};
  for (const [name, iconId] of Object.entries(theme.fileNames || {})) names[name.toLowerCase()] = iconId;
  const ext = Object.entries(theme.fileExtensions || {})
    .filter(([extension]) => !/[*/]/.test(extension))
    .map(([extension, iconId]) => {
      const lower = extension.toLowerCase();
      return [lower.startsWith(".") ? lower : "." + lower, iconId];
    })
    .sort((a, b) => b[0].length - a[0].length);
  const folderNames = {};
  for (const [name, iconId] of Object.entries(theme.folderNames || {})) {
    if (theme.iconDefinitions[iconId]) folderNames[name.toLowerCase()] = iconId;
  }
  const folderNamesExpanded = {};
  for (const [name, iconId] of Object.entries(theme.folderNamesExpanded || {})) {
    if (theme.iconDefinitions[iconId]) folderNamesExpanded[name.toLowerCase()] = iconId;
  }
  const folderUsed = new Set([
    theme.folder, theme.folderExpanded,
    ...Object.values(folderNames), ...Object.values(folderNamesExpanded)
  ].filter(Boolean));
  // Only inline icons the file rows and workspace folder tree can resolve to.
  const used = new Set([
    theme.file, ...Object.values(names), ...ext.map(([, iconId]) => iconId), ...folderUsed
  ]);
  const icons = {};
  for (const iconId of used) {
    const def = theme.iconDefinitions[iconId];
    if (!def || !def.iconPath) continue;
    // JetBrains manifests keep nested paths but its icons live flat under icons/.
    const resolved = path.join(themeDir, def.iconPath);
    const file = fs.existsSync(resolved) ? resolved : path.join(themeDir, "icons", path.basename(def.iconPath));
    const svg = fs.readFileSync(file);
    icons[iconId] = svg.toString("base64");
  }
  data[id] = {
    icons, names, ext, file: theme.file,
    folder: theme.folder,
    folderExpanded: theme.folderExpanded,
    folderNames, folderNamesExpanded,
    folderIds: [...folderUsed].filter(iconId => icons[iconId] !== undefined)
  };
}

const resolver = fs
  .readFileSync(path.join(root, "src", "resolve.js"), "utf8")
  .replace(/^export /gm, "");

const template = fs.readFileSync(path.join(root, "src", "client.js"), "utf8");
const output = template
  .replace("/* __RESOLVER__ */", resolver.trim())
  .replace("/* __ICON_DATA__ */ {}", JSON.stringify(data));

fs.writeFileSync(path.join(root, "lib", "client.js"), output);
console.log("lib/client.js", (Buffer.byteLength(output) / 1024).toFixed(1) + " KB");
