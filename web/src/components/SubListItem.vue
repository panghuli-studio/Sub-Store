<template>
  <ListCard
    variant="sub"
    :title="displayName"
    :icon="cardIcon"
    :icon-fit="iconFit"
    :icon-gray="!isIconColor"
    :symbol-tone="
      props.type === 'collection' || props.sub.source === 'remote'
        ? 'group'
        : undefined
    "
    :placeholder-icon="
      props.type === 'collection'
        ? 'layer-group'
        : props.sub.source === 'remote'
          ? 'globe'
          : 'file-lines'
    "
    :placeholder-label="typeLabel"
    :subtitle="updatedText"
    :subtitle-title="updatedExact"
    :title-disabled="props.disabled"
    open-on-card-click
    :open="nodesOpen"
    @open="onClickEdit"
    @symbol="compareSub"
  >
    <template #background>
      <div
        v-if="
          appearanceSetting.subProgressStyle === 'background' &&
          typeof flow === 'object' &&
          flow.progress
        "
        class="studio-progress"
        :style="{ width: Math.min(100, flow.progress * 100) + '%' }"
      />
    </template>
    <template #actions>
      <CardActions :actions="cardActions" :disabled="props.disabled" :toggle="{ expanded: nodesOpen, controls: nodesId }" @toggle="nodesOpen = !nodesOpen">
        <template #primary>
          <AutoUpdatePill v-if="props.type === 'sub' && props.sub.source === 'remote'"
            :update-mode="autoMode" :update-interval="autoInterval" :disabled="props.disabled || autoSaving"
            :busy="updating" :refresh-label="refreshLabel" @refresh="refreshCard" @update="onAutoUpdate" />
          <span v-else class="studio-refresh" :class="{ spinning: updating }" :aria-busy="updating">
            <UiIconButton :label="refreshLabel" icon="arrows-rotate" :disabled="props.disabled || updating" @activate="refreshCard" />
          </span>
        </template>
      </CardActions>
    </template>
    <template #panel>
      <NodePanel v-if="nodesOpen || nodesRequested" v-show="nodesOpen" ref="nodePanel" @test-disabled="nodeTestDisabled = $event" :id="nodesId" :type="props.type" :source="props[props.type]" />
    </template>
  </ListCard>

  <SubQrDialog
    v-if="qrIsVisible"
    :visible="qrIsVisible"
    :sub="toRaw(props.sub)"
    :name="displayName"
    @close="qrIsVisible = false"
  />

  <CompareTable
    v-if="compareTableIsVisible"
    :name="name"
    :compare-data="compareData"
    :show-refresh="true"
    @closeCompare="closeCompare"
    @refresh="refreshCompare"
  />
