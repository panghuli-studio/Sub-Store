import { createI18n } from "vue-i18n";
import zh from "./zh";
import { studioMessages } from "./studio";

Object.assign(zh.editorPage.subConfig.editorTabs, {
  content: "来源与内容",
  actions: "加工链",
});
const i18n = createI18n({
  locale: "zh",
  messages: { zh: { ...zh, studio: studioMessages.zh } },
});
export default i18n;
