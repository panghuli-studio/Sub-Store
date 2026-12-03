export const settingsGroups = [
  { key: "github", label: "github", icon: "cloud-arrow-up" },
  {
    key: "requests",
    panel: "request",
    label: "requests",
    icon: "arrows-rotate",
  },
  { key: "cache", label: "cache", icon: "box-archive" },
  { key: "frontend", panel: "frontEnd", label: "frontend", icon: "sliders" },
  { key: "appearance", label: "appearance", icon: "gear" },
  { key: "backends", label: "backends", icon: "link" },
  { key: "backup", label: "backup", icon: "file-export" },
  { key: "logs", label: "logs", icon: "terminal" },
  { key: "language", label: "language", icon: "globe" },
  { key: "about", label: "about", icon: "circle-info" },
];

export function normalizeSettingsGroup(value: unknown) {
  const key = String(value || "");
  return (
    settingsGroups.find((group) => group.key === key || group.panel === key)
      ?.key || ""
  );
}
