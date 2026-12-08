<template>
  <div ref="root" class="quota-fields">
    <div class="quota-field quota-plan">
      <span>{{ t("studio.quotaPlan") }}</span>
      <UiSelect
        :model-value="quota.plan"
        :label="t('studio.quotaPlan')"
        :options="{
          cycle: t('studio.quotaPlanCycle'),
          pack: t('studio.quotaPlanPack'),
          unlimited: t('studio.unlimited'),
        }"
        @update:model-value="quota.plan = $event"
      />
    </div>
    <p v-if="loading" class="quota-hint" role="status">
      {{ t("studio.quotaLoading") }}
    </p>
    <template v-for="field in inputs" :key="field.name">
      <div v-if="field.name === 'resetDay' || field.name === 'startDate'" class="quota-field quota-reset">
        <span>{{ t("studio.quotaReset") }}</span>
        <UiSelect
          :model-value="quota.reset"
          :label="t('studio.quotaReset')"
          :options="{
            monthly: t('studio.quotaResetMonthly'),
            days: t('studio.quotaResetDays'),
          }"
          @update:model-value="quota.reset = $event"
        />
      </div>
      <div v-if="field.name === 'expire'" class="quota-field quota-expiry">
        <span>{{ t("studio.quotaExpiry") }}</span>
        <UiSelect
          :model-value="quota.expiry"
          :label="t('studio.quotaExpiry')"
          :options="{
            date: t('studio.quotaExpiryDate'),
            forever: t('studio.longTerm'),
          }"
          @update:model-value="quota.expiry = $event"
        />
      </div>
      <div v-if="!field.hidden" class="quota-field" :class="'quota-'+field.name">
        <Label :for="'quota-' + field.name">{{ field.label }}</Label>
        <UiInput
          :id="'quota-' + field.name"
          :type="field.type"
          :min="field.min"
          :step="field.step"
          :inputmode="field.type === 'number' ? 'decimal' : undefined"
          :placeholder="field.placeholder"
          :model-value="quota[field.name]"
          :aria-invalid="errors[field.name] ? 'true' : undefined"
          :aria-describedby="'quota-' + field.name + '-note'"
          @update:model-value="update(field.name, $event)"
        />
        <p :id="'quota-' + field.name + '-note'" class="quota-note">
          <span v-if="errors[field.name]" class="quota-error">{{
            t(
              errors[field.name] === "required"
                ? "studio.quotaRequired"
                : "studio.quotaInvalid",
            )
          }}</span>
          <span v-else-if="field.help">{{ field.help }}</span>
        </p>
      </div>
    </template>
  </div>
</template>
<script setup lang="ts">
import { Label } from "reka-ui";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type {
  QuotaErrors,
  QuotaField,
  QuotaForm,
  ReturnedValues,
} from "@/utils/quota";

const props = defineProps<{
  quota: QuotaForm;
  returned: ReturnedValues;
  errors: QuotaErrors;
  loading?: boolean;
}>();
const { t } = useI18n();
const root = ref<HTMLElement>();
defineExpose({ focusError: () => root.value?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus() });

const returnedText = (value: unknown, unit = "") =>
  value === undefined ? "" : t("studio.quotaReturned", { value: value + unit });

// Hidden entries stay in the list so the select above them keeps its place.
const inputs = computed(() => {
  const { quota, returned } = props;
  const metered = quota.plan !== "unlimited";
  const cycle = quota.plan === "cycle";
  const number = (name: QuotaField, label: string, extra = {}) => ({
    name,
    label: t(label),
    type: "number",
    min: "0",
    step: "any",
    placeholder: "",
    help: "",
    hidden: false,
    ...extra,
  });
  return [
    ...(metered
      ? [
          number("total", "studio.quotaTotal", {
            placeholder: returnedText(returned.total, " GB"),
          }),
          number("used", "studio.quotaUsed", {
            placeholder: returnedText(returned.used, " GB"),
          }),
        ]
      : []),
    ...(cycle && quota.reset !== "days"
      ? [
          number("resetDay", "studio.quotaResetDay", {
            min: "1",
            step: "1",
            placeholder: returnedText(
              returned.resetDay,
              t("studio.quotaDaySuffix"),
            ),
          }),
        ]
      : []),
    ...(cycle && quota.reset === "days"
      ? [
          number("startDate", "studio.quotaStartDate", { type: "date" }),
          number("cycleDays", "studio.quotaCycleDays", {
            min: "1",
            step: "1",
          }),
        ]
      : []),
    number("expire", "studio.quotaExpire", {
      type: "date",
      help: returnedText(returned.expire),
      hidden: quota.expiry === "forever",
    }),
  ];
});

function update(name: QuotaField, value: string) {
  props.quota[name] = value;
  // Re-entering the same number is still a new reading.
  if (name === "used") props.quota.usedAt = undefined;
}
</script>
<style scoped lang="scss">
.quota-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.quota-plan, .quota-hint {grid-column: 1 / -1;}
.quota-plan :deep(.studio-select) {width: fit-content;}
.quota-fields :deep(.studio-select) {gap: var(--s1);}
.quota-reset, .quota-expiry {grid-column: 1;}
.quota-reset:has(~ .quota-startDate) {grid-column:1 / -1;}
.quota-field :deep(input), .quota-field :deep(button) {min-width:0; width:100%;}
.quota-field {
  display: grid;
  gap: 8px;
  min-width: 0;
  font-size: 14px;
  text-align: left;
}
.quota-field input[aria-invalid="true"] {
  border-color: var(--danger);
}
.quota-note,
.quota-hint {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
}
.quota-note:empty {
  display: none;
}
.quota-error {
  color: var(--danger);
}
</style>
