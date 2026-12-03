<template>
  <div class="studio-backend-settings">
    <template v-if="!backendFormOpen">
      <article
        v-for="api in backendEntries"
        :key="api.name"
        class="studio-settings-backend"
      >
        <div>
          <strong>{{
            api.name || $t("apiSettingPage.apiList.defaultName")
          }}</strong
          ><span
            v-if="currentName === api.name"
            class="studio-settings-current"
            >{{ $t("apiSettingPage.apiList.currentTag") }}</span
          >
          <p>{{ maskApiUrl(api.url) }}</p>
        </div>
        <div class="studio-settings-backend-actions">
          <UiButton
            :disabled="currentName === api.name || switchingAPI"
            @click="handleSwitchClick(api.name)"
            >{{ $t("myPage.backendForm.switch") }}</UiButton
          >
          <UiIconButton
            :label="$t('apiSettingPage.apiList.copy')"
            icon="clone"
            @activate="copyApi(api)"
          />
          <UiIconButton
            v-if="api.name"
            :label="$t('apiSettingPage.apiList.editName')"
            icon="pen-nib"
            @activate="openBackendForm(api)"
          />
          <UiIconButton
            v-if="api.name"
            :label="$t('apiSettingPage.apiList.delete')"
            icon="trash-can"
            danger
            @activate="confirmDeleteBackend(api.name)"
          />
        </div>
      </article>
      <UiButton class="studio-backend-add" @click="openBackendForm()">{{
        $t("myPage.backendForm.add")
      }}</UiButton>
    </template>
    <section v-else class="studio-backend-form">
      <div class="studio-settings-field">
        <Label for="backend-name">{{ $t("myPage.backendForm.name") }}</Label
        ><UiInput
          id="backend-name"
          v-model="addForm.name"
          :disabled="checkingAPI"
        />
      </div>
      <div class="studio-settings-field">
        <Label for="backend-url">{{ $t("myPage.backendForm.url") }}</Label
        ><UiInput
          id="backend-url"
          v-model="addForm.url"
          :disabled="checkingAPI"
          @blur="validateInput"
        />
      </div>
      <p v-if="addForm.url.trim()" class="studio-settings-address">
        {{ $t("magicPath.preview") }}<br /><code>{{ previewUrl }}</code>
      </p>
      <p v-if="error" role="alert" class="studio-settings-error">{{ error }}</p>
      <p v-if="backendCheckSucceeded" role="status">
        {{ $t("magicPath.success") }}
      </p>
      <div class="studio-settings-actions">
        <UiButton
          class="cancel-btn"
          :disabled="checkingAPI"
          @click="backendFormOpen = false"
          >{{ $t("myPage.btn.cancel") }}</UiButton
        ><UiButton
          :disabled="checkingAPI || !addForm.url.trim()"
          @click="checkBackendForm"
          >{{ $t("myPage.backendForm.check") }}</UiButton
        ><UiButton
          class="save-btn"
          :disabled="checkingAPI || !addForm.name.trim() || !addForm.url.trim()"
          @click="saveBackendForm"
          >{{ $t("myPage.btn.save") }}</UiButton
        >
      </div>
    </section>
  </div>
</template>
<script setup lang="ts">
import { Dialog, Toast } from "@nutui/nutui";
import { computed, ref, watch, watchEffect, nextTick } from "vue";
import { Label } from "reka-ui";
import { useGlobalStore } from "@/store/global";
import { useI18n } from "vue-i18n";
import { useBackend } from "@/hooks/useBackend";
import { useHostAPI } from "@/hooks/useHostAPI";
import axios from "axios";

import { copyText } from "@/utils/clipboard";
import { storeToRefs } from "pinia";
import { useAppNotifyStore } from "@/store/appNotify";
import { useSettingsStore } from "@/store/settings";
import { createGithubProxyUrlRewriter } from "@/utils/githubProxy";

const { t } = useI18n();
const { showNotify } = useAppNotifyStore();

const { icon, env, isEnvReady } = useBackend();
const settingsStore = useSettingsStore();
const { githubProxy, githubProxyRegex } = storeToRefs(settingsStore);
const {
  defaultAPI,
  currentName,
  apis,
  setCurrent,
  addApi,
  editApiName: updateApiName,
  deleteApi: removeApi,
} = useHostAPI();
const githubUrlRewriter = computed(() => {
  return createGithubProxyUrlRewriter(
    githubProxy.value,
    githubProxyRegex.value,
  );
});
const backendIcon = computed(() => {
  return (
    githubUrlRewriter.value(
      env.value?.meta?.node?.env?.SUB_STORE_BACKEND_CUSTOM_ICON || icon.value,
    ) || icon.value
  );
});

