<template>
  <div class="studio-appearance-form">
    <section class="studio-settings-section">
      <h3>{{ $t("myPage.appearanceGroups.theme") }}</h3>
      <Label class="studio-checkbox-row" for="appearance-theme-auto"
        ><CheckboxRoot
          id="appearance-theme-auto"
          v-model="theme.auto"
          class="studio-settings-checkbox"
          :disabled="saving"
          ><span class="studio-checkbox-mark"
            ><CheckboxIndicator
              ><font-awesome-icon
                icon="fa-solid fa-check" /></CheckboxIndicator></span></CheckboxRoot
        >{{ $t("themeSettingPage.auto") }}</Label
      >
      <template v-if="theme.auto"
        ><div
          v-for="mode in ['dark', 'light']"
          :key="mode"
          class="studio-settings-field"
        >
          <Label>{{ $t("themeSettingPage." + mode) }}</Label
          ><UiSelect
            v-model="theme[mode]"
            :label="$t('themeSettingPage.' + mode)"
            :options="themeOptions(mode)"
            :disabled="saving"
          /></div
      ></template>
      <div v-else class="studio-settings-field">
        <Label>{{ $t("themeSettingPage.themeSettingTitle") }}</Label
        ><UiSelect
          v-model="theme.name"
          :label="$t('themeSettingPage.themeSettingTitle')"
          :options="themeOptions('name')"
          :disabled="saving"
        />
      </div>
    </section>
    <section
      v-for="group in groups"
      :key="group.key"
      class="studio-settings-section"
    >
      <h3>{{ $t("myPage.appearanceGroups." + group.key) }}</h3>
      <template v-for="field in group.fields" :key="field.key">
        <Label
          v-if="field.type === 'checkbox'"
          :for="'appearance-' + field.key"
          class="studio-checkbox-row"
          ><CheckboxRoot
            :id="'appearance-' + field.key"
            :model-value="!!appearanceSetting[field.key]"
            class="studio-settings-checkbox"
            :disabled="saving"
            @update:model-value="appearanceSetting[field.key] = $event === true"
            ><span class="studio-checkbox-mark"
              ><CheckboxIndicator
                ><font-awesome-icon
                  icon="fa-solid fa-check" /></CheckboxIndicator></span></CheckboxRoot
          >{{ $t(field.label) }}</Label
        >
        <div v-else class="studio-settings-field">
          <Label>{{ $t(field.label) }}</Label
          ><UiSelect
            :model-value="fieldValue(field.key)"
            :label="$t(field.label)"
            :options="field.options"
            :disabled="saving"
            @update:model-value="appearanceSetting[field.key] = $event"
          />
        </div>
      </template>
    </section>
    <section class="studio-settings-section">
      <h3>{{ $t("studio.language") }}</h3>
      <Label for="appearance-language">{{
        $t("navBar.langSwitcher.cellTitle")
      }}</Label
      ><UiSelect
        id="appearance-language"
        v-model="draftLanguage"
        :label="$t('navBar.langSwitcher.cellTitle')"
        :options="languageOptions"
        :disabled="saving"
      />
    </section>
    <div class="studio-settings-actions">
      <UiButton class="cancel-btn" :disabled="saving" @click="resetDraft">{{
        $t("myPage.btn.cancel")
      }}</UiButton
      ><UiButton class="save-btn" :disabled="saving" @click="saveDraft">{{
        $t("myPage.btn.save")
      }}</UiButton>
    </div>
    <div class="studio-settings-danger">
      <UiButton @click="clearFrontEndData">{{
        $t("moreSettingPage.clearFrontEndData.label")
      }}</UiButton
      ><UiButton @click="clearData">{{
        $t("moreSettingPage.clearData.label")
      }}</UiButton>
    </div>
  </div>
