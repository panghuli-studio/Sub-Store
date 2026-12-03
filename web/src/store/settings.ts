import { defineStore } from "pinia";
import { useSettingsApi } from "@/api/settings";
import { useAppNotifyStore } from "@/store/appNotify";
import { runFrontendRequestTask } from "@/utils/requestConcurrency";
import i18n from "@/locales";

const settingsApi = useSettingsApi();
const { t } = i18n.global;
const layoutKey = "appearanceSetting.listPageViewMode";
const settingsKeys = [
  "githubProxy",
  "githubProxyRegex",
  "defaultProxy",
  "defaultUserAgent",
  "defaultFlowUserAgent",
  "defaultTimeout",
  "backendRequestConcurrency",
  "backendRequestConcurrencyWaitTime",
  "cacheThreshold",
  "resourceCacheTtl",
  "headersCacheTtl",
  "scriptCacheTtl",
];
const approvedAppearance: NonNullable<SettingsPostData["appearanceSetting"]> = {
  isSimpleMode: false,
  isLeftRight: false,
  isDefaultIcon: false,
  isIconColor: true,
  isShowIcon: true,
  iconFit: "contain",
  isSimpleShowRemark: false,
  isEditorCommon: true,
  editorCommonDisplayMode: "expanded",
  manualSubscriptionsDisplayMode: "expanded",
  editorGroupingMode: "always",
  actionButtonsDisplayMode: "responsive",
  isSimpleReicon: false,
  isSubItemMenuFold: false,
  showFloatingRefreshButton: false,
  showFloatingAddButton: false,
  createItemPosition: "bottom",
  displayPreviewInWebPage: true,
  invalidShareFakeNode: false,
  istabBar2: false,
  istabBar3: true,
  subProgressStyle: "hidden",
  hidePublicLinkActionButton: false,
  useNarrowModeOnWideScreen: false,
};
function appearance(value?: SettingsPostData["appearanceSetting"]) {
  const candidate = value?.listPageViewMode ?? localStorage.getItem(layoutKey);
  return {
    ...approvedAppearance,
    listPageViewMode:
      candidate === "single-column"
        ? ("single-column" as const)
        : ("dual-column" as const),
    invalidShareFakeNode: value?.invalidShareFakeNode ?? false,
  };
}
function theme(value?: SettingsPostData["theme"]) {
  const standard =
    !value?.name || value.name === "dark" || value.name === "light";
  return {
    auto: value?.auto !== false || !standard,
    name: value?.name === "dark" ? ("dark" as const) : ("light" as const),
    dark: "dark" as const,
    light: "light" as const,
  };
}
export const useSettingsStore = defineStore("settingsStore", {
  state: (): SettingsStoreState => ({
    ...Object.fromEntries(settingsKeys.map((key) => [key, ""])),
    theme: theme(),
    appearanceSetting: appearance(),
    hasFetchedSettings: false,
  }),
  actions: {
    applySettings(data) {
      for (const key of settingsKeys)
        this[key] = data[key] == null ? "" : String(data[key]);
      this.theme = theme(data.theme);
      this.appearanceSetting = appearance(data.appearanceSetting);
      this.hasFetchedSettings = true;
      localStorage.setItem(layoutKey, this.appearanceSetting.listPageViewMode);
    },
    async fetchSettings() {
      const res = await runFrontendRequestTask(
        () => settingsApi.getSettings(),
        "settings.getSettings",
      );
      if (res?.data?.status === "success" && res.data.data)
        this.applySettings(res.data.data);
      else {
        this.hasFetchedSettings = false;
        useAppNotifyStore().showNotify({
          type: "danger",
          title: t("preferences.loadFailed"),
        });
      }
    },
    async changeSettings(
      data: SettingsPostData,
      options?: { notifySuccess?: boolean },
    ) {
      const res = await settingsApi.setSettings(data);
      if (!res || res.status >= 400) return false;
      if (res.data.status !== "success" || !res.data.data) {
        useAppNotifyStore().showNotify({
          type: "danger",
          title:
            (res.data.status === "failed" ? res.data.error?.message : "") ||
            t("myPage.notify.save.failed"),
        });
        return false;
      }
      this.applySettings(res.data.data);
      if (options?.notifySuccess !== false)
        useAppNotifyStore().showNotify({
          type: "success",
          title: t("myPage.notify.save.succeed"),
        });
      return true;
    },
    async changeAppearanceSetting(data: SettingsPostData) {
      const mode = data.appearanceSetting?.listPageViewMode;
      return this.changeSettings(
        { appearanceSetting: { listPageViewMode: mode } },
        { notifySuccess: false },
      );
    },
  },
});
