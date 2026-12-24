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
  纳尔: "第三击强化、叠加攻速",
  塔里克: "自身与附近受伤队友获得短时护盾",
  吉格斯: "攻击附伤、目标与邻格爆炸",
  佐伊: "单目标魔法伤害，不计弹射",
  拉克丝: "双目标魔法伤害、击杀回蓝",
  可酷伯: "八次周期自疗，不含赛季资源",
  凯南: "每秒邻格伤害，减伤仅取分星基值",
  莉莉娅: "自疗、目标区域伤害与弱化",
  伊莉丝: "首次提升生命，后续自疗，控制高输出目标，忽略拦截",
  韦鲁斯: "主目标与邻格混合加成物理伤害、减速",
  卡特琳娜: "邻格与单体两段伤害，不计沉醉",
  妮蔻: "三段单体伤害，不计跨局成长",
  布隆: "护盾、邻格伤害与眩晕，未计生命缩放",
  贾克斯: "单体伤害、伤害转治疗与攻速成长",
  内瑟斯: "五次范围伤害与治疗，不计沉醉",
  雷克顿: "增加生命并对邻格造成物理伤害，未计生命缩放",
  俄洛伊: "自疗和近似两格区域伤害，不计任务",
  古拉加斯: "持续回复、普攻附伤，未计队伍和生命缩放",
  艾希: "六次三段强化攻击，攻速按面板估算",
  安妮: "护盾及近似扇区伤害，不计灼烧重伤",
};
export const spells = Object.keys(profiles);
