<template>
  <article
    class="studio-card"
    :class="[
      'studio-card-' + variant,
      {
        'studio-simple': appearanceSetting.isSimpleMode,
        'studio-actions-compact':
          compactActions &&
          appearanceSetting.actionButtonsDisplayMode === 'compact',
      },
    ]"
    @click="onCardClick"
  >
    <slot name="background" />
    <div class="studio-card-main">
      <div
        v-if="appearanceSetting.isShowIcon"
        class="studio-symbol"
        :style="{
          '--studio-icon-fit': iconFit,
          filter: iconGray ? 'grayscale(1)' : undefined,
        }"
        :class="symbolTone && 'studio-symbol-' + symbolTone"
      >
        <nut-avatar v-if="icon" :url="rewriteGithubUrl(icon)" :size="44" /><UiIconButton
          v-else
          :label="placeholderLabel"
          :icon="placeholderIcon"
          @activate="emit('symbol')"
        />
      </div>
      <div class="studio-card-content">
        <h2>
          <UiButton
            class="studio-card-title"
            :disabled="titleDisabled"
            @click.stop="emit('open')"
            >{{ title }}</UiButton
          >
        </h2>
        <p class="studio-card-type">{{ typeLabel }}</p>
        <slot name="status" />
        <slot name="detail">
          <p v-if="detail" class="studio-card-detail" :title="detail">
            {{ detail }}
          </p>
        </slot>
      </div>
    </div>
    <div class="studio-card-footer">
      <span>{{ footerLabel }}</span>
      <div class="studio-card-actions"><slot name="actions" /></div>
    </div>
    <div v-if="$slots.extra" class="studio-card-extra"><slot name="extra" /></div>
  </article>
</template>
<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed } from "vue";

import { useSettingsStore } from "@/store/settings";
import { createGithubProxyUrlRewriter } from "@/utils/githubProxy";

const props = defineProps<{
  variant: "sub" | "file" | "artifact" | "archive";
  title: string;
  typeLabel: string;
  footerLabel: string;
  detail?: string;
  // Empty shows the placeholder button instead of an avatar.
  icon?: string | null;
  iconFit?: string;
  iconGray?: boolean;
  symbolTone?: "group" | "blue";
  placeholderIcon: string;
  placeholderLabel: string;
  titleDisabled?: boolean;
  // Clicking anywhere outside buttons, links and the action row emits `open`.
  openOnCardClick?: boolean;
  compactActions?: boolean;
}>();
const emit = defineEmits(["open", "symbol"]);

const { appearanceSetting, githubProxy, githubProxyRegex } = storeToRefs(
  useSettingsStore(),
);
const githubUrlRewriter = computed(() =>
  createGithubProxyUrlRewriter(githubProxy.value, githubProxyRegex.value),
);
const rewriteGithubUrl = (url: string) => githubUrlRewriter.value(url);

const onCardClick = (event: MouseEvent) => {
  if (!props.openOnCardClick || props.titleDisabled) return;
  const target = event.target as HTMLElement;
  if (
    target.closest("button, a, .studio-card-actions") ||
    window.getSelection()?.toString()
  )
    return;
  emit("open");
};
</script>
