<template>
  <section class="studio-settings-about">
    <p class="studio-about-name">Sub-Store</p>
    <p>{{ $t("aboutUsPage.description") }}</p>
    <ul class="studio-about-features">
      <li>{{ $t("aboutUsPage.subscriptions") }}</li>
      <li>{{ $t("aboutUsPage.files") }}</li>
    </ul>
    <dl class="studio-about-versions">
      <div>
        <dt>{{ $t("aboutUsPage.frontendVersion") }}</dt>
        <dd>{{ version }}</dd>
      </div>
      <div>
        <dt>{{ $t("aboutUsPage.backendVersion") }}</dt>
        <dd>{{ env.version || $t("aboutUsPage.unavailable") }}</dd>
      </div>
    </dl>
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
    <p class="studio-settings-note">{{ $t("aboutUsPage.credits") }}</p>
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
const links = computed(() => [
  {
    label: t("aboutUsPage.source"),
    url: "https://github.com/panghuli-studio/Sub-Store",
  },
  {
    label: t("aboutUsPage.releases"),
    url: "https://github.com/panghuli-studio/Sub-Store/releases",
  },
  {
    label: t("aboutUsPage.upstreamBackend"),
    url: "https://github.com/sub-store-org/Sub-Store",
  },
  {
    label: t("aboutUsPage.upstreamFrontend"),
    url: "https://github.com/sub-store-org/Sub-Store-Front-End",
  },
]);
</script>
