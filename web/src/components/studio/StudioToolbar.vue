<template>
  <section
    class="studio-toolbar"
    :class="{ 'studio-toolbar-narrow': isWideScreenNarrowModeActive }"
  >
    <div class="studio-search">
      <font-awesome-icon
        icon="fa-solid fa-magnifying-glass"
        aria-hidden="true"
      /><UiInput
        type="search"
        v-model="search.query"
        :placeholder="
          t('studio.search') +
          (locale === 'zh'
            ? t(
                {
                  '/subs': 'studio.groupSub',
                  '/files': 'studio.groupFile',
                  '/sync': 'studio.groupArtifact',
                }[activePath],
              )
            : '')
        "
        :aria-label="t('studio.search')"
        clearable
      />
      <UiButton
        v-if="activeFilter"
        class="studio-active-filter"
        v-tooltip="{ content: t('studio.clearFilter', { filter: activeFilter }) }"
        :aria-label="t('studio.clearFilter', { filter: activeFilter })"
        @click="clearFilters"
      >
        <span>{{ activeFilter }}</span>
        <font-awesome-icon icon="fa-solid fa-xmark" aria-hidden="true" />
      </UiButton>
      <UiButton
        v-if="collapsedGroups.length"
        class="studio-active-filter"
        v-tooltip="{ content: t('studio.expandAllGroups') }"
        :aria-label="t('studio.expandAllGroups')"
        @click="collapsedGroups.forEach(group => group.expand())"
      >
        <span>{{ t('studio.collapsedGroups', { count: collapsedGroups.length }) }}</span>
        <font-awesome-icon icon="fa-solid fa-layer-group" aria-hidden="true" />
      </UiButton>
    </div>
    <div class="studio-toolbar-actions">
      <UiIconButton
        v-if="activePath !== '/subs'"
        :label="t('studio.manage')"
        icon="sliders"
        @activate="studio.managementOpen = true"
      /><UiIconButton
        :label="t('studio.add')"
        icon="plus"
        @activate="add"
      /><UiIconButton
        v-if="showListViewToggle"
        :label="listViewModeToggleTitle"
        :icon="effectiveListViewMode === 'dual-column' ? 'table-list' : 'grip'"
        @activate="toggleListViewMode"
      />
    </div>
  </section>
  <nut-popup
    v-model:visible="studio.managementOpen"
    position="center"
    pop-class="studio-management studio-dialog"
    round
    closeable
    :lock-scroll="true"
    ><h2>{{ t("studio.manage") }}</h2>
    <p v-if="studio.description">{{ studio.description }}</p>
    <UiSelect
      v-if="studio.typeFilter"
      :label="studio.typeFilter.label"
      :model-value="studio.typeFilter.value.value"
      :options="studio.typeFilter.options.value"
      @update:model-value="studio.typeFilter.set($event)"
    />
    <nut-radiogroup
      v-if="studio.filters"
      :model-value="studio.filters.value.value"
      @update:model-value="studio.filters.set($event)"
      ><nut-radio
        v-for="option in studio.filters.options.value"
        :key="option.value"
        :label="option.value"
        >{{ option.label || option.text }}</nut-radio
      ></nut-radiogroup
    >
    <div class="studio-management-bulk">
      <UiIconButton
        v-for="action in studio.pageActions"
        :key="action.label"
        :label="action.label"
        :icon="action.icon"
        :disabled="action.disabled"
        @activate="action.run"
      />
    </div>
    <article
      v-for="(resource, key) in studio.resources"
      :key="key"
      class="studio-management-item"
    >
      <strong>{{ resource.name }}</strong>
      <div v-if="resource.tags?.length" class="studio-resource-tags">
        <nut-tag v-for="tag in resource.tags" :key="tag">{{ tag }}</nut-tag>
      </div>
      <div
        v-for="control in resource.controls"
        :key="control.label"
        class="studio-management-control"
      >
        <span>{{ control.label }}</span
        ><nut-switch
          :model-value="control.get()"
          :disabled="control.disabled()"
          :aria-label="control.label"
          @update:model-value="control.set($event)"
        />
      </div>
      <div class="studio-card-actions">
        <UiIconButton
          v-for="action in resource.actions"
          :key="action.label"
          :label="action.label"
          :icon="action.icon"
          :danger="action.danger"
          :disabled="action.disabled"
          @activate="action.run"
        />
      </div></article
  ></nut-popup>
</template>
<script setup lang="ts">
import { useWideScreenNarrowMode } from "@/hooks/useWideScreenNarrowMode";
import { computed, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { useListSearchStore } from "@/store/listSearch";
import { useMethodStore } from "@/store/methodStore";
import { useListViewMode } from "@/hooks/useListViewMode";
import { useStudioStore } from "@/store/studio";
const { isWideScreenNarrowModeActive } = useWideScreenNarrowMode();
const props = defineProps<{ pagePath?: string }>();
const route = useRoute();
const activePath = computed(() => props.pagePath || route.path);
const { t, locale } = useI18n();
const search = useListSearchStore();
const methods = useMethodStore();
const studio = useStudioStore();
const collapsedGroups = computed(() => studio.groups.filter(group => group.isCollapsed()));
const activeFilter = computed(() => {
  const filters = studio.filters;
  const type = studio.typeFilter;
  const typeLabel = type && type.value.value !== 'all'
    ? type.options.value[type.value.value] : '';
  if (!filters || filters.value.value === "all") return typeLabel;
  const option = filters.options.value.find(
    (option) => option.value === filters.value.value,
  );
  return [typeLabel, option?.label || option?.text].filter(Boolean).join(" · ");
});
const { showListViewToggle, effectiveListViewMode, toggleListViewMode } =
  useListViewMode();
const listViewModeToggleTitle = computed(() =>
  t(
    effectiveListViewMode.value === "dual-column"
      ? "navBar.listView.switchToSingle"
      : "navBar.listView.switchToDual",
  ),
);
watch(
  () => route.path,
  () => {
    search.syncRoute(route.path, true);
    studio.clear();
  },
  { immediate: true },
);
function clearFilters() {
  studio.filters?.set('all');
  studio.typeFilter?.set('all');
}
function add() {
  methods.invokeMethod(
    { "/subs": "addSub", "/files": "addFile", "/sync": "addSync" }[route.path],
    {},
  );
}
</script>
