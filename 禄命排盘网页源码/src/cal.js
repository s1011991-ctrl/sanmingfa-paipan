// 历法适配器：lunar-javascript 只负责历法（日柱、节气、正月朔年），禄命规则全部自算
function makeCal(LunarLib) {
  const { Solar, LunarUtil } = LunarLib;
  const ZHI_M = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];
  const JIE_NAMES = ['立春', '惊蛰', '清明', '立夏', '芒种', '小暑', '立秋', '白露', '寒露', '立冬', '大雪', '小寒'];
  return {
    dayGZ(dt) { const d = new Date(dt.getTime() + 8 * 3600000); return Solar.fromYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), 12, 0, 0).getLunar().getEightChar().getDay(); },
    yearGZ_Lichun(dt) { const d = new Date(dt.getTime() + 8 * 3600000); return Solar.fromYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), 0).getLunar().getEightChar().getYear(); },
    yearGZ_Zhengshuo(y, m, d) { return Solar.fromYmd(y, m, d, 12, 0, 0).getLunar().getYearInGanZhi(); },
    jieList(dt) {
      const d = new Date(dt.getTime() + 8 * 3600000); const out = [];
      for (const yy of [d.getUTCFullYear() - 1, d.getUTCFullYear(), d.getUTCFullYear() + 1]) {
        const tbl = Solar.fromYmd(yy, 6, 1, 12, 0, 0).getLunar().getJieQiTable();
        JIE_NAMES.forEach((n, i) => { const t = tbl[n]; if (t) out.push({ name: n, z: ZHI_M[i], time: new Date(Date.UTC(t.getYear(), t.getMonth() - 1, t.getDay(), t.getHour() - 8, t.getMinute(), 0)) }); });
      }
      // lunar 的节气时间为 UTC+8 钟表时间；用 Date.UTC 直接换算，不依赖浏览器所在时区
      out.sort((a, b) => a.time - b.time); return out;
    }
  };
}
if (typeof module !== 'undefined') module.exports = { makeCal };
