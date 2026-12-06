<template>
  <div class="studio-card-actions" @click.stop>
    <slot name="primary" />
    <UiIconButton
      v-for="action in visibleActions"
      :key="action.key"
      :label="action.label"
      :icon="action.icon"
      :disabled="disabled || action.disabled"
      :danger="action.danger"
      :class="{ 'studio-action-busy': action.loading }"
      @activate="action.run"
    />
    <DropdownMenuRoot v-if="narrow && secondaryActions.length" :modal="false">
      <DropdownMenuTrigger as-child>
        <UiButton class="studio-icon-button" :aria-label="t('studio.moreActions')" :disabled="disabled" v-tooltip="{ content: t('studio.moreActions') }"><font-awesome-icon icon="fa-solid fa-ellipsis-vertical" aria-hidden="true" /></UiButton>
      </DropdownMenuTrigger>
      <DropdownMenuPortal>
        <DropdownMenuContent class="studio-card-menu" align="end" :side-offset="4">
          <DropdownMenuItem
            v-for="action in secondaryActions"
            :key="action.key"
            class="studio-card-menu-item"
            :class="{ danger: action.danger, 'studio-action-busy': action.loading }"
            :disabled="disabled || action.disabled"
            @select="action.run"
          ><font-awesome-icon :icon="'fa-solid fa-' + action.icon" aria-hidden="true" /><span>{{ action.label }}</span></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenuPortal>
    </DropdownMenuRoot>
    <UiIconButton
      v-if="toggle"
      class="studio-card-toggle"
      :label="t(toggle.expanded ? 'studio.nodeCollapse' : 'studio.nodeExpand')"
      icon="chevron-down"
      :expanded="toggle.expanded"
      :controls="toggle.controls"
      @activate="emit('toggle')"
    />
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import { useMediaQuery } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal, DropdownMenuContent, DropdownMenuItem } from 'reka-ui';
import UiIconButton from './UiIconButton.vue';
import UiButton from './UiButton.vue';
import type { CardAction } from './cardActions';
const props = defineProps<{ actions: CardAction[]; disabled?: boolean; toggle?: { expanded: boolean; controls: string } }>();
const emit = defineEmits(['toggle']);
const { t } = useI18n();
const narrow = useMediaQuery('(max-width: 700px)');
const visibleActions = computed(() => props.actions.filter(action => !narrow.value || action.primary));
const secondaryActions = computed(() => props.actions.filter(action => !action.primary));
</script>
