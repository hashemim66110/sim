export interface ProvinceConfig {
  id: string;
  name: string;
  serverId: string;
}

const STORAGE_KEY = 'sim-selected-province-v1';

export const DEFAULT_PROVINCE_ID = 'khorasan-razavi';

// Mapped from https://samyad.tvu.ac.ir/ province containers (lms11–lms25)
const RAW_PROVINCES: ProvinceConfig[] = [
  { id: 'azerbaijan-east', name: 'آذربایجان شرقی', serverId: 'lms17' },
  { id: 'azerbaijan-west', name: 'آذربایجان غربی', serverId: 'lms24' },
  { id: 'ardabil', name: 'اردبیل', serverId: 'lms19' },
  { id: 'isfahan', name: 'اصفهان', serverId: 'lms12' },
  { id: 'alborz', name: 'البرز', serverId: 'lms25' },
  { id: 'ilam', name: 'ایلام', serverId: 'lms19' },
  { id: 'bushehr', name: 'بوشهر', serverId: 'lms22' },
  { id: 'tehran', name: 'تهران', serverId: 'lms11' },
  { id: 'chaharmahal', name: 'چهارمحال و بختیاری', serverId: 'lms25' },
  { id: 'khorasan-south', name: 'خراسان جنوبی', serverId: 'lms21' },
  { id: 'khorasan-razavi', name: 'خراسان رضوی', serverId: 'lms14' },
  { id: 'khorasan-north', name: 'خراسان شمالی', serverId: 'lms24' },
  { id: 'khuzestan', name: 'خوزستان', serverId: 'lms22' },
  { id: 'zanjan', name: 'زنجان', serverId: 'lms20' },
  { id: 'semnan', name: 'سمنان', serverId: 'lms24' },
  { id: 'sistan-baluchestan', name: 'سیستان و بلوچستان', serverId: 'lms23' },
  { id: 'fars', name: 'فارس', serverId: 'lms13' },
  { id: 'qazvin', name: 'قزوین', serverId: 'lms22' },
  { id: 'qom', name: 'قم', serverId: 'lms21' },
  { id: 'kurdistan', name: 'کردستان', serverId: 'lms20' },
  { id: 'kerman', name: 'کرمان', serverId: 'lms16' },
  { id: 'kermanshah', name: 'کرمانشاه', serverId: 'lms23' },
  { id: 'kohgiluyeh', name: 'کهگیلویه و بویراحمد', serverId: 'lms17' },
  { id: 'golestan', name: 'گلستان', serverId: 'lms21' },
  { id: 'gilan', name: 'گیلان', serverId: 'lms19' },
  { id: 'lorestan', name: 'لرستان', serverId: 'lms23' },
  { id: 'mazandaran', name: 'مازندران', serverId: 'lms15' },
  { id: 'markazi', name: 'مرکزی', serverId: 'lms18' },
  { id: 'hormozgan', name: 'هرمزگان', serverId: 'lms25' },
  { id: 'hamedan', name: 'همدان', serverId: 'lms20' },
  { id: 'yazd', name: 'یزد', serverId: 'lms18' },
];

export const PROVINCES: ProvinceConfig[] = [...RAW_PROVINCES].sort((a, b) =>
  a.name.localeCompare(b.name, 'fa')
);

const PROVINCE_MAP = new Map<string, ProvinceConfig>(
  PROVINCES.map((p) => [p.id, p])
);

export function getProvinceById(id?: string | null): ProvinceConfig {
  if (id) {
    const found = PROVINCE_MAP.get(id);
    if (found) return found;
  }
  return PROVINCE_MAP.get(DEFAULT_PROVINCE_ID) ?? PROVINCES[0];
}

export function getSelectedProvinceId(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && PROVINCE_MAP.has(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_PROVINCE_ID;
}

export function setSelectedProvinceId(id: string): void {
  const valid = getProvinceById(id);
  try {
    localStorage.setItem(STORAGE_KEY, valid.id);
  } catch {
    // Ignore storage errors
  }
}

export function getSelectedProvince(): ProvinceConfig {
  return getProvinceById(getSelectedProvinceId());
}

export function getLmsBasePath(province?: ProvinceConfig): string {
  const active = province ?? getSelectedProvince();
  return `/lms/${active.serverId}`;
}

export function getLmsOrigin(province?: ProvinceConfig): string {
  const active = province ?? getSelectedProvince();
  return `https://${active.serverId}.tvu.ac.ir`;
}
