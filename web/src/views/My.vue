<template>
  <section
    v-if="!settingPanel"
    class="studio-settings studio-settings-list"
    ref="settingList"
    :aria-label="$t('studio.settings')"
  >
    <UiButton
      v-for="card in settingsGroups"
      :key="card.key"
      :data-group="card.key"
      class="studio-setting-card"
      :disabled="storeIsLoading"
      @click="openStudioSetting(card.key)"
    >
      <span class="studio-setting-icon"
        ><font-awesome-icon
          :icon="'fa-solid fa-' + card.icon"
          aria-hidden="true"
      /></span>
      <strong>{{ $t("studio." + card.label) }}</strong
      ><font-awesome-icon icon="fa-solid fa-chevron-right" aria-hidden="true" />
    </UiButton>
    <router-link class="studio-settings-text-link" to="/settings/about">{{
      $t("studio.about")
    }}</router-link>
  </section>
  <section
    v-else
    class="studio-settings-detail studio-settings-inline"
    aria-labelledby="settings-detail-title"
    :aria-busy="storeIsLoading"
  >
    <div class="studio-settings-heading">
      <UiIconButton
        v-if="narrow"
        :label="$t('navBar.backToSettings')"
        icon="arrow-left"
        @activate="router.push('/settings')"
      />
      <h2 id="settings-detail-title" ref="settingHeading" tabindex="-1">
        {{ $t("studio." + settingPanel) }}
      </h2>
    </div>
    <MoreSetting v-if="settingPanel === 'appearance' && !storeIsLoading" />
    <template v-if="settingPanel === 'advanced' || settingPanel === 'logs'">
      <section
        v-for="group in visibleFields"
        :key="group.key"
        class="studio-settings-form studio-settings-section"
      >
        <h3 v-if="settingPanel === 'advanced'">
          {{ $t("studio." + group.key) }}
        </h3>
        <div
          v-for="field in group.fields"
          :key="field.key"
          class="studio-settings-field"
        >
          <Label :for="field.key + 'Input'">{{
            $t("myPage.settingLabels." + field.key)
          }}</Label>
          <UiInput
            :id="field.key + 'Input'"
            v-model="draft[field.key]"
            :type="field.type || 'number'"
            :placeholder="field.placeholder"
            :disabled="storeIsLoading || saving"
          />
          <p class="studio-settings-note">
            {{ $t("myPage.settingHelp." + field.key) }}
          </p>
        </div>
      </section>
      <div class="studio-settings-actions">
        <UiButton
          class="cancel-btn"
          :disabled="saving || storeIsLoading"
          @click="resetDraft"
          >{{ $t("myPage.btn.cancel") }}</UiButton
        >
        <UiButton
          class="save-btn"
          :disabled="saving || storeIsLoading"
          @click="saveDraft"
          >{{ $t("myPage.btn.save") }}</UiButton
        >
      </div>
      <template v-if="settingPanel === 'advanced'">
        <section class="studio-settings-section">
          <h3>{{ $t("studio.rebuildCache") }}</h3>
          <UiButton
            @click="resetPwaCacheAndReload({ notify: showNotify, t })"
            >{{ $t("studio.rebuildCache") }}</UiButton
          >
        </section>
        <section class="studio-settings-section">
          <h3>{{ $t("studio.backends") }}</h3>
          <APISetting />
        </section>
      </template>
      <LogsPanel v-else />
    </template>
    <section
      v-if="settingPanel === 'backup'"
      class="studio-settings-backup-actions"
    >
      <p class="studio-settings-note">{{ $t("myPage.storage.manual.desc") }}</p>
      <UiButton
        class="studio-backend-add"
        :disabled="backupIsLoading || restoreIsLoading || storeIsLoading"
        @click="downloadBackup"
        >{{ $t("myPage.storage.manual.backup") }}</UiButton
      >
      <div class="studio-settings-field">
        <Label for="settings-backup-file">{{
          $t("myPage.storage.manual.restore")
        }}</Label>
        <UiInput
          id="settings-backup-file"
          type="file"
          accept="application/json,.json"
          :disabled="restoreIsLoading || backupIsLoading || storeIsLoading"
          @change="fileChange"
        />
      </div>
    </section>
    <AboutUs v-if="settingPanel === 'about'" />
    <router-link
      v-if="narrow && settingPanel !== 'about'"
      class="studio-settings-text-link"
      to="/settings/about"
      >{{ $t("studio.about") }}</router-link
    >
  </section>
