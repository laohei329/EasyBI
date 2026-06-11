/** 大区/区域中心坐标（用于非省级维度值的地图气泡） */
export const MACRO_REGION_COORDS: Record<string, [number, number]> = {
  华东: [118.8, 32.0],
  华南: [113.3, 23.1],
  华北: [116.4, 39.9],
  华中: [114.3, 30.6],
  西南: [104.1, 30.6],
  西北: [103.8, 36.1],
  东北: [125.3, 43.9],
};

const PROVINCE_ALIASES: Record<string, string> = {
  北京: '北京市',
  天津: '天津市',
  上海: '上海市',
  重庆: '重庆市',
  河北: '河北省',
  山西: '山西省',
  辽宁: '辽宁省',
  吉林: '吉林省',
  黑龙江: '黑龙江省',
  江苏: '江苏省',
  浙江: '浙江省',
  安徽: '安徽省',
  福建: '福建省',
  江西: '江西省',
  山东: '山东省',
  河南: '河南省',
  湖北: '湖北省',
  湖南: '湖南省',
  广东: '广东省',
  海南: '海南省',
  四川: '四川省',
  贵州: '贵州省',
  云南: '云南省',
  陕西: '陕西省',
  甘肃: '甘肃省',
  青海: '青海省',
  台湾: '台湾省',
  内蒙古: '内蒙古自治区',
  广西: '广西壮族自治区',
  西藏: '西藏自治区',
  宁夏: '宁夏回族自治区',
  新疆: '新疆维吾尔自治区',
  香港: '香港特别行政区',
  澳门: '澳门特别行政区',
};

let chinaMapRegistered = false;
let chinaMapPromise: Promise<void> | null = null;

/** 注册中国地图 GeoJSON（DataV 阿里云端，首次加载后缓存） */
export async function ensureChinaMapRegistered(
  registerMap: (name: string, geoJson: object, ...rest: unknown[]) => void,
): Promise<void> {
  if (chinaMapRegistered) return;
  if (!chinaMapPromise) {
    chinaMapPromise = fetch('https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json')
      .then((r) => {
        if (!r.ok) throw new Error(`地图数据加载失败: ${r.status}`);
        return r.json();
      })
      .then((geo) => {
        registerMap('china', geo);
        chinaMapRegistered = true;
      })
      .catch((err) => {
        chinaMapPromise = null;
        throw err;
      });
  }
  return chinaMapPromise;
}

/** 维度值 → ECharts 地图省份名；大区名返回 null（走气泡） */
export function toProvinceMapName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return null;
  if (name.endsWith('省') || name.endsWith('市') || name.endsWith('自治区') || name.endsWith('特别行政区')) {
    return name;
  }
  if (PROVINCE_ALIASES[name]) return PROVINCE_ALIASES[name];
  if (MACRO_REGION_COORDS[name]) return null;
  return name;
}

export function macroRegionCoord(raw: string): [number, number] | null {
  return MACRO_REGION_COORDS[raw.trim()] ?? null;
}