const backendFormOpen = ref(false);
const originalBackendName = ref<string | null>(null);
const backendCheckSucceeded = ref(false);
const backendEntries = computed(() => [
  { name: "", url: defaultAPI },
  ...apis.value,
]);
function openBackendForm(api?: HostAPI) {
  originalBackendName.value = api?.name ?? null;
  addForm.value = api
    ? { name: api.name, url: api.url }
    : { name: "", url: "" };
  error.value = "";
  backendCheckSucceeded.value = false;
  backendFormOpen.value = true;
}
function confirmDeleteBackend(name: string) {
  Dialog({
    title: t("apiSettingPage.apiList.delete"),
    content: t("myPage.backendForm.deleteConfirm", { name }),
    cancelText: t("myPage.btn.cancel"),
    okText: t("apiSettingPage.apiList.delete"),
    popClass: "auto-dialog",
    lockScroll: false,
    onOk: () => removeApi(name),
  });
}
async function checkBackendForm() {
  if (!validateInput()) return false;
  checkingAPI.value = true;
  try {
    backendCheckSucceeded.value = await checkApiConnectivity(previewUrl.value);
    return backendCheckSucceeded.value;
  } finally {
    checkingAPI.value = false;
  }
}
async function saveBackendForm() {
  if (originalBackendName.value === null) {
    await addApiHandler();
    return;
  }
  if (!validateInput()) return;
  const name = addForm.value.name.trim();
  if (!name) {
    error.value = t("apiSettingPage.addApi.errors.nameEmpty");
    return;
  }
  if (
    apis.value.some(
      (api) => api.name === name && api.name !== originalBackendName.value,
    )
  ) {
    error.value = t("apiSettingPage.addApi.errors.nameDuplicate");
    return;
  }
  if (!(await checkBackendForm())) return;
  const index = apis.value.findIndex(
    (api) => api.name === originalBackendName.value,
  );
  if (index < 0) return;
  const wasCurrent = currentName.value === originalBackendName.value;
  const url = previewUrl.value.replace(/\/$/, "");
  apis.value[index] = { name, url };
  if (wasCurrent) {
    if (currentName.value === name) {
      await nextTick();
      await useGlobalStore().setHostAPI(url);
    } else setCurrent(name);
  }
  backendFormOpen.value = false;
  showNotify({ title: t("magicPath.success"), type: "success" });
}
const addForm = ref<HostAPI>({
  name: "",
  url: "",
});
const editingApiName = ref("");
const editApiNameInput = ref("");

const error = ref("");
const checkingAPI = ref(false);
const switchingAPI = ref(false);

const inputType = ref("path");
const parsedHost = ref("");
const parsedPath = ref("");
const previewUrl = ref("");
const currentOrigin = ref(window.location.origin);

const copyApi = async (api: HostAPI) => {
  const url = new URL(window.location.origin);
  url.searchParams.set("api", api.url);
  try {
    await copyText(url.toString());
    showNotify({ title: url.toString() });
  } catch (error) {
    Toast.fail(
      t("globalNotify.copyFailed", { e: error?.message ?? String(error) }),
    );
  }
};

const startEditApiName = (api: HostAPI) => {
  editingApiName.value = api.name;
  editApiNameInput.value = api.name;
};

const cancelEditApiName = () => {
  editingApiName.value = "";
  editApiNameInput.value = "";
};

const maskApiUrl = (url: string) => {
  return url.length > 26 ? `${url.slice(0, 20)}******` : url;
};

const saveApiName = async (api: HostAPI) => {
  const nextName = editApiNameInput.value.trim();

  if (!nextName) {
    showNotify({
      title: t("apiSettingPage.addApi.errors.nameEmpty"),
      type: "danger",
    });
    return;
  }

  if (nextName === api.name) {
    cancelEditApiName();
    return;
  }

  if (
    nextName !== api.name &&
    apis.value.some((item) => item.name === nextName)
  ) {
    showNotify({
      title: t("apiSettingPage.addApi.errors.nameDuplicate"),
      type: "danger",
    });
    return;
  }

  const result = await updateApiName({ name: nextName, url: api.url });
  if (result) {
    cancelEditApiName();
    showNotify({ title: t("magicPath.success"), type: "success" });
  }
};

