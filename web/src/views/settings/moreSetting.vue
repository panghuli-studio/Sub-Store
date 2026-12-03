<template>
  <div class="studio-appearance-form">
    <div class="studio-settings-field">
      <Label for="appearance-theme">{{ $t("preferences.theme") }}</Label>
      <UiSelect
        id="appearance-theme"
        v-model="draftTheme"
        :label="$t('preferences.theme')"
        :options="themeOptions"
        :disabled="saving"
      />
    </div>
    <div class="studio-settings-field">
      <Label for="appearance-language">{{ $t("studio.language") }}</Label>
      <UiSelect
        id="appearance-language"
        v-model="draftLanguage"
        :label="$t('studio.language')"
        :options="languageOptions"
        :disabled="saving"
      />
    </div>
    <div class="studio-settings-actions">
      <UiButton class="cancel-btn" :disabled="saving" @click="resetDraft">{{
        $t("myPage.btn.cancel")
      }}</UiButton>
      <UiButton class="save-btn" :disabled="saving" @click="saveDraft">{{
        $t("myPage.btn.save")
      }}</UiButton>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, ref } from "vue";
import { Label } from "reka-ui";
import { useI18n } from "vue-i18n";
import { SUPPORTED_LOCALES } from "@/locales/languages";
import { useSettingsStore } from "@/store/settings";
import { useAppNotifyStore } from "@/store/appNotify";
const { t, locale } = useI18n();
const store = useSettingsStore();
const saving = ref(false);
const draftTheme = ref("");
const draftLanguage = ref("");
const themeOptions = computed(() => ({
  system: t("preferences.system"),
  light: t("preferences.light"),
  dark: t("preferences.dark"),
}));
const languageOptions = computed(() =>
  Object.fromEntries(
    SUPPORTED_LOCALES.map((item) => [item.key, t(item.labelKey)]),
  ),
);
function resetDraft() {
  draftTheme.value = store.theme.auto ? "system" : store.theme.name;
  draftLanguage.value = String(locale.value);
}
resetDraft();
async function saveDraft() {
  saving.value = true;
  try {
    const saved = await store.changeSettings(
      {
        theme: {
          auto: draftTheme.value === "system",
          name: draftTheme.value === "dark" ? "dark" : "light",
          dark: "dark",
          light: "light",
        },
      },
      { notifySuccess: false },
    );
    if (!saved) return;
    locale.value = draftLanguage.value;
    localStorage.setItem("locale", draftLanguage.value);
    resetDraft();
    useAppNotifyStore().showNotify({
      type: "success",
      title: t("myPage.notify.save.succeed"),
    });
  } catch {
    useAppNotifyStore().showNotify({
      type: "danger",
      title: t("myPage.notify.save.failed"),
    });
  } finally {
    saving.value = false;
  }
}
</script>
