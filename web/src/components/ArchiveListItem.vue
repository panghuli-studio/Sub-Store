<template>
  <ListCard
    variant="archive"
    :title="displayName"
    :type-label="t('specificWord.' + getArchiveTypeLabelKey(itemType))"
    :footer-label="t('tabBar.archive')"
    :detail="cardDetailLine"
    :icon="cardIcon"
    :icon-fit="itemIconFit"
    :icon-gray="!isIconColor"
    placeholder-icon="box-archive"
    :placeholder-label="t('studio.restore')"
    @open="emit('restore', props.data)"
    @symbol="emit('restore', props.data)"
  >
    <template #actions>
      <UiIconButton
        :label="t('studio.restore')"
        icon="reply"
        :disabled="props.disabled"
        @activate="emit('restore', props.data)"
      /><UiIconButton
        :label="t('studio.delete')"
        icon="trash-can"
        :disabled="props.disabled"
        danger
        @activate="emit('delete', props.data)"
      />
    </template>
  </ListCard>
</template>
<script lang="ts" setup>
import {
  watchEffect as studioEffect,
  onBeforeUnmount as studioUnmounted,
} from "vue";
import { useStudioStore } from "@/store/studio";
import { computed } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";

import logoIcon from "@/assets/icons/logo.png";
import logoRedIcon from "@/assets/icons/logo-red.png";
import { useSettingsStore } from "@/store/settings";
import { useSubsStore } from "@/store/subs";
import { resolveArtifactIcon } from "@/utils/artifactIcon";
import { resolveImageFit } from "@/utils/iconFit";
import ListCard from "@/components/studio/ListCard.vue";
import { isShareType, resolveShareDisplayIconState } from "@/utils/share";
import {
  formatArchiveTime,
  getArchiveEntryDisplayName,
  getArchiveTypeLabelKey,
} from "@/utils/archive";

const props = defineProps<{
  data: ArchiveEntry;
  disabled?: boolean;
}>();

const emit = defineEmits(["restore", "delete"]);

const { t } = useI18n();
const settingsStore = useSettingsStore();
const subsStore = useSubsStore();
const { appearanceSetting } = storeToRefs(settingsStore);

const displayName = computed(() => getArchiveEntryDisplayName(props.data));
const remark = computed(() => props.data?.remark || "");
const tags = computed(() => props.data?.tag || []);
const itemType = computed(() => props.data?.itemType);
const shareType = computed(() => props.data?.shareType);
const archivedAt = computed(() => formatArchiveTime(props.data?.archivedAt));
const icon = computed(() => {
  return appearanceSetting.value.isDefaultIcon ? logoIcon : logoRedIcon;
});
const shareSnapshot = computed(() => {
  return itemType.value === "share" ? props.data?.snapshot : null;
});
const shareSourceType = computed(() => {
  const snapshotType = shareSnapshot.value?.type;
  if (isShareType(snapshotType)) {
    return snapshotType;
  }
  return isShareType(shareType.value) ? shareType.value : null;
});
const shareSourceName = computed(() => {
  return typeof shareSnapshot.value?.name === "string"
    ? shareSnapshot.value.name
    : "";
});
const shareSourceItem = computed(() => {
  if (!shareSourceType.value || !shareSourceName.value) {
    return null;
  }

  switch (shareSourceType.value) {
    case "sub":
      return subsStore.getOneSub(shareSourceName.value) || null;
    case "col":
      return subsStore.getOneCollection(shareSourceName.value) || null;
    case "file":
      return subsStore.getOneFile(shareSourceName.value) || null;
    default:
      return null;
  }
});
const shareIconState = computed(() => {
  return resolveShareDisplayIconState({
    share: shareSnapshot.value,
    source: shareSourceItem.value,
    fallbackIcon: icon.value,
  });
});
const artifactSnapshot = computed(() => {
  return itemType.value === "artifact" ? props.data?.snapshot : null;
});
const artifactSourceItem = computed(() => {
  if (itemType.value !== "artifact" || !artifactSnapshot.value?.source) {
    return null;
  }

  switch (artifactSnapshot.value.type) {
    case "collection":
      return subsStore.getOneCollection(artifactSnapshot.value.source);
    case "subscription":
      return subsStore.getOneSub(artifactSnapshot.value.source);
    case "file":
      return subsStore.getOneFile(artifactSnapshot.value.source);
    default:
      return null;
  }
});
const artifactSourceIcon = computed(() => {
  if (
    itemType.value !== "artifact" ||
    artifactSnapshot.value?.type !== "file" ||
    !artifactSnapshot.value?.source
  ) {
    return null;
  }

  return subsStore.getOneFile(artifactSnapshot.value.source)?.icon || null;
});
const artifactSourceType = computed(() => {
  switch (artifactSnapshot.value?.type) {
    case "subscription":
      return t("specificWord.singleSub");
    case "collection":
      return t("specificWord.collectionSub");
    case "file":
      return t("specificWord.file");
    default:
      return t("specificWord.unknownType");
  }
});
const artifactSourceName = computed(() => {
  const sourceItem = artifactSourceItem.value;

  if (sourceItem) {
    return (
      sourceItem.displayName || sourceItem["display-name"] || sourceItem.name
    );
  }

  return artifactSnapshot.value?.source
    ? `${artifactSnapshot.value.source}(🚫)`
    : t("specificWord.unknownSource");
});