// 验证输入
const validateInput = () => {
  const input = addForm.value.url.trim();

  if (!input) {
    error.value = t("magicPath.errors.empty");
    return false;
  }

  // 根据输入内容判断类型并验证
  if (input.includes("://")) {
    // 完整URL格式
    try {
      new URL(input);
    } catch (e) {
      error.value = t("magicPath.errors.invalid");
      showNotify({
        title: t("magicPath.errors.invalid"),
        type: "danger",
      });
      return false;
    }
  } else if (
    /^\d+\.\d+\.\d+\.\d+(?::\d+)?$/.test(input) ||
    /^localhost(?::\d+)?$/.test(input)
  ) {
    // IP地址或localhost格式
    if (!input.includes(":")) {
      error.value = t("magicPath.errors.invalid");
      showNotify({
        title:
          t("magicPath.errors.invalid") +
          " - " +
          t("magicPath.errors.portRequired"),
        type: "danger",
      });
      return false;
    }
  } else if (/^https?:\/\//.test(input)) {
    // 不完整的URL格式（有http(s):// 但格式不正确）
    error.value = t("magicPath.errors.invalid");
    showNotify({
      title: t("magicPath.errors.invalid"),
      type: "danger",
    });
    return false;
  }

  // 如果通过所有验证，清除错误
  error.value = "";
  return true;
};

const addApiHandler = async () => {
  if (!validateInput()) {
    error.value = error.value || t("magicPath.errors.invalid");

    showNotify({
      title: error.value,
      type: "danger",
    });
    return;
  }

  if (!addForm.value.name) {
    error.value = t("apiSettingPage.addApi.errors.nameEmpty");
    showNotify({
      title: error.value,
      type: "danger",
    });
    return;
  }
  // 使用解析后的完整URL（host:port 类型会被 previewUrl 补全为 http://...）
  const addFormUrl =
    previewUrl.value || (addForm.value.url && addForm.value.url.trim());
  const addFormName = addForm.value.name && addForm.value.name.trim();
  // 默认API地址
  const defaultApiUrl = defaultAPI && defaultAPI.trim();

  // 如果输入的地址与默认API地址不同，且不为空，则进行重复检查
  if (addFormUrl && addFormUrl !== defaultApiUrl) {
    const existingApi = apis.value.find((api) => api.url === addFormUrl);
    // 如果存在相同地址的API，提示用户选择是切换还是覆盖
    if (existingApi) {
      Dialog({
        title: t("apiSettingPage.addApi.duplicate.title"),
        content: t("apiSettingPage.addApi.duplicate.content", {
          name: existingApi.name,
        }),
        onOk: async () => {
          checkingAPI.value = true;
          try {
            const ok = await checkApiConnectivity(existingApi.url);
            if (ok) {
              setCurrent(existingApi.name);
              await resetAddForm();
              showNotify({ title: t("magicPath.success"), type: "success" });
            }
          } finally {
            checkingAPI.value = false;
          }
        },
        onCancel: async () => {
          await setApi({
            name: addFormName,
            url: addFormUrl,
            isEditName: true,
          });
        },
        popClass: "auto-dialog",
        noCancelBtn: false,
        okText: t("apiSettingPage.addApi.duplicate.confirm"),
        cancelText: t("apiSettingPage.addApi.duplicate.cancel"),
        closeOnClickOverlay: true,
        lockScroll: false,
      });
      return;
    }
  }
  // 如果没有重复，直接添加
  await setApi({ name: addFormName, url: addFormUrl });
};

// 检查API连通性，成功返回 true，失败自动 showNotify 并返回 false
const checkApiConnectivity = async (url: string): Promise<boolean> => {
  try {
    const res = await axios.get(`${url}/api/utils/env`);
    if (res?.data?.status !== "success") {
      showNotify({ title: t("magicPath.errors.invalid"), type: "danger" });
      return false;
    }
    return true;
  } catch (e) {
    showNotify({ title: t("magicPath.errors.connection"), type: "danger" });
    return false;
  }
};

