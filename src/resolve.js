// Pure path -> icon-id helpers. Imported by the test; inlined into the client bundle by
// scripts/build-icons.mjs (which strips the "export " keywords).

export function baseNameOf(text) {
  var t = String(text == null ? "" : text).trim();
  t = t.replace(/(?::\d+(?:[-\u2013]\d+)?)+$/, "");
  var parts = t.split(/[\\/]/);
  return parts[parts.length - 1] || "";
}

export function iconIdFor(baseName, table) {
  if (!baseName) return table.file;
  var low = baseName.toLowerCase();
  var named = table.names[low];
  if (named) return named;
  for (var i = 0; i < table.ext.length; i++) {
    if (low.endsWith(table.ext[i][0])) return table.ext[i][1];
  }
  return table.file;
}

export function folderIconIdFor(folderName, expanded, table) {
  var low = String(folderName == null ? "" : folderName).toLowerCase();
  var maps = expanded
    ? [table.folderNamesExpanded, table.folderNames]
    : [table.folderNames, table.folderNamesExpanded];
  for (var m = 0; m < maps.length; m++) {
    var map = maps[m];
    if (low && map && map[low]) return map[low];
  }
  if (expanded && table.folderExpanded) return table.folderExpanded;
  return table.folder || table.file;
}