const itemIcon = computed(() => {
  switch (itemType.value) {
    case "sub":
      return props.data?.snapshot?.icon || icon.value;
    case "col":
      return props.data?.snapshot?.icon || icon.value;
    case "file":
      return props.data?.snapshot?.icon || icon.value;
    case "artifact":
      return resolveArtifactIcon({
        artifact: artifactSnapshot.value,
        isDefaultIcon: appearanceSetting.value.isDefaultIcon,
        sourceIcon: artifactSourceIcon.value,
      });
    case "share":
      return shareIconState.value.icon;
    default:
      return icon.value;
  }
});
const cardIcon = computed(() => {
  return props.data.snapshot?.icon ||
    artifactSourceIcon.value ||
    appearanceSetting.value.isDefaultIcon
    ? itemIcon.value
    : "";
});

const isIconColor = computed(() => {
  if (itemType.value === "share") {
    return shareIconState.value.isIconColor;
  }

  return props.data?.snapshot?.isIconColor !== false;
});
const itemIconFit = computed(() => {
  if (itemType.value === "share") {
    return resolveImageFit(
      shareIconState.value.iconFit,
      appearanceSetting.value.iconFit,
    );
  }

  return resolveImageFit(
    props.data?.snapshot?.iconFit,
    appearanceSetting.value.iconFit,
  );
});

const detailParts = computed(() => {
  if (itemType.value === "artifact") {
    return appearanceSetting.value.isSimpleMode
      ? [artifactSourceType.value, artifactSourceName.value]
      : [
          t("syncPage.detail.firstLine", {
            type: artifactSourceType.value,
            name: artifactSourceName.value,
          }),
        ];
  }

  if (
    itemType.value === "sub" ||
    itemType.value === "col" ||
    itemType.value === "file"
  ) {
    return [];
  }

  const parts = [t(`specificWord.${getArchiveTypeLabelKey(itemType.value)}`)];

  if (itemType.value === "share" && shareType.value) {
    parts.push(t(`specificWord.${getArchiveTypeLabelKey(shareType.value)}`));
  }

  return parts;
});

const archiveTimeLine = computed(() => {
  return archivedAt.value
    ? t("archivePage.entry.archivedAt", {
        time: archivedAt.value,
      })
    : "";
});

const cardDetailLine = computed(() => {
  const showRemark = !appearanceSetting.value.isSimpleMode || appearanceSetting.value.isSimpleShowRemark;
  return [...detailParts.value, archiveTimeLine.value, showRemark ? remark.value : ""].filter(Boolean).join(" · ");
});

const studio = useStudioStore();
const studioKey = "archive" + ":" + props.data.id;
studioEffect(() => {
  studio.resources[studioKey] = {
    tags: tags.value,
    data: props.data,
    name: String(displayName.value),
    actions: [
      {
        label: t("studio.restore"),
        icon: "reply",
        disabled: props.disabled,
        run: () => emit("restore", props.data),
        danger: false,
      },
    ],
  };
});
studioUnmounted(() => delete studio.resources[studioKey]);
</script>
