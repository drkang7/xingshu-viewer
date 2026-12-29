/*
Protocol subset adapted from orziz/xian-web 62b869c4
MIT License

Copyright (c) 2026 orziz and Xian Web contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// zones.json
var zones_default = [
  {
    id: "abyss_outskirts",
    name: "黑渊外礁",
    x: 25,
    y: 84,
    ring: 3,
    domain: "south",
    safety: "wild",
    biome: "abyss"
  },
  {
    id: "abyss_ruins",
    name: "玄渊古墟",
    x: 40,
    y: 93,
    ring: 4,
    domain: "south",
    safety: "wild",
    biome: "abyss"
  },
  {
    id: "alchemy_hall",
    name: "百艺丹器坊",
    x: 52,
    y: 57,
    ring: 0,
    domain: "central",
    safety: "wild",
    biome: "workshop"
  },
  {
    id: "amber_lake",
    name: "流蜜湖",
    x: 87,
    y: 85,
    ring: 5,
    domain: "east",
    safety: "wild",
    biome: "valley"
  },
  {
    id: "ancient_sword_tomb",
    name: "上古剑冢",
    x: 94,
    y: 38,
    ring: 4,
    domain: "east",
    safety: "wild",
    biome: "ruins"
  },
  {
    id: "anvil_town",
    name: "炉火铁镇",
    x: 41,
    y: 60,
    ring: 1,
    domain: "south",
    safety: "wild",
    biome: "workshop"
  },
  {
    id: "aurora_bridge",
    name: "极光冰桥",
    x: 35,
    y: 1,
    ring: 5,
    domain: "north",
    safety: "wild",
    biome: "leyline"
  },
  {
    id: "azure_sword_peak",
    name: "翠微剑峰",
    x: 82,
    y: 31,
    ring: 3,
    domain: "east",
    safety: "wild",
    biome: "peak"
  },
  {
    id: "bamboo_mist_slope",
    name: "翠竹雾坡",
    x: 72,
    y: 71,
    ring: 2,
    domain: "east",
    safety: "wild",
    biome: "forest"
  },
  {
    id: "beiguan_post",
    name: "北关寒驿",
    x: 47,
    y: 33,
    ring: 1,
    domain: "north",
    safety: "safe",
    biome: "mountain"
  },
  {
    id: "black_reef_shoal",
    name: "黑礁浅滩",
    x: 19,
    y: 69,
    ring: 2,
    domain: "south",
    safety: "wild",
    biome: "port"
  },
  {
    id: "broken_star_crater",
    name: "碎星古陨坑",
    x: 6,
    y: 49,
    ring: 4,
    domain: "central",
    safety: "wild",
    biome: "altar"
  },
  {
    id: "celestial_herb_abyss",
    name: "太古药渊",
    x: 94,
    y: 59,
    ring: 4,
    domain: "east",
    safety: "wild",
    biome: "garden"
  },
  {
    id: "central_plaza",
    name: "星枢广场",
    x: 50,
    y: 50,
    ring: 0,
    domain: "central",
    safety: "safe",
    biome: "plaza"
  },
  {
    id: "cinnabar_fault",
    name: "朱砂断层",
    x: 9,
    y: 27,
    ring: 4,
    domain: "central",
    safety: "wild",
    biome: "mine"
  },
  {
    id: "cloud_step_town",
    name: "云梯山集",
    x: 80,
    y: 42,
    ring: 2,
    domain: "east",
    safety: "wild",
    biome: "town"
  },
  {
    id: "cold_iron_ridge",
    name: "寒铁矿脊",
    x: 30,
    y: 27,
    ring: 2,
    domain: "north",
    safety: "wild",
    biome: "mine"
  },
  {
    id: "coral_market_isle",
    name: "珊瑚渔墟",
    x: 12,
    y: 79,
    ring: 2,
    domain: "south",
    safety: "wild",
    biome: "port"
  },
  {
    id: "craft_valley",
    name: "天工矿壑",
    x: 41,
    y: 70,
    ring: 2,
    domain: "south",
    safety: "wild",
    biome: "mine"
  },
  {
    id: "crimson_mangrove",
    name: "赤潮红林",
    x: 30,
    y: 74,
    ring: 2,
    domain: "south",
    safety: "wild",
    biome: "valley"
  },
  {
    id: "emerald_ridge",
    name: "碧玉灵岭",
    x: 84,
    y: 65,
    ring: 3,
    domain: "east",
    safety: "wild",
    biome: "garden"
  },
  {
    id: "frost_steppe",
    name: "霜风荒原",
    x: 43,
    y: 25,
    ring: 2,
    domain: "north",
    safety: "wild",
    biome: "leyline"
  },
  {
    id: "frozen_sanctum",
    name: "玄冥古殿",
    x: 63,
    y: 8,
    ring: 4,
    domain: "north",
    safety: "wild",
    biome: "ruins"
  },
  {
    id: "gale_wasteland",
    name: "罡风戈壁",
    x: 25,
    y: 39,
    ring: 2,
    domain: "central",
    safety: "wild",
    biome: "peak"
  },
  {
    id: "glacial_pass",
    name: "玄冰天堑",
    x: 41,
    y: 16,
    ring: 3,
    domain: "north",
    safety: "wild",
    biome: "mountain"
  },
  {
    id: "glass_dunes",
    name: "琉璃沙海",
    x: 1,
    y: 27,
    ring: 5,
    domain: "central",
    safety: "wild",
    biome: "peak"
  },
  {
    id: "hanging_glacier",
    name: "悬冰瀑",
    x: 49,
    y: 5,
    ring: 5,
    domain: "north",
    safety: "wild",
    biome: "mountain"
  },
  {
    id: "herb_garden",
    name: "青岚药谷",
    x: 64,
    y: 61,
    ring: 1,
    domain: "east",
    safety: "wild",
    biome: "garden"
  },
  {
    id: "howling_peak",
    name: "啸风雪峰",
    x: 78,
    y: 17,
    ring: 3,
    domain: "north",
    safety: "wild",
    biome: "peak"
  },
  {
    id: "ice_harbor_camp",
    name: "玄冰前哨",
    x: 54,
    y: 19,
    ring: 2,
    domain: "north",
    safety: "wild",
    biome: "town"
  },
  {
    id: "ironwood_isle",
    name: "海上铁树洲",
    x: 95,
    y: 93,
    ring: 6,
    domain: "east",
    safety: "wild",
    biome: "forest"
  },
  {
    id: "jade_creek_mine",
    name: "灵溪灵石矿",
    x: 72,
    y: 49,
    ring: 2,
    domain: "east",
    safety: "wild",
    biome: "mine"
  },
  {
    id: "lingxi_town",
    name: "灵溪小镇",
    x: 63,
    y: 50,
    ring: 1,
    domain: "east",
    safety: "safe",
    biome: "town"
  },
  {
    id: "maelstrom_trench",
    name: "归墟海眼",
    x: 16,
    y: 93,
    ring: 4,
    domain: "south",
    safety: "wild",
    biome: "abyss"
  },
  {
    id: "miasma_marsh",
    name: "毒瘴古泽",
    x: 55,
    y: 81,
    ring: 3,
    domain: "south",
    safety: "wild",
    biome: "forest"
  },
  {
    id: "mist_grove",
    name: "雾蚕林",
    x: 80,
    y: 77,
    ring: 4,
    domain: "east",
    safety: "wild",
    biome: "forest"
  },
  {
    id: "misty_forest",
    name: "雾潮妖林",
    x: 55,
    y: 69,
    ring: 2,
    domain: "south",
    safety: "wild",
    biome: "forest"
  },
  {
    id: "pine_ridge",
    name: "青松矿岭",
    x: 71,
    y: 33,
    ring: 2,
    domain: "east",
    safety: "wild",
    biome: "mountain"
  },
  {
    id: "polar_sea",
    name: "无昼冰洋",
    x: 20,
    y: 1,
    ring: 6,
    domain: "north",
    safety: "wild",
    biome: "abyss"
  },
  {
    id: "qingyun_gate",
    name: "青云山门",
    x: 64,
    y: 38,
    ring: 1,
    domain: "east",
    safety: "wild",
    biome: "mountain"
  },
  {
    id: "red_smokers",
    name: "赤烟海床",
    x: 78,
    y: 96,
    ring: 5,
    domain: "south",
    safety: "wild",
    biome: "mine"
  },
  {
    id: "redstone_quarry",
    name: "赤岩灵石场",
    x: 24,
    y: 49,
    ring: 2,
    domain: "central",
    safety: "wild",
    biome: "mine"
  },
  {
    id: "root_cliff",
    name: "盘根崖",
    x: 94,
    y: 72,
    ring: 4,
    domain: "east",
    safety: "wild",
    biome: "garden"
  },
  {
    id: "shattered_glacier",
    name: "碎冰裂原",
    x: 24,
    y: 18,
    ring: 3,
    domain: "north",
    safety: "wild",
    biome: "leyline"
  },
  {
    id: "shell_strand",
    name: "贝骨滩",
    x: 56,
    y: 92,
    ring: 4,
    domain: "south",
    safety: "wild",
    biome: "port"
  },
  {
    id: "singing_wash",
    name: "鸣砂断河",
    x: 3,
    y: 38,
    ring: 4,
    domain: "central",
    safety: "wild",
    biome: "valley"
  },
  {
    id: "snow_canyon",
    name: "凛冬晶谷",
    x: 66,
    y: 17,
    ring: 3,
    domain: "north",
    safety: "wild",
    biome: "valley"
  },
  {
    id: "snow_pine_hollow",
    name: "雪松冰洼",
    x: 58,
    y: 26,
    ring: 2,
    domain: "north",
    safety: "wild",
    biome: "forest"
  },
  {
    id: "spirit_market",
    name: "星枢坊市",
    x: 42,
    y: 49,
    ring: 0,
    domain: "central",
    safety: "safe",
    biome: "market"
  },
  {
    id: "spirit_valley",
    name: "幽兰灵谷",
    x: 73,
    y: 61,
    ring: 2,
    domain: "east",
    safety: "wild",
    biome: "valley"
  },
  {
    id: "star_kiln",
    name: "坠星地炉",
    x: 5,
    y: 16,
    ring: 5,
    domain: "central",
    safety: "wild",
    biome: "altar"
  },
  {
    id: "star_observatory",
    name: "观星台坪",
    x: 49,
    y: 41,
    ring: 1,
    domain: "central",
    safety: "wild",
    biome: "mountain"
  },
  {
    id: "starfall_gorge",
    name: "落星剑峡",
    x: 84,
    y: 51,
    ring: 3,
    domain: "east",
    safety: "wild",
    biome: "peak"
  },
  {
    id: "storm_ridge",
    name: "雷云绝脊",
    x: 20,
    y: 9,
    ring: 4,
    domain: "north",
    safety: "wild",
    biome: "peak"
  },
  {
    id: "sunken_port",
    name: "沉星渡口",
    x: 28,
    y: 64,
    ring: 1,
    domain: "south",
    safety: "safe",
    biome: "port"
  },
  {
    id: "sunken_ship_grave",
    name: "沉舟雾海",
    x: 41,
    y: 81,
    ring: 3,
    domain: "south",
    safety: "wild",
    biome: "port"
  },
  {
    id: "taixu_leyline",
    name: "太虚灵脉",
    x: 36,
    y: 8,
    ring: 4,
    domain: "north",
    safety: "wild",
    biome: "leyline"
  },
  {
    id: "tea_house",
    name: "听风茶肆",
    x: 56,
    y: 44,
    ring: 0,
    domain: "central",
    safety: "wild",
    biome: "town"
  },
  {
    id: "thousand_blade_cliff",
    name: "千刃绝壁",
    x: 90,
    y: 24,
    ring: 3,
    domain: "east",
    safety: "wild",
    biome: "mountain"
  },
  {
    id: "thunder_eye",
    name: "天雷风眼",
    x: 6,
    y: 1,
    ring: 6,
    domain: "north",
    safety: "wild",
    biome: "peak"
  },
  {
    id: "tribulation_altar",
    name: "渡劫雷台",
    x: 7,
    y: 9,
    ring: 4,
    domain: "north",
    safety: "wild",
    biome: "altar"
  },
  {
    id: "venom_canyon",
    name: "百毒裂谷",
    x: 68,
    y: 81,
    ring: 3,
    domain: "south",
    safety: "wild",
    biome: "ruins"
  },
  {
    id: "vent_bay",
    name: "沸泉湾",
    x: 69,
    y: 92,
    ring: 4,
    domain: "south",
    safety: "wild",
    biome: "port"
  },
  {
    id: "west_courier_town",
    name: "西风驿镇",
    x: 33,
    y: 49,
    ring: 1,
    domain: "central",
    safety: "safe",
    biome: "town"
  },
  {
    id: "whale_deep",
    name: "沉鲸渊",
    x: 87,
    y: 96,
    ring: 6,
    domain: "south",
    safety: "wild",
    biome: "abyss"
  },
  {
    id: "wild_bazaar_ruin",
    name: "百战荒墟",
    x: 15,
    y: 49,
    ring: 3,
    domain: "central",
    safety: "wild",
    biome: "ruins"
  }
];

// model.ts
var baseZones = Object.fromEntries(zones_default.map((z) => [z.id, z]));
var list = (v) => Array.isArray(v) ? v.filter((i) => i && typeof i === "object") : [];
var text = (v, fallback = "—") => {
  if (v == null || v === "") return fallback;
  if (typeof v === "boolean") return v ? "是" : "否";
  if (typeof v === "object") {
    if (Array.isArray(v)) return v.map((t) => text(t)).join("、") || fallback;
    const o = v;
    return [o.text, o.name, o.summary, o.note, o.fenced, o.title, o.line].find((a) => typeof a === "string") || fallback;
  }
  return String(v);
};
var display = (o) => text(o.display_name_ugc?.text || o.name || o.display_name || o.title_ugc?.text || o.title || o.item_key || o.id);
var person = (r) => text(r.look.me.name, r.id);
var caption = {
  jade: "碧玉晶",
  paper: "空白书简",
  deed: "地契",
  land_deed: "地契",
  lotus: "碧水莲",
  spirit_herb: "聚灵草",
  spirit_ore: "灵矿石",
  red_copper: "赤铜",
  tea_leaf: "灵茶叶",
  star_crystal: "星髓晶",
  flesh: "鲜肉",
  wood_log: "原木",
  fine_iron: "精铁",
  material: "材料",
  weapon: "兵器",
  book: "典籍",
  pet: "灵宠",
  tool: "工具",
  pill: "丹药",
  armor: "护具",
  manual: "功法",
  artifact: "法器",
  food: "食物",
  equipment: "装备",
  plaza: "广场",
  town: "城镇",
  port: "渡口",
  valley: "山谷",
  adventure: "游历",
  central: "中枢",
  center: "中枢",
  north: "北方",
  west: "西方",
  east: "东方",
  south: "南方",
  out: "离开场所",
  xinfa: "心法",
  thunder: "雷",
  ice: "冰",
  wind: "风",
  none: "无相",
  sect: "宗门",
  guild: "商会",
  auction_house: "拍卖行",
  escort: "镖局",
  alliance: "联盟",
  custom: "自定",
  on: "开启",
  off: "关闭",
  shop: "商号",
  estate: "产业",
  human: "修士",
  ai: "修士",
  npc: "原住民",
  player: "修士",
  org: "宗门",
  plot: "地块",
  cave: "洞府",
  room: "静室",
  venue: "会馆",
  hall: "山门",
  stele: "石碑",
  garden: "药圃",
  portal: "星门",
  manage: "管理",
  market: "坊市",
  beast: "妖兽",
  resource: "资源",
  private: "私密",
  open: "开放",
  review: "审核",
  safe: "安全区",
  wild: "荒野",
  offer: "发起",
  sell: "挂卖",
  buy: "求购",
  auction: "拍卖",
  bounty: "悬赏",
  deliver: "押运",
  vow: "誓约",
  claim: "提货",
  bid: "出价",
  accept: "接受",
  settle: "结清",
  cancel: "撤销",
  active: "进行中",
  pending: "待处理",
  accepted: "已接受",
  expired: "已过期",
  settled: "已结清",
  npc_sell: "卖给商号",
  npc_buy: "向商号购买",
  meditate: "打坐",
  temper: "淬体",
  stop: "收功",
  breakthrough: "突破",
  study: "研习",
  test_root: "测灵根",
  create_manual: "创法",
  impart: "传法",
  equip: "装备",
  forget: "忘却",
  reincarnate: "转世",
  brew: "炼丹",
  forge: "炼器",
  refine: "炼材",
  breed: "育种",
  talisman: "制符",
  copy: "抄录",
  low: "文火",
  mid: "中火",
  high: "武火",
  metal: "金",
  wood: "木",
  water: "水",
  fire: "火",
  earth: "土",
  hunt: "猎妖",
  tame: "驯服",
  guard: "护卫",
  defend: "守御",
  spar: "切磋",
  rob: "劫掠",
  kill: "死斗",
  seize: "夺舍",
  siphon: "噬血",
  sacrifice: "献祭",
  pk: "斗法",
  auto: "使用",
  eat: "吞服",
  trap: "埋设机关",
  array: "布阵",
  inscribe: "落纹",
  erase: "抹纹",
  soul: "寄魂",
  join: "入门",
  leave: "退出",
  approve: "准入",
  reject: "驳回",
  grant: "授职",
  transfer: "移交",
  elect: "推举",
  steward: "任命掌柜",
  dismiss: "撤职",
  kick: "逐出",
  deposit: "捐入",
  withdraw: "支取",
  move: "行程",
  train: "修炼",
  make: "造物",
  fight: "斗法",
  look: "察看",
  use: "使用",
  give: "交付",
  take: "采集",
  trade: "面交",
  contract: "契约",
  say: "传音",
  dm: "私信",
  board: "布告",
  anonymous_dm: "匿名私信",
  anonymous_board: "匿名布告",
  male: "男修",
  female: "女修",
  unspecified: "隐匿",
  gongfa: "功法",
  magic: "术法",
  martial: "武学",
  pounce: "扑击",
  timeout: "超时",
  far: "远距",
  near: "近身",
  kill_power: "杀阵威能",
  stamina_loss: "精力震荡",
  ground_stones: "散落灵石",
  intercept: "阵机拦截"
};
var tr = (s) => Object.hasOwn(caption, s) ? caption[s] : s;
var uniqueId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("");

// api.ts
var readRoutes = /* @__PURE__ */ new Set(["health", "snapshot", "look", "contracts", "messages", "chronicle", "account/wards"]);
var actions = /* @__PURE__ */ new Set(["look", "move", "train", "use", "make", "build", "join", "give", "take", "trade", "contract", "say", "fight"]);
var extra = /* @__PURE__ */ new Set(["messages/read", "account/profile", "account/register", "account/rename", "account/bind-owner", "account/bind-code", "account/limit"]);
var ApiError = class extends Error {
  constructor(message, status = 0, code = "", uncertain = false) {
    super(message);
    this.status = status;
    this.code = code;
    this.uncertain = uncertain;
  }
};
function apiBase() {
  return location.origin + "/manual/";
}
function canonical(o) {
  if (Array.isArray(o)) return "[" + o.map(canonical).join(",") + "]";
  if (o && typeof o === "object") return "{" + Object.keys(o).sort().map((k) => JSON.stringify(k) + ":" + canonical(o[k])).join(",") + "}";
  return JSON.stringify(o);
}
var Api = class {
  pending = /* @__PURE__ */ new Map();
  registration = /* @__PURE__ */ new Map();
  forget(key) {
    for (const k of this.pending.keys()) if (k.startsWith(key + "|")) this.pending.delete(k);
  }
  clear() {
    this.pending.clear();
    this.registration.clear();
  }
  async call(key, token, path, options = {}) {
    const { params, signal } = options;
    let { body } = options;
    const post = body !== void 0;
    if (post ? !actions.has(path) && !extra.has(path) : !readRoutes.has(path)) throw new ApiError("不支持的请求。");
    const url = new URL(apiBase() + path);
    if (!post) for (const [k, v] of Object.entries(params || {})) {
      if (v !== void 0 && v !== null && v !== "" && !/token|secret|auth/i.test(k)) url.searchParams.set(k, String(v));
    }
    const headers = { Accept: "application/json" };
    Object.assign(headers, sessionHeaders(token));
    let intent = "";
    if (post) {
      headers["Content-Type"] = "application/json";
      if (actions.has(path) && !(body?.preview && (path === "train" || path === "move"))) {
        intent = key + "|" + path + "|" + canonical(body);
        const idem_key = this.pending.get(intent) || uniqueId();
        this.pending.set(intent, idem_key);
        body = { ...body, idem_key };
      }
    }
    const ctl = new AbortController();
    const cancel = () => ctl.abort();
    if (signal?.aborted) cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(cancel, options.timeout ?? 22e3);
    let response, envelope;
    try {
      response = await fetch(url, {
        method: post ? "POST" : "GET",
        headers,
        body: post ? JSON.stringify(body) : void 0,
        signal: ctl.signal,
        credentials: "omit",
        mode: "cors",
        redirect: "error",
        referrerPolicy: "no-referrer",
        cache: "no-store"
      });
      envelope = await response.json();
      if (typeof envelope?.ok !== "boolean") throw new Error();
    } catch {
      if (signal?.aborted) throw new DOMException("请求已取消", "AbortError");
      const why = ctl.signal.aborted ? "等待超时" : "连接中断或响应无效";
      throw new ApiError(why + "。请检查网络与客户端接入方式。", 0, "NETWORK", post && !body?.preview);
    } finally {
      signal?.removeEventListener("abort", cancel);
      clearTimeout(timer);
    }
    const uncertain = response.status >= 500 || [408, 429].includes(response.status) || !envelope.ok && !envelope.error?.error_code;
    if (intent && !uncertain && this.pending.get(intent) === body?.idem_key) this.pending.delete(intent);
    if (!response.ok || !envelope.ok) {
      const e = envelope.error || {};
      let message = String(e.reason || "请求失败（" + response.status + "）");
      if (e.action_hint) message += " " + String(e.action_hint);
      if (token) message = message.replaceAll(token, "[已隐去]");
      throw new ApiError(message, response.status, e.error_code || "", uncertain && post && !body?.preview);
    }
    return envelope.data ?? {};
  }
  async register(input) {
    const payload = { ...input };
    const fingerprint = canonical(input);
    if (input.invite_code) {
      const secret = this.registration.get(fingerprint) || uniqueId() + uniqueId();
      this.registration.set(fingerprint, secret);
      payload.registration_secret = secret;
    }
    const d = await this.call("register", "", "account/register", { body: payload });
    this.registration.delete(fingerprint);
    if (!d.play_token) throw new ApiError("未收到游玩凭证，请查看官方注册指引。");
    return d;
  }
};
function mergeSnapshot(before, d, panel) {
  const delta = d.snapshot || {};
  const reset = !!delta.zones || !!before?.snap?.world_epoch && !!delta.world_epoch && before.snap.world_epoch !== delta.world_epoch;
  const previous = reset ? void 0 : before;
  const snap = { ...previous?.snap, ...delta };
  if (!d.look) throw new ApiError("未取得角色。请检查凭证是否有效。", 401, "AUTH_REQUIRED");
  const moved = d.look.zone?.id && d.look.zone.id !== previous?.look?.zone?.id;
  const look = { ...previous?.look, ...d.look, here: { ...!moved && previous?.look?.here, ...d.look.here, ...d.here } };
  if (moved || d.look.more || d.look.bag) {
    delete look.catalogPage;
    delete look.catalogError;
    look.more = d.look.more || {};
  }
  if (!look.me?.id || !look.zone?.id || !snap.zones) throw new ApiError("角色快照缺少必要字段，请刷新。");
  if (before && before.look.me.id !== look.me.id) throw new ApiError("角色身份已变化，请重新连接。", 401, "AUTH_CHANGED");
  return { look, snap, panel, revision: d.revision, updated: Date.now() };
}
var to64 = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
var from64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
var enc = new TextEncoder();
async function vaultKey(pass, salt) {
  if (!crypto.subtle) throw new Error("该环境不支持本机加密，请使用 HTTPS 或本机版。");
  const base = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 6e5, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function seal(pass, roles) {
  if (pass.length < 8) throw new Error("请设置至少 8 位独立解锁口令。");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await vaultKey(pass, salt);
  const bytes = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(roles)));
  return JSON.stringify({ v: 1, salt: to64(salt), iv: to64(iv), data: to64(new Uint8Array(bytes)) });
}
async function unseal(pass, blob) {
  try {
    const o = JSON.parse(blob);
    if (o.v !== 1) throw 0;
    const key = await vaultKey(pass, from64(o.salt));
    const bytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv: from64(o.iv) }, key, from64(o.data));
    const r = JSON.parse(new TextDecoder().decode(bytes));
    if (!Array.isArray(r) || r.some((o2) => typeof o2?.token !== "string" || typeof o2?.id !== "string")) throw 0;
    return r;
  } catch {
    throw new Error("解锁失败，请检查口令及本机凭证库。");
  }
}
function sessionHeaders(token) {
  const h = { "X-Game-Intent": "manual" };
  if (token?.startsWith("linked:")) h["X-Linked-Spirit"] = token.slice(7);
  else if (token) h.Authorization = "Bearer " + token;
  return h;
}

