<template>
  <section class="studio-settings-about">
    <p>{{ $t("aboutUsPage.projectInfo.fe") }} {{ version }}</p>
    <p class="studio-settings-note">
      {{ env.meta?.node?.env?.SUB_STORE_BACKEND_CUSTOM_NAME || env.backend }} ·
      {{ env.version }}
    </p>
    <a
      v-if="env.hasNewVersion"
      :href="backendReleases"
      target="_blank"
      rel="noopener noreferrer"
      >{{ $t("aboutUsPage.changelogs.title") }}</a
    >
    <div class="studio-settings-about-links">
      <a
        v-for="link in links"
        :key="link.url"
        :href="link.url"
        target="_blank"
        rel="noopener noreferrer"
        >{{ link.label }} ↗</a
      >
    </div>
  </section>
</template>
<script setup lang="ts">
import { computed } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import { useGlobalStore } from "@/store/global";
const { t } = useI18n();
const { env } = storeToRefs(useGlobalStore());
const version = import.meta.env.PACKAGE_VERSION;
const backendReleases = computed(() =>
  env.value.backend === "Node"
    ? "https://github.com/sub-store-org/Sub-Store/releases"
    : "https://github.com/sub-store-org/Sub-Store/tree/master/config",
);
const links = computed(() => [
  {
    label: t("aboutUsPage.projectInfo.fe"),
    url: "https://github.com/sub-store-org/Sub-Store-Front-End",
  },
  {
    label:
      t("aboutUsPage.projectInfo.fe") +
      " · " +
      t("aboutUsPage.changelogs.title"),
    url: "https://github.com/sub-store-org/Sub-Store-Front-End/releases",
  },
  {
    label: t("aboutUsPage.projectInfo.be"),
    url: "https://github.com/sub-store-org/Sub-Store",
  },
  {
    label:
      t("aboutUsPage.projectInfo.be") +
      " · " +
      t("aboutUsPage.changelogs.title"),
    url: backendReleases.value,
  },
  {
    label: t("aboutUsPage.projectInfo.team"),
    url: "https://github.com/sub-store-org",
  },
  {
    label: t("aboutUsPage.projectInfo.scriptTutorial"),
    url: "https://github.com/sub-store-org/Sub-Store/wiki",
  },
  { label: "Telegram", url: "https://telegram.me/cool_scripts" },
  {
    label: t("aboutUsPage.projectInfo.scriptTutorial") + " · Telegram",
    url: "https://telegram.me/zhetengsha/214",
  },
]);
</script>
