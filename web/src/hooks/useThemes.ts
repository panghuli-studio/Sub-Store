import dark from "@/themes/dark";
import light from "@/themes/light";
import { useSettingsStore } from "@/store/settings";
import { useEventListener } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { watchEffect } from "vue";
const modules = { dark, light };
const mql = window.matchMedia("(prefers-color-scheme: dark)");
const commonVariables = {
  "safe-area-side": "16px",
  "item-card-radios": "12px",
};
const changeVariables = (newMode: CustomTheme) => {
  const map = { ...{ ...modules[newMode].colors }, ...commonVariables };
  if (map) {
    Object.keys(map).forEach((key) => {
      document.documentElement.style.setProperty(`--${key}`, map[key]);
    });
  }

  const root = document.documentElement;
  root.dataset.theme =
    modules[newMode].meta.label === "light" ? "light" : "dark";
  const roles = {
    "background-color": "bg",
    "card-color": "surface",
    "popup-color": "surface",
    "primary-text-color": "text",
    "second-text-color": "muted",
    "comment-text-color": "subtle",
    "divider-color": "line",
    "primary-color": "accent",
    "danger-color": "danger",
  };

  for (const role of Object.values(roles))
    root.style.removeProperty("--" + role);
  const design = getComputedStyle(root);
  {
    for (const [key, role] of Object.entries({
      ...roles,
      "dialog-color": "surface",
      "switch-active-background-color": "accent",
    })) {
      root.style.setProperty(
        "--" + key,
        design.getPropertyValue("--" + role).trim(),
      );
    }
  }
  // 切换浏览器窗口 / 状态栏颜色
  const themeColorMeta = document.getElementById("theme__color");
  themeColorMeta.setAttribute(
    "content",
    modules[newMode].colors["status-bar-background-color"],
  );
  document.body.style.backgroundColor = "var(--background-color)";
};

export const useThemes = () => {
  const { theme } = storeToRefs(useSettingsStore());
  const apply = () =>
    changeVariables(
      theme.value.auto ? (mql.matches ? "dark" : "light") : theme.value.name,
    );
  useEventListener(mql, "change", () => {
    if (theme.value.auto) apply();
  });
  watchEffect(apply);
};