// 切换前先检查连通性再调用 setCurrent（使用独立 switchingAPI 避免影响表单 loading 状态）
const switchToApi = async (name: string) => {
  if (switchingAPI.value) return;
  if (name === currentName.value) return;

  const rawUrl =
    name === "" ? defaultAPI : apis.value.find((api) => api.name === name)?.url;
  if (!rawUrl) {
    setCurrent(name);
    return;
  }
  // 补全协议头：纯 host:port 格式需要加 http://
  const url =
    /^\d+\.\d+\.\d+\.\d+:\d+/.test(rawUrl) || /^localhost:\d+/.test(rawUrl)
      ? `http://${rawUrl}`
      : rawUrl;
  switchingAPI.value = true;
  Toast.loading(t("apiSettingPage.switchApi.loading"), {
    cover: true,
    id: "switch-api-loading",
    duration: 0,
  });
  try {
    const ok = await checkApiConnectivity(url);
    if (ok) {
      setCurrent(name);
      showNotify({ title: t("magicPath.success"), type: "success" });
    }
  } finally {
    Toast.hide("switch-api-loading");
    switchingAPI.value = false;
  }
};

const handleSwitchClick = async (name: string) => {
  if (switchingAPI.value) return;
  await switchToApi(name);
};

const setApi = async ({
  name = "",
  url = "",
  isEditName = false,
}: {
  name?: string;
  url?: string;
  isEditName?: boolean;
}) => {
  // 开始检查后端API连接状态
  checkingAPI.value = true;

  try {
    const apiUrl = url;
    const apiName = name;
    if (!apiUrl) {
      error.value = t("magicPath.errors.empty");
      return;
    }
    const ok = await checkApiConnectivity(apiUrl);
    if (!ok) {
      error.value = t("magicPath.errors.connection");
      return;
    }

    let result = null;
    if (isEditName) {
      const existingApi = apis.value.find((api) => api.url === apiUrl);
      if (!existingApi) {
        result = false;
      } else {
        const nextName = apiName || existingApi.name;
        result =
          nextName === existingApi.name
            ? true
            : await updateApiName({ name: nextName, url: apiUrl });
      }
    } else {
      // 已通过 checkApiConnectivity 验证，跳过 addApi 内部的重复检查
      result = await addApi(
        {
          name: apiName,
          url: apiUrl,
        },
        true,
      );
    }
    console.log("result", result);
    if (result) {
      setCurrent(apiName);
      showNotify({ title: t("magicPath.success"), type: "success" });
      addForm.value = { name: "", url: "" };
      error.value = "";
      backendFormOpen.value = false;
    }
  } catch (e) {
    error.value = t("magicPath.errors.unknown");
    showNotify({ title: t("magicPath.errors.unknown"), type: "danger" });
  } finally {
    checkingAPI.value = false;
  }
};

const resetAddForm = async () => {
  addForm.value = {
    name: "",
    url: "",
  };
  error.value = "";
};

watch(
  () => [addForm.value.name, addForm.value.url],
  () => {
    backendCheckSucceeded.value = false;
    error.value = "";
  },
);
watchEffect(() => {
  const input = addForm.value.url.trim();

  if (!input) {
    inputType.value = "path";
    parsedHost.value = "";
    parsedPath.value = "";
    previewUrl.value = "";
    return;
  }

  if (
    document.activeElement ===
    document.querySelector(".add-form-wrapper .input:nth-child(2) input")
  ) {
    error.value = "";
  }

  if (input.includes("://")) {
    inputType.value = "full";
    previewUrl.value = input;

    try {
      const url = new URL(input);
      parsedHost.value = url.host;
      parsedPath.value = url.pathname.replace(/^\/+/, "");
    } catch (e) {
      parsedHost.value = "";
      parsedPath.value = input;
    }
  } else if (
    /^\d+\.\d+\.\d+\.\d+:\d+/.test(input) ||
    /^localhost:\d+/.test(input)
  ) {
    inputType.value = "host";

    if (input.includes("/")) {
      const parts = input.split("/");
      parsedHost.value = parts[0];
      parsedPath.value = parts.slice(1).join("/");
    } else {
      parsedHost.value = input;
      parsedPath.value = "";
    }

    previewUrl.value = `http://${parsedHost.value}${parsedPath.value && parsedPath.value !== "/" ? `/${parsedPath.value}` : ""}`;
  } else {
    inputType.value = "path";
    parsedPath.value = input.replace(/^\/+/, "");
    parsedHost.value = "";
    previewUrl.value = `${currentOrigin.value}${parsedPath.value && parsedPath.value !== "/" ? `/${parsedPath.value}` : ""}`;
  }
});
</script>
