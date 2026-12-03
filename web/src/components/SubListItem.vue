<template>
  <ListCard
    variant="sub"
    :title="displayName"
    :type-label="typeLabel"
    :footer-label="t('studio.groupSub')"
    :detail="cardDetailLine"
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
    :placeholder-label="t('studio.preview')"
    :title-disabled="props.disabled"
    open-on-card-click
    compact-actions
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
    <template #status>
      <p v-if="isManual" class="studio-card-update">
        {{
          manualUpdatedAt
            ? t("studio.manualUpdatedAt", { time: manualUpdatedAt })
            : t("studio.manualNever")
        }}
      </p>
    </template>
    <template #actions>
      <span
        class="studio-refresh"
        :class="{ spinning: updating }"
        :aria-busy="updating"
        ><UiIconButton
          :label="isManual ? t('studio.manualRefresh') : t('studio.refresh')"
          icon="arrows-rotate"
          :disabled="props.disabled"
          @activate="
            isManual
              ? onClickManualUpdate()
              : props.type === 'sub'
                ? onClickRefresh()
                : refreshCollection()
          " /></span
      ><AutoUpdatePill
        v-if="props.type === 'sub' && props.sub.source === 'remote'"
        :update-mode="autoMode"
        :update-interval="autoInterval"
        :disabled="props.disabled || autoSaving"
        @update="onAutoUpdate"
      /><UiIconButton
        :label="t('studio.preview')"
        icon="eye"
        :disabled="props.disabled"
        @activate="compareSub"
      /><UiIconButton
        v-if="props.type === 'sub'"
        :label="t(props.sub.source === 'local' ? 'studio.nodeQr' : 'studio.subQr')"
        icon="qrcode"
        :disabled="props.disabled"
        @activate="qrIsVisible = true"
      /><UiIconButton
        :label="t('studio.deleteSub')"
        icon="trash-can"
        danger
        :disabled="props.disabled"
        @activate="onClickDelete"
      />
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
import { computed, ref, toRaw, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";

import { useSubsApi } from "@/api/subs";
import { isManualSub } from "@/utils/manualUpdate";
import logoIcon from "@/assets/icons/logo.png";
import AutoUpdatePill from "@/components/studio/AutoUpdatePill.vue";
import ListCard from "@/components/studio/ListCard.vue";
import SubQrDialog from "@/components/studio/SubQrDialog.vue";
import { useBackend } from "@/hooks/useBackend";
import { usePopupRoute } from "@/hooks/usePopupRoute";
import { useAppNotifyStore } from "@/store/appNotify";
import { useGlobalStore } from "@/store/global";
import { useSettingsStore } from "@/store/settings";
import { useSubsStore } from "@/store/subs";
import { getString } from "@/utils/flowTransfer";
import { resolveImageFit } from "@/utils/iconFit";
import { openManagedDeleteDialog } from "@/utils/archive";
import CompareTable from "@/views/CompareTable.vue";

const props = defineProps<{
  type: "sub" | "collection";
  sub?: Sub;
  collection?: Collection;
  disabled?: boolean;
}>();

const { t } = useI18n();

const { env } = useBackend();

let scrollTop = 0;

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
const remark = props[props.type].remark;
const remarkText = computed(() => {
  if (remark) {
    return remark;
  } else {
    return "";
  }
});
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

const collectionDetail = computed(() => {
  const nameList = props?.collection.subscriptions || [];
  const subTags = props?.collection.subscriptionTags || [];
  if (nameList.length === 0 && subTags.length === 0) {
    return t("subPage.collectionItem.noSub");
  } else {
    const displayNameList = nameList.map((name) => {
      const sub = subsStore.getOneSub(name);
      return (
        sub?.displayName || sub?.["display-name"] || sub?.name || `${name}(🚫)`
      );
    });
    if (nameList.length === 0) {
      return `${t("subPage.collectionItem.containTag")}: ${subTags.join(", ")}`;
    }
    if (subTags.length === 0) {
      return `${t("subPage.collectionItem.contain")}: ${displayNameList.join(
        ", ",
      )}`;
    }
    return `${t("subPage.collectionItem.containTag")}: ${subTags.join(
      ", ",
    )} | ${t("subPage.collectionItem.contain")}: ${displayNameList.join(", ")}`;
  }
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

const cardDetailLine = computed(() => {
  const showRemark = !appearanceSetting.value.isSimpleMode || appearanceSetting.value.isSimpleShowRemark;
  const detail = props.type === "collection"
    ? collectionDetail.value
    : props.sub.noFlow
      ? ""
      : typeof flow.value === "object"
        ? [flow.value.firstLine, flow.value.secondLine].filter(Boolean).join(" · ")
        : props.sub.source === "remote" ? flow.value : "";
  return [detail, showRemark ? remarkText.value : ""].filter(Boolean).join(" · ");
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

const isArchiveEnabled = computed(() => {
  return env.value?.feature?.archive;
});

const onDeleteConfirm = async (mode: DeleteMode = "permanent") => {
  await subsStore.deleteSub(props.type, name, mode);
  // Notify.danger(t('subPage.deleteSub.succeedNotify'), { duration: 1500 });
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

const refreshCollection = async () => {
  Toast.loading(t("globalNotify.refresh.loading"), {
    cover: true,
    id: "refresh",
  });
  try {
    await service.get("/download/collection/" + encodeURIComponent(name), {
      params: { noCache: true },
    });
    showNotify({ title: t("globalNotify.refresh.succeed") });
  } finally {
    Toast.hide("refresh");
  }
};

const onClickRefresh = async () => {
  Toast.loading(t("globalNotify.refresh.loading"), {
    cover: true,
    id: "refresh",
  });
  try {
    await subsApi.downloadOne(name, { noCache: true });
  } catch (e) {
    console.error(e);
  }
  await refreshSubFlowsIfNeeded();
  Toast.hide("refresh");
  showNotify({ title: t("globalNotify.refresh.succeed") });
};

const isManual = computed(
  () => props.type === "sub" && isManualSub(props.sub),
);
const manualUpdatedAt = computed(() => {
  const at = subsStore.manualStatus[name]?.updatedAt;
  return at ? dayjs(at).format("MM/DD HH:mm") : "";
});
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

</script>
