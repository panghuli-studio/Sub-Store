<template>
  <ListCard
    variant="file"
    :title="displayName"
    :title-disabled="props.disabled"
    :icon="cardIcon"
    :icon-fit="iconFit"
    :icon-gray="!isIconColor"
    :symbol-tone="getFileCategory(props.file) === 'nodes' ? 'blue' : getFileCategory(props.file) === 'config' ? 'group' : undefined"
    :placeholder-icon="getFileCategory(props.file) === 'nodes' ? 'share-nodes' : getFileCategory(props.file) === 'config' ? 'code' : 'file-lines'"
    :placeholder-label="categoryLabel"
    :open="nodesOpen"
    @open="previewFile"
    @symbol="previewFile"
  >
    <template #actions>
      <CardActions :actions="cardActions" :disabled="props.disabled" :toggle="hasNodes ? { expanded: nodesOpen, controls: nodesId } : undefined" @toggle="nodesOpen = !nodesOpen" />
    </template>
    <template #panel>
      <NodePanel v-if="hasNodes && (nodesOpen || nodesRequested)" v-show="nodesOpen" ref="nodePanel" @test-disabled="nodeTestDisabled = $event" :id="nodesId" type="file" :source="props.file" />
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
import { openDeleteDialog } from "@/utils/deleteDialog";
import FilePreview from "@/views/FilePreview.vue";
import ListCard from "@/components/studio/ListCard.vue";
import NodePanel from "@/components/studio/NodePanel.vue";
import CardActions from "@/components/studio/CardActions.vue";
import type { CardAction } from "@/components/studio/cardActions";
import { Toast } from "@nutui/nutui";
import { storeToRefs } from "pinia";
import { computed, nextTick, ref, toRaw, useId } from "vue";
import { copyText } from "@/utils/clipboard";
import { useI18n } from "vue-i18n";
import { useRouter, useRoute } from "vue-router";
import { useHostAPI } from "@/hooks/useHostAPI";
import clashmetaIcon from "@/assets/icons/clashmeta_color.png";
import { isMihomoConfigFileType } from "@/utils/fileType";
import { formatPreviewError } from "@/utils/previewError";
import { downloadBlobResponse } from "@/utils/download";

const { t } = useI18n();

const props = defineProps<{
  type: "sub" | "collection" | "file";
  file?: any;
  sub?: Sub;
  collection?: Collection;
  disabled?: boolean;
}>();
const nodesOpen = ref(false);
const nodesRequested = ref(false);
const nodePanel = ref<InstanceType<typeof NodePanel>>();
const nodeTestDisabled = ref(false);
const testNodes = async () => {
  nodesOpen.value = true;
  nodesRequested.value = true;
  await nextTick();
  await nodePanel.value?.testAll();
};
const nodesId = "nodes-" + useId();
const hasNodes = computed(() => getFileCategory(props.file) !== "config");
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

const onDeleteConfirm = async () => {
  await subsStore.deleteFile(name);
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
  openDeleteDialog({
    title: t("subPage.deleteSub.title"),
    content: t("subPage.deleteSub.desc", { displayName }),
    cancelText: t("subPage.deleteSub.btn.cancel"),
    okText: t("subPage.deleteSub.btn.confirm"),
    onOk: onDeleteConfirm,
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
const cardActions = computed<CardAction[]>(() => [
  { key: 'copy', label: t('studio.copy'), icon: 'clone', run: onClickCopyLink },
  { key: 'edit', label: t('studio.edit'), icon: 'pen-nib', primary: true, run: onClickEdit },
  { key: 'preview', label: t('studio.preview'), icon: 'eye', run: previewFile },
  { key: 'duplicate', label: t('studio.duplicate'), icon: 'paste', run: onClickCopyConfig },
  { key: 'export', label: t('studio.export'), icon: 'file-export', run: () => onClickExportFile(name) },
  ...(hasNodes.value ? [{ key: 'speed', label: t('studio.nodeTestAll'), icon: 'gauge-high', primary: true, disabled: nodeTestDisabled.value, run: testNodes }] : []),
  { key: 'delete', label: t('studio.delete'), icon: 'trash-can', danger: true, run: onClickDelete },
]);
</script>
