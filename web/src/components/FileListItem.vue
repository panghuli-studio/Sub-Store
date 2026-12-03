<template>
  <ListCard
    variant="file"
    :title="displayName"
    :type-label="categoryLabel"
    :footer-label="categoryLabel"
    :icon="cardIcon"
    :icon-fit="iconFit"
    :icon-gray="!isIconColor"
    :symbol-tone="getFileCategory(props.file) === 'nodes' ? 'blue' : undefined"
    placeholder-icon="file-lines"
    :placeholder-label="t('studio.preview')"
    compact-actions
    @open="previewFile"
    @symbol="previewFile"
  >
    <template #detail>
      <p
        v-if="
          !appearanceSetting.isSimpleMode ||
          appearanceSetting.isSimpleShowRemark
        "
        class="studio-card-detail"
      >
        {{ remarkText }}
      </p>
    </template>
    <template #actions>
      <UiIconButton
        :label="t('studio.copy')"
        icon="clone"
        :disabled="props.disabled"
        @activate="onClickCopyLink"
      /><UiIconButton
        :label="t('studio.edit')"
        icon="pen-nib"
        :disabled="props.disabled"
        @activate="onClickEdit"
      />
    </template>
    <template #extra>
      <UiIconButton
        :label="t('studio.preview')"
        icon="eye"
        :disabled="props.disabled"
        @activate="previewFile"
      /><UiIconButton
        :label="t('studio.duplicate')"
        icon="paste"
        :disabled="props.disabled"
        @activate="onClickCopyConfig"
      /><UiIconButton
        :label="t('studio.export')"
        icon="file-export"
        :disabled="props.disabled"
        @activate="onClickExportFile(name)"
      /><UiIconButton
        :label="t('studio.delete')"
        icon="trash-can"
        :disabled="props.disabled"
        danger
        @activate="onClickDelete"
      />
    </template>
  </ListCard>

  <FilePreview
    v-if="filePreviewIsVisible"
    :name="name"
    :previewData="previewData"
    :show-refresh="true"
    @closePreview="closePreview"
    @refresh="refreshPreview"
  />
</template>
<script lang="ts" setup>
import { getFileCategory } from "@/utils/fileCategory";
import {
  watchEffect as studioEffect,
  onBeforeUnmount as studioUnmounted,
} from "vue";
import { useStudioStore } from "@/store/studio";
import { useSubsApi } from "@/api/subs";
import { useFilesApi } from "@/api/files";
import logoIcon from "@/assets/icons/logo.png";
import { usePopupRoute } from "@/hooks/usePopupRoute";
import { useAppNotifyStore } from "@/store/appNotify";
import { useGlobalStore } from "@/store/global";
import { useSettingsStore } from "@/store/settings";
import { useSubsStore } from "@/store/subs";
import { resolveImageFit } from "@/utils/iconFit";
import { openManagedDeleteDialog } from "@/utils/archive";
import FilePreview from "@/views/FilePreview.vue";
import ListCard from "@/components/studio/ListCard.vue";
import { Toast } from "@nutui/nutui";
import { storeToRefs } from "pinia";
import { computed, ref, toRaw } from "vue";
import { copyText } from "@/utils/clipboard";
import { useI18n } from "vue-i18n";
import { useRouter, useRoute } from "vue-router";
import { useHostAPI } from "@/hooks/useHostAPI";
import { useBackend } from "@/hooks/useBackend";
import clashmetaIcon from "@/assets/icons/clashmeta_color.png";
import { isMihomoConfigFileType } from "@/utils/fileType";
import { formatPreviewError } from "@/utils/previewError";
import { downloadBlobResponse } from "@/utils/download";

const { t } = useI18n();
const { env } = useBackend();
const isArchiveEnabled = computed(() => {
  return env.value?.feature?.archive;
});

const props = defineProps<{
  type: "sub" | "collection" | "file";
  file?: any;
  sub?: Sub;
  collection?: Collection;
  disabled?: boolean;
}>();
let scrollTop = 0;
const filePreviewIsVisible = ref(false);
usePopupRoute(filePreviewIsVisible);
const previewData = ref();
const router = useRouter();
const route = useRoute();
const globalStore = useGlobalStore();
const settingsStore = useSettingsStore();
const subsStore = useSubsStore();
const subsApi = useSubsApi();
const filesApi = useFilesApi();
const { appearanceSetting } = storeToRefs(settingsStore);

const displayName =
  props[props.type].displayName ||
  props[props.type]["display-name"] ||
  props[props.type].name;

const name = props[props.type].name;
const tag = props[props.type].tag;
const remark = props[props.type].remark;
const remarkText = computed(() => {
  if (remark) {
    return remark;
  } else {
    return "";
  }
});
const cardIcon = computed(() => {
  if (props.file.icon) return props.file.icon;
  if (!appearanceSetting.value.isDefaultIcon) return "";
  return isMihomoConfigFileType(props.file.type) ? clashmetaIcon : logoIcon;
});
const isIconColor = computed(() => {
  return props.file.isIconColor !== false;
});
const iconFit = computed(() => {
  return resolveImageFit(props.file.iconFit, appearanceSetting.value.iconFit);
});

const closePreview = () => {
  document.querySelector("html").style["overflow-y"] = "";
  document.querySelector("html").style.height = "";
  document.body.style.height = "";
  document.body.style["overflow-y"] = "";
  (document.querySelector("#app") as HTMLElement).style["overflow-y"] = "";
  (document.querySelector("#app") as HTMLElement).style.height = "";

  filePreviewIsVisible.value = false;

  window.scrollTo({
    top: scrollTop,
    behavior: "instant" as any,
  });

  router.back();
};

