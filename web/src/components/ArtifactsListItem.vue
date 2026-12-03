<template>
  <ListCard
    variant="artifact"
    :title="displayName"
    :title-disabled="props.disabled"
    :icon="cardIcon"
    :icon-fit="iconFit"
    :icon-gray="!isIconColor"
    placeholder-icon="globe"
    :placeholder-label="t('studio.preview')"
    @open="openUrl"
    @symbol="openUrl"
  >
    <template #actions>
      <CardActions :actions="cardActions" :disabled="props.disabled">
        <template #primary>
          <CheckboxRoot class="studio-sync-toggle" :model-value="Boolean(artifact.sync)" :disabled="props.disabled || isSwitcherLoading"
            :aria-label="t('syncPage.syncSwitcher')" v-tooltip="{ content: t('syncPage.syncSwitcher') }" @update:model-value="setSync($event === true)"><span class="studio-checkbox-visual"><CheckboxIndicator><font-awesome-icon icon="fa-solid fa-check" aria-hidden="true" /></CheckboxIndicator></span></CheckboxRoot>
        </template>
      </CardActions>
    </template>
  </ListCard>
</template>
<script lang="ts" setup>
import {
  watchEffect as studioEffect,
  onBeforeUnmount as studioUnmounted,
} from "vue";
import { CheckboxRoot, CheckboxIndicator } from "reka-ui";
import { useArtifactsApi } from "@/api/artifacts";
import { downloadBlobResponse } from "@/utils/download";
import { useStudioStore } from "@/store/studio";
import { useAppNotifyStore } from "@/store/appNotify";
import { useArtifactsStore } from "@/store/artifacts";
import { useSettingsStore } from "@/store/settings";
import { useSubsStore } from "@/store/subs";
import { resolveArtifactIcon } from "@/utils/artifactIcon";
import { resolveImageFit } from "@/utils/iconFit";
import { Dialog, Toast } from "@nutui/nutui";
import { storeToRefs } from "pinia";
import { computed, ref, toRaw } from "vue";
import { copyText } from "@/utils/clipboard";
import { useI18n } from "vue-i18n";
import { useHostAPI } from "@/hooks/useHostAPI";
import { openDeleteDialog } from "@/utils/deleteDialog";
import ListCard from "@/components/studio/ListCard.vue";
import CardActions from "@/components/studio/CardActions.vue";
import type { CardAction } from "@/components/studio/cardActions";

const { t } = useI18n();
const { currentUrl: host } = useHostAPI();

const props = defineProps<{
  name: string;
  disabled?: boolean;
}>();

const { showNotify } = useAppNotifyStore();
const subsStore = useSubsStore();
const artifactsStore = useArtifactsStore();
const settingsStore = useSettingsStore();
const { appearanceSetting } = storeToRefs(settingsStore);
const { artifacts } = storeToRefs(artifactsStore);
const artifact = computed(() => {
  return artifacts.value.find((item) => item.name === props.name);
});
const emit = defineEmits(["edit"]);
const artifactUrl = computed(() => {
  return artifact.value?.upload === false ? "" : artifact.value?.url || "";
});

const displayName = computed(() => {
  return (
    artifact.value.displayName ||
    artifact.value["display-name"] ||
    artifact.value.name
  );
});
const tag = computed(() => artifact.value?.tag || []);
const isSwitcherLoading = ref(false);

const sourceSub = computed(() => {
  const name = artifact.value.source;
  switch (artifact.value.type) {
    case "collection":
      return subsStore.getOneCollection(name);
    case "subscription":
      return subsStore.getOneSub(name);
    case "file":
      return subsStore.getOneFile(name);
  }
});
const isIconColor = computed(() => {
  return artifact.value.isIconColor !== false;
});
const iconFit = computed(() => {
  return resolveImageFit(
    artifact.value?.iconFit,
    appearanceSetting.value.iconFit,
  );
});

const icon = computed(() => {
  return resolveArtifactIcon({
    artifact: artifact.value,
    isDefaultIcon: appearanceSetting.value.isDefaultIcon,
    sourceIcon: sourceSub.value?.icon,
  });
});
const cardIcon = computed(() => {
  return artifact.value.icon || appearanceSetting.value.isDefaultIcon
    ? icon.value
    : "";
});

const sourceUrl = computed(() => {
  if (!artifact.value.type) {
    return "";
  }
  if (artifact.value.type === "file") {
    const path = `/api/file/${encodeURIComponent(artifact.value.source)}`;
    const url = `${host.value}${path}`;
    return url;
  }
  const query = new URLSearchParams();
  if (artifact.value.platform !== null) {
    query.set("target", artifact.value.platform);
  }
  if (artifact.value.includeUnsupportedProxy) {
    query.set("includeUnsupportedProxy", "true");
  }
  if (artifact.value.prettyYaml) {
    query.set("prettyYaml", "true");
  }
  const queryString = query.toString();
  return `${host.value}/download/${
    artifact.value.type === "subscription" ? "" : "collection/"
  }${encodeURIComponent(
    artifact.value.source,
  )}${queryString ? `?${queryString}` : ""}`;
});