// stream.ts
async function readStream(body, frame, heartbeat) {
  const reader = body.getReader(), decoder = new TextDecoder();
  let pending = "", event = "", data = "", id, cr = false;
  const line = (s) => {
    if (!s) {
      if (data) {
        const value2 = JSON.parse(data);
        if (value2 && typeof value2 === "object") frame(event || "message", value2, id);
      }
      event = data = "";
      id = void 0;
      return;
    }
    if (s.startsWith(":")) return;
    const split = s.indexOf(":"), field = split < 0 ? s : s.slice(0, split);
    const value = split < 0 ? "" : s.slice(split + 1).replace(/^ /, "");
    if (field === "event") event = value;
    if (field === "id" && /^\d+$/.test(value)) id = value;
    if (field === "data") data += (data ? "\n" : "") + value;
    if (data.length > 524288) throw new Error("推送记录过长");
  };
  try {
    for (; ; ) {
      const part = await reader.read();
      if (part.done) return;
      heartbeat();
      const chunk = decoder.decode(part.value, { stream: true });
      if (!chunk) continue;
      const lines = (pending + (cr && chunk.startsWith("\n") ? chunk.slice(1) : chunk)).split(/\r\n|\r|\n/);
      cr = chunk.endsWith("\r");
      pending = lines.pop();
      if (pending.length > 524288) throw new Error("推送行过长");
      for (const s of lines) line(s);
    }
  } finally {
    await reader.cancel().catch(() => {
    });
    reader.releaseLock();
  }
}
var retryDelay = (failures) => Math.min(3e4, 1e3 * 2 ** Math.min(5, failures));
function follow(token, actor, resume, onChange) {
  let stopped = false, failures = 0, retry, active;
  const connect = async () => {
    const ctl = active = new AbortController(), start = Date.now();
    let idle;
    const heartbeat = () => {
      clearTimeout(idle);
      idle = setTimeout(() => ctl.abort(), 4e4);
    };
    try {
      const url = new URL(apiBase() + "stream");
      if (resume.epoch) url.searchParams.set("world_epoch", resume.epoch);
      if (resume.cursor) url.searchParams.set("since_id", resume.cursor);
      idle = setTimeout(() => ctl.abort(), 19e3);
      const res = await fetch(url, {
        headers: { ...sessionHeaders(token), Accept: "text/event-stream" },
        signal: ctl.signal,
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer"
      });
      if (!res.ok || !res.body || !/^text\/event-stream(?:;|$)/i.test(res.headers.get("content-type") || "")) {
        await res.body?.cancel();
        return;
      }
      heartbeat();
      await readStream(res.body, (name, d, id) => {
        if (stopped || ctl.signal.aborted) return;
        if (name === "hello") {
          if (d.actor_id && d.actor_id !== actor) throw new Error("推送身份不符");
          if (resume.epoch !== d.world_epoch || d.resume_id != null) delete resume.cursor;
          resume.epoch = d.world_epoch;
          resume.cursor ??= String(d.resume_id ?? d.latest_id ?? "");
          onChange();
        } else if (name === "cursor") {
          if (Number.isSafeInteger(d.scanned_id)) resume.cursor = String(d.scanned_id);
        } else if (["world", "dm", "combat", "message"].includes(name)) {
          const next = id ?? (Number.isSafeInteger(d.id) ? String(d.id) : void 0);
          if (next && name === "world") {
            if (resume.cursor && BigInt(next) <= BigInt(resume.cursor)) return;
            resume.cursor = next;
          }
          onChange(d);
        }
      }, heartbeat);
    } catch {
    } finally {
      clearTimeout(idle);
      ctl.abort();
      if (!stopped) {
        onChange(null);
        if (Date.now() - start >= 15e3) failures = 0;
        retry = setTimeout(connect, retryDelay(failures++));
      }
    }
  };
  void connect();
  return () => {
    stopped = true;
    clearTimeout(retry);
    active?.abort();
  };
}