const doPreview = async (fileData: any) => {
  Toast.loading("生成中...", { id: "compare", cover: true, duration: 1500 });
  try {
    const res = await subsApi.compareSub("file", fileData);
    if (res?.data?.status === "success") {
      previewData.value = res.data.data;
    } else {
      previewData.value = { processed: formatPreviewError(res) };
    }
  } catch (e) {
    console.error(e);
    previewData.value = { processed: formatPreviewError(e) };
  }
  Toast.hide("compare");
};

const openPreviewPanel = () => {
  scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
  globalStore.setSavedPositions(route.path, { left: 0, top: scrollTop });

  document.querySelector("html").style["overflow-y"] = "hidden";
  document.querySelector("html").style.height = "100%";
  document.body.style.height = "100%";
  document.body.style["overflow-y"] = "hidden";
  (document.querySelector("#app") as HTMLElement).style["overflow-y"] =
    "hidden";
  (document.querySelector("#app") as HTMLElement).style.height = "100%";

  filePreviewIsVisible.value = true;
};

const previewFile = async () => {
  await doPreview(props.file);
  openPreviewPanel();
};

const refreshPreview = async () => {
  try {
    const fileRes = await filesApi.getWholeFile(name);
    const latestFile =
      (fileRes?.data?.status === "success" ? fileRes.data.data : null) ??
      props.file;
    await doPreview(latestFile);
    // 同步更新 store，使进入编辑器时数据一致
    subsStore.setOneData("files", name, latestFile);
  } catch (e) {
    console.error(e);
    previewData.value = { processed: formatPreviewError(e) };
    Toast.hide("compare");
  }
};

const onDeleteConfirm = async (mode: DeleteMode = "permanent") => {
  await subsStore.deleteFile(name, mode);
  // Notify.danger(t('subPage.deleteSub.succeedNotify'), { duration: 1500 });
};

const onClickCopyConfig = async () => {
  const data = JSON.parse(JSON.stringify(toRaw(props.file)));
  data.name += `-copy${~~(Math.random() * 10000)}`;

  Toast.loading(t("subPage.copyConfigNotify.loading"), { id: "copyConfig" });
  await filesApi.createFile(data);
  await subsStore.fetchSubsData();
  Toast.hide("copyConfig");
  showNotify({ title: t("subPage.copyConfigNotify.succeed") });
};

const onClickEdit = () => {
  router.push(`/edit/${props.type}s/${encodeURIComponent(name)}`);
};

const onClickDelete = () => {
  openManagedDeleteDialog({
    enabled: isArchiveEnabled.value,
    managedTitle: t("archivePage.liveDelete.title"),
    managedContent: t("archivePage.liveDelete.desc", { displayName }),
    managedCancelText: t("archivePage.liveDelete.btn.archive"),
    managedOkText: t("archivePage.liveDelete.btn.permanent"),
    legacyTitle: t("subPage.deleteSub.title"),
    legacyContent: t("subPage.deleteSub.desc", { displayName }),
    legacyCancelText: t("subPage.deleteSub.btn.cancel"),
    legacyOkText: t("subPage.deleteSub.btn.confirm"),
    onArchive: () => onDeleteConfirm("archive"),
    onPermanent: () => onDeleteConfirm("permanent"),
  });
};

const { showNotify } = useAppNotifyStore();
const { currentUrl: host } = useHostAPI();
const onClickExportFile = async (name: string) => {
  Toast.loading(t("subPage.exportConfigNotify.loading"), {
    id: "exportConfig",
  });
  try {
    downloadBlobResponse(
      await filesApi.exportFile(name),
      `sub-store_file_${name}.json`,
    );
    showNotify({ title: t("subPage.exportConfigNotify.succeed") });
  } catch (e) {
    console.error(e);
    showNotify({
      type: "danger",
      title: t("subPage.exportConfigNotify.failed", {
        e: e instanceof Error ? e.message : e,
      }),
    });
  } finally {
    Toast.hide("exportConfig");
  }
};

const onClickCopyLink = async () => {
  const path = `/api/file/${encodeURIComponent(name)}`;
  const url = `${host.value}${path}`;

  try {
    await copyText(url);
    showNotify({ title: t("filePage.copyNotify.succeed", { path }) });
  } catch (error) {
    Toast.fail(
      t("filePage.copyNotify.failed", { e: error?.message ?? String(error) }),
    );
  }
};

const categoryLabel = computed(() =>
  t("studio." + getFileCategory(props.file)),
);
const studio = useStudioStore();
const studioKey = "file" + ":" + name;
studioEffect(() => {
  studio.resources[studioKey] = {
    tags: tag || [],
    name: String(displayName),
    actions: [
      {
        label: t("studio.preview"),
        icon: "eye",
        run: previewFile,
        danger: false,
      },
      {
        label: t("studio.duplicate"),
        icon: "paste",
        run: onClickCopyConfig,
        danger: false,
      },
      {
        label: t("studio.export"),
        icon: "file-export",
        run: () => onClickExportFile(name),
        danger: false,
      },
      {
        label: t("studio.delete"),
        icon: "trash-can",
        run: onClickDelete,
        danger: true,
      },
    ],
  };
});
studioUnmounted(() => delete studio.resources[studioKey]);
</script>
