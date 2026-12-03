<template>
  <aside
    class="studio-sidebar"
    :class="{ 'studio-sidebar-hidden': isWideScreenNarrowModeActive }"
  >
    <router-link class="studio-brand" to="/subs"
      ><span class="studio-brand-mark">S</span
      ><span>Sub-Store</span></router-link
    >
    <nav aria-label="Sub-Store">
      <template v-for="item in navigation" :key="item.path">
        <router-link
          :to="item.path"
          class="studio-nav-link"
          :class="{ active: isActive(item.path) }"
          :aria-current="
            isActive(item.path) && item.path !== '/settings'
              ? 'page'
              : undefined
          "
          :aria-label="t(item.label)"
        >
          <font-awesome-icon
            :icon="'fa-solid fa-' + item.icon"
            aria-hidden="true"
          /><span>{{ t(item.label) }}</span>
        </router-link>
        <div
          v-if="item.path === '/settings' && route.meta.inlineSettings"
          class="studio-settings-subnav"
        >
          <template v-for="group in settingsGroups" :key="group.key">
            <UiButton
              v-if="group.key === 'logs'"
              class="studio-nav-link"
              :aria-label="t('studio.' + group.label)"
              v-tooltip="{ content: t('studio.' + group.label) }"
              @click="logs.open()"
            >
              <span class="studio-settings-nav-icon"
                ><font-awesome-icon
                  :icon="'fa-solid fa-' + group.icon"
                  aria-hidden="true" /></span
              ><span>{{ t("studio." + group.label) }}</span>
            </UiButton>
            <router-link
              v-else
              :to="'/settings/' + group.key"
              class="studio-nav-link"
              :class="{ active: activeGroup === group.key }"
              :aria-current="activeGroup === group.key ? 'page' : undefined"
              :aria-label="t('studio.' + group.label)"
              v-tooltip="{ content: t('studio.' + group.label) }"
            >
              <span class="studio-settings-nav-icon"
                ><font-awesome-icon
                  :icon="'fa-solid fa-' + group.icon"
                  aria-hidden="true" /></span
              ><span>{{ t("studio." + group.label) }}</span>
            </router-link>
          </template>
        </div>
      </template>
    </nav>
    <small class="studio-version"
      >{{ t("studio.version") }} {{ version }}</small
    >
  </aside>
  <nav
    class="studio-mobile-nav"
    :class="{ 'studio-mobile-wide': isWideScreenNarrowModeActive }"
    aria-label="Sub-Store"
  >
    <router-link
      v-for="item in navigation"
      :key="item.path"
      :to="item.path"
      :class="{ active: isActive(item.path) }"
      ><font-awesome-icon
        :icon="'fa-solid fa-' + item.icon"
        aria-hidden="true"
      /><span>{{ t(item.label) }}</span></router-link
    >
  </nav>
</template>
<script setup lang="ts">
import {
  settingsGroups,
  normalizeSettingsGroup,
} from "@/utils/settingsNavigation";
import { useLogsOverlayStore } from "@/store/logsOverlay";
import { version } from "../../../package.json";
import { useWideScreenNarrowMode } from "@/hooks/useWideScreenNarrowMode";
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { useSettingsStore } from "@/store/settings";
const { isWideScreenNarrowModeActive } = useWideScreenNarrowMode();
const route = useRoute();
const { t } = useI18n();
const settings = useSettingsStore();
const logs = useLogsOverlayStore();
const activeGroup = computed(
  () =>
    normalizeSettingsGroup(route.params.group || route.query.tab) || "github",
);
const isActive = (path: string) =>
  path === "/settings" ? !!route.meta.inlineSettings : route.path === path;
const navigation = computed(() =>
  [
    { path: "/subs", label: "tabBar.sub", icon: "link" },
    {
      path: "/files",
      label: "tabBar.file",
      icon: "layer-group",
      hidden: settings.appearanceSetting.istabBar2,
    },
    {
      path: "/sync",
      label: "tabBar.sync",
      icon: "arrows-rotate",
      hidden: settings.appearanceSetting.istabBar,
    },
    { path: "/settings", label: "studio.settings", icon: "gear" },
  ].filter((item) => !item.hidden),
);
</script>
