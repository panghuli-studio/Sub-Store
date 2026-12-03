import "dayjs/locale/zh";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
dayjs.extend(relativeTime);

export const butifyDate = (date: number): string => {
  const diff = date - Date.now();
  if (diff >= 0 && diff <= 60 * 1000) return "刚刚";
  return dayjs(date).locale("zh").fromNow();
};
