// The editor keeps every input as a string; blank means "use what the subscription reports".
export interface QuotaForm {
  plan: SubQuota["plan"];
  total: string;
  used: string;
  usedAt?: string;
  reset: "monthly" | "days";
  resetDay: string;
  startDate: string;
  cycleDays: string;
  expiry: "date" | "forever";
  expire: string;
}

export interface FlowPreview {
  total?: number;
  used?: number;
  expires?: number;
  remainingDays?: number;
}

export type QuotaField =
  | "total"
  | "used"
  | "resetDay"
  | "startDate"
  | "cycleDays"
  | "expire";
export type QuotaErrors = Partial<Record<QuotaField, "required" | "invalid">>;

const GiB = 1024 ** 3;
const text = (value: unknown) => (value == null ? "" : String(value));
const pad = (value: number) => String(value).padStart(2, "0");
const formatDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const toQuotaForm = (quota?: SubQuota): QuotaForm => ({
  plan: quota?.plan || "cycle",
  total: text(quota?.total),
  used: text(quota?.used),
  usedAt: quota?.usedAt,
  reset: quota?.reset || "monthly",
  resetDay: text(quota?.resetDay),
  startDate: text(quota?.startDate),
  cycleDays: text(quota?.cycleDays),
  expiry: quota?.expiry || "date",
  expire: text(quota?.expire),
});

// What the subscription reports, in the units the inputs use.
export const toReturnedValues = (preview: FlowPreview, now = new Date()) => {
  const gb = (bytes?: number) =>
    bytes === undefined ? undefined : Math.round((bytes / GiB) * 100) / 100;
  let resetDay: number | undefined;
  if (preview.remainingDays !== undefined) {
    const next = new Date(now);
    next.setDate(next.getDate() + preview.remainingDays);
    resetDay = next.getDate();
  }
  return {
    total: gb(preview.total),
    used: gb(preview.used),
    resetDay,
    expire: preview.expires
      ? formatDate(new Date(preview.expires * 1000))
      : undefined,
  };
};
export type ReturnedValues = ReturnType<typeof toReturnedValues>;

const visibleFields = (form: QuotaForm): QuotaField[] => [
  ...(form.plan === "unlimited" ? [] : (["total", "used"] as const)),
  ...(form.plan !== "cycle"
    ? []
    : form.reset === "days"
      ? (["startDate", "cycleDays"] as const)
      : (["resetDay"] as const)),
  ...(form.expiry === "forever" ? [] : (["expire"] as const)),
];

const isValid: Partial<Record<QuotaField, (value: number) => boolean>> = {
  total: (n) => n >= 0,
  used: (n) => n >= 0,
  resetDay: (n) => Number.isInteger(n) && n >= 1 && n <= 31,
  cycleDays: (n) => Number.isInteger(n) && n >= 1,
};

// Blank is allowed only where the subscription reports the value, or when the user has
// turned flow reporting off for it.
export const getQuotaErrors = (
  form: QuotaForm,
  returned: ReturnedValues,
  noFlow = false,
) => {
  const errors: QuotaErrors = {};
  for (const field of visibleFields(form)) {
    const value = form[field].trim();
    if (!value) {
      const hasFallback =
        field !== "startDate" &&
        field !== "cycleDays" &&
        returned[field] !== undefined;
      if (!noFlow && !hasFallback) errors[field] = "required";
    } else if (isValid[field] && !isValid[field]!(Number(value))) {
      errors[field] = "invalid";
    }
  }
  return errors;
};

export const toQuota = (form: QuotaForm): SubQuota => {
  const quota: any = { plan: form.plan };
  if (form.plan === "cycle") quota.reset = form.reset;
  quota.expiry = form.expiry;
  for (const field of visibleFields(form)) {
    const value = form[field].trim();
    if (value) quota[field] = isValid[field] ? Number(value) : value;
  }
  if (quota.used !== undefined && form.usedAt) quota.usedAt = form.usedAt;
  return quota;
};
