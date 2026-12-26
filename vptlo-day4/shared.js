// VPTLO 水下机器人营 Day 4 · 水样观察记录：学生页和老师页共用的设定。
export const PAGE = 'vptlo-day4';
// 收集云函数沿用鱼翅活动那一个（只收 schema 以 labmate.marine-pcr/ 开头的记录），
// 所以这里的 schema 也用这个前缀；记录会存在 COS 的 marine-pcr/vptlo-day4/ 下面，和鱼翅的分开。
export const SCHEMA = 'labmate.marine-pcr/vptlo-day4/1';
export const COLLECT_URL = (document.querySelector('meta[name="labmate-collect"]')?.content || '').trim();

export const POINTS = {
  P1: '向阳的浅水岸边',
  P2: '背阴或较深的地方',
  P3: '水草或进水口附近'
};
export const SCOPES = ['1', '2'];

// 顺序按“一定能看到 → 大概率 → 彩蛋”。hint 是给学生对照用的一句外观描述。
export const KINDS = [
  { id: 'green', name: '绿藻', en: 'green algae', hint: '绿色，圆球、长条或细丝' },
  { id: 'diatom', name: '硅藻', en: 'diatoms', hint: '黄褐色，像小船或小盒子，有细花纹' },
  { id: 'ciliate', name: '纤毛虫', en: 'ciliates', hint: '透明，游得很快，会转圈' },
  { id: 'vorticella', name: '钟虫', en: 'Vorticella', hint: '像倒挂的小钟，下面有细柄，受惊会突然缩回' },
  { id: 'rotifer', name: '轮虫', en: 'rotifers', hint: '头上像有两个转动的小轮子，身体能伸缩' },
  { id: 'cyano', name: '蓝藻', en: 'cyanobacteria', hint: '蓝绿色，常连成串或聚成团' },
  { id: 'euglena', name: '裸藻', en: 'Euglena', hint: '绿色，梭形，会扭动、变形' },
  { id: 'amoeba', name: '变形虫', en: 'amoebae', hint: '透明，形状一直在变，移动很慢' },
  { id: 'unknown', name: '是生物，但认不出', en: 'not sure what', hint: '会动或有细胞结构，但对不上上面任何一类' }
];
export const kindName = id => (KINDS.find(k => k.id === id) || {}).name || id;

// 北京时间的日期，和云端按日期分文件夹的规则一致
export function beijingDay(t = Date.now()) {
  return new Date(t + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
export function mean(list) {
  const v = list.filter(x => typeof x === 'number' && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
