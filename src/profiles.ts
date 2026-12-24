export type Estimate = {
  magic: number;
  physical: number;
  heal: number;
  shield: number;
  seconds: number;
  stun: number;
  radius: number;
  hits: number;
};
export const fields = {
  magic: "魔法基值",
  physical: "物理基值",
  heal: "自疗基值",
  shield: "护盾基值",
  seconds: "护盾秒数",
  stun: "眩晕秒数",
  radius: "额外半径",
  hits: "段数",
};
export const empty: Estimate = {
  magic: 0,
  physical: 0,
  heal: 0,
  shield: 0,
  seconds: 4,
  stun: 0,
  radius: 0,
  hits: 1,
};
export function validEstimate(e: Estimate) {
  return (
    !!e &&
    Object.keys(empty).every((key) => {
      const k = key as keyof Estimate,
        n = e[k];
      if (!Number.isFinite(n) || n < 0) return false;
      if (k === "hits") return Number.isInteger(n) && n >= 1 && n <= 10;
      if (k === "radius") return Number.isInteger(n) && n <= 3;
      if (k === "stun" || k === "seconds")
        return n <= 15 && Number.isInteger(n * 4) && (k !== "seconds" || n > 0);
      return Number.isInteger(n) && n <= 50000;
    }) &&
    !!(e.magic || e.physical || e.heal || e.shield || e.stun)
  );
}
export const passiveItems = [
  "无尽之刃",
  "珠光护手",
  "朔极之矛",
  "鬼索的狂暴之刃",
  "大天使之杖",
  "蓝霸符",
  "水银",
  "狂徒铠甲",
  "班克斯的魔法帽",
  "海克斯科技枪刃",
];
export const profiles: Record<string, string> = {
  伊泽瑞尔: "当前目标与邻格爆炸，不含心之钢升级",
  卡尔萨斯: "击杀后递减重施，忽略施法延迟",
  阿木木: "自疗并控制最近四人，眩晕时长随星级变化",
  卡莎: "每三击发射三枚飞弹，主动叠加攻速；飞弹集中当前目标",
  辛德拉: "主目标与后排少装备目标，后方按纵向估算",
  阿狸: "六团起步，每次增加两团，十四团后范围分摊，未计移速",
  蕾欧娜: "护盾和七次削魔抗光束，附近按两格轮流命中估算",
  纳尔: "第三击强化、叠加攻速",
  塔里克: "自身与附近受伤队友获得短时护盾",
  吉格斯: "攻击附伤、目标与邻格爆炸",
  佐伊: "向最远敌人估算直线首个命中，未计背向起跳和溢伤弹射",
  拉克丝: "双目标魔法伤害、击杀回蓝",
  可酷伯: "八次自疗，每次含 1% 生命上限，不含赛季资源",
  凯南: "每秒邻格伤害，减伤为固定 7 加分星法术项",
  莉莉娅: "自疗、目标区域伤害与弱化",
  伊莉丝: "首次提升生命，后续自疗，瞄准最高输出敌人，按直线估算首个拦截者",
  韦鲁斯: "主目标与邻格混合加成物理伤害、减速",
  卡特琳娜: "邻格与单体两段伤害，不计沉醉",
  妮蔻: "三段单体伤害，不计跨局成长",
  布隆: "护盾含 10% 生命上限，邻格伤害与眩晕",
  贾克斯: "单体伤害、伤害转治疗与攻速成长",
  内瑟斯: "五次范围伤害与治疗，不计沉醉",
  雷克顿: "先增加生命，再按新生命上限的 8% 追加邻格物理伤害",
  俄洛伊: "自疗和两格直线伤害，不计任务",
  古拉加斯: "回复含 2% 生命上限，普攻附伤含 6%，计入三星 K/DA 加成",
  艾希: "六次三段强化攻击，攻速加成为固定 30% 加法术缩放 20%",
  安妮: "护盾及近似扇区伤害，不计灼烧重伤",
};
export const spells = Object.keys(profiles);