</template>
<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { Label } from "reka-ui";
import { useMediaQuery } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { useSettingsApi } from "@/api/settings";
import { useSettingsStore } from "@/store/settings";
import { useGlobalStore } from "@/store/global";
import { useAppNotifyStore } from "@/store/appNotify";
import {
  settingsGroups,
  normalizeSettingsGroup,
} from "@/utils/settingsNavigation";
import { downloadBlobResponse } from "@/utils/download";
import { initStores } from "@/utils/initApp";
import { resetPwaCacheAndReload } from "@/utils/pwa";
import MoreSetting from "@/views/settings/moreSetting.vue";
import APISetting from "@/views/settings/APISetting.vue";
import AboutUs from "@/views/settings/AboutUs.vue";
import LogsPanel from "@/components/LogsPanel.vue";
const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const settingsStore = useSettingsStore();
const { isLoading: storeIsLoading } = storeToRefs(useGlobalStore());
const { showNotify } = useAppNotifyStore();
const mobileWidth = useMediaQuery("(max-width: 700px)");
const narrow = computed(
  () =>
    mobileWidth.value ||
    settingsStore.appearanceSetting.useNarrowModeOnWideScreen === true
);
const settingPanel = computed(
  () =>
    normalizeSettingsGroup(route.params.group || route.query.tab) ||
    (narrow.value ? "" : "appearance")
);
const settingHeading = ref<HTMLElement>();
const settingList = ref<HTMLElement>();
const saving = ref(false);
const draft = ref<Record<string, string>>({});
const localFields = [
  "concurrency",
  "concurrencyWaitTime",
  "apiCheckTimeout",
  "apiRequestTimeout",
];
const fields: {
  key: string;
  fields: { key: string; type?: string; placeholder?: string }[];
}[] = [
  {
    key: "requests",
    fields: [
      { key: "defaultProxy", type: "text" },
      { key: "defaultUserAgent", type: "text" },
      { key: "defaultFlowUserAgent", type: "text" },
      { key: "defaultTimeout", placeholder: "8000" },
      { key: "backendRequestConcurrency", placeholder: "10" },
      { key: "backendRequestConcurrencyWaitTime", placeholder: "0" },
      { key: "githubProxy", type: "text" },
      { key: "githubProxyRegex", type: "text" },
    ],
  },
  {
    key: "cache",
    fields: [
      { key: "cacheThreshold", placeholder: "1024" },
      { key: "resourceCacheTtl", placeholder: "3600" },
      { key: "headersCacheTtl", placeholder: "60" },
      { key: "scriptCacheTtl", placeholder: "172800" },
    ],
  },
  {
    key: "frontend",
    fields: [
      { key: "concurrency", placeholder: "3" },
      { key: "concurrencyWaitTime", placeholder: "0" },
      { key: "apiCheckTimeout", placeholder: "3000" },
      { key: "apiRequestTimeout", placeholder: "50000" },
    ],
  },
];
const visibleFields = computed(() =>
  settingPanel.value === "logs"
    ? [{ key: "logs", fields: [{ key: "logsMaxCount", placeholder: "0" }] }]
    : fields
);
function resetDraft() {
  draft.value = Object.fromEntries(
    visibleFields.value.flatMap((group) =>
      group.fields.map((field) => [
        field.key,
        String(
          localFields.includes(field.key)
            ? localStorage.getItem(
                field.key === "apiCheckTimeout" ? "timeout" : field.key
              ) ?? ""
            : settingsStore[field.key] ?? ""
        ),
      ])
    )
  );
}
async function saveDraft() {
  saving.value = true;
  try {
    const payload = Object.fromEntries(
      Object.entries(draft.value).filter(([key]) => !localFields.includes(key))
    );
    if (!(await settingsStore.changeSettings(payload))) return;
    for (const key of localFields) {
      if (!(key in draft.value)) continue;
      const value = draft.value[key].trim();
      const storageKey = key === "apiCheckTimeout" ? "timeout" : key;
      if (value) localStorage.setItem(storageKey, value);
      else localStorage.removeItem(storageKey);
    }
    resetDraft();
  } catch (error) {
    showNotify({ type: "danger", title: t("myPage.notify.save.failed") });
  } finally {
    saving.value = false;
  }
}
function openStudioSetting(key: string) {
  router.push("/settings/" + key);
}
watch(
  [settingPanel, storeIsLoading],
  async ([key, loading], [previous]) => {
    if (loading) return;
    resetDraft();
    if (!narrow.value) return;
    await nextTick();
    if (key) settingHeading.value?.focus();
    else if (previous)
      settingList.value
        ?.querySelector<HTMLElement>('[data-group="' + previous + '"]')
        ?.focus();
  },
  { immediate: true }
);
const backupIsLoading = ref(false);
const restoreIsLoading = ref(false);
const downloadBackup = async () => {
  backupIsLoading.value = true;
  try {
    const res = await useSettingsApi().downloadBackup();
    downloadBlobResponse(res, "sub-store_data.json");
    showNotify({
      type: "success",
      title: t(`myPage.notify.download.succeed`),
    });
  } catch (e) {
    showNotify({
      type: "danger",
      title: t(`myPage.notify.download.failed`),
    });
    console.error(e);
  } finally {
    backupIsLoading.value = false;
  }
};
const fileChange = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  restoreIsLoading.value = true;
  try {
    const res = await useSettingsApi().restoreSettings({
      content: await file.text(),
    });
    if (res?.data?.status !== "success") throw new Error("restore failed");
    await initStores(false, true, true);
    showNotify({ type: "success", title: t("myPage.notify.restore.succeed") });
    await resetPwaCacheAndReload({ notify: showNotify, t });
  } catch (error) {
    showNotify({ type: "danger", title: t("myPage.notify.restore.failed") });
  } finally {
    restoreIsLoading.value = false;
    input.value = "";
  }
};
</script>
<style lang="scss" src="@/assets/styles/studio-settings.scss"></style>