// estate.ts
var amount = (n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : void 0;
var record = (x) => !!x && typeof x === "object" && !Array.isArray(x);
var transferable = (it) => !it.bound && !it.starter_bound;
function extensionQuote(kind, plans, ext) {
  if (!ext) return;
  if (kind === "room") return ext;
  const garden = plans?.garden;
  if (kind !== "garden" || !record(garden?.build_items) || !record(ext.build_items)) return;
  const sum = (a, b) => amount(a) == null || amount(b) == null ? void 0 : amount(Number(a) + Number(b));
  const bill = { ...garden.build_items };
  for (const [key, n] of Object.entries(ext.build_items)) bill[key] = sum(bill[key] ?? 0, n);
  return {
    owner: ext.owner,
    build_items: bill,
    build_stones: sum(garden.build_stones, ext.build_stones),
    daily_upkeep: sum(garden.daily_upkeep, ext.daily_upkeep),
    build_sec: sum(garden.build_sec, ext.build_sec)
  };
}

// demoEstate.ts
var safeStock = { central_plaza: 6, lingxi_town: 8, spirit_market: 2, sunken_port: 5, beiguan_post: 3, west_courier_town: 4 };
var primeLots = [
  ["临水台", 360, 5, 4, 1],
  ["听松坡", 420, 5, 3, 3],
  ["栖霞涧", 520, 7, 6, 2],
  ["望月坪", 660, 8, 8, 2],
  ["落星渡", 780, 9, 6, 5],
  ["照雪峰", 960, 12, 10, 3],
  ["凝碧谷", 1180, 14, 8, 7],
  ["云海天池", 1880, 20, 15, 5]
];
var plan = (build_stones, build_items, daily_upkeep, build_sec) => ({ build_stones, build_items, daily_upkeep, build_sec });
function otherVacancies(id, visited) {
  return Object.fromEntries(Object.entries(safeStock).filter(([zone]) => zone !== id).map(([zone, n]) => [zone, visited?.get(zone)?.plots.free_std_count ?? n]));
}
function samplePlots(id) {
  const safe = baseZones[id]?.safety === "safe";
  const count = safeStock[id] ?? 4;
  return {
    total: count + primeLots.length + (safe ? 4 : 0),
    free_std_count: count,
    free_std_first: id + "_std_1",
    std_land_fee: safe ? 0 : 60,
    std_deed_price: safe ? 240 : 150,
    std_daily_tax: safe ? 3 : 2,
    free_prime: primeLots.map(([name, price, daily_tax, qi, def], i) => ({ id: id + "_prime_" + (i + 1), name, price, daily_tax, qi, def })),
    safe_vacancies: otherVacancies(id),
    crops: { spirit_herb: "聚灵草", tea_leaf: "灵茶叶", lotus: "碧水莲" },
    native_crop: "spirit_herb",
    plans: {
      cave: plan(180, { wood: 8, spirit_ore: 4 }, 6, 120),
      room: plan(90, { wood: 4, spirit_ore: 2 }, 3, 80),
      garden: plan(120, { wood: 4, spirit_herb: 2 }, 4, 90),
      hall: plan(620, { wood: 12, spirit_ore: 6, red_copper: 8 }, 14, 360),
      venue: plan(420, { wood: 16, spirit_ore: 10, jade: 3 }, 10, 240),
      portal: plan(1340, { star_crystal: 4, jade: 6, red_copper: 10, spirit_ore: 12, wood: 15, paper: 2 }, 22, 600),
      stele: plan(35, { spirit_ore: 2 }, 1, 30)
    }
  };
}
var visits = /* @__PURE__ */ new WeakMap();
function sampleVisit(r, id, create) {
  const visited = visits.get(r) ?? /* @__PURE__ */ new Map();
  visits.set(r, visited);
  visited.set(r.look.zone.id, r.look.here);
  const here = visited.get(id) ?? create(id);
  here.plots.safe_vacancies = otherVacancies(id, visited);
  return here;
}
function sampleExtension(r) {
  const { here, zone } = r.look;
  const parent = list(here.places).find((p) => p.id === zone.inside);
  delete here.plots.extension;
  if (parent?.owner && parent.kind !== "stele" && !parent.paused && !parent.under_construction && (parent.owner_id === r.id || list(r.look.me.orgs).some((o) => o.id === parent.owner_id && o.can_build))) {
    here.plots.extension = { ...plan(60, { wood: 3, spirit_ore: 1 }, 2, 45), parent_id: parent.id, owner: parent.owner };
  }
}
function consumeMaterials(items, b, required, crops) {
  const bag = items.map((it) => ({ ...it }));
  const recipe = { ...required };
  if (b.kind === "garden") {
    const crop = b.crop || "spirit_herb";
    if (!Object.hasOwn(crops, crop)) throw new Error("演练只支持本地列出的根苗。");
    delete recipe.spirit_herb;
    recipe[crop] = 2;
  }
  const custom = b.mats && Object.keys(b.mats).length;
  const used = /* @__PURE__ */ new Map();
  const selections = custom ? b.mats : recipe;
  const specific = (k) => Number(bag.some((it) => it.id === k));
  for (const [key, qty] of Object.entries(selections).sort(([a], [b2]) => specific(b2) - specific(a))) {
    if (!Number.isSafeInteger(qty) || qty < 1) throw new Error("材料数量无效。");
    let missing = qty;
    for (const it of bag) {
      if (!missing || it.kind === "deed" || it.id !== key && it.key !== key) continue;
      if ((b.parent_id || b.org_id) && !transferable(it)) {
        if (key === it.id) throw new Error("接建和公产不能投入绑定赠品。");
        continue;
      }
      const take = Math.min(it.qty, missing);
      it.qty -= take;
      missing -= take;
      used.set(it.key, (used.get(it.key) ?? 0) + take);
    }
    if (missing) throw new Error((items.find((it) => it.id === key || it.key === key)?.name || tr(key)) + " 还差 " + missing + " 份。");
  }
  if (b.kind === "garden" && b.root_id && !items.some((i) => i.id === b.root_id && i.key === (b.crop || "spirit_herb") && selections[i.id] > 0)) throw new Error("母本须为投入的同种种苗。");
  if (custom) {
    if (b.kind === "garden") {
      const crop = b.crop || "spirit_herb";
      if (used.get(crop) === 1) {
        const other = Object.keys(crops).find((k) => k !== crop && used.get(k) === 1);
        if (other) {
          recipe[crop] = 1;
          recipe[other] = 1;
        }
      }
    }
    if (used.size !== Object.keys(recipe).length || Object.entries(recipe).some(([key, n]) => used.get(key) !== n))
      throw new Error("演练请按工料表选齐全部材料，或清空自选用料。药圃第二株可换其他根苗。");
  }
  return bag.filter((it) => it.qty > 0);
}
function sampleBuild(r, b) {
  const { zone, here, me } = r.look, ps = here.plots, kind = b.kind;
  if (b.parent_id) sampleExtension(r);
  const reserve = kind === "plot", ext = b.parent_id && ps.extension;
  if (b.parent_id && (!["room", "garden"].includes(kind) || b.plot_id || !ext || zone.inside !== b.parent_id || ext.parent_id !== b.parent_id))
    throw new Error("请先进入有营建权且正常运作的母室再接建。");
  const bill = reserve ? plan(0, {}, 0, 0) : ext ? extensionQuote(kind, ps.plans, ext) : ps.plans[kind];
  if (!bill?.build_items) throw new Error("此地暂无该建筑的演练工料表。");
  if (!reserve && !b.name?.trim()) throw new Error("请填写建筑名称。");
  const orgId = ext ? ext.owner.startsWith("org:") ? ext.owner.slice(4) : "" : b.org_id;
  const org = list(me.orgs).find((o) => o.id === orgId);
  if ((kind === "hall" || orgId) && !org?.can_build) throw new Error("请选择有营建权的组织。");
  const owner = org ? "org:" + org.id : r.id;
  if (ext && ext.owner !== owner) throw new Error("没有母室的营建权。");
  const needsPlot = !ext && kind !== "stele";
  const deeds = list(org ? org.deeds : r.look.bag).filter((it) => it.deed?.zone_id === zone.id && it.deed.vacant);
  const plotId = needsPlot ? b.plot_id || !reserve && deeds[0]?.deed.plot_id || ps.free_std_first : void 0;
  const held = needsPlot && !reserve && deeds.find((it) => it.deed.plot_id === plotId);
  const prime = needsPlot && list(ps.free_prime).find((o) => o.id === plotId);
  const standard = needsPlot && plotId && plotId === ps.free_std_first && ps.free_std_count > 0;
  if (needsPlot && !held && !prime && !standard) throw new Error("地块已被占用，或未持有本地可用地契，请重新选地。");
  const land = !needsPlot || held ? 0 : prime ? prime.price : reserve ? ps.std_deed_price : ps.std_land_fee;
  const cost = land + bill.build_stones;
  const balance = org ? org.treasury_stones : me.stones - me.starter_stones;
  if (balance < cost) throw new Error((org ? "公库" : "流通灵石") + "还差 " + (cost - balance) + " 石。");
  const bag = consumeMaterials(list(r.look.bag), b, bill.build_items, ps.crops);
  if (org) org.treasury_stones -= cost;
  else me.stones -= cost;
  r.look.bag = bag;
  const placeId = "pl_" + zone.id + "_" + (here.places.length + 1);
  const charge = (org ? display(org) + "公库" : "个人") + "扣除 " + cost + " 灵石";
  if (needsPlot) {
    const tier = held ? held.deed.tier : prime ? "prime" : "std";
    const name = held ? held.deed.name : prime ? prime.name : "普通地 " + plotId.split("_").at(-1) + " 号";
    const daily_tax = held ? held.deed.daily_tax : prime ? prime.daily_tax : ps.std_daily_tax;
    if (standard) {
      ps.free_std_count--;
      ps.free_std_first = ps.free_std_count ? zone.id + "_std_" + ((safeStock[zone.id] ?? 4) - ps.free_std_count + 1) : null;
    } else if (prime) ps.free_prime = ps.free_prime.filter((o) => o.id !== plotId);
    const deed = held ? held.deed : { plot_id: plotId, zone_id: zone.id, name, tier, daily_tax, vacant: true };
    const deed_id = "it_deed_" + plotId;
    if (!held) (org ? org.deeds : bag).push({ id: deed_id, key: "land_deed", kind: "deed", name: name + "地契", qty: 1, sprite: 1, deed });
    if (reserve) return { type: "plot", plot_id: plotId, deed_id, name, tier, price: land, daily_tax, note: "演练已购入「" + name + "」地契，" + charge + "。演练不按日收税。" };
    Object.assign(deed, { vacant: false, place_id: placeId });
  }
  const place = {
    id: placeId,
    kind,
    name: b.name,
    owner,
    owner_id: org?.id || r.id,
    owner_name: display(org || me),
    plot_id: plotId || list(here.places).find((p) => p.id === b.parent_id)?.plot_id,
    parent_id: b.parent_id,
    entry_policy: b.entry_policy || "private",
    target_zone_id: b.target_zone,
    fee_bps: b.venue_fee_bps,
    crop: kind === "garden" ? b.crop || "spirit_herb" : void 0,
    ...kind === "garden" && b.cultivar ? { cultivar_ugc: { text: b.cultivar } } : {}
  };
  here.places.unshift(place);
  return {
    built: true,
    kind,
    name: b.name,
    place_id: placeId,
    plot_id: place.plot_id,
    parent_id: place.parent_id,
    crop: place.crop,
    root_id: b.root_id,
    cultivar_ugc: place.cultivar_ugc,
    land_fee: land,
    build_stones: bill.build_stones,
    note: "演练已建成「" + b.name + "」，" + charge + "及对应工料。演练跳过工期与每日养护。"
  };
}

// demo.ts
var profiles = [
  ["沈清辞", "筑基中期", 0, 86, 1280, 3560, 4800, 286, 64, 92, "木水双灵根"],
  ["林听雪", "炼气九层", 1, 74, 642, 821, 1e3, 173, 46, 62, "冰灵根"],
  ["谢长庚", "筑基初期", 2, 58, 963, 1412, 2400, 234, 76, 70, "金灵根"]
];
var stock = [
  ["spirit_herb", "聚灵草", "material", 16, 4],
  ["spirit_ore", "灵矿石", "material", 8, 13],
  ["jade", "碧玉晶", "material", 3, 5],
  ["sword", "青霜剑", "weapon", 1, 3],
  ["nourish", "回元丹", "pill", 6, 6],
  ["talisman", "破妄符", "talisman", 4, 7],
  ["wood", "灵木薪", "material", 21, 14],
  ["scroll", "青云心法", "manual", 1, 1],
  ["cauldron", "紫铜丹炉", "tool", 1, 2],
  ["red_copper", "赤铜", "material", 13, 13],
  ["tea_leaf", "灵茶叶", "material", 12, 4],
  ["lotus", "碧水莲", "material", 5, 0],
  ["guard", "护身符", "talisman", 3, 7],
  ["manual", "凌虚步", "manual", 1, 1],
  ["pet", "霜华灵狼", "pet", 1, 12],
  ["paper", "空白书简", "book", 2, 1]
];
function sampleHere(id) {
  const safe = baseZones[id]?.safety === "safe";
  const places = safe ? [
    { id: "pl_cloud", name: "青云别院", kind: "cave", owner: "org:org_cloud", owner_id: "org_cloud", owner_name: "青云宗", entry_policy: "open", note: "山风入室，适合静心修行。" },
    { id: "pl_star", name: "观星楼", kind: "venue", entry_policy: "open", fee_bps: 100, note: "道友在此互通有无，可托管契约。" },
    { id: "pl_road", name: "问道碑", kind: "stele", note: "记有一位散修的山河见闻。" },
    { id: "pl_portal", name: "流云星门", kind: "portal", entry_policy: "open", target_zone_id: "lingxi_town" },
    { id: "pl_garden", name: "百草药庐", kind: "garden", entry_policy: "private" }
  ] : [{ id: "pl_road", name: "山行古碑", kind: "stele", note: "沿溪入谷，留意水边兽踪。" }];
  const people = [
    { id: "npc_yun", name: "云游子", kind: "shop", face: 4, realm: "筑基后期", demeanor: "出售基础物资" },
    { id: "p_ning", name: "宁晚棠", kind: "human", face: 3, realm: "炼气八层", demeanor: "正翻阅古卷" },
    { id: "p_su", name: "苏望舒", kind: "human", face: 5, realm: "筑基初期", demeanor: "研习丹道" },
    { id: "p_mo", name: "墨离", kind: "human", face: 2, realm: "金丹初期", demeanor: "静坐调息" }
  ];
  const pools = [
    { id: "pool_herb", name: "聚灵草", type: "resource", stock: 16, max: 30, work_sec: 20, stamina_per_unit: 4, qi_sign: true },
    { id: "pool_wood", name: "灵木薪", type: "resource", stock: 25, max: 40, work_sec: 35, stamina_per_unit: 6 },
    { id: "pool_vein", name: "灵石矿脉", type: "resource", stock: 6, max: 12, work_sec: 50, stamina_per_unit: 8, stone_yield: 3, disturbs: "霜牙狼" },
    { id: "pool_wolf", name: "霜牙狼", type: "beast", stock: 3, max: 8, threat: "势均力敌", power: 268 },
    { id: "pool_fox", name: "赤尾灵狐", type: "beast", stock: 2, max: 5, threat: "略占上风", power: 226 }
  ];
  for (const p of places) if (p.kind !== "stele") Object.assign(p, { plot_id: id + "_" + p.id });
  return { places, people: safe ? people : people.slice(1, 2), pools: safe ? [] : pools, ground: safe ? [] : [{ id: "it_drift", name: "散落的灵木薪", qty: 2 }], arrays: [], plots: samplePlots(id) };
}
var makeZone = (id) => ({
  ...baseZones[id],
  protected: baseZones[id].safety === "safe",
  qi_feel: "充盈",
  root_test_cost: 20,
  neighbors: Object.values(baseZones).filter((z) => z.id !== id).sort((a, b) => Math.hypot(a.x - baseZones[id].x, a.y - baseZones[id].y) - Math.hypot(b.x - baseZones[id].x, b.y - baseZones[id].y)).slice(0, 5).map((z) => ({ ...z, cost: 6 }))
});
var messages = [
  { id: 1, at: "09:34", from_name: "宁晚棠", from_id: "p_ning", ugc: { text: "可有道友同去青岚药谷？" }, face: 3 },
  { id: 2, at: "09:35", from_name: "墨离", from_id: "p_mo", ugc: { text: "我在问道碑旁，稍候便到。" }, face: 2 },
  { id: 3, at: "09:36", from_name: "苏望舒", from_id: "p_su", ugc: { text: "新炼了一炉回元丹，欢迎来坊市看看。" }, face: 5 }
];
var events = [
  ["09:36", "market", "星枢坊市", "一批聚灵草已在坊市挂牌求购。"],
  ["09:33", "train", "青云山门", "一位修士破境成功，踏入筑基之境。"],
  ["09:28", "fight", "幽兰灵谷", "霜牙狼现身谷中，过往修士请留意。"],
  ["09:24", "make", "百艺丹器坊", "丹炉初开，清香四溢。"],
  ["09:18", "adventure", "沉星渡口", "商船抵岸，带来了新的矿材。"],
  ["09:10", "train", "星枢广场", "云游子正与众人论道。"]
].map(([at, kind, where, summary], id) => ({ at, kind, where, summary, id }));
var orgs = [{ id: "org_cloud", name: "青云宗", members_count: 18, charter: "同参山河，互助修行。", entry_policy: "review" }, { id: "org_alchemy", name: "百草堂", members_count: 8, charter: "切磋丹道，采药行医。", entry_policy: "open" }];
var contracts = [["聚灵草", "spirit_herb", "buy", 5, 60], ["灵矿石", "spirit_ore", "sell", 3, 45], ["破妄符", "talisman", "auction", 1, 32], ["灵茶叶", "tea_leaf", "deliver", 10, 26]].map(([item, key, template, qty, price], i) => ({
  id: "ct_sample" + i,
  creator_id: "p_mo",
  template,
  title_ugc: { text: item },
  terms: { item_key: key, qty, total_price: price },
  status: "active",
  zone_id: "central_plaza",
  delivery_zone: i === 3 ? "lingxi_town" : "central_plaza",
  escrow_stones: template === "buy" ? price : 0
}));
function examples() {
  return profiles.map(([name, realm, face, stamina, stones, qi, max, power, physique, soul_power, root], i) => {
    const id = "demo_" + (i + 1), zone = makeZone("central_plaza");
    const me = { id, name, realm, stamina, max_stamina: 100, stones, starter_stones: 30, qi, qi_max: max, rate_h: 24, physique, soul_power, power, root, life: 126, sha: 0, cult: i === 1, orgs: [{ ...orgs[0], can_build: true, treasury_stones: 2600, deeds: [] }], intuition_available: true };
    const bag = stock.map(([key, name2, kind, qty, sprite], n) => ({ id: "it_" + key, name: name2, kind, key, qty, sprite, eq: n === 3, ...key === "jade" ? { stored_qi: 120, qi_capacity: 180 } : {}, condition: n === 3 ? 98 : void 0, ...n === 0 ? { props: { wood: 18, water: 3 }, val: 21 } : {} }));
    const snap = structuredClone({
      zones: baseZones,
      version: "演练",
      world_time: "演练 09:36",
      world_epoch: "sample",
      population: 128,
      events,
      places: [{ id: "pl_lingxi", name: "灵溪星门", kind: "portal", zone_id: "lingxi_town" }, { id: "pl_market", name: "百宝阁", kind: "venue", zone_id: "spirit_market" }],
      item_names: Object.fromEntries(stock.map(([key, name2]) => [key, name2])),
      zone_counts: Object.fromEntries(Object.keys(baseZones).map((z, k) => [z, { population: z === "central_plaza" ? 12 : k % 7 }])),
      orgs,
      contracts,
      board: messages.map((m) => ({ ...m, sender_name: m.from_name, sender_id: m.from_id }))
    });
    snap.orgs[0] = me.orgs[0];
    Object.assign(snap.orgs[1], { pending: "app_herb_" + id });
    Object.assign(me, { recent_evidences: [
      { id: "ev_deal_" + id, name: "坊市成交凭证", subject_id: id, target_id: "p_ning", at: "09:20" },
      { id: "ev_meet_" + id, name: "同地相遇记录", subject_id: id, target_id: "p_su", at: "09:31" }
    ] });
    const demoLetters = [{ ...messages[0], channel: "dm", unread: true, ugc: { text: name + "，我已到问道碑旁，要一起去采药吗？" } }, { ...messages[2], channel: "dm", unread: false, ugc: { text: "丹炉已开，路过时记得来取药。" } }];
    return { id, key: id, demo: true, face, snap, look: { zone, me, here: sampleHere(zone.id), bag, manuals: [{ id: "man_1", name: "青云心法", pages: 10, comprehension: 84, equipped: true }, { id: "man_2", name: "凌虚步", pages: 8, comprehension: 45 }], messages: structuredClone(messages), demoLetters, unread_dms: 1 }, logs: [{ at: "09:36", title: "游历演练", message: "示例角色与物品仅在本页有效。", ok: true }], updated: Date.now(), panel: "here" };
  });
}

// practice.ts
function startPractice(r) {
  if (!r.demo || r.look.combat) return;
  const self = r.id;
  const foe = "sample_wolf";
  r.look.combat = {
    drill: true,
    id: uniqueId(),
    round: 1,
    remaining: 60,
    source: "hunt",
    range: "far",
    momentum: 0,
    submitted: false,
    effort_paid: 0,
    focus_effort: 4,
    members: [{ id: self, name: r.look.me.name, ward: 1 }, { id: foe, name: "霜牙狼", beast: true, ward: 1 }, { id: "sample_friend", name: "云间客", joins: 2, ward: 0.84 }],
    manuals: [
      { id: "sample_breeze", name: "清风剑诀", attack: 12, guard: 5, stride: 8, slots: 3, effort: 3, charge: 1, elements: { wood: 1 } },
      { id: "sample_river", name: "归流心法", attack: 6, guard: 12, stride: 5, slots: 3, effort: 2, charge: 2, elements: { water: 1 } }
    ]
  };
  r.battleUntil = Date.now() + 6e4;
  delete r.look.last_round;
  r.look.practiceHistory = [];
}
function endPractice(r) {
  if (!r.demo || !r.look.combat?.drill) return;
  delete r.look.combat;
  delete r.battleUntil;
}
function practiceStep(r, path, b) {
  if (!r.demo || !r.look.combat?.drill) throw new Error("当前并非演练交锋。");
  const l = r.look, c = l.combat;
  const mode = path === "move" ? "move" : path === "use" ? "use" : b.mode;
  if (!["hunt", "guard", "defend", "use", "move", "timeout"].includes(mode)) throw new Error("此演练提供猎妖、守御、援护、用物与突围示例。");
  const [self, foe, ally] = c.members;
  const guarded = mode === "guard", defend = mode === "defend", attack = mode === "hunt", timeout = mode === "timeout", escape = mode === "move";
  const options = list(c.manuals).find((m) => m.id === b.manual_id);
  const count = options?.slots || 2;
  const dice = Array.from({ length: count }, (_, i) => !timeout && (i === 0 || i < b.focus || i === 2));
  const blocked = defend || guarded || escape;
  const incoming = guarded ? ally : self;
  const before = self.ward;
  if (attack) foe.ward = [0.66, 0.31, 0][c.round - 1];
  if (!escape) self.ward = defend ? self.ward : Math.max(0.12, before - (timeout ? 0.26 : guarded ? 0.09 : 0.14));
  if (!blocked) {
    l.active_effects = { ...l.active_effects, injured_min_left: 3, body_strain: 2 };
    r.effectsAt = Date.now();
  }
  const player = {
    id: self.id,
    mode,
    timeout,
    targets: b.target_id ? [b.target_id] : [],
    manuals: options ? [options.name] : [],
    dice,
    successes: dice.filter(Boolean).length,
    perfect: dice.every(Boolean),
    ward: self.ward,
    hits: attack ? [{ target: foe.id, blocked: false, impact: 0.32 }] : [],
    item_id: b.item_id
  };
  if (escape) Object.assign(player, { escape: true, chance: 0.86 });
  const enemy = {
    id: foe.id,
    mode: "pounce",
    targets: [incoming.id],
    dice: [true, false, true],
    successes: 2,
    ward: foe.ward,
    hits: [{ target: incoming.id, blocked, impact: blocked ? 0 : 0.14, intercepted: guarded ? { [self.id]: 0.09 } : {}, pursuit: escape }]
  };
  const finished = c.round >= 3 || escape;
  const last = { round: c.round, range: c.range, finished, actions: [player, enemy], drill: true };
  l.last_round = last;
  l.practiceHistory = [last, ...list(l.practiceHistory)];
  if (finished) endPractice(r);
  else {
    c.last_round = last;
    c.round++;
    c.range = "near";
    c.momentum = defend ? 2 : 1;
    c.effort_paid = Math.max(c.effort_paid, (options?.effort || 2) + (b.focus || 0) * 4);
    r.battleUntil = Date.now() + 6e4;
  }
  if (finished && attack) return { note: "三轮演练完成。", last_round: last, won: true, beast: foe.name, loot_stones: 12, body_gained: 2, drops: [{ display_name: "霜狼皮", gained_qty: 1 }] };
  return { note: finished ? "演练结束，可展开本次的逐轮战报。" : "本轮演练已结算。", last_round: last };
}

// demoActions.ts
function demoRead(r, path, q) {
  const { look: l, snap: s } = r;
  if (path === "messages") {
    const n = Math.max(1, Math.min(50, Number(q.limit) || 50));
    const rows2 = q.channel === "room" ? list(l.messages) : q.channel === "board" ? [...list(s.board)].reverse() : list(l.demoLetters).filter(
      (m) => m.channel === q.channel && (q.channel !== "org" || m.to_id === q.org_id) && (!q.unread || m.unread)
    );
    return {
      world_epoch: "sample",
      unread_only: !!q.unread,
      messages: q.unread ? rows2.slice(0, n) : rows2.slice(-n)
    };
  }
  if (path === "contracts")
    return {
      contracts: list(s.contracts).filter(
        (c) => (!q.zone || c.zone_id === q.zone) && (!q.mine || c.creator_id === r.id) && (!q.place || c.place_id === q.place)
      )
    };
  if (path === "account/wards") return { wards: [] };
  if (path === "chronicle") return { events: s.events };
  if (q.target === "npc_yun" && list(l.here.people).some((o) => o.id === q.target))
    return {
      id: "npc_yun",
      name: "云游子",
      npc_shop: {
        owner_org_id: "org_cloud",
        can_appoint_steward: true,
        steward_id: "demo_3",
        sell_prices: { tea_leaf: 6, spirit_herb: 8, spirit_ore: 12 }
      },
      npc_stock: { tea_leaf: 12, spirit_herb: 16, spirit_ore: 8 },
      npc_lots: [{ id: "it_shelf", key: "jade", display_name: "月华玉佩", unit: 50, qty: 1 }]
    };
  if (q.target === "org_cloud")
    return {
      ...s.orgs[0],
      members: profiles.map(([name, realm], n) => ({ name, realm, actor_id: "demo_" + (n + 1) })),
      applications: [
        { id: "petition_mo", actor_id: "p_mo", name: "墨离" },
        { id: "petition_su", actor_id: "p_su", name: "苏望舒" }
      ]
    };
  if (q.target === "pl_cloud" && list(l.here.places).some((o) => o.id === q.target))
    return {
      ...list(l.here.places).find((o) => o.id === q.target),
      vault_stones: 310,
      vault_items_pages: 2,
      vault_items_page: q.page || 1,
      vault_items_total: 8,
      vault_items: stock.slice(q.page === 2 ? 6 : 0, q.page === 2 ? 8 : 6).map(([key, name, kind, qty]) => ({ id: "it_vault_" + key, key, name, kind, qty }))
    };
  if (q.target === "p_ning" && list(l.here.people).some((o) => o.id === q.target))
    return {
      ...list(l.here.people).find((o) => o.id === q.target),
      visible_items: stock.slice(0, 8).map(([key, name, kind, qty]) => ({ id: "it_ning_" + key, key, name, kind, qty }))
    };
  if (q.plan)
    return {
      plan: q.plan,
      note: "示例推演只展示操作流程。接入角色后读取正式服数据。",
      ...q.plan === "fight" ? { pools: l.here.pools } : q.plan === "market" ? { contracts: s.contracts } : q.plan === "make" ? { bag: l.bag } : q.plan === "move" ? { neighbors: l.zone.neighbors } : { me: l.me, manuals: l.manuals }
    };
  if (!q.target || q.target === r.id) return l;
  const ps = l.here.plots;
  if (ps?.free_std_first === q.target)
    return {
      id: q.target,
      name: "普通空地",
      price: ps.std_deed_price,
      daily_tax: ps.std_daily_tax,
      land_fee: ps.std_land_fee
    };
  const item = [
    ...Object.values(l.here).flat(),
    ...list(ps?.free_prime),
    ...list(l.bag),
    ...list(s.orgs),
    ...list(s.contracts)
  ].find((o) => o.id === q.target);
  if (!item && baseZones[q.target]) return baseZones[q.target];
  if (!item) throw new Error("演练中查不到这个对象。");
  return item;
}
function demoWrite(r, path, b, allies = []) {
  const l = r.look, m = l.me, h = l.here;
  if (path === "messages/read") {
    if (b.world_epoch !== r.snap.world_epoch) throw new Error("来信已过期，请重新收信。");
    for (const m2 of list(l.demoLetters)) if (m2.channel === "dm" && b.ids.includes(m2.id)) m2.unread = false;
    l.unread_dms = list(l.demoLetters).filter((m2) => m2.channel === "dm" && m2.unread).length;
    return { note: "已读" };
  }
  if (path === "move" && b.preview) {
    const z = baseZones[b.dest];
    if (!z) throw new Error("没有这个示例地域。");
    const cost = r.look.zone.id === z.id ? 0 : 6;
    return {
      route: cost ? [{ ...z, cost }] : [],
      ready: cost > 0 && m.stamina >= cost,
      stamina_cost: cost,
      note: "演练行程。真实路线、消耗及风险以服务器推演为准。"
    };
  }
  if (path === "train" && b.preview)
    return { note: "这是突破流程演示。正式服将返回当前条件与风险。", realm: m.realm, qi: m.qi, mats: b.mats };
  if (l.combat?.drill && ["fight", "move", "use"].includes(path)) return practiceStep(r, path, b);
  if (path === "build" && !["org", "manage"].includes(b.kind)) return sampleBuild(r, b);
  if (path === "join" && b.action === "leave" && b.target_id) {
    const org = list(r.snap.orgs).find((o) => o.id === b.org_id && o.pending === b.target_id);
    if (!org) throw new Error("拜帖已失效。");
    delete org.pending;
    return { note: "已撤回向" + org.name + "投递的拜帖。" };
  }
  if (path === "move") {
    if (b.dest === "out") delete l.zone.inside;
    else if (baseZones[b.dest]) {
      l.here = sampleVisit(r, b.dest, sampleHere);
      l.zone = makeZone(b.dest);
      m.stamina = Math.max(m.stamina - 6, 0);
    } else {
      const p = list(h.places).find((p2) => p2.id === b.dest);
      const allowed = p && (p.owner_id === r.id || list(m.orgs).some((o) => o.id === p.owner_id && o.can_build));
      if (!p || !allowed && ["org", "private"].includes(p.entry_policy)) throw new Error("门禁未开放。");
      l.zone.inside = p.id;
    }
    sampleExtension(r);
    m.cult = false;
    return {
      zone_name: l.zone.name,
      note: b.dest === "out" ? "已离开场所。" : l.zone.inside ? "已进入场所。" : "抵达" + l.zone.name + "。"
    };
  }
  if (path === "train") {
    if (b.action === "meditate") m.cult = true;
    if (b.action === "stop") m.cult = false;
    if (b.action === "equip") for (const a of list(l.manuals)) a.equipped = a.id === b.manual_id;
    if (b.action === "forget") {
      const idx = list(l.manuals).findIndex((a) => a.id === b.manual_id);
      if (idx < 0) throw new Error("尚未掌握此功法。");
      const [removed] = l.manuals.splice(idx, 1);
      return {
        action: "forget",
        manual_id: removed.id,
        name: removed.name,
        forgotten: true,
        former_comprehension: removed.comprehension ?? 0,
        was_equipped: !!removed.equipped,
        note: "已演示散去《" + display(removed) + "》识海印记，释放识海负荷。"
      };
    }
    if (b.action === "study")
      return {
        note: "观照天地，感知本地灵气。",
        qi_feel: l.zone.qi_feel,
        地气: { 金: 17, 木: 28, 水: 24, 火: 10, 土: 21 }
      };
    if (b.action === "test_root") return { note: "灵根为" + m.root, root_name: m.root };
    return {
      note: { meditate: "开始打坐，可随时收功。", stop: "已收功。" }[b.action] || "已演示「" + tr(b.action) + "」提交。"
    };
  }
  if (path === "fight" && b.mode === "guard") {
    m.guarding = b.target_id === "stop" ? "" : b.target_id;
    return { note: m.guarding ? "已登记随行护卫。" : "已解除护卫。" };
  }
  if (path === "take") {
    const p = list(h.pools).find((p2) => p2.id === b.target_id && p2.type === "resource");
    if (p) {
      const qty = b.qty ?? 1;
      if (!Number.isSafeInteger(qty) || qty < 1) throw new Error("请填写正整数数量。");
      if (p.stock < qty) throw new Error("余量不足。");
      const stamina_cost = p.stamina_per_unit * qty;
      if (m.stamina < stamina_cost) throw new Error("采集精力不足。");
      const last = { action: "harvest", pool_id: p.id, qty, stamina_cost, stock_left: p.stock - qty };
      if (p.stone_yield != null) {
        last.stones_minted = p.stone_yield * qty;
        m.stones += last.stones_minted;
      } else {
        const template = stock.find(([, name2]) => name2 === p.name);
        if (!template) throw new Error("暂无此类演练物品。");
        const [key, name, kind, , sprite] = template, id = "it_" + key;
        const item = list(l.bag).find((i) => i.id === id);
        if (item) item.qty += qty;
        else l.bag.push({ id, name, key, kind, sprite, qty });
        last.item = { id, display_name: name, gained_qty: qty };
      }
      p.stock = last.stock_left;
      m.stamina -= stamina_cost;
      last.note = "演练立即结算，采集 " + display(p) + " ×" + qty + (last.stones_minted ? "，获得 " + last.stones_minted + " 灵石" : "") + "。";
      l.last_harvest = last;
      return last;
    }
  }
  if (path === "use") {
    const it = list(l.bag).find((i) => i.id === b.item_id);
    if (it && (b.mode === "equip" || b.mode === "auto" && ["weapon", "pet", "tool"].includes(it.kind))) {
      it.eq = !it.eq;
      return { note: it.eq ? "已装备。" : "已卸下。" };
    }
  }
  if (path === "say") {
    const anonymous = b.channel.startsWith("anonymous_"), channel = b.channel.replace(/^anonymous_/, "");
    const ids = channel === "dm" ? String(b.target_id || "").split(/[,，]/).map((s) => s.trim()).filter(Boolean) : [b.target_id];
    let id = Math.max(
      3,
      ...[r, ...allies].filter((a) => a.demo).flatMap((a) => [
        a.look.messages?.at(-1)?.id || 0,
        a.snap.board?.[0]?.id || 0,
        a.look.demoLetters?.at(-1)?.id || 0
      ])
    );
    const author = { from_name: person(r), from_id: r.id, face: r.face };
    for (const targetId of ids) {
      id += 1;
      const recipient = channel === "dm" ? allies.find((a) => a.demo && a !== r && a.id === targetId) : void 0;
      const name = recipient ? person(recipient) : list(l.here.people).find((p) => p.id === targetId)?.name;
      const minutes = 9 * 60 + 36 + id - 3;
      const at = [Math.floor(minutes / 60) % 24, minutes % 60].map((k) => String(k).padStart(2, "0")).join(":");
      const content = {
        id,
        at,
        channel,
        anonymous,
        ugc: { text: b.text },
        cited_evidence: b.evidence_id ? { id: b.evidence_id } : void 0
      };
      const entry = { ...content, ...author, outgoing: true, to_id: targetId, to_name: name };
      if (channel === "room") l.messages.push(entry);
      else if (channel === "board") r.snap.board.unshift({ ...entry, sender_name: person(r), sender_id: r.id });
      else l.demoLetters = [...list(l.demoLetters), entry];
      if (recipient) {
        const inbox = recipient.look;
        inbox.demoLetters = [
          ...list(inbox.demoLetters),
          { ...content, ...anonymous ? {} : author, outgoing: false, unread: true }
        ];
        inbox.unread_dms = (inbox.unread_dms || 0) + 1;
      }
    }
    r.updated = Date.now();
    return {
      recipients: channel === "dm" ? ids : void 0,
      note: channel === "dm" && ids.length > 1 ? "已放入本页演练记录（群发 " + ids.length + " 人），未发送到外部。" : "已放入本页演练记录，未发送到外部。"
    };
  }
  if (path === "account/rename") m.name = b.new_name;
  if (path === "account/profile") Object.assign(m, b);
  if (path === "make")
    return {
      note: "已记录一次造物示例。",
      experiment: { mode: b.mode, mats: b.mats, fire_mode: b.fire_mode, zone: l.zone.name }
    };
  if (path === "look") return { ...demoRead(r, path, b), note: "已完成察看演示。" };
  return { note: "已演示操作流程，未执行正式服结算。", ...b };
}

// catalog.ts
var groups = ["bag", "people", "places", "ground", "pools", "arrays", "orgs"];
var rows = (look, k) => k === "bag" ? look.bag : k === "orgs" ? look.me?.orgs : look.here?.[k];
var pendingLists = (look) => groups.filter((k) => Number(look.more?.[k]) > 0);
async function expandVisible(r, read, batch = 6) {
  const prior = r.look;
  const next = { ...prior, here: { ...prior.here }, me: { ...prior.me }, more: { ...prior.more } };
  let page = Number(prior.catalogPage || 0), wanted = pendingLists(prior);
  if (!Array.isArray(prior.bag) && !wanted.includes("bag")) wanted.push("bag");
  const known = /* @__PURE__ */ new Map();
  do {
    const d = await read(++page);
    if (d.me?.id !== r.id || d.zone?.id !== prior.zone.id || (d.zone.inside || "") !== (prior.zone.inside || "") || d.page != null && Number(d.page) !== page) {
      throw new Error("角色、位置或页次已变化，请刷新后重新查看。");
    }
    for (const k of wanted) {
      const fresh = rows(d, k);
      if (!Array.isArray(fresh)) throw new Error("未取得完整清单，请稍后重试。");
      const previous = page === 1 ? [] : list(rows(next, k));
      const key = (o) => k === "orgs" ? o.org_id || o.id : o.id;
      const seen = known.get(k) || new Set(previous.map(key));
      known.set(k, seen);
      const result = [...previous];
      for (const o of list(fresh)) {
        const id = key(o);
        if (!id || seen.has(id)) throw new Error("翻页时清单发生变化，请刷新后重试。");
        seen.add(id);
        result.push(o);
      }
      if (!fresh.length && Number(d.more?.[k]) > 0) throw new Error("这页未返回条目，请刷新后重试。");
      if (k === "bag") next.bag = result;
      else if (k === "orgs") next.me.orgs = result;
      else next.here[k] = result;
      next.more[k] = Number(d.more?.[k] || 0);
    }
    wanted = pendingLists(next);
  } while (wanted.length && --batch > 0);
  next.catalogPage = wanted.length ? page : 0;
  delete next.catalogError;
  return next;
}
export {
  Api,
  demoRead,
  demoWrite,
  endPractice,
  examples,
  expandVisible,
  follow,
  mergeSnapshot,
  seal,
  startPractice,
  unseal
};
