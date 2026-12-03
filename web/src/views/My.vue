<template>
  <section
    class="studio-settings-detail studio-settings-inline"
    aria-labelledby="settings-detail-title"
    :aria-busy="storeIsLoading"
  >
    <div class="studio-settings-heading">
      <UiIconButton
        v-if="about && narrow"
        :label="$t('navBar.backToSettings')"
        icon="arrow-left"
        @activate="router.push('/settings')"
      />
      <h2 id="settings-detail-title">
        {{ $t(about ? "studio.about" : "studio.appearance") }}
      </h2>
    </div>
    <AboutUs v-if="about" />
    <MoreSetting v-else-if="!storeIsLoading" />
    <router-link
      v-if="!about && narrow"
      class="studio-settings-text-link"
      to="/settings/about"
      >{{ $t("studio.about") }}</router-link
    >
  </section>
</template>
<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useMediaQuery } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { useGlobalStore } from "@/store/global";
import MoreSetting from "@/views/settings/moreSetting.vue";
import AboutUs from "@/views/settings/AboutUs.vue";
const route = useRoute();
const router = useRouter();
const about = computed(() => route.params.group === "about");
const narrow = useMediaQuery("(max-width:700px)");
const { isLoading: storeIsLoading } = storeToRefs(useGlobalStore());
</script>
<style lang="scss" src="@/assets/styles/studio-settings.scss"></style>
