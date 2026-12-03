export const settingsGroups = [
  { key: "appearance", label: "appearance", icon: "gear" },
  { key: "backup", label: "backup", icon: "file-export" },
  { key: "logs", label: "logs", icon: "terminal" },
  { key: "advanced", label: "advanced", icon: "sliders" },
];

export function normalizeSettingsGroup(value: unknown) {
  const key = String(value || "");
  const aliases = {
    requests: "advanced",
    request: "advanced",
    cache: "advanced",
    frontend: "advanced",
    frontEnd: "advanced",
    backends: "advanced",
    language: "appearance",
  };
  return (
    aliases[key] ||
    ([...settingsGroups.map((group) => group.key), "about"].includes(key)
      ? key
      : "")
  );
}