</template>
<script setup lang="ts">
import { ref, computed } from "vue";
import { CheckboxRoot, CheckboxIndicator, Label } from "reka-ui";
import { useI18n } from "vue-i18n";
import { Dialog } from "@nutui/nutui";
import { useSettingsStore } from "@/store/settings";
import { useSettingsApi } from "@/api/settings";
import { useAppNotifyStore } from "@/store/appNotify";
import { initStores } from "@/utils/initApp";
import { useThemes } from "@/hooks/useThemes";
import { SUPPORTED_LOCALES } from "@/locales/languages";
import { IMAGE_FIT_OPTIONS } from "@/utils/iconFit";
const { t, locale } = useI18n();
const draftLanguage = ref(String(locale.value));
const languageOptions = computed(() =>
  Object.fromEntries(
    SUPPORTED_LOCALES.map((item) => [item.key, t(item.labelKey)])
  )
);
const settingsStore = useSettingsStore();
const { showNotify } = useAppNotifyStore();
const clone = (value) => JSON.parse(JSON.stringify(value));
const appearanceSetting = ref(clone(settingsStore.appearanceSetting));
const theme = ref(clone(settingsStore.theme));
const saving = ref(false);
const fieldValue = (key: string) =>
  key === "listPageViewModeInWideScreenNarrowMode"
    ? appearanceSetting.value[key] ?? appearanceSetting.value.listPageViewMode
    : appearanceSetting.value[key];
const { pickerList, pickerLightList, pickerDarkList } = useThemes();
const themeOptions = (mode: string) =>
  Object.fromEntries(
    (mode === "dark"
      ? pickerDarkList.value
      : mode === "light"
      ? pickerLightList.value
      : pickerList.value
    ).map((item) => [item.value, item.text])
  );