const openUrl = () => {
  if (artifactUrl.value) {
    window.open(artifactUrl.value);
  }
};

const openPreviewSource = () => {
  if (!sourceUrl.value) return;
  Dialog({
    title: t("tabBar.sub"),
    content: sourceUrl.value,
    onCancel: () => {},
    onOk: () => {
      window.open(sourceUrl.value);
    },
    popClass: "auto-dialog",
    okText: t("editorPage.subConfig.basic.previewSwitch"),
    closeOnPopstate: true,
    lockScroll: false,
  });
};

const onClickCopyLink = async () => {
  try {
    await copyText(encodeURI(artifactUrl.value));
    showNotify({ title: t("syncPage.copyNotify.succeed"), type: "success" });
  } catch (error) {
    Toast.fail(
      t("syncPage.copyNotify.failed", { e: error?.message ?? String(error) }),
    );
  }
};

const onDeleteConfirm = async () => {
  const shouldShowToast = Boolean(artifactUrl.value);
  if (shouldShowToast) {
    Toast.loading("正在删除...", {
      cover: true,
      id: "delete-toast",
    });
  }

  await artifactsStore.deleteArtifact(artifact.value.name);

  if (shouldShowToast) {
    Toast.hide("delete-toast");
  }
};

const onClickSync = async () => {
  Toast.loading("同步中...", {
    cover: true,
    id: "sync-toast",
  });
  await artifactsStore.syncOneArtifact(artifact.value.name);
  await settingsStore.fetchSettings();
  Toast.hide("sync-toast");
};

const onClickEdit = () => {
  emit("edit", artifact.value);
};

const onClickDelete = () => {
  openDeleteDialog({
    title: t("syncPage.deleteArt.title"),
    content: t("syncPage.deleteArt.desc", {
      displayName: displayName.value,
    }),
    cancelText: t("syncPage.deleteArt.btn.cancel"),
    okText: t("syncPage.deleteArt.btn.confirm"),
    onOk: onDeleteConfirm,
  });
};

const setSync = async (enabled: boolean) => {
  if (isSwitcherLoading.value) return;
  isSwitcherLoading.value = true;
  try {
    await artifactsStore.editArtifact(artifact.value.name, { ...toRaw(artifact.value), sync: enabled });
  } finally {
    isSwitcherLoading.value = false;
  }
};

const studio = useStudioStore();
const studioKey = "artifact" + ":" + artifact.value.name;
studioEffect(() => {
  studio.resources[studioKey] = {
    tags: tag.value,
    name: String(displayName.value),
    controls: [
      {
        label: t("syncPage.syncSwitcher"),
        get: () => Boolean(artifact.value.sync),
        set: setSync,
        disabled: () => isSwitcherLoading.value,
      },
    ],
    actions: [
      { label: t("studio.preview"), icon: "eye", run: openUrl, danger: false },
      {
        label: t("studio.upload"),
        icon: "cloud-arrow-up",
        run: onClickSync,
        danger: false,
      },
      {
        label: t("studio.source"),
        icon: "link",
        run: openPreviewSource,
        danger: false,
      },
    ],
  };
});
studioUnmounted(() => delete studio.resources[studioKey]);
const downloadLoading = ref(false);
const onClickDownload = async () => {
  if (downloadLoading.value) return;
  downloadLoading.value = true;
  try {
    const response = await (useArtifactsApi() as any).downloadArtifact(artifact.value.name);
    downloadBlobResponse(response, artifact.value.name);
  } catch (error) {
    showNotify({ type: 'danger', title: t('studio.downloadArtifactFailed', { reason: error?.message ?? String(error) }) });
  } finally {
    downloadLoading.value = false;
  }
};
const cardActions = computed<CardAction[]>(() => [
  { key: 'download', label: t('studio.downloadArtifact'), icon: downloadLoading.value ? 'spinner' : 'download', run: onClickDownload, disabled: !artifactUrl.value || downloadLoading.value, loading: downloadLoading.value },
  { key: 'preview', label: t('studio.preview'), icon: 'eye', run: openUrl, disabled: !artifactUrl.value },
  { key: 'sync', label: t('studio.upload'), icon: 'cloud-arrow-up', primary: true, run: onClickSync },
  { key: 'copy', label: t('studio.copy'), icon: 'clone', run: onClickCopyLink, disabled: !artifactUrl.value },
  { key: 'edit', label: t('studio.edit'), icon: 'pen-nib', run: onClickEdit },
  { key: 'delete', label: t('studio.delete'), icon: 'trash-can', danger: true, run: onClickDelete },
]);
</script>