</template>
<script lang="ts" setup>
import service from "@/api";
import { Toast } from "@nutui/nutui";
import dayjs from "dayjs";
import { storeToRefs } from "pinia";
import { computed, nextTick, ref, toRaw, useId, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";

import { useSubsApi } from "@/api/subs";
import { butifyDate } from "@/utils/butifyDate";
import { isManualSub } from "@/utils/manualUpdate";
import logoIcon from "@/assets/icons/logo.png";
import AutoUpdatePill from "@/components/studio/AutoUpdatePill.vue";
import ListCard from "@/components/studio/ListCard.vue";
import CardActions from "@/components/studio/CardActions.vue";
import type { CardAction } from "@/components/studio/cardActions";
import NodePanel from "@/components/studio/NodePanel.vue";
import SubQrDialog from "@/components/studio/SubQrDialog.vue";
import { usePopupRoute } from "@/hooks/usePopupRoute";
import { useAppNotifyStore } from "@/store/appNotify";
import { useGlobalStore } from "@/store/global";
import { useSettingsStore } from "@/store/settings";
import { useSubsStore } from "@/store/subs";
import { getString } from "@/utils/flowTransfer";
import { resolveImageFit } from "@/utils/iconFit";
import { openDeleteDialog } from "@/utils/deleteDialog";
import CompareTable from "@/views/CompareTable.vue";

const props = defineProps<{
  type: "sub" | "collection";
  sub?: Sub;
  collection?: Collection;
  disabled?: boolean;
}>();

const { t } = useI18n();


let scrollTop = 0;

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
const qrIsVisible = ref(false);
const compareTableIsVisible = ref(false);
usePopupRoute(compareTableIsVisible);

const compareData = ref();
const router = useRouter();
const route = useRoute();
const globalStore = useGlobalStore();
const subsStore = useSubsStore();
const subsApi = useSubsApi();
const settingsStore = useSettingsStore();
const { appearanceSetting } = storeToRefs(settingsStore);

const { isFlowFetching } = storeToRefs(globalStore);
const { showNotify } = useAppNotifyStore();

const displayName =
  props[props.type].displayName ||
  props[props.type]["display-name"] ||
  props[props.type].name;

const name = props[props.type].name;
const { flows } = storeToRefs(subsStore);

const cardIcon = computed(() => {
  const own = props[props.type].icon;
  if (own) return own;
  return appearanceSetting.value.isDefaultIcon ? logoIcon : "";
});
const typeLabel = computed(() =>
  props.type === "collection"
    ? t("specificWord.collectionSub")
    : props.sub.source === "remote"
      ? t("studio.remote")
      : t("studio.local"),
);

const isIconColor = computed(() => {
  return props[props.type].isIconColor !== false;
});
const iconFit = computed(() => {
  return resolveImageFit(
    props[props.type].iconFit,
    appearanceSetting.value.iconFit,
  );
});

const flow = computed(() => {
  if (props.type === "sub") {
    if (props.sub.noFlow) {
      return {
        firstLine: t("subPage.subItem.noFlow"),
        secondLine: ``,
      };
    }
    const urlList = Object.keys(flows.value);
    const localOnly =
      props.sub.source === "local" &&
      !["localFirst", "remoteFirst"].includes(props.sub.mergeSources);
    if (localOnly && !props.sub.subUserinfo && !props.sub.quota)
      return t("subPage.subItem.local");
    if (isFlowFetching.value && !urlList.includes(props.sub.url))
      return t("subPage.subItem.loading");

    const target = toRaw(
      flows.value[props.sub.url] || flows.value[props.sub.name],
    );
    if (!target) {
      return {
        firstLine: t("subPage.subItem.noRecord"),
        secondLine: ``,
      };
    }
    if (!target?.status) {
      return {
        firstLine: t("subPage.subItem.flowError"),
        secondLine: ``,
      };
    }

    if (target.status === "noFlow") {
      return {
        firstLine: t("subPage.subItem.noFlow"),
        secondLine: ``,
      };
    } else if (target.status === "success" && target.data?.quota?.plan === "unlimited") {
      return {
        firstLine: t("studio.unlimited"),
        secondLine: target.data.expires
          ? `${t("subPage.subItem.expires")}: ${dayjs.unix(target.data.expires).format("YYYY-MM-DD HH:mm")}`
          : props.sub.quota?.expiry === "forever"
            ? t("studio.longTerm")
            : t("subPage.subItem.noExpiresInfo"),
      };
    } else if (target.status === "success" && target.data?.usage) {
      let {
        planName,
        appUrl,
        remainingDays,
        expires,
        total,
        usage: { upload, download },
      } = target.data;
      if (target.hideExpire) expires = undefined;
      let progress = 0;
      try {
        progress = 1 - (upload + download) / total;
        progress = Number.parseFloat(progress.toFixed(2));
      } catch (e) {}
      if (!(progress > 0)) {
        progress = 0;
      }
      let secondLine: string;
      if (appearanceSetting.value.isSimpleMode) {
        secondLine = remainingDays
          ? `${remainingDays}${t("subPage.subItem.remainingDaysUnit")}`
          : "";
        const expiresInfo = !expires
          ? ""
          : `${dayjs.unix(expires).format("YYYY-MM-DD HH:mm")}`;
        if (expiresInfo) {
          secondLine = secondLine
            ? `${secondLine} | ${expiresInfo}`
            : expiresInfo;
        }
        return {
          planName,
          appUrl,
          firstLine: `${getString(
            target.showRemaining
              ? total - upload - download
              : upload + download,
            total,
            "B",
          )}`,
          secondLine,
          progress,
        };
      } else {
        secondLine = remainingDays
          ? `${t("subPage.subItem.remainingDays")}: ${remainingDays}${t(
              "subPage.subItem.remainingDaysUnit",
            )}`
          : "";
        let expiresInfo = !expires
          ? props.sub.quota?.expiry === "forever"
            ? t("studio.longTerm")
            : t("subPage.subItem.noExpiresInfo")
          : `${t("subPage.subItem.expires")}: ${dayjs
              .unix(expires)
              .format("YYYY-MM-DD HH:mm")}`;
        if (target.hideExpire) {
          expiresInfo = "";
        }
        if (expiresInfo) {
          secondLine = secondLine
            ? `${secondLine} | ${expiresInfo}`
            : expiresInfo;
        }
        return {
          planName,
          appUrl,
          firstLine: `${t(
            target.showRemaining
              ? "subPage.subItem.showRemainingFlow"
              : "subPage.subItem.flow",
          )}: ${getString(
            target.showRemaining
              ? total - upload - download
              : upload + download,
            total,
            "B",
          )}`,
          secondLine,
          progress,
        };
      }
    } else if (target?.status === "failed") {
      if (target.error.code === "NO_FLOW_INFO") {
        return {
          firstLine: t("subPage.subItem.noFlowInfo"),
          secondLine: ``,
        };
      } else {
        return {
          firstLine: `⚠️ ${target.error?.type}`,
          secondLine: `${target.error?.message}`,
        };
      }
    }
    return {
      firstLine: t("subPage.subItem.noFlowInfo"),
      secondLine: ``,
    };
  }
});

const closeCompare = () => {
  document.querySelector("html").style["overflow-y"] = "";
  document.querySelector("html").style.height = "";
  document.body.style.height = "";
  document.body.style["overflow-y"] = "";
  (document.querySelector("#app") as HTMLElement).style["overflow-y"] = "";
  (document.querySelector("#app") as HTMLElement).style.height = "";

  compareTableIsVisible.value = false;

  window.scrollTo({
    top: scrollTop,
    behavior: "instant" as any,
  });

  router.back();
};

const fetchCompareData = async (data?: any) => {
  Toast.loading("生成节点对比中...", {
    id: "compare",
    cover: true,
    duration: 1500,
  });
  try {
    const res = await subsApi.compareSub(
      props.type,
      data ?? props.sub ?? props.collection,
    );
    if (res?.data?.status === "success") {
      compareData.value = res.data.data;
    } else {
      compareData.value = null;
    }
  } catch (e) {
    console.error(e);
    compareData.value = null;
  }
  await refreshSubFlowsIfNeeded();

  Toast.hide("compare");
};

const openComparePanel = () => {
  scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
  globalStore.setSavedPositions(route.path, { left: 0, top: scrollTop });

  document.querySelector("html").style["overflow-y"] = "hidden";
  document.querySelector("html").style.height = "100%";
  document.body.style.height = "100%";
  document.body.style["overflow-y"] = "hidden";
  (document.querySelector("#app") as HTMLElement).style["overflow-y"] =
    "hidden";
  (document.querySelector("#app") as HTMLElement).style.height = "100%";

  compareTableIsVisible.value = true;
};

const compareSub = async () => {
  await fetchCompareData();
  openComparePanel();
};

const refreshCompare = async () => {
  try {
    // 重新获取最新订阅/组合订阅信息
    const type = props.type === "collection" ? "collection" : "sub";
    const infoRes = await subsApi.getOne(type, name);
    const latestData =
      (infoRes?.data?.status === "success" ? infoRes.data.data : null) ??
      props.sub ??
      props.collection;
    await fetchCompareData(latestData);
    // 同步更新 store，使进入编辑器时数据一致
    subsStore.setOneData(
      props.type === "collection" ? "collections" : "subs",
      name,
      latestData,
    );
  } catch (e) {
    console.error(e);
    compareData.value = null;
    Toast.hide("compare");
  }
};

const onDeleteConfirm = async () => {
  await subsStore.deleteSub(props.type, name);
  // Notify.danger(t('subPage.deleteSub.succeedNotify'), { duration: 1500 });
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

const onClickRefresh = async () => {
  Toast.loading(t("globalNotify.refresh.loading"), {
    cover: true,
    id: "refresh",
  });
  try {
    const response = props.type === "sub"
      ? await subsApi.downloadOne(name, { noCache: true })
      : await service.get("/download/collection/" + encodeURIComponent(name), { params: { noCache: true } });
    if (!response || response.status < 200 || response.status >= 300) return;
    await subsStore.fetchUpdateStatus();
    await refreshSubFlowsIfNeeded();
    showNotify({ title: t("globalNotify.refresh.succeed") });
  } catch {
    // The request interceptor already reports network errors.
  } finally {
    Toast.hide("refresh");
  }
};

const isManual = computed(
  () => props.type === "sub" && isManualSub(props.sub),
);
const updating = ref(false);

const autoMode = ref<Sub["updateMode"]>(props.sub?.updateMode);
const autoInterval = ref<Sub["updateInterval"]>(props.sub?.updateInterval);
const autoSaving = ref(false);
watch(
  () => props.sub?.updateMode,
  (mode) => (autoMode.value = mode),
);
watch(
  () => props.sub?.updateInterval,
  (interval) => (autoInterval.value = interval),
);

const onAutoUpdate = async (patch: Partial<Pick<Sub, "updateMode" | "updateInterval">>) => {
  if (autoSaving.value) return;
  autoSaving.value = true;
  const previous = { mode: autoMode.value, interval: autoInterval.value };
  if ("updateMode" in patch) autoMode.value = patch.updateMode;
  if ("updateInterval" in patch) autoInterval.value = patch.updateInterval;
  try {
    const res = await subsApi.editSub("sub", name, patch as Sub);
    if (res?.data?.status !== "success") {
      throw new Error((res?.data as any)?.error?.message ?? `${res?.status}`);
    }
    await subsStore.updateOneData("subs", name);
  } catch (e: any) {
    autoMode.value = previous.mode;
    autoInterval.value = previous.interval;
    showNotify({
      type: "danger",
      title: t("studio.autoUpdateFailed", {
        reason: e?.message ?? e?.statusText ?? String(e?.status),
      }),
      duration: 6000,
    });
  } finally {
    autoSaving.value = false;
  }
};

const onClickManualUpdate = async () => {
  if (updating.value) return;
  updating.value = true;
  const kept = subsStore.manualStatus[name]?.hasContent;
  const fail = (reason: string) =>
    showNotify({
      type: "danger",
      title: t(
        kept ? "studio.manualFailedKept" : "studio.manualFailed",
        { reason },
      ),
      duration: 6000,
    });
  try {
    const res = await subsApi.updateManual(name);
    if (res?.data?.status !== "success") {
      fail((res?.data as any)?.error?.message ?? `${res?.status}`);
      return;
    }
    await subsStore.fetchManualStatus();
    await refreshSubFlowsIfNeeded();
    showNotify({ type: "success", title: t("studio.manualUpdated") });
  } catch (e: any) {
    fail(e?.message ?? e?.statusText ?? String(e?.status));
  } finally {
    updating.value = false;
  }
};

const refreshSubFlowsIfNeeded = async () => {
  if (!props.sub) return;
  try {
    await subsStore.fetchFlows([props.sub]);
  } catch (e) {
    console.error(e);
  }
};

const updatedAt = computed(() => {
  if (props.type !== "sub" || props.sub.source !== "remote") return undefined;
  return isManual.value
    ? subsStore.manualStatus[name]?.updatedAt
    : subsStore.updateStatus[name]?.updatedAt;
});
const agoText = (iso: string) => {
  const minutes = Math.max(0, Math.floor((Date.now() - dayjs(iso).valueOf()) / 60000));
  if (minutes < 1) return t("studio.agoJustNow");
  if (minutes < 60) return t("studio.agoMinutes", { n: minutes });
  if (minutes < 1440) return t("studio.agoHours", { n: Math.floor(minutes / 60) });
  return t("studio.agoDays", { n: Math.floor(minutes / 1440) });
};
const updatedText = computed(() => {
  if (props.type !== "sub" || props.sub.source !== "remote") return undefined;
  return updatedAt.value
    ? t("studio.cardUpdated", { ago: agoText(updatedAt.value) })
    : t("studio.cardNeverUpdated");
});
const updatedExact = computed(() =>
  updatedAt.value ? dayjs(updatedAt.value).format("YYYY-MM-DD HH:mm:ss") : undefined,
);
const refreshLabel = computed(() => {
  if (!isManual.value) return t('studio.refreshNow');
  const at = subsStore.manualStatus[name]?.updatedAt;
  return at
    ? t('studio.refreshUpdatedAt', { time: butifyDate(dayjs(at).valueOf()) })
    : t('studio.refreshNever');
});
const refreshCard = async () => {
  if (isManual.value) return onClickManualUpdate();
  if (updating.value) return;
  updating.value = true;
  try {
    await onClickRefresh();
  } finally {
    updating.value = false;
  }
};
const cardActions = computed<CardAction[]>(() => [
  { key: 'preview', label: t('studio.preview'), icon: 'eye', run: compareSub },
  ...(props.type === 'sub' ? [{ key: 'qr', label: t(props.sub.source === 'local' ? 'studio.nodeQr' : 'studio.subQr'), icon: 'qrcode', run: () => qrIsVisible.value = true }] : []),
  { key: 'speed', label: t('studio.nodeTestAll'), icon: 'gauge-high', primary: true, disabled: nodeTestDisabled.value, run: testNodes },
  { key: 'delete', label: t('studio.deleteSub'), icon: 'trash-can', danger: true, run: onClickDelete },
]);
</script>