const resetDraft = () => {
  draftLanguage.value = String(locale.value);
  appearanceSetting.value = clone(settingsStore.appearanceSetting);
  theme.value = clone(settingsStore.theme);
};
const saveDraft = async () => {
  saving.value = true;
  try {
    const res = await useSettingsApi().setSettings({
      appearanceSetting: clone(appearanceSetting.value),
      theme: clone(theme.value),
    });
    if (res.data.status !== "success") {
      showNotify({
        type: "danger",
        title: res.data.error?.message || t("myPage.notify.save.failed"),
      });
      return;
    }
    locale.value = draftLanguage.value;
    localStorage.setItem("locale", draftLanguage.value);
    await settingsStore.fetchSettings();
    resetDraft();
    showNotify({ type: "success", title: t("myPage.notify.save.succeed") });
  } catch {
    showNotify({ type: "danger", title: t("myPage.notify.save.failed") });
  } finally {
    saving.value = false;
  }
};
const checkbox = (key: string, label: string) => ({
  key,
  label,
  type: "checkbox",
  options: {},
});
const select = (
  key: string,
  label: string,
  options: Record<string, string>
) => ({ key, label, type: "select", options });
const groups = computed(() => {
  const modes = Object.fromEntries(
    ["expanded", "collapsed", "hidden"].map((key) => [
      key,
      t("moreSettingPage.editorDisplayMode." + key),
    ])
  );
  const layouts = {
    "single-column": t("myPage.appearanceOptions.single"),
    "dual-column": t("myPage.appearanceOptions.dual"),
  };
  return [
    {
      key: "cards",
      fields: [
        checkbox("isSimpleMode", "moreSettingPage.simple"),
        checkbox("isSimpleShowRemark", "moreSettingPage.isSimpleShowRemarks"),
        checkbox("isDefaultIcon", "moreSettingPage.isDefaultIcon"),
        checkbox("isShowIcon", "moreSettingPage.isShowIcon"),
        checkbox("isIconColor", "moreSettingPage.isIC"),
        select(
          "iconFit",
          "moreSettingPage.iconFit",
          Object.fromEntries(
            IMAGE_FIT_OPTIONS.map((key) => [key, t("imageFit." + key)])
          )
        ),
        select("subProgressStyle", "moreSettingPage.subProgress.title", {
          hidden: t("moreSettingPage.subProgress.hidden"),
          background: t("moreSettingPage.subProgress.background"),
        }),
        checkbox(
          "displayPreviewInWebPage",
          "moreSettingPage.displayPreviewInWebPage"
        ),
      ],
    },
    {
      key: "editor",
      fields: [
        select("editorGroupingMode", "moreSettingPage.editorGrouping.title", {
          "edit-only": t("moreSettingPage.editorGrouping.editOnly"),
          disabled: t("moreSettingPage.editorGrouping.disabled"),
          always: t("moreSettingPage.editorGrouping.always"),
        }),
        select(
          "editorCommonDisplayMode",
          "moreSettingPage.editorCommon.title",
          modes
        ),
        select(
          "actionButtonsDisplayMode",
          "moreSettingPage.actionButtons.title",
          Object.fromEntries(
            ["responsive", "compact", "loose"].map((key) => [
              key,
              t("moreSettingPage.actionButtons." + key),
            ])
          )
        ),
        select(
          "manualSubscriptionsDisplayMode",
          "moreSettingPage.manualSubscriptions.title",
          { expanded: modes.expanded, collapsed: modes.collapsed }
        ),
      ],
    },
    {
      key: "navigation",
      fields: [
        select(
          "createItemPosition",
          "moreSettingPage.createItemPosition.title",
          {
            top: t("moreSettingPage.createItemPosition.top"),
            bottom: t("moreSettingPage.createItemPosition.bottom"),
          }
        ),
        checkbox(
          "showFloatingAddButton",
          "moreSettingPage.showFloatingAddButton"
        ),
        checkbox("istabBar2", "moreSettingPage.tabBar2"),
        select("listPageViewMode", "myPage.appearanceOptions.layout", layouts),
        select(
          "listPageViewModeInWideScreenNarrowMode",
          "myPage.appearanceOptions.narrowLayout",
          layouts
        ),
        checkbox(
          "useNarrowModeOnWideScreen",
          "navBar.navigationMode.switchToNarrow"
        ),
      ],
    },
  ];
});
const clearData = () => {
  Dialog({
    title: t("moreSettingPage.clearData.title"),
    content: t("moreSettingPage.clearData.content"),
    onCancel: () => {},
    onOk: async () => {
      try {
        const res = await useSettingsApi().restoreSettings({
          content: JSON.stringify({
            settings: {
              istabBar2: false,
            },
          }),
        });
        if (res?.data?.status === "success") {
          await initStores(false, true, true);
          showNotify({
            type: "success",
            title: t(`moreSettingPage.clearData.succeed`),
          });
        } else {
          throw new Error("clear data failed");
        }
      } catch (e) {
        showNotify({
          type: "danger",
          title: t(`moreSettingPage.clearData.failed`),
        });
        console.error(e);
      }
    },
    popClass: "auto-dialog",
    cancelText: t("moreSettingPage.clearData.cancel"),
    okText: t("moreSettingPage.clearData.conform"),
    closeOnPopstate: true,
    lockScroll: false,
  });
};
const clearFrontEndData = () => {
  Dialog({
    title: t("moreSettingPage.clearFrontEndData.title"),
    content: t("moreSettingPage.clearFrontEndData.content"),
    onCancel: () => {},
    onOk: async () => {
      try {
        localStorage.clear();
        window.location.reload();
      } catch (e) {
        showNotify({
          type: "danger",
          title: t(`moreSettingPage.clearFrontEndData.failed`),
        });
        console.error(e);
      }
    },
    popClass: "auto-dialog",
    cancelText: t("moreSettingPage.clearFrontEndData.cancel"),
    okText: t("moreSettingPage.clearFrontEndData.conform"),
    closeOnPopstate: true,
    lockScroll: false,
  });
};
</script>
