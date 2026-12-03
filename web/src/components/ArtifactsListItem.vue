<template>
  <ListCard
    variant="artifact"
    :title="displayName"
    :type-label="artifact.platform"
    :footer-label="artifact.platform"
    :detail="cardDetailLine"
    :icon="cardIcon"
    :icon-fit="iconFit"
    :icon-gray="!isIconColor"
    placeholder-icon="globe"
    :placeholder-label="t('studio.preview')"
    @open="openUrl"
    @symbol="openUrl"
  >
    <template #actions>
      <UiIconButton
        :label="t('studio.upload')"
        icon="cloud-arrow-up"
        :disabled="props.disabled"
        @activate="onClickSync"
      /><UiIconButton
        :label="t('studio.copy')"
        icon="clone"
        :disabled="props.disabled"
        @activate="onClickCopyLink"
      /><UiIconButton
        :label="t('studio.edit')"
        icon="pen-nib"
        :disabled="props.disabled"
        @activate="onClickEdit"
      /><UiIconButton
        :label="t('studio.delete')"
        icon="trash-can"
        :disabled="props.disabled"
        danger
        @activate="onClickDelete"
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
import { useAppNotifyStore } from "@/store/appNotify";
import { useArtifactsStore } from "@/store/artifacts";
import { useSettingsStore } from "@/store/settings";
import { useSubsStore } from "@/store/subs";
import { butifyDate } from "@/utils/butifyDate";
import { resolveArtifactIcon } from "@/utils/artifactIcon";
import { resolveImageFit } from "@/utils/iconFit";
import { Dialog, Toast } from "@nutui/nutui";
import { storeToRefs } from "pinia";
import { computed, ref, toRaw, watch, watchEffect } from "vue";
import { copyText } from "@/utils/clipboard";
import { useI18n } from "vue-i18n";
import { useHostAPI } from "@/hooks/useHostAPI";
import { useBackend } from "@/hooks/useBackend";
import { openManagedDeleteDialog } from "@/utils/archive";
import ListCard from "@/components/studio/ListCard.vue";

const { t } = useI18n();
const { currentUrl: host } = useHostAPI();
const { env } = useBackend();
const isArchiveEnabled = computed(() => {
  return env.value?.feature?.archive;
});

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
const remark = computed(() => artifact.value?.remark || "");
const remarkText = computed(() => {
  if (remark.value) {
    return remark.value;
  }
  return "";
});

const isInit = ref(false);
const isSyncOpen = ref(false);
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

const transferText = (type: string) => {
  const transType = () => {
    switch (artifact.value.type) {
      case "subscription":
        return t("specificWord.singleSub");
      case "collection":
        return t("specificWord.collectionSub");
      case "file":
        return t("specificWord.file");
      default:
        return t("specificWord.unknownType");
    }
  };

  const transTime = () => {
    if (appearanceSetting.value.isSimpleMode) {
      return artifact.value.updated ? butifyDate(artifact.value.updated) : "";
    } else {
      return artifact.value.updated
        ? t(`syncPage.detail.secondLine`, {
            time: butifyDate(artifact.value.updated),
          })
        : t(`syncPage.detail.notSync`);
    }
  };

  switch (type) {
    case "type":
      return transType();
    case "time":
      return transTime();
  }
};

const detail = computed(() => {
  const name = sourceSub.value
    ? sourceSub.value?.displayName ||
      sourceSub.value?.["display-name"] ||
      sourceSub.value?.name
    : artifact.value.source
      ? `${artifact.value.source}(🚫)`
      : t("specificWord.unknownSource");
  const type = transferText("type") || "";
  if (appearanceSetting.value.isSimpleMode) {
    return {
      firstLine: "",
      secondLine: type + " " + name + " " + transferText("time"),
    };
  } else {
    return {
      firstLine: t(`syncPage.detail.firstLine`, {
        type,
        name,
      }),
      secondLine: transferText("time"),
    };
  }
});
const cardDetailLine = computed(() => {
  const showRemark = !appearanceSetting.value.isSimpleMode || appearanceSetting.value.isSimpleShowRemark;
  return [detail.value.firstLine, detail.value.secondLine, t(isSyncOpen.value ? "studio.syncEnabled" : "studio.syncDisabled"), showRemark ? remarkText.value : ""]
    .filter(Boolean).join(" · ");
});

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

const onDeleteConfirm = async (mode: DeleteMode = "permanent") => {
  const shouldShowToast = Boolean(artifactUrl.value);
  if (shouldShowToast) {
    Toast.loading("正在删除...", {
      cover: true,
      id: "delete-toast",
    });
  }

  await artifactsStore.deleteArtifact(artifact.value.name, mode);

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
  openManagedDeleteDialog({
    enabled: isArchiveEnabled.value,
    managedTitle: t("archivePage.liveDelete.title"),
    managedContent: [
      t("archivePage.liveDelete.desc", { displayName: displayName.value }),
      t("syncPage.deleteArt.archiveExtra"),
    ].join("\n\n"),
    managedCancelText: t("archivePage.liveDelete.btn.archive"),
    managedOkText: t("archivePage.liveDelete.btn.permanent"),
    legacyTitle: t("syncPage.deleteArt.title"),
    legacyContent: t("syncPage.deleteArt.desc", {
      displayName: displayName.value,
    }),
    legacyCancelText: t("syncPage.deleteArt.btn.cancel"),
    legacyOkText: t("syncPage.deleteArt.btn.confirm"),
    onArchive: () => onDeleteConfirm("archive"),
    onPermanent: () => onDeleteConfirm("permanent"),
  });
};

// 初始化开关状态
watchEffect(() => {
  if (!isInit.value && artifact.value.name) {
    isSyncOpen.value = artifact.value.sync;
    isInit.value = true;
  } else {
  }
});

// 切换开关修改数据
watch(isSyncOpen, async () => {
  if (!isInit.value) return;
  isSwitcherLoading.value = true;
  const data = toRaw(artifact.value);
  data.sync = !artifact.value.sync;
  await artifactsStore.editArtifact(artifact.value.name, data);
  isSwitcherLoading.value = false;
});

const studio = useStudioStore();
const studioKey = "artifact" + ":" + artifact.value.name;
studioEffect(() => {
  studio.resources[studioKey] = {
    tags: tag.value,
    name: String(displayName.value),
    controls: [
      {
        label: t("syncPage.syncSwitcher"),
        get: () => isSyncOpen.value,
        set: (value) => (isSyncOpen.value = value),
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
</script>
