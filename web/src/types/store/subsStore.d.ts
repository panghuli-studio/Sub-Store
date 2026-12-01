interface SubsStoreState {
  subs: Sub[];
  collections: Collection[];
  flows: FlowsDict;
  files: any[];
  shares: Share[];
  manualStatus: Record<string, { updatedAt: string | null; hasContent: boolean }>;
}

interface FlowsDict {
  [key: string]: Flow | ErrorResponse;
}

// 结构有点乱 太难定义
// type Process1 = {
//   key: string;
//   value: boolean;
// };
//
// type Process2 = {
//   [key: string]: string;
// };

type ProcessArg = any;

interface Process {
  type: string;
  id?: string;
  customName?: string;
  args?: ProcessArg;
  disabled?: boolean;
}

interface SubQuota {
  plan: 'cycle' | 'pack' | 'unlimited';
  total?: number;
  used?: number;
  usedAt?: string;
  reset?: 'monthly' | 'days';
  resetDay?: number;
  startDate?: string;
  cycleDays?: number;
  expiry?: 'date' | 'forever';
  expire?: string;
}

interface Sub {
  quota?: SubQuota;
  name: string;
  content?: string;
  displayName?: string;
  remark?: string;
  url?: string;
  source: 'remote' | 'local';
  icon?: string;
  isIconColor?: boolean;
  iconFit?: ImageFit | null;
  ua?: string;
  mergeSources?: string;
  noCache?: boolean;
  noFlow?: boolean;
  subUserinfo?: string;
  tag?: string[];
  'age-public-key'?: string;
  process: Process[];
  updateMode?: 'auto' | 'manual' | null;
  updateInterval?: string | number | null;
}

interface Collection {
  name: string;
  displayName?: string;
  remark?: string;
  process: Process[];
  subscriptions: string[];
  subscriptionTags?: string[];
  firstSubFlow?: boolean;
  noFlow?: boolean;
  subUserinfo?: string;
  proxy?: string;
  icon?: string;
  isIconColor?: boolean;
  iconFit?: ImageFit | null;
  tag?: string[];
  'age-public-key'?: string;
}

interface Artifacts {
  name: string;
  displayName?: string;
  remark?: string;
  type: string;
  source: string;
  platform: string;
  tag?: string[];
  sync:boolean;
  updated:number;
  url:string;
}

interface Flow {
  status: 'success' | 'noFlow';
  showRemaining?: boolean;
  hideExpire?: boolean;
  data: {
    // Present for subscriptions with structured quota; unlimited has no total or usage.
    quota?: { plan: SubQuota['plan'] };
    planName?: string;
    appUrl?: string;
    remainingDays?: number;
    expires?: number;
    total: number;
    usage: {
      upload: number;
      download: number;
    };
  };
}

interface Share {
  type?: 'sub' | 'col'| 'file',
  name?: string;
  displayName?: string | null;
  remark?: string | null;
  tag?: string[];
  icon?: string | null;
  isIconColor?: boolean | null;
  iconFit?: ImageFit | null;
  token?: string | null;
  'age-public-key'?: string | null;
  mode?: 'duration' | 'datetime' | 'count' | null;
  expiresIn?: string | null;
  expiresValue?: string | null;
  expiresUnit?: 'day' | 'month' | 'season' | 'year' | 'lifetime' | null;
  expiresAt?: number | null;
  exp?: number | null;
  count?: number | null;
  usedCount?: number | null;
  createdAt?: number | null;
}

interface SharePayload {
  type: 'sub' | 'col' | 'file';
  name: string;
  displayName?: string | null;
  remark?: string | null;
  tag?: string[];
  icon?: string | null;
  isIconColor?: boolean | null;
  iconFit?: ImageFit | null;
  token?: string | null;
  'age-public-key'?: string | null;
}

interface ShareToken {
  payload: SharePayload;
  options?: {
    expiresIn?: number | string | undefined;
    expiresValue?: number | string | undefined;
    expiresUnit?: 'day' | 'month' | 'season' | 'year' | 'lifetime' | undefined;
    exp?: number | string | null | undefined;
    count?: number | string | undefined;
    usedCount?: number | string | undefined;
    mode?: 'duration' | 'datetime' | 'count' | undefined;
  }
}

type GetOne<T extends Sub | Collection | Share> = (name: string) => T;
