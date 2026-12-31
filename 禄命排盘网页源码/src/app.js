/* ---------- 页面逻辑（主页 → 命盘 → 神煞 / 宫位和六亲） ---------- */
const CITIES = [];
const E = s => String(s).padStart(2, '0');
const cal = makeCal({ Solar, LunarUtil });
const FY = {
  names: ['本主', '损气', '食神', '杂神', '财神', '干合', '鬼', '官印', '倒食', '生气'],
  mean: ['本身，论谁的发用就以谁为头', '同我而异阴阳，分我之气', '我生，同阴阳', '我生，异阴阳', '我克，同阴阳', '我克，异阴阳，又与头干相合', '克我，同阴阳', '克我，异阴阳', '生我，同阴阳', '生我，异阴阳'],
  koujue: '不拘十干为头（但是十干皆为一数），二损三食四杂求（二损气，三食神，四杂神），见五便为财神用，六合吉庆有来由（六干合），遇七鬼名多厄滞，八呼官印六阴收（阳干八位官印），见九倒食无嘉会，十为生气福千秋（阴干第八，阳干第十）。',
  lun: '凡看命，先详月干好弱；既有好干，即令日干贡助；既日干好，即令时干贡助，更不出此发用。若月干不好，急令日干克去月干者为上。盖吉者要升，凶者要除。',
};
const NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const pos = (g, head) => LM.fyPos(g, head);
// ---- 五行颜色 ----
const COL = { 金: '#B8860B', 水: '#1E6FD9', 火: '#D7263D', 木: '#2E9E4F', 土: '#8B5A2B' };
const GE5 = ['木', '火', '土', '金', '水'];
const GCHARS = '甲乙丙丁戊己庚辛壬癸';
const gE = g => GE5[Math.floor(LM.gi(g) / 2)];
const zE = z => LM.ELEM_OF_ZHI[LM.zi(z)];
const eTag = (e, txt) => `<span class="wx" style="color:${COL[e]}">${txt}</span>`;
// 任意文本里出现的 22 个干支字：按五行上色，并在右上角标阴/阳
const paint = (s, sup) => String(s).replace(/[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]/g, c => { const isG = GCHARS.includes(c); const e = isG ? gE(c) : zE(c); if (!sup) return `<span class="wx" style="color:${COL[e]}">${c}</span>`; const yang = (isG ? LM.gi(c) : LM.zi(c)) % 2 === 0; return `<span class="wx" style="color:${COL[e]}">${c}<sup class="yy">${yang ? '阳' : '阴'}</sup></span>`; });
const nyPaint = (p) => eTag(p.nyE, p.nayin);
// ---- 关系 ----
const SHENG5 = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }, KE5 = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
// 天干之间只论合、生、克（三命法：天干不论冲，冲只在地支）
const ganRel = (a, b) => { const A = gE(a), B = gE(b); if (LM.GAN[(LM.gi(a) + 5) % 10] === b) return '干合'; if (A === B) return a === b ? '比和' : '同类'; if (SHENG5[A] === B) return `${a}生${b}`; if (SHENG5[B] === A) return `${a}受${b}生`; if (KE5[A] === B) return `${a}克${b}`; return `${a}受${b}克`; };
// 把 ganRel 的结果排成「谁 生/克/合 谁」，只写干名本身
const ganPhrase = (a, b, x) => { const A = paint(a), B = paint(b); return x === '干合' ? `${A} 合 ${B}` : x.includes('受') ? `${B} ${x[3]} ${A}` : `${A} ${x[1]} ${B}`; };
// 地支关系按力量从大到小排列：三会、三合、六合、六冲、三刑、六害、六破
const zhiRel = (a, b) => { const t = []; const h = LM.heIdx(a); if (LM.SAN_HUI.some(s => s.includes(a) && s.includes(b)) && a !== b) t.push('三会（半）'); if (h === LM.heIdx(b) && a !== b) t.push('三合' + LM.SAN_HE_NAME[h].slice(0, 1) + '局（半）'); if (LM.LIU_HE[a] === b) t.push('合'); if (LM.CHONG(a) === b) t.push('冲'); if ((LM.XING[a] || []).includes(b)) t.push(a === b ? '自刑' : '刑'); if (LM.HAI[a] === b) t.push('害'); if (LM.PO[a] === b) t.push('破'); return t; };
const juCheck = zs => { const out = []; LM.SAN_HE.forEach((g, i) => { if (g.every(z => zs.includes(z))) out.push(`三合${LM.SAN_HE_NAME[i]}全`); }); LM.SAN_HUI.forEach((g, i) => { if (g.every(z => zs.includes(z))) out.push(`三会${['东方木', '南方火', '西方金', '北方水'][i]}全`); }); if (zs.includes('丑') && zs.includes('戌') && zs.includes('未')) out.push('丑戌未三刑全'); if (zs.includes('寅') && zs.includes('巳') && zs.includes('申')) out.push('寅巳申三刑全'); return out; };
// ---- 神煞古义（依《三车一览》《三命通会》卷三所论，仅释义，不作吉凶断语） ----
const SS_MEAN = {
  '建禄': '禄为养命之源。古谓建禄者身旺自立，多离祖成家，以自力为主。',
  '他柱见禄': '禄见于他柱，亦为得禄。古谓“禄为养命之源”，看禄所落之柱与它柱生克。',
  '羊刃': '古谓“刃者刑也”，禄前一位，刚气所在。论其与禄、与岁运冲合之关系。',
  '飞刃': '羊刃对冲之支，古谓“对宫曰飞刃”。与羊刃并看。',
  '金轝': '古谓金轝常居禄前二辰，譬人之乘车，主福禄之所载。',
  '天乙贵人': '古谓天乙者乃天上之神，所至之处一切凶煞隐然而避。为诸贵人之首。',
  '太极贵人': '古谓太极者，太初也。人命带之，主聪明、有宗教玄学之缘。',
  '天官贵人': '古谓官星所居之地，以本旬遁得之支为天官，主仕宦之贵。',
  '天福贵人': '官星就处见禄为天福。古谓主福寿。',
  '天厨禄': '天厨禄者，食神之禄也。主衣食。',
  '福星贵人': '福星贵人者，本旬真食神也。古谓主福。',
  '文昌贵': '古谓文昌主聪明、文翰、利学业。',
  '红艳煞': '古谓红艳多主风流、好色，与桃花同类。',
  '孤辰': '古谓“取母绝为孤辰”。多主孤独、六亲缘薄。',
  '寡宿': '古谓“取夫墓妻墓为寡宿”。与孤辰对看。',
  '隔角': '古谓丑寅艮卦隔四隅，主阻隔、分离。',
  '暗金的煞': '古以此名记其煞暗伏，取其隐而不显之意。',
  '天罗': '古谓“火命人有天罗”。戌亥为天罗，主阻滞。',
  '地网': '古谓“水土命人有地网”。辰巳为地网，主阻滞。',
  '元辰': '古谓元辰与命相得则吉，若值克破则主耗散，大运见之尤甚。',
  '勾煞': '古谓勾绞二煞，主口舌、刑狱之事，与绞煞并看。',
  '绞煞': '古谓勾绞二煞，与勾煞并看。',
  '自缢煞': '古以此名记“五行反系处”，取其缠碍不能解之意。',
  '吞陷煞': '古谓此煞主阴人小口之灾，以年支为主。',
  '官符煞': '古谓官符取太岁前五辰，依「五官六死十二病」为太岁起数第五位（子年在辰），多主官灾口舌。',
  '宅煞': '古谓宅墓煞：命前五辰为宅（子年在巳），与墓煞相对而看。',
  '墓煞': '古谓宅墓煞：命前五辰为宅，命后五辰为墓（子年在未）。',
  '病符煞': '古谓病符取太岁后一辰，多在岁运论疾病。',
  '死符煞': '古谓死符取病符对冲，与病符并看。',
  '丧门': '古谓丧吊煞：命前二辰为丧门，多在岁运论丧吊之事。',
  '吊客': '古谓丧吊煞：命后二辰为吊客，与丧门并看。',
  '天德': '古谓“天德者，五行福德之辰，若人遇之，主登台辅之位”。',
  '月德': '古谓月德为五行福德之辰，与天德并看。',
  '月德合': '月德所合之干，与月德同论。',
  '天喜': '古谓“遇者主欢欣”。',
  '德秀': '古谓“德秀者，天地清秀之气，四时当旺之神”。',
  '天上三奇': '古谓“奇者，异也，谓物以贵为奇”。三奇须顺布不倒乱。',
  '地下三奇': '古谓“奇者，异也”。甲戊庚俱临丑未，乃贵人家。',
  '学堂': '古谓学堂为纳音本家长生之地，主文贵。',
  '词馆': '古谓词馆为纳音本家临官之地，与学堂并看。',
  '正印': '古谓“正印者，乃五行之正库”。主印信、宅舍。',
  '空亡': '古谓“遁穷而亡”。看空亡所落之支与它柱有无填实。',
  '阴阳煞': '古谓女属阴而喜阳、男属阳而喜阴，得之则为正阳正阴。',
  '挂剑煞': '古谓此煞取四柱纯全，以其全而名之。',
  '天火煞': '古谓此煞取火全不见水。',
  '驿马': '古谓“驿马者，三命中发用喜庆之神”，主迁动。',
  '将星': '古谓“将星者，三合之正位”。',
  '华盖': '古谓“华盖者，三合之墓库”。',
  '劫杀': '古谓劫杀居五行绝处。', '亡神': '古谓亡神与劫杀并看。', '灾杀': '古谓“常居劫煞之前，冲破将星”。', '六厄': '古谓六厄为五行受厄之处。',
  '咸池': '古谓桃花煞，主酒色。', '攀鞍': '古谓攀鞍与驿马同类，主迁动之吉。',
};
const ssMean = name => { const k = Object.keys(SS_MEAN).find(k => name.startsWith(k)); return k ? SS_MEAN[k] : ''; };
const S = { chart: null, dy: 0, liu: 0, showYun: false, showMo: false, showRi: false, mo: 0, ri: 0 };

// 更新日志：每次发布在此追加一条（新增 / 修改 / 删除）
const CHANGELOG = [
  { v: 'v0.31', d: '2026-12-31', items: [['fix', '命盘上看不到完整大运、起运年份不显示：此前「岁运」开关关闭时盘面没有任何大运，打开后盘面顶部也只显示当前这一步，完整的大运表要往下翻很久才见，容易被看成「只从近几年开始排」。现在命盘信息下方常驻一条「起运与大运」序列：写明起运年月与岁数，并列出从起运开始的全部十二步大运（起始年份、岁数、纳音），点任一步即可切到该步。'], ['chg', '命盘信息行补全起运日期：「大运逆行，出生后 2年7月起运 · 起运于 1999年4月（3岁）」，并注明顺逆与折算规则（阳男阴女顺行、阴男阳女逆行；三日折一年，一日折四月，一时辰折十日）。'], ['note', '经核对，大运的顺逆与起运数计算本身无误：以年干阴阳与性别定顺逆，以生日到节气（顺行取下一节、逆行取上一节）的时数折算。']] },
  { v: 'v0.30', d: '2026-12-31', items: [['chg', '逐条核对全部神煞的取法（以《三命通会》卷三、《三车一览》卷四至卷六原文为准），修正四处取错与两处显示重复：① 病符煞、死符煞方向取反——原文「病符取太岁后一辰」指子年在亥，此前误取在丑；死符为病符对冲（子年在巳），此前误取在亥。② 红艳煞的查表与页面所引原文不一致：现按《三命通会》卷三「甲乙逢午、丙寅、丁未、戊子、己辰、庚戌、辛酉、壬巳、癸申」取用（乙见午、戊见子；此前误作乙见申、戊见辰），页面已注明《星学大成》歌诀的另一版本。③ 九丑原文为九日，此前多列了一个「乙酉」。④ 吞陷煞补「兔猴逢犬」一支：申年见戌亦是。⑤ 将星、华盖、驿马按年支与按日支取到同一柱时，此前会重复列出两条同名神煞，现只列一次。⑥ 隔角此前只查年支与其他柱，现四柱任意两支相连皆算。⑦ 官符煞此前误与宅煞混为一位（子年在巳）：原文「取太岁前五辰」依同篇「五官六死十二病」为太岁起数第五位，子年在辰；「命前五辰为宅」另为一位，现分为官符煞、宅煞两项。其余各项取法与原文相符，未改动。']] },
  { v: 'v0.29', d: '2026-12-30', items: [['chg', '修正安卓版 APP 应用内更新下载完成后没有弹出系统安装界面的问题：系统回传的安装结果此前没有送达 APP（安装会话的返回广播未指定到 APP 内的接收器），下载完进度条消失后便没了下文。现已改为直接投递给 APP 内的接收器；另加保底方案，若系统回调数秒内未到，会自动改用系统安装器打开已下载的安装包。网页版无变化。']] },
  { v: 'v0.28', d: '2026-12-30', items: [['chg', '修正神煞页「四柱叠成一叠」与「当前大运与流年」上方柱位标签的显示问题：此前标签样式误套到了标签内的每个干支字上，选中柱的黑色胶囊里干支各裹一个白色圆片（像一对眼睛），手机上标签还被挤成圆圈、文字折行。现在只有每个柱位标签本身是胶囊，干支按五行本色显示，选中柱的干支提亮（与命盘选中的格子一致）；手机上四个标签单行排开，不再挤压折行。']] },
  { v: 'v0.27', d: '2026-12-30', items: [['chg', '安卓版 APP 桌面图标改为深墨底金环楷体「禄」字（原为「命」字）。已装旧版的手机打开 APP 会提示更新，更新后桌面图标即变为「禄」字，已保存的命盘不受影响；网页版无变化。']] },
  { v: 'v0.26', d: '2026-12-30', items: [['add', '安卓版 APP 新增应用内更新：每次打开时向 GitHub 查询新版本，有新版本就弹窗提示，可在 APP 内直接下载，下载完自动调起系统安装界面，点「安装」即可；覆盖安装，已保存的命盘不受影响。网页版无需更新，刷新即是新版。'], ['chg', '安卓版 APP 因更新功能新增两项权限：联网（只用于查询 GitHub 上的版本信息与下载官方安装包）与安装未知应用（系统会弹窗让你确认，首次需在设置里打开开关），不收集也不上传任何数据；排盘本身仍然完全离线。']] },
  { v: 'v0.25', d: '2026-12-30', items: [['add', '主页新增「安卓版 APP」下载入口（仅网页版显示，APP 内不出现）：点「下载 APK」进入 GitHub 最新版本，安装包与网页版同步发布。'], ['chg', '网页版与安卓版改由 GitHub Actions 从同一份源码一次构建：每次更新只改源码并推送，网页 index.html 与 APK 自动同步更新、版本号一致；构建时逐字节校验 APK 内嵌网页与 index.html 相同，不再手动分别上传。']] },
  { v: 'v0.24', d: '2026-12-30', items: [['add', '新增安卓 APP 版：同一份单文件网页打包进 APK，离线可用、不联网、不申请任何权限，桌面图标为深墨底金环「命」字。'], ['chg', 'APP 内「导出文档」「导出备份」改为直接存到手机的「下载 / 三命法排盘」文件夹并提示保存路径；网页版仍为浏览器下载。「我的命盘」里「链接」分享只在网页版保留，APP 内不显示。'], ['chg', 'APP 内入门问答答对一次后记住，不必每次打开都答；手机状态栏底色跟随深夜模式切换。并修正深夜模式的选择重新打开后没有恢复的问题（此前只写不读），现在网页版与 APP 都会记住。'], ['chg', 'APP 内按系统返回键：先关弹窗，再回到主页，最后才退出。']] },
  { v: 'v0.23', d: '2026-12-30', items: [['chg', '修正「关系所及」弹窗的原文：此前冲、刑、害、破都显示同一段拼接文字，夹有与相冲无关、且本地文献查无出处的句子（如「水土相刑无救助，定有失步之虞」「金火相刑为鬼煞，多应上喘之疾」「水若遇刑，头面易损」）。现按关系分别节引《三命通会》卷七原文：相冲引「四柱重冲多凶而他乡丧体」「凡命见真冲气散」等，相刑引「干支刑害，小疾不疗」等，相害相破卷七无专条则照实注明；另按两支五行附「赋云」「又云」相应句子，以及两支所主部位的歌诀原文，并标明「……」为删节。']] },
  { v: 'v0.22', d: '2026-12-30', items: [['add', '新增「我的命盘」（主页输入框下方）：排盘后点命盘页右上角的「保存命盘」，命盘存入本机浏览器，下次打开直接点开；可删除，同一生辰只存一份。不需要登录，内容不上传。'], ['add', '命盘页新增「复制链接」：把出生信息编进网址，发给朋友，对方打开就是这个命盘，也可顺手保存。'], ['add', '「我的命盘」支持导出备份（下载文件或复制文本）与导入备份（选择文件或粘贴文本）：换手机、换浏览器、清理数据后可恢复；已有的命盘不会被覆盖。'], ['chg', '保存的命盘记录包含年柱分界、子时分界与出生地经度，打开时按原设置重新排盘。']] },
  { v: 'v0.21', d: '2026-12-30', items: [['chg', '格局页改为大卡片竖排：每张卡片顶部先标出本盘四柱中成格所对应的柱位，其下依次排列本盘何以成格、原文断语、映射现实、古书命例、原文，判定原则与他书互证折叠在卡片底部。'], ['add', '新增从格：同一格局而柱位不在正位者（如主本相生正位在年、日，出现在月日、年时、日时等柱对），借用成格、力量减等，单独标出并排在正格之后。依据《续编星命总括新集》卷八「年为主，日为本」「时君也，日臣也」与《兰台妙选》「得己未时为正，反之可借用」；天官、文馆、科名、福星、马贵、印贵、命印贵落在月柱、胎元者亦按从格列出。'], ['add', '补足此前漏判的格局：五行生旺、禄之环锁（卷八）；自生自旺、水火既济、日月分秀、灯花拂剑、杨柳拖金、蛇化青龙入天池、金白水清（纳音）、文星（《兰台妙选》，条件转引自《三命法学习手册》）。'], ['chg', '神煞弹窗新增「诸书论断」与「今人取象」：诸书论断只引《三命通会》《续编星命总括新集》《应天歌》等原文，今人取象以「可以理解为」起头，标明不是原文。']] },
  { v: 'v0.20', d: '2026-12-30', items: [['chg', '宫位和六亲页改为按行对齐：同一项目在四柱中处于同一行、等高；「岁月」四柱并列，注明初主、中主、末主所对应的岁数；新增「六亲分属」，按《三命通会》「论六亲」以日干起十干，列出父、母、妻、子、女、孙、祖母、祖父、丈人、丈母、妻舅等各是何干，并标出本盘落在何柱。'], ['chg', '身体部位区放宽字号与行距，窄屏自动改为两列；「关系所及」条目改用醒目的暖色，与页面主色互为补色。'], ['add', '格局页增补弃命从财、弃命从杀两个从格（取自《三命通会》卷五、卷六）；格局卡片新增「映射现实」「他书互证」「古书命例」三栏，逐格列出其他古书的同条说法，取法不同或结论相反之处照实注明。'], ['chg', '神煞页「当前大运与流年」改为与上方四柱相同的堆叠卡片，点击页脚在大运、流年、流月、流日之间切换。'], ['chg', '主页更新日志默认只显示最新一版，点击可展开以往各版。']] },
  { v: 'v0.19', d: '2026-12-30', items: [['add', '宫位和六亲页下方新增「身体部位与原局关系」区：按《三命通会》卷七所载干支所属身体部位与脏腑，逐柱列出天干、地支所主；原局中的干克与支冲、刑、害、破，对应到两柱所主的部位，点击可看原文与所应病证。'], ['chg', '宫位和六亲页四柱改为永远并排、随屏宽自适应；每行内容改为框架内的小胶囊，便于阅读。'], ['chg', '神煞页改为卡片堆叠：最上层为年柱，后方露出月、日、时柱的页脚，点击页脚或上方标签切换；命盘页神煞列固定一行两个。'], ['add', '格局页增补《应天歌》诸格（罗纹贵人、自生带贵、变杀为权、生处聚生、四柱聚生、五行一字、龙化鹏膊、死中得母、绝处逢生、地纪四极）与《三命通会》卷六诸格（日贵、日德、魁罡、拱禄拱贵、冲禄、六阴朝阳、六乙鼠贵、六壬趋艮、六甲趋乾、壬骑龙背、子遥巳禄、丑遥巳禄、虎午奔巳、羊击猪蛇、子午双包、禄元互换、还魂借气、八专禄旺、曲直、炎上、从革、润下、稼穑、金白水清、木火交辉、财官双美、福德秀气、青龙伏形、白虎持势、朱雀乘风、玄武当权、勾陈得位、一气生成）。'], ['add', '左上角新增深夜模式开关（月亮 / 太阳）：黑色背景、白色文字，选择会记住。'], ['chg', '主页性别选项改为「乾造」「坤造」。']] },
  { v: 'v0.18', d: '2026-12-30', items: [['add', '新增「格局」页：以年干为命主，逐格核对《续编星命总括新集》贵格门、格例门与《兰台妙选》上篇诸格；只显示本盘入格的格局，点击格局名称展开判定原则、入格缘由与原文。'], ['chg', '主页的出生日期改为日历式选择（年份、月份步进 + 日期网格），出生时间改为时辰、小时、分钟三行点选，不再弹出拥挤的长列表。'], ['chg', '按八字输入时新增「八字所在年份」：选定后反推出唯一的公历日期与时辰，从而排大运、流年与起运；不选则仍只看原局。']] },
  { v: 'v0.17', d: '2026-12-30', items: [['chg', '天干之间不论冲，只论合、生、克（三命法冲只在地支）。'], ['chg', '原局关系、岁运关系精简：去掉「X干」「X支」等说明文字，每条直接写干支名与现存关系（如「子午　冲」「午子　冲」）；地支关系按力量大小排列（会、合、冲、刑、害、破）。'], ['chg', '「四柱与六亲」页更名为「宫位和六亲」并重做：按本局四柱逐柱显示八字，天干上方为宫位、所主与天元所应，地支下方为所主之人、岁月、地元所应与日干在此支的十二长生；所主内容严格取自《三命法学习手册》表01-1、表12-1、表08-1，手册未载的类象不再显示。']] },
  { v: 'v0.16', d: '2026-12-30', items: [['add', '命盘右上角新增「岁运」开关，默认关闭：命盘只保留干净的原局结构（四柱与原局关系），不显示流年、大运列、岁运关系框与大运流年网格；打开后才显示这些内容，「月运 / 日运」开关也随之启用。'], ['chg', '「导出文档」跟随岁运开关：关闭时只导出原局命盘表与原局关系。']] },
  { v: 'v0.15', d: '2026-12-27', items: [['chg', '去掉密码门，改为入门问答：每次打开随机问「某干之禄在哪」，三选一，答对才能使用；答错会提示并允许重选。']] },
  { v: 'v0.14', d: '2026-12-27', items: [['add', '页面增加访问密码门：首次打开需输入密码，本次会话内免输；右上角新增「锁定」按钮可立即重新上锁。']] },
  { v: 'v0.13', d: '2026-12-27', items: [['add', '命盘页右上角新增「导出文档」：把盘面直接显示的命盘表、岁运关系、原局关系、大运流年导出为 Word 文档（.doc）下载，便于保存与转发查阅。']] },
  { v: 'v0.12', d: '2026-12-27', items: [['add', '命盘右上角新增「月运 / 日运」开关：开启月运后在流年左侧增加流月列（按节气分月、五虎遁起月干），点击其干支可选月份；开启日运后在流月左侧再增流日列，点击可选该月内任一日。'], ['chg', '修正节气时刻换算依赖浏览器时区的问题（原在国内时区设备上会偏早 8 小时，可能影响节气交界前后的月柱与起运）。']] },
  { v: 'v0.11', d: '2026-12-27', items: [['chg', '盘面禄马贵一栏改为只显示「建禄 / 见禄 / 暗禄 / 夹禄 / 拱禄 / 驿马 / 合马 / 冲马」等名称胶囊，具体是哪一干之禄、见于何柱、是否填实，点击胶囊后弹窗查看。']] },
  { v: 'v0.10', d: '2026-12-27', items: [['chg', '主页年、月、日、时、分与出生地下拉改为页面内圆角弹窗点选（城市可按关键字筛选），修复手机端点击原生下拉无反应的问题。']] },
  { v: 'v0.9', d: '2026-12-27', items: [['chg', '手机端美术向网页端对齐：表格改为圆角瓷砖式排布、去直角、加投影、放大行距与字号；可点击项带阴影与按压反馈；全站方形元素统一倒角。'], ['add', '输出可独立分发的 H5 单文件，可直接发送给好友在微信等内置浏览器打开。']] },
  { v: 'v0.8', d: '2026-12-27', items: [['add', '主页底部新增「更新日志」框，记录每次更新的新增、修改、删除。']] },
  { v: 'v0.7', d: '2026-12-27', items: [['chg', '出生日期与时间由原生日期控件改为年、月、日、时、分五个下拉框，修复手机端无法弹出选择器的问题；切换年月自动对应天数。']] },
  { v: 'v0.6', d: '2026-12-27', items: [['chg', '手机端盘面改为参考问真八字的紧凑表格：项目名列 + 流年、大运、四柱六列逐行铺满屏宽，不再横向滑动。'], ['add', '手机端禄马、神煞按列竖排，可点开弹窗。']] },
  { v: 'v0.5', d: '2026-12-27', items: [['add', '手机端（≤600px）自适应：表单、城市下拉、弹窗、关系框、引用文献按屏宽收紧；标签栏可横滑。'], ['add', '页面内不再出现任何平台或 AI 字样。']] },
  { v: 'v0.4', d: '2026-12-27', items: [['add', '出生地扩展为全国 31 个省级行政区、367 个城市，按省分组并标注经度（来源：阿里云 DataV 行政区划中心点）；保留「其他（手填经度）」。']] },
  { v: 'v0.3', d: '2026-12-27', items: [['del', '撤去页面最左侧的大运流年选择板。'], ['chg', '大运流年网格放回页面最下方，12 列，窗口不足时在该块内横向滑动。'], ['add', '点击盘面上流年或大运列的干支方块，弹出切换窗：先选 12 步大运，再选该运 10 个流年。']] },
  { v: 'v0.2', d: '2026-12-27', items: [['chg', '盘面六列始终铺满内容区宽度，不再出现横向滚动条；字号、圆角、间距随窗口缩放。']] },
  { v: 'v0.1', d: '2026-12-27', items: [['add', '禄命法排盘：地方平太阳时、立春/正月朔年柱分界、零点/23 点换日开关。'], ['add', '十干发用（阳顺阴逆，口诀弹窗）、十干与纳音十二长生、年命纳音对支、旬空、神煞（《三车一览》《三命通会》）、禄马贵（建禄、见禄、暗禄、夹禄拱禄、驿马合马冲马）。'], ['add', '大运 12 步排至 120 岁，每运 10 流年；岁运神煞按第五柱代入取法。'], ['add', '岁运关系 / 原局关系两框，各含天干、地支小框；神煞弹窗含取法、原文、古义、空亡状态。'], ['add', '四柱与六亲页：六亲、身体部位、社会关系、所主岁月；主页引用文献框。'], ['add', '全站干支按五行上色并标阴阳角标，胶囊式盘面。']] },
];
const LOG_K = { add: '新增', chg: '修改', del: '删除' };
function renderLog(all) {
  const one = c => `<div class="ver-row"><div class="vh">${c.v}<span>${c.d}</span></div>${c.items.map(([k, t]) => `<div class="li ${k}"><b>${LOG_K[k]}</b>${t}</div>`).join('')}</div>`;
  const list = all ? CHANGELOG : CHANGELOG.slice(0, 1), n = CHANGELOG.length - 1;
  document.getElementById('changelog').innerHTML = `<div class="lt">更新日志${all ? '' : `　<span class="lg-hint">只显示最新一版</span>`}</div>` + list.map(one).join('') + (n > 0 ? `<div class="lg-more" onclick="renderLog(${all ? 'false' : 'true'})">${all ? '收起以往版本' : `展开以往 ${n} 个版本`}</div>` : '');
  document.getElementById('ver').textContent = CHANGELOG[0].v;
}

// ---- 入门问答：每次打开随机问一干之禄所在，三选一，答对才能使用 ----
function rnd(n) { try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; } catch (e) { return Math.floor(Math.random() * n); } }
function gateAsk() {
  const msg = document.getElementById('pw-msg'), box = document.getElementById('quiz-opts');
  const gan = LM.GAN[rnd(10)], ans = LM.lu(gan);
  const wrong = [...LM.ZHI].filter(z => z !== ans);
  const opts = [ans]; while (opts.length < 3) { const z = wrong[rnd(wrong.length)]; if (!opts.includes(z)) opts.push(z); }
  for (let i = opts.length - 1; i > 0; i--) { const j = rnd(i + 1); [opts[i], opts[j]] = [opts[j], opts[i]]; }
  document.getElementById('quiz-q').innerHTML = `${paint(gan, true)}干之禄在？`;
  box.innerHTML = opts.map(z => `<button class="quiz-opt" data-z="${z}">${paint(z, true)}</button>`).join('');
  msg.innerHTML = '';
  box.onclick = e => { const b = e.target.closest('.quiz-opt'); if (!b) return;
    if (b.dataset.z === ans) { gatePass(); document.getElementById('gate').classList.add('hidden'); document.body.classList.remove('locked'); }
    else { b.classList.add('bad'); msg.innerHTML = `不对，${paint(gan)}干之禄不在${paint(b.dataset.z)}，再选一次`; box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); } };
}
// 安卓 APP（window.SMF 由壳注入）：答对一次记在本机，下次打开不再问；网页版仍按会话记
const inApp = () => typeof window !== 'undefined' && !!(window.SMF && window.SMF.platform);
const gatePass = () => { try { if (inApp()) localStorage.setItem('smfp_ok_app', '1'); else sessionStorage.setItem('smfp_ok', '1'); } catch (e) { } };
const gateOk = () => { try { return inApp() ? localStorage.getItem('smfp_ok_app') === '1' : sessionStorage.getItem('smfp_ok') === '1'; } catch (e) { return false; } };
function gateInit() {
  const g = document.getElementById('gate');
  if (gateOk()) { g.classList.add('hidden'); document.body.classList.remove('locked'); return; }
  gateAsk();
}
window.addEventListener('pageshow', e => { if (e.persisted) { sessionStorage.removeItem('smfp_ok'); document.getElementById('gate').classList.remove('hidden'); document.body.classList.add('locked'); gateAsk(); } });
// ---- 深夜模式：左上角月亮 / 太阳切换，选择记在本地 ----
const ICON_MOON = '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>', ICON_SUN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
function applyTheme() { const dark = document.documentElement.classList.contains('dark'); const b = document.getElementById('themeBtn'); if (b) { b.innerHTML = dark ? ICON_SUN : ICON_MOON; b.title = dark ? '切换为日间模式' : '切换为深夜模式'; } const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dark ? '#000000' : '#ffffff'; const A = inApp() ? window.SMF : null; if (A && A.setTheme) { try { A.setTheme(dark); } catch (e) { } } }
function tglTheme() { document.documentElement.classList.toggle('dark'); try { localStorage.setItem('smfp_theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light'); } catch (e) { } applyTheme(); }
function lockGate() { sessionStorage.removeItem('smfp_ok'); try { localStorage.removeItem('smfp_ok_app'); } catch (e) { } location.reload(); }

// ---- 日期（日历）与时间选择 ----
const WD = ['日', '一', '二', '三', '四', '五', '六'];
function fillDays() { const y = +document.getElementById('y').value, m = +document.getElementById('mo').value; const n = new Date(y, m, 0).getDate(); const s = document.getElementById('da'); const keep = +s.value || new Date().getDate(); s.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join(''); s.value = Math.min(keep, n); }
function syncDT() { const y = +document.getElementById('y').value, m = +document.getElementById('mo').value, d = +document.getElementById('da').value, hh = +document.getElementById('hh').value, mi = +document.getElementById('mi').value;
  const idx = Math.floor((((hh * 60 + mi + 60) % 1440)) / 120), late = idx === 0 && hh >= 23;
  document.getElementById('dateBtn').textContent = `${y}年${m}月${d}日`;
  document.getElementById('timeBtn').textContent = `${String(hh).padStart(2, '0')}:${String(mi).padStart(2, '0')}　${late ? '夜子' : LM.ZHI[idx]}时`; }
let CAL = { y: 2000, m: 1 };
function openCal() { CAL = { y: +document.getElementById('y').value, m: +document.getElementById('mo').value }; renderCal(); }
function calShift(dy, dm) { CAL.m += dm; CAL.y += dy; CAL.y += Math.floor((CAL.m - 1) / 12); CAL.m = ((CAL.m - 1) % 12 + 12) % 12 + 1; renderCal(); }
function renderCal() {
  const sy = +document.getElementById('y').value, sm = +document.getElementById('mo').value, sd = +document.getElementById('da').value;
  const first = new Date(CAL.y, CAL.m - 1, 1).getDay(), n = new Date(CAL.y, CAL.m, 0).getDate();
  let cells = ''; for (let i = 0; i < first; i++) cells += '<span></span>';
  for (let d = 1; d <= n; d++) { const w = new Date(CAL.y, CAL.m - 1, d).getDay(), on = CAL.y === sy && CAL.m === sm && d === sd; cells += `<span class="cal-d${on ? ' on' : ''}${w === 0 || w === 6 ? ' wk' : ''}" onclick="pickDate(${d})">${d}</span>`; }
  openModal(`<h4>出生日期</h4><div class="cal-nav"><span class="cal-ar" onclick="calShift(-10,0)">‹‹</span><span class="cal-ar" onclick="calShift(-1,0)">‹</span><b>${CAL.y}年</b><span class="cal-ar" onclick="calShift(1,0)">›</span><span class="cal-ar" onclick="calShift(10,0)">››</span></div>
    <div class="cal-mo">${Array.from({ length: 12 }, (_, i) => `<span class="${CAL.m === i + 1 ? 'on' : ''}" onclick="calShift(0,${i + 1 - CAL.m})">${i + 1}月</span>`).join('')}</div>
    <div class="cal-wd">${WD.map(w => `<span>${w}</span>`).join('')}</div><div class="cal-grid">${cells}</div><p class="small" style="margin:10px 0 0">‹ › 加减一年，‹‹ ›› 加减十年。</p>`);
}
function pickDate(d) { document.getElementById('y').value = CAL.y; document.getElementById('mo').value = CAL.m; fillDays(); document.getElementById('da').value = d; syncDT(); closeModal(); }
function openTimePick() { S.tp = { hh: +document.getElementById('hh').value, mi: +document.getElementById('mi').value }; renderTP(); }
function renderTP() {
  const { hh, mi } = S.tp, idx = Math.floor((((hh * 60 + mi + 60) % 1440)) / 120);
  const chip = (v, on, code) => `<span class="tp-o${on ? ' on' : ''}" onclick="${code}">${v}</span>`;
  const mins = [...new Set(mi % 5 ? [mi, 0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55])];
  openModal(`<h4>出生时间</h4><div class="sub">先点时辰，再微调小时与分钟。</div>
    <div class="tp-t">时辰</div><div class="tp-row">${[...LM.ZHI].map((z, i) => chip((i === 0 ? '子' : z) + '时', idx === i && !(i === 0 && hh >= 23), `tpSet(${i === 0 ? 0 : i * 2 - 1},0)`)).join('')}</div>
    <div class="tp-t">小时</div><div class="tp-row">${Array.from({ length: 24 }, (_, i) => chip(String(i).padStart(2, '0'), i === hh, `tpSet(${i},${mi})`)).join('')}</div>
    <div class="tp-t">分钟</div><div class="tp-row">${mins.map(v => chip(String(v).padStart(2, '0'), v === mi, `tpSet(${hh},${v})`)).join('')}</div>
    <div class="tp-foot"><span class="mini-btn" onclick="tpSet(12,0)">设为 12:00</span><button class="btn" style="padding:8px 22px;font-size:14px" onclick="tpOk()">确定</button></div>`);
}
function tpSet(hh, mi) { S.tp = { hh, mi }; renderTP(); }
function tpOk() { document.getElementById('hh').value = S.tp.hh; document.getElementById('mi').value = S.tp.mi; syncDT(); closeModal(); }
function init() {
  try { if (localStorage.getItem('smfp_theme') === 'dark') document.documentElement.classList.add('dark'); } catch (e) { }
  renderLog();
  applyTheme();
  const dlb = document.getElementById('dlBar'); if (dlb && inApp()) dlb.style.display = 'none';
  gateInit();
  const sel = document.getElementById('city');
  const byProv = {}; CITY_FULL.forEach(c => { (byProv[c.p] = byProv[c.p] || []).push(c); });
  Object.keys(byProv).forEach(p => { const g = document.createElement('optgroup'); g.label = p; byProv[p].forEach(c => g.append(new Option(`${c.n}（${c.lng}°E）`, `${c.p}|${c.n}|${c.lng}`))); sel.append(g); });
  sel.append(new Option('其他（手填经度）', 'custom'));
  sel.onchange = () => document.getElementById('lonRow').classList.toggle('hidden', sel.value !== 'custom');
  // 日期、时间：日历式选择；隐藏的 select 仍是数据源，便于恢复上次输入
  const now = new Date();
  const fill = (id, arr, v) => { const s = document.getElementById(id); s.innerHTML = arr.map(x => `<option value="${x}">${x}</option>`).join(''); s.value = v; };
  fill('y', Array.from({ length: 201 }, (_, i) => 1900 + i), now.getFullYear());
  fill('mo', Array.from({ length: 12 }, (_, i) => i + 1), now.getMonth() + 1);
  fillDays(); fill('hh', Array.from({ length: 24 }, (_, i) => i), 12); fill('mi', Array.from({ length: 60 }, (_, i) => i), 0); syncDT();
  document.getElementById('y').onchange = document.getElementById('mo').onchange = () => { fillDays(); syncDT(); };
  [0, 1, 2, 3].forEach(i => { const s = document.getElementById('bz' + i); LM.JIAZI.forEach(x => s.add(new Option(x, x))); s.onchange = fillBzYears; });
  document.getElementById('bzY').onchange = () => { S.bzYUser = true; };
  const seg = (id, cb) => document.getElementById(id).querySelectorAll('span').forEach(sp => sp.onclick = () => { document.getElementById(id).querySelectorAll('span').forEach(x => x.classList.remove('on')); sp.classList.add('on'); cb && cb(sp.dataset.v); });
  seg('segG'); seg('segYB'); seg('segZI');
  seg('segMode', v => { document.getElementById('modeBirth').classList.toggle('hidden', v !== 'birth'); document.getElementById('modeBazi').classList.toggle('hidden', v !== 'bazi'); });
  document.querySelectorAll('.tab').forEach(t => t.onclick = () => show(t.dataset.v));
  document.getElementById('go').onclick = go;
  document.getElementById('modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
  setupPickers();
  // 分享链接（网址 #c= 带命盘）：直接排盘；否则把上次输入填回表单。最后画「我的命盘」
  let shared = null; try { shared = svDecode(location.hash); } catch (e) { }
  if (shared) { fillForm(shared); runRec(shared); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } }
  else { try { const sv = svNorm(JSON.parse(localStorage.getItem('smfp') || 'null')); if (sv) fillForm(sv); } catch (e) { } }
  svRender();
}
const setSeg = (id, v) => document.getElementById(id).querySelectorAll('span').forEach(x => x.classList.toggle('on', x.dataset.v === v));
const segV = id => document.getElementById(id).querySelector('span.on').dataset.v;
function show(v) { document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.v === v)); document.querySelectorAll('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v)); if (v !== 'home' && !S.chart) go(); window.scrollTo(0, 0); }
// ---- 页面内选择弹窗（替代原生 select，内置浏览器也能点选） ----
function setupPickers() {
  document.querySelectorAll('#v-home select').forEach(s => {
    s.style.cursor = 'pointer';
    s.addEventListener('mousedown', e => e.preventDefault());
    s.addEventListener('touchstart', e => { e.preventDefault(); openPicker(s); }, { passive: false });
    s.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openPicker(s); });
  });
}
function openPicker(s) {
  const opts = [...s.options].map(o => ({ v: o.value, t: o.text, g: (o.parentElement && o.parentElement.label) || '' }));
  const lab = s.closest('.field'); const title = lab && lab.querySelector('label') ? lab.querySelector('label').textContent : '请选择';
  const big = opts.length > 60;
  openModal(`<h4>${title}</h4>${big ? '<input id="pk-q" placeholder="输入关键字筛选…">' : ''}<div class="pk-list" id="pk-list"></div>`);
  const render = q => {
    const list = q ? opts.filter(o => o.t.includes(q) || o.g.includes(q)) : opts;
    let html = '', lastG = '';
    list.forEach(o => { if (o.g && o.g !== lastG) { html += `<div class="pk-g">${o.g}</div>`; lastG = o.g; } html += `<span class="pk-o${o.v === s.value ? ' on' : ''}" data-v="${o.v}">${o.t}</span>`; });
    document.getElementById('pk-list').innerHTML = html || '<span class="pk-o dim">没有匹配项</span>';
  };
  render('');
  if (big) { const q = document.getElementById('pk-q'); q.oninput = () => render(q.value.trim()); }
  document.getElementById('pk-list').onclick = e => { const o = e.target.closest('.pk-o'); if (!o || !o.dataset.v) return; s.value = o.dataset.v; s.dispatchEvent(new Event('change')); closeModal(); };
}
function openModal(html) { document.getElementById('mbox').innerHTML = `<span class="close" onclick="closeModal()">关闭</span>` + html; document.getElementById('modal').classList.remove('hidden'); }
function closeModal() { document.getElementById('modal').classList.add('hidden'); }
// 安卓 APP 的返回键：先关弹窗，再回主页；都在主页了才让壳退出。返回 true 表示 APP 内已处理
function appBack() {
  const m = document.getElementById('modal'); if (m && !m.classList.contains('hidden')) { closeModal(); return true; }
  const g = document.getElementById('gate'); if (g && !g.classList.contains('hidden')) return false;
  const open = document.querySelector('.view.on'); if (open && open.id !== 'v-home') { show('home'); return true; }
  return false;
}

// ---- 排盘 ----
// 命盘记录：只保存输入（姓名、性别、生辰或八字、分界设置），打开时重新排盘。本机保存、分享链接、备份文件用的都是这一份
const cleanName = s => String(s || '').replace(/[<>&"']/g, '').trim().slice(0, 30);
function readForm() {
  const name = cleanName(document.getElementById('name').value), gender = segV('segG'), mode = segV('segMode'), yb = segV('segYB'), zi = segV('segZI');
  if (mode === 'birth') {
    const y = +document.getElementById('y').value, m = +document.getElementById('mo').value, d = +document.getElementById('da').value;
    const hh = +document.getElementById('hh').value, mm = +document.getElementById('mi').value;
    const cv = document.getElementById('city').value; const lon = cv === 'custom' ? parseFloat(document.getElementById('lon').value) : parseFloat(cv.split('|')[2]);
    if (isNaN(lon)) return null;
    return { kind: 'birth', name, gender, d: [y, m, d], t: [hh, mm], city: cv, lon, yb, zi };
  }
  const bz = [0, 1, 2, 3].map(i => document.getElementById('bz' + i).value), yv = document.getElementById('bzY').value;
  return { kind: 'bazi', name, gender, bz, y: yv, yb, zi };
}
function recToChart(rec) {
  let r;
  if (rec.kind === 'birth') {
    const [y, m, d] = rec.d, [hh, mm] = rec.t;
    r = LM.paipan({ y, m, d, hh, mm, gender: rec.gender, lon: rec.lon, yearBoundary: rec.yb, ziSwitch: rec.zi }, cal); r.kind = 'birth'; r.birthYear = y;
  } else {
    const bz = rec.bz, yv = rec.y;
    r = null;
    if (yv) { const s = JSON.parse(yv); const t = LM.paipan({ y: s[0], m: s[1], d: s[2], hh: s[3], mm: 30, gender: rec.gender, lon: 120, yearBoundary: rec.yb, ziSwitch: rec.zi }, cal);
      if (t.pillars.every((p, i) => p.g + p.z === bz[i])) { r = t; r.kind = 'bazi'; r.birthYear = s[0]; r.note = t.note.concat([`按八字输入，已据所在年份反推生辰：${s[0]}年${s[1]}月${s[2]}日 ${LM.ZHI[s[4]]}时；以干支为准，不作平太阳时换算。`]); } }
    if (!r) { r = fromBazi(bz, rec.gender); r.kind = 'bazi'; r.birthYear = null; }
  }
  r.name = rec.name; r.gender = rec.gender;
  return r;
}
function runRec(rec) {
  const r = recToChart(rec);
  const thisYear = new Date().getFullYear(); const di = r.dayun.findIndex(d => thisYear >= d.from && thisYear <= d.to);
  S.dy = di >= 0 ? di : 0; S.liu = di >= 0 ? thisYear - r.dayun[di].from : 0; S.chart = r; S.rec = rec;
  renderChart(); renderSS(); renderGe(); renderKin(); show('chart'); svRender();
}
function go() {
  const rec = readForm();
  if (!rec) { alert('请填写经度'); return; }
  try { localStorage.setItem('smfp', JSON.stringify(rec)); } catch (e) { }
  runRec(rec);
}
// 把一条命盘记录填回主页表单
function fillForm(rec) {
  const g = id => document.getElementById(id), sel = g('city');
  g('name').value = rec.name || ''; setSeg('segG', rec.gender); setSeg('segYB', rec.yb); setSeg('segZI', rec.zi);
  if (rec.kind === 'birth') {
    setSeg('segMode', 'birth'); g('modeBirth').classList.remove('hidden'); g('modeBazi').classList.add('hidden');
    g('y').value = rec.d[0]; g('mo').value = rec.d[1]; fillDays(); g('da').value = rec.d[2]; g('hh').value = rec.t[0]; g('mi').value = rec.t[1]; syncDT();
    if ([...sel.options].some(o => o.value === rec.city)) sel.value = rec.city; else { sel.value = 'custom'; g('lon').value = rec.lon; }
    g('lonRow').classList.toggle('hidden', sel.value !== 'custom');
  } else {
    setSeg('segMode', 'bazi'); g('modeBirth').classList.add('hidden'); g('modeBazi').classList.remove('hidden');
    [0, 1, 2, 3].forEach(i => g('bz' + i).value = rec.bz[i]); S.bzYUser = true; fillBzYears(); if (rec.y) g('bzY').value = rec.y;
  }
}

// ---- 我的命盘：本机保存 / 链接分享 / 备份导出导入（不登录、不上传） ----
const SV_KEY = 'smfp_list', SV_MAX = 300, d8 = n => String(n).padStart(2, '0');
function svLoad() { try { const a = JSON.parse(localStorage.getItem(SV_KEY) || '[]'); return Array.isArray(a) ? a.filter(x => x && x.id) : []; } catch (e) { return []; } }
function svStore(list) { try { localStorage.setItem(SV_KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
// 校验并整理一条来自链接、备份文件或上次输入的记录；不合格返回 null
function svNorm(o) {
  if (!o || typeof o !== 'object') return null;
  const rec = { kind: o.kind, name: cleanName(o.name), gender: o.gender === '女' ? '女' : '男', yb: o.yb === 'zhengshuo' ? 'zhengshuo' : 'lichun', zi: o.zi === '23' ? '23' : 'lingdian' };
  if (o.kind === 'birth') {
    const d = Array.isArray(o.d) ? o.d.map(Number) : [], t = Array.isArray(o.t) ? o.t.map(Number) : [];
    let lon = +o.lon; if (!isFinite(lon) && typeof o.city === 'string' && o.city !== 'custom') lon = parseFloat(o.city.split('|')[2]);
    if (d.length !== 3 || t.length !== 2 || !d.every(Number.isInteger) || !t.every(Number.isInteger) || d[0] < 1900 || d[0] > 2100 || d[1] < 1 || d[1] > 12 || d[2] < 1 || d[2] > 31 || t[0] < 0 || t[0] > 23 || t[1] < 0 || t[1] > 59 || !isFinite(lon) || Math.abs(lon) > 180) return null;
    rec.d = d; rec.t = t; rec.lon = lon; rec.city = typeof o.city === 'string' && o.city !== 'custom' && CITY_FULL.some(c => `${c.p}|${c.n}|${c.lng}` === o.city) ? o.city : 'custom';
  } else if (o.kind === 'bazi') {
    if (!Array.isArray(o.bz) || o.bz.length !== 4 || !o.bz.every(s => LM.JIAZI.includes(s))) return null;
    rec.bz = o.bz.slice(); rec.y = typeof o.y === 'string' && /^\[\d+,\d+,\d+,\d+,\d+\]$/.test(o.y) ? o.y : '';
  } else return null;
  return rec;
}
// 同一生辰只存一份，以此判断「是否已保存」
const svSame = (a, b) => a.kind === b.kind && (a.kind === 'birth' ? a.d.join() === b.d.join() && a.t.join() === b.t.join() && String(a.lon) === String(b.lon) : a.bz.join() === b.bz.join() && (a.y || '') === (b.y || ''));
const svFind = (list, rec) => rec && list.find(x => svSame(x, rec));
const svId = () => 'c' + Date.now().toString(36) + rnd(1e6).toString(36);
const svBz = x => { try { return Array.isArray(x.bz) && x.bz.length === 4 ? x.bz : recToChart(x).pillars.map(p => p.g + p.z); } catch (e) { return []; } };
function svAdd() {
  const rec = S.rec; if (!rec) return;
  const list = svLoad(), old = svFind(list, rec), now = Date.now();
  if (!old && list.length >= SV_MAX) { toast(`本机最多保存 ${SV_MAX} 个命盘，请先删除不用的`); return; }
  const item = { ...rec, id: old ? old.id : svId(), bz: S.chart.pillars.map(p => p.g + p.z), createdAt: old ? old.createdAt : now, updatedAt: now };
  if (!svStore(old ? list.map(x => x.id === old.id ? item : x) : [item, ...list])) { toast('保存失败：浏览器的本地存储不可用'); return; }
  svRender(); toast(old ? '这个命盘已经保存过，已更新' : '已保存到「我的命盘」');
}
function svDel(id, el) {
  if (el && el.dataset.arm !== '1') { el.dataset.arm = '1'; el.textContent = '确认删除'; el.classList.add('arm'); setTimeout(() => { el.dataset.arm = ''; el.textContent = '删除'; el.classList.remove('arm'); }, 3000); return; }
  svStore(svLoad().filter(x => x.id !== id)); svRender(); toast('已删除');
}
function svOpen(id) {
  const rec = svLoad().find(x => x.id === id); if (!rec) { svRender(); toast('这条命盘已不存在'); return; }
  fillForm(rec); try { localStorage.setItem('smfp', JSON.stringify(rec)); } catch (e) { } runRec(rec);
}
function svRender() {
  const box = document.getElementById('myCharts'); if (!box) return;
  const list = svLoad().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)), cur = svFind(list, S.rec);
  const rows = list.map(x => { const when = x.kind === 'birth' ? `${x.d[0]}年${x.d[1]}月${x.d[2]}日 ${d8(x.t[0])}:${d8(x.t[1])}` : `按八字输入${x.y ? '　·　' + JSON.parse(x.y)[0] + '年' : ''}`;
    return `<div class="sv-row${cur && cur.id === x.id ? ' on' : ''}"><div class="sv-main" onclick="svOpen('${x.id}')"><div class="sv-n">${x.name || '未命名'}<span class="sv-g">${x.gender === '男' ? '乾造' : '坤造'}</span></div><div class="sv-b">${paint(svBz(x).join('　'))}</div><div class="sv-w">${when}</div></div><div class="sv-acts">${inApp() ? '' : `<span class="chip" onclick="svLink('${x.id}')">链接</span>`}<span class="chip" onclick="svDel('${x.id}', this)">删除</span></div></div>`; }).join('');
  box.innerHTML = `<div class="sv-hd"><div class="sv-t">我的命盘${list.length ? `<span>${list.length} 个</span>` : ''}</div><div class="sv-tools"><span class="mini-btn ghost" onclick="svExport()">导出备份</span><span class="mini-btn ghost" onclick="svImport()">导入备份</span></div></div>` +
    (rows ? `<div class="sv-list">${rows}</div>` : `<div class="sv-empty">${inApp() ? '还没有保存的命盘。排盘后点命盘页右上角的「保存命盘」，下次打开在这里直接点开。' : '还没有保存的命盘。排盘后点命盘页右上角的「保存命盘」；打开别人分享的命盘链接，也可以这样存下来。'}</div>`) +
    `<div class="sv-note">${inApp() ? '命盘只保存在这台手机的 APP 里，不登录，也不上传。卸载 APP 或清除应用数据会一并清掉，换手机、卸载前请先「导出备份」。' : '命盘只保存在这台设备的浏览器里，不登录，也不上传。清除浏览器数据，或长期不打开（iPhone 上的 Safari 超过 7 天），记录可能丢失，请定期「导出备份」。'}</div>`;
}
// 链接即命盘：出生信息编码在网址 # 之后，对方打开就直接排盘
const svEncode = rec => { const o = { v: 1 }; ['kind', 'name', 'gender', 'd', 't', 'city', 'lon', 'bz', 'y', 'yb', 'zi'].forEach(k => rec[k] !== undefined && rec[k] !== '' && (o[k] = rec[k])); return location.href.split('#')[0] + '#c=' + encodeURIComponent(JSON.stringify(o)); };
function svDecode(hash) { const m = /^#c=(.+)/.exec(hash || ''); if (!m) return null; try { return svNorm(JSON.parse(decodeURIComponent(m[1]))); } catch (e) { return null; } }
function svLink(id) {
  const rec = id ? svLoad().find(x => x.id === id) : S.rec; if (!rec) return;
  copyText(svEncode(rec), '链接已复制，发给对方，打开即是这个命盘');
}
let SV_TEXT = '', SV_NAME = '';
function svExport() {
  const list = svLoad(); if (!list.length) { toast('还没有可导出的命盘'); return; }
  const t = new Date(); SV_TEXT = JSON.stringify({ app: 'sanmingfa-paipan', type: 'charts', v: 1, exported: `${t.getFullYear()}-${d8(t.getMonth() + 1)}-${d8(t.getDate())}`, charts: list }, null, 1); SV_NAME = `三命法排盘-命盘备份-${t.getFullYear()}${d8(t.getMonth() + 1)}${d8(t.getDate())}.json`;
  openModal(`<h4>导出备份</h4><div class="sub">共 ${list.length} 个命盘。备份里有姓名和生辰，请自己妥善保管。</div><div class="sv-btns"><button class="btn" onclick="svDownload()">下载备份文件</button><span class="mini-btn ghost" onclick="copyText(SV_TEXT, '备份内容已复制')">复制备份文本</span></div><p class="small" style="margin:6px 0 0;line-height:1.7">内置浏览器无法下载文件时，可改用「复制备份文本」，粘贴到备忘录或发给自己保存。</p>`);
}
function svDownload() {
  if (inApp() && window.SMF.saveFile) { let ok = false; try { ok = window.SMF.saveFile(SV_NAME, SV_TEXT, 'application/json'); } catch (e) { } if (ok) { closeModal(); return; } }
  try { const b = new Blob([SV_TEXT], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = SV_NAME; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); closeModal(); toast('备份文件已下载'); }
  catch (e) { toast('这里无法下载文件，请改用「复制备份文本」'); }
}
function svImport() {
  openModal(`<h4>导入备份</h4><div class="sub">选择此前导出的备份文件，或把备份文本粘贴到下面。已有的命盘不会被覆盖，内容相同的只保留一份。</div><textarea id="sv-paste" class="copy-ta" placeholder="把备份文本粘贴到这里"></textarea><div class="sv-btns"><button class="btn" onclick="svPickFile()">选择备份文件</button><span class="mini-btn ghost" onclick="svPaste()">导入粘贴的内容</span></div><input type="file" id="sv-file" accept=".json,.txt,application/json,text/plain" class="hidden" onchange="svReadFile(this)">`);
}
function svPickFile() { document.getElementById('sv-file').click(); }
function svReadFile(inp) { const f = inp.files && inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => svMerge(String(rd.result)); rd.onerror = () => toast('读取文件失败'); rd.readAsText(f); }
function svPaste() { svMerge(document.getElementById('sv-paste').value); }
function svMerge(text) {
  let got; try { got = JSON.parse(text); } catch (e) { toast('这不是有效的备份内容'); return; }
  const arr = Array.isArray(got) ? got : got && Array.isArray(got.charts) ? got.charts : null;
  if (!arr) { toast('这不是有效的备份内容'); return; }
  const list = svLoad(); let add = 0, same = 0, bad = 0, now = Date.now();
  arr.forEach(x => { const rec = svNorm(x); if (!rec) { bad++; return; } if (svFind(list, rec)) { same++; return; } if (list.length >= SV_MAX) return; list.push({ ...rec, id: svId(), createdAt: x.createdAt || now, updatedAt: x.updatedAt || now }); add++; });
  if (add && !svStore(list)) { toast('导入失败：浏览器的本地存储不可用'); return; }
  svRender(); closeModal(); toast(`已导入 ${add} 个命盘` + (same ? `，${same} 个与已有命盘相同，没有重复导入` : '') + (bad ? `，${bad} 条无法识别，已跳过` : '') + (!add && !same && !bad ? '，备份里没有命盘' : ''));
}
function copyText(text, msg) {
  const fallback = () => {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0'; document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { } ta.remove();
    if (ok) { toast(msg); return; }
    openModal(`<h4>请长按下面的内容手动复制</h4><textarea class="copy-ta" readonly>${text}</textarea>`);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => toast(msg), fallback); else fallback();
}
let toastT = 0;
function toast(msg) { const t = document.getElementById('toast'); if (!t) return; t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800); }
// 八字 + 年份 → 公历日期与时辰：年柱定年、日柱定日、时柱定时辰，四柱齐则唯一
function solveBazi(bz) {
  const yb = segV('segYB'), out = [], y1 = new Date().getFullYear() + 1, hIdx = LM.zi(bz[3][1]), hh = (hIdx * 2 + 23) % 24;
  const hours = hIdx === 0 ? [0, 23] : [hh];
  for (let Y = 1900; Y <= y1; Y++) {
    const ygz = yb === 'zhengshuo' ? cal.yearGZ_Zhengshuo(Y, 7, 1) : cal.yearGZ_Lichun(new Date(Date.UTC(Y, 6, 1, 4)));
    if (ygz !== bz[0]) continue;
    for (let t = Date.UTC(Y, 0, 1); t <= Date.UTC(Y + 1, 2, 15); t += 86400000) {
      if (cal.dayGZ(new Date(t)) !== bz[2]) continue;
      const dt = new Date(t), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
      hours.forEach(h => { const r = LM.paipan({ y: dt.getUTCFullYear(), m, d, hh: h, mm: 30, gender: '男', lon: 120, yearBoundary: yb, ziSwitch: segV('segZI') }, cal);
        if (r.pillars.every((p, i) => p.g + p.z === bz[i])) out.push({ y: dt.getUTCFullYear(), m, d, hh: h, idx: r.hourIdx }); });
    }
  }
  return out;
}
function fillBzYears() {
  const bz = [0, 1, 2, 3].map(i => document.getElementById('bz' + i).value), sel = document.getElementById('bzY'), keep = sel.value;
  const list = bz[0] ? solveBazi(bz) : [];
  const val = s => `[${s.y},${s.m},${s.d},${s.hh},${s.idx}]`, vals = [''].concat(list.map(val));
  sel.innerHTML = '<option value="">不选（只看原局，不排岁运）</option>' + list.map(s => `<option value="${val(s)}">${s.y}年${s.m}月${s.d}日 ${LM.ZHI[s.idx]}时${s.hh === 23 ? '（夜子）' : ''}</option>`).join('');
  sel.value = S.bzYUser ? (vals.includes(keep) ? keep : '') : vals[vals.length - 1];   // 用户未手动选过时默认取最近的一个年份
  document.getElementById('bzYNote').textContent = list.length ? `此八字在所选年份内可对应到具体生辰，已按当前「年柱分界」「子时分界」设置反推；选定后即可排大运、流年与起运。` : '按八字输入时没有生辰：不选年份则只看原局。此八字在 1900 年至今未找到对应日期，请核对四柱。';
}
// 直接输入八字：无生辰，只算原局
function fromBazi(bz, gender) {
  const P = bz.map((s, i) => { const o = LM.gz(LM.gzi(s)); o.i = i; o.name = LM.PI[i]; return o; });
  const nyRows = P.map(p => ({ ...p, nayin: LM.nayin(p.idx), nyE: LM.nyElem(p.idx), csSelf: LM.elemCs(LM.nyElem(p.idx), p.z), ganSelf: LM.ganCs(p.g, p.z), kong: LM.xunKong(p.idx) }));
  const yearE = LM.nyElem(P[0].idx); const season = LM.ELEM_OF_ZHI[LM.zi(P[1].z)];
  const wuxx = yearE === season ? '旺' : SHENG5[season] === yearE ? '相' : SHENG5[yearE] === season ? '休' : KE5[yearE] === season ? '囚' : '死';
  return { pillars: nyRows, note: ['按八字直接输入，无生辰：不排大运、流年、起运。'], lmt: null, jie: null, taiYuan: LM.GAN[(LM.gi(P[1].g) + 1) % 10] + LM.zOf((LM.zi(P[1].z) + 3) % 12), yearE, wuxx, season, rel: pairRels(P), nyVs: P.map(p => ({ ...p, cs: LM.elemCs(yearE, p.z) })), dayun: [], qy: null, shensha: LM.shenSha(P, { male: gender === '男', yangNian: LM.YANG(P[0].g), yearE, nyRows }) };
}
function pairRels(P) {
  const out = [];
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const A = P[a], B = P[b]; out.push({ pair: LM.PI[a] + LM.PI[b], ga: A.g, gb: B.g, za: A.z, zb: B.z, tg: ganRel(A.g, B.g), tz: zhiRel(A.z, B.z) }); }
  return out;
}
// 岁运干支的神煞：把它当作第五柱代入同一套取法，只保留落在它本柱、或原局因它而起作用的条目
function yunShensha(r, row, name) {
  const P5 = r.pillars.concat([{ ...row, name }]);
  const all = LM.shenSha(P5, { male: r.gender === '男', yangNian: LM.YANG(r.pillars[0].g), yearE: r.yearE, nyRows: P5 });
  return all.filter(s => s.i === 4 || s.why.includes(name + '干') || s.why.includes(name + '支')).map(s => ({ ...s, name: s.name.replace('他柱见禄（' + name, '见禄（' + name) }));
}
// 岁运干支 → 与原局同结构的行
const yunRow = (g, z, name) => { const idx = LM.gzi(g + z); return { i: -1, name, g, z, idx, nayin: LM.nayin(idx), nyE: LM.nyElem(idx), csSelf: LM.elemCs(LM.nyElem(idx), z), ganSelf: LM.ganCs(g, z), kong: LM.xunKong(idx) }; };


// ---- 流月 / 流日（可选列）----
const SH8 = t => { const d = new Date(t.getTime() + 8 * 3600000); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; };
function monthList() {
  const liu = S.chart.dayun[S.dy].liu[S.liu];
  const jl = cal.jieList(new Date(liu.year, 5, 1));
  const k0 = jl.findIndex(j => j.name === '立春' && SH8(j.time).y === liu.year);
  if (k0 < 0) return [];
  const base = (LM.gi(liu.g) % 5) * 2;                      // 五虎遁：甲己丙寅起、乙庚戊寅起…
  const arr = jl.slice(k0, k0 + 12);
  return arr.map((j, i) => { const a = SH8(j.time); return { jie: j.name, g: LM.GAN[(base + i) % 10], z: j.z, from: `${a.m}月${a.d}日`, t0: j.time, t1: arr[i + 1] ? arr[i + 1].time : null }; });
}
function dayList(mo) {
  const a = SH8(mo.t0), out = []; let d = Date.UTC(a.y, a.m - 1, a.d);
  const end = mo.t1 ? (() => { const b = SH8(mo.t1); return Date.UTC(b.y, b.m - 1, b.d); })() : d + 32 * 86400000;
  for (; d < end; d += 86400000) { const g = cal.dayGZ(new Date(d)); const s = SH8(new Date(d)); out.push({ g: g[0], z: g[1], date: `${s.m}月${s.d}日` }); }
  return out;
}

// ---- 导出文档（Word 可打开的 .doc，只含盘面直接显示的信息） ----
function buildExportHtml() {
  const r = S.chart; if (!r) return '';
  const P = r.pillars;
  const showYun = !!(r.dayun.length && S.showYun);              // 与盘面一致：岁运开关关闭则不导岁运内容
  const clean = html => {
    const d = document.createElement('div'); d.innerHTML = html;
    d.querySelectorAll('#segYM,.mini-btn,.yr').forEach(el => el.remove());
    d.querySelectorAll('.chip,.tag,.pk-item').forEach(el => el.replaceWith(document.createTextNode(el.textContent + '、')));
    d.querySelectorAll('.lms > div, .list > div, .pill, .rel-box .t, .pk-g').forEach(el => el.insertAdjacentHTML('afterend', '<br>'));
    d.querySelectorAll('*').forEach(el => { ['onclick', 'class', 'title'].forEach(a => el.removeAttribute(a)); });
    return d.innerHTML.replace(/、(<br>)/g, '$1').replace(/、(<\/div>|$)/g, '$1').replace(/(<br>)+/g, '<br>');
  };
  const cellsEl = [...document.querySelectorAll('#v-chart .board .cell')];   // 按列优先排列：每列 8 格
  const per = 8, nCol = Math.floor(cellsEl.length / per);
  const labels = ['列', '十干发用', '干支', '神煞', '十干十二长生', '纳音十二长生', '年命纳音对支', '禄马贵'];
  let tbl = '<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-size:11pt;text-align:center;vertical-align:top">';
  for (let k = 0; k < per; k++) { tbl += '<tr>' + `<td style="background:#f2f2f2"><b>${labels[k]}</b></td>` + Array.from({ length: nCol }, (_, j) => `<td${k === 0 ? ' style="background:#fafafa;font-weight:bold"' : ''}>${clean(cellsEl[j * per + k].innerHTML)}</td>`).join('') + '</tr>'; }
  tbl += '</table>';
  const rel = [...document.querySelectorAll('#v-chart .rel-card')].map(c => `<div style="margin-top:14px">${clean(c.innerHTML)}</div>`).join('');
  const dy = showYun ? `<p style="margin:4px 0"><b>起运</b>　大运${r.qy.forward ? '顺行' : '逆行'}，出生后 ${r.qy.yy}年${r.qy.mo > 0 ? r.qy.mo + '月' : ''}起运，即 ${r.qy.year}年${r.qy.month}月${r.birthYear ? '（' + (r.qy.year - r.birthYear) + '岁）' : ''}</p>` + r.dayun.map((d, i) => `<p style="margin:4px 0"><b>大运 ${paint(d.g + d.z)}</b>　${d.from}–${d.to}${r.birthYear ? '　' + (d.from - r.birthYear) + '岁' : ''}　${paint(d.nayin || LM.nayin(d.idx))}<br><span style="color:#444">${d.liu.map(l => `${l.year} ${paint(l.g + l.z)}`).join('　')}</span></p>`).join('') : '';
  const who = `${r.name || '未命名'}　${r.gender === '男' ? '乾造' : '坤造'}　${P.map(p => p.g + p.z).join('　')}`;
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>三命法排盘 ${who}</title></head><body style="font-family:'PingFang SC','Microsoft YaHei',SimSun,sans-serif;font-size:12pt;line-height:1.6">
<h2 style="margin:0 0 4px">三命法排盘　${r.name || ''}</h2><p style="margin:0 0 2px">${who}</p><p style="color:#444">${clean(document.querySelector('#v-chart .facts').innerHTML)}</p>
<h3>命盘</h3>${tbl}${showYun ? '<h3>岁运关系 · 原局关系</h3>' : '<h3>原局关系</h3>'}${rel}${showYun ? '<h3>大运与流年</h3>' + dy : ''}
<p style="color:#888;font-size:10pt;margin-top:20px">导出于 ${new Date().toLocaleString('zh-CN')}　三命法小助理 ${CHANGELOG[0].v}</p></body></html>`;
  return html;
}
function exportDoc() {
  const r = S.chart; if (!r) return; const P = r.pillars;
  const html = buildExportHtml();
  const fn = `${r.name || '未命名'}_三命法排盘_${P.map(p => p.g + p.z).join('')}.doc`;
  // 安卓 APP：直接用原生保存到「下载 / 三命法排盘」（WebView 不支持 blob 下载）
  if (inApp() && window.SMF.saveFile) { let ok = false; try { ok = window.SMF.saveFile(fn, '\ufeff' + html, 'application/msword'); } catch (e) { } if (ok) { openModal(`<h4>导出文档</h4><div class="sub">已保存为「${fn}」，位于手机的「下载 / 三命法排盘」文件夹，用 WPS 或 Word 打开，可直接另存为 PDF。</div>`); return; } }
  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  try { const a = document.createElement('a'); a.href = url; a.download = fn; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { }
  openModal(`<h4>导出文档</h4><div class="sub">已生成 Word 文档（含命盘表、${r.dayun.length && S.showYun ? '岁运与原局关系、大运流年' : '原局关系'}），手机端如未自动下载请点下方按钮。</div><p><a id="dl-a" href="${url}" download="${fn}" style="display:inline-block;padding:10px 22px;border-radius:999px;background:#111;color:#fff;text-decoration:none">下载 ${fn}</a></p><p class="small" style="margin-top:10px">用 Word / WPS 打开，可直接另存为 PDF。</p>`);
}

function tglYM(v) {
  if (v === 'yun') { S.showYun = !S.showYun; if (!S.showYun) { S.showMo = false; S.showRi = false; } }
  else if (!S.showYun) return;                                   // 岁运未开：月运 / 日运不响应
  else if (v === 'mo') { S.showMo = !S.showMo; if (!S.showMo) S.showRi = false; }
  else { S.showRi = !S.showRi; if (S.showRi) S.showMo = true; }
  renderChart();
}
function pickMo(i) { S.mo = i; S.ri = 0; renderChart(); }
function pickRi(i) { S.ri = i; renderChart(); }

// ---- 二级：命盘 ----
// 岁运与原局：每条只写干支名与现存关系，不写「X干」「X支」
function relLines(g, z, label, P, yG) {
  const gs = [`<span class="pill">${paint(g)}对${paint(yG)}　第${NUM[pos(g, yG)]}位「${FY.names[pos(g, yG)]}」</span>`];
  const zs = [];
  P.forEach(p => { const x = ganRel(g, p.g); if (!['比和', '同类'].includes(x)) gs.push(`<span class="pill">${ganPhrase(g, p.g, x)}</span>`); });
  P.forEach(p => { const x = zhiRel(z, p.z); if (x.length) zs.push(`<span class="pill">${paint(z + p.z)}　${x.join('、')}</span>`); });
  return { gs, zs };
}
const relBox = (title, arr) => `<div class="rel-box"><div class="t">${title}</div>${arr.length ? arr.join('') : '<span class="small">无</span>'}</div>`;
// 竖排干支
const vGZ = (g, z, cls) => `<div class="v-gz ${cls || ''}"><div>${paint(g, true)}</div><div>${paint(z, true)}</div></div>`;
// 禄马贵：以该柱干支为主，看禄、暗禄（合禄）、夹禄/拱禄、驿马、合马、冲马
const MA_OF = z => ['寅', '巳', '申', '亥'][LM.heIdx(z)];
const flanks = (a, b, L) => ((LM.zi(a.z) + 1) % 12 === LM.zi(L) && (LM.zi(L) + 1) % 12 === LM.zi(b.z)) || ((LM.zi(b.z) + 1) % 12 === LM.zi(L) && (LM.zi(L) + 1) % 12 === LM.zi(a.z));
function luMa(p, r, all) {
  const P = r.pillars, out = [];
  const isYun = p.i < 0;
  const others = all.filter(q => q !== p);            // 其余各柱（原局四柱 + 岁运）
  const L = LM.lu(p.g), AL = LM.LIU_HE[L];            // 禄支、暗禄支
  // 一、本干之禄
  if (p.z === L) out.push({ k: '建禄', h: `<span class="tag ok">建禄</span>本干${paint(p.g)}之禄在${paint(L)}，正坐本支${paint(p.z)}` });
  else {
    const has = others.filter(q => q.z === L); if (has.length) out.push({ k: '见禄', h: `<span class="tag">见禄</span>本干${paint(p.g)}之禄在${paint(L)}，见于${has.map(q => q.name).join('、')}支` });
    const an = others.filter(q => q.z === AL); if (an.length) out.push({ k: '暗禄', h: `<span class="tag">暗禄</span>本干${paint(p.g)}之禄${paint(L)}与${paint(AL)}六合，${paint(AL)}为暗禄，见于${an.map(q => q.name).join('、')}支` });
  }
  // 二、本支是他干之禄 / 暗禄
  others.forEach(q => { const lq = LM.lu(q.g); if (p.z === lq) out.push({ k: `${q.name}之禄`, h: `<span class="tag">${q.name}之禄在此</span>${paint(q.g)}之禄在${paint(lq)}，正落本支` }); if (p.z === LM.LIU_HE[lq]) out.push({ k: `${q.name}暗禄`, h: `<span class="tag">${q.name}之暗禄在此</span>${paint(q.g)}之禄${paint(lq)}与${paint(p.z)}六合，${paint(p.z)}为其暗禄，正落本支` }); });
  // 三、夹禄（年月同干）、拱禄（日时同干）：两支夹本干之禄；填实
  const pairs = [[P[0], P[1], '夹禄'], [P[2], P[3], '拱禄']];
  pairs.forEach(([a, b, nm]) => { if (isYun || a.g !== p.g) return; if (a.g === b.g && flanks(a, b, L)) { const fill = all.filter(q => q.z === L); out.push({ k: nm, h: `<span class="tag ok">${nm}</span>${a.name}${b.name}同为${paint(a.g)}干，${paint(a.z + ' ' + b.z)}两支虚夹${paint(L)}（本干之禄）${fill.length ? `，${fill.map(q => q.name).join('、')}支填实` : '，虚拱'}` }); } });
  if (isYun) { pairs.forEach(([a, b, nm]) => { const lq = LM.lu(a.g); if (a.g === b.g && flanks(a, b, lq) && p.z === lq) out.push({ k: `${nm}填实`, h: `<span class="tag warn">${nm}填实</span>原局${a.name}${b.name}夹${paint(lq)}（${paint(a.g)}干之禄），${p.name}支${paint(p.z)}到此填实` }); }); }
  // 四、驿马（年支、日支三合各取）：临马、合马、冲马
  [['年支', P[0].z], ['日支', P[2].z]].forEach(([nm, z0]) => { const M = MA_OF(z0); if (p.z === M) out.push({ k: '驿马', h: `<span class="tag ok">驿马</span>${nm}${paint(z0)}之马在${paint(M)}，本支正临马` }); else if (LM.LIU_HE[p.z] === M) out.push({ k: '合马', h: `<span class="tag">合马</span>${nm}之马${paint(M)}与本支${paint(p.z)}六合` }); else if (LM.CHONG(p.z) === M) out.push({ k: '冲马', h: `<span class="tag warn">冲马</span>本支${paint(p.z)}冲${nm}之马${paint(M)}` }); });
  // 同名条目合并，便于点击一次看全
  const merged = []; out.forEach(it => { const m = merged.find(x => x.k === it.k); if (m) m.h += '<br>' + it.h; else merged.push({ k: it.k, h: it.h }); });
  return merged;
}
const LM_MEAN = { '建禄': '本干之禄正坐本支。', '见禄': '本干之禄见于他柱之支。', '暗禄': '禄支六合之支为暗禄，见于他柱之支。《三车一览》：“暗禄谓合禄也。”', '夹禄': '年月两柱同干，两支虚夹本干之禄。', '拱禄': '日时两柱同干，两支虚夹本干之禄。《三命通会》卷六、《五行精纪》卷二十一。', '驿马': '以年支、日支三合局取马，本支正临马。', '合马': '本支与马支六合。', '冲马': '本支冲马支。' };
function lmBox(pname, k) {
  const p = S.allP.find(q => q.name === pname); if (!p) return;
  const it = luMa(p, S.chart, S.allP)[k]; if (!it) return;
  const base = Object.keys(LM_MEAN).find(m => it.k.startsWith(m)) || '';
  openModal(`<h4>${pname} · ${it.k}</h4><div class="sub">${paint(p.g + p.z)} 与原局、岁运的关系</div><p>${it.h}</p>${base ? `<div class="sec">取法</div><p>${LM_MEAN[base]}</p>` : ''}`);
}
const lmChips = (p, r) => { const l = luMa(p, r, S.allP); return l.length ? `<div class="chips" style="margin-top:0">${l.map((x, k) => `<span class="chip" onclick="lmBox('${p.name}',${k})">${x.k}</span>`).join('')}</div>` : '<span class="small">无禄马关系</span>'; };
// 一柱：发用 / 主胶囊 / 神煞 / 三条长生 / 禄马贵，各占一格
function cap(p, r, opts) {
  const o = opts || {};
  const fyName = o.isHead ? '年干为头' : FY.names[pos(p.g, r.pillars[0].g)];
  const ss = p.i < 0 ? (S.yunSS[p.name] || []) : r.shensha.filter(s => s.i === p.i);
  const nyCs = LM.elemCs(r.yearE, p.z);
  const sub = (k, v, e) => `<div class="cap sub"><div class="k">${k}</div><div class="big"${e ? ` style="color:${COL[e]}"` : ''}>${v}</div></div>`;
    return [`<div class="cap sub fy-cap" style="cursor:pointer" onclick="fyBox('${p.name}','${p.g}')"><div class="k">十干发用 · ${paint(p.g)}对年干${paint(r.pillars[0].g)}</div><div class="big" style="font-size:20px">${fyName}</div></div>`,
    `<div class="cap${o.pick ? ' pick' : ''}"${o.pick ? ` onclick="yunPicker('${o.pick}')" title="点击切换${o.pick}"` : ''}>${o.pick ? `<div class="yr">点击切换</div>` : o.top ? `<div class="yr">${o.top}</div>` : ''}
    ${vGZ(p.g, p.z, 'main')}
    <div class="ny">${nyPaint(p)}</div>
    <div class="kv">旬空 ${paint(p.kong)}</div>
  </div>`,
    sub(`神煞（${p.name}${p.i < 0 ? '' : '柱'}所带）`, ss.length ? `<div class="chips ss2">${ss.map((s, k) => `<span class="chip" onclick="ssBox('${p.name}',${k})">${s.name.replace(/（.*$/, '')}</span>`).join('')}</div>` : '<span class="small">无</span>'),
    sub(`十干十二长生 · ${paint(p.g)}坐${paint(p.z)}`, p.ganSelf),
    sub(`纳音十二长生 · ${eTag(p.nyE, p.nayin)}坐${paint(p.z)}`, p.csSelf),
    sub(`年命纳音${eTag(r.yearE, r.yearE)} 对此支${paint(p.z)}`, nyCs, r.yearE),
    `<div class="cap sub"><div class="k">禄马贵 · ${paint(p.g + p.z)}</div>${lmChips(p, r)}</div>`];
}
function renderChart() {
  const r = S.chart, P = r.pillars, yG = P[0].g;
  const dAge = d => r.birthYear ? `${d.from - r.birthYear}岁` : '';           // 某步大运起运时的周岁
  const dy = r.dayun[S.dy], liu = dy ? dy.liu[S.liu] : null;
  const showYun = !!(dy && S.showYun);                             // 岁运开关：关闭时只保留原局；按八字输入无岁运，始终为 false
  const facts = [`<span>年命 ${eTag(r.yearE, P[0].nayin)}</span>`, `<span>月令${paint(P[1].z)}，年命纳音于此为「${r.wuxx}」</span>`];
  if (r.lmt && r.qy) facts.push(`<span>平太阳时 ${r.lmt.str}</span><span>生于${r.jie}后</span><span>胎元 ${paint(r.taiYuan)}（${eTag(LM.nyElem(LM.gzi(r.taiYuan)), r.taiYuanNy || LM.nayin(LM.gzi(r.taiYuan)))}）</span><span>大运${r.qy.forward ? '顺行' : '逆行'}，出生后 ${r.qy.yy}年${r.qy.mo > 0 ? r.qy.mo + '月' : ''}起运</span><span>起运于 ${r.qy.year}年${r.qy.month}月${dAge(r.dayun[0]) ? '（' + dAge(r.dayun[0]) + '）' : ''}</span>`);
  r.note.forEach(n => facts.push(`<span>${n}</span>`));
  // 盘面：标签列 + 流年 + 大运 + 四柱（岁运开启时才有流年、大运及流月、流日列）
  let moRow = null, riRow = null, mo = null, ri = null;
  if (showYun && S.showMo) { const ml = monthList(); if (ml.length) { S.mo = Math.min(S.mo || 0, ml.length - 1); mo = ml[S.mo]; moRow = yunRow(mo.g, mo.z, '流月'); moRow.sub = `${mo.jie}起 ${mo.from}`; if (S.showRi) { const dl = dayList(mo); S.ri = Math.min(S.ri || 0, dl.length - 1); ri = dl[S.ri]; riRow = yunRow(ri.g, ri.z, '流日'); riRow.sub = `${mo.jie}月 ${ri.date}`; } } }
  S.allP = P.concat(showYun ? [yunRow(dy.g, dy.z, '大运'), yunRow(liu.g, liu.z, '流年')] : []).concat(moRow ? [moRow] : []).concat(riRow ? [riRow] : []);
  const cells = []; // [html, cls]
  const colsMeta = [];
  const col = (title, sub, p, cls, opts) => { colsMeta.push({ title, sub, p, o: opts || {} }); cells.push([`<div class="hd"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div>`, cls]); cap(p, r, opts).forEach(h => cells.push([h, cls])); };
  if (dy) {
    const dyRow = yunRow(dy.g, dy.z, '大运'), liuRow = yunRow(liu.g, liu.z, '流年');
    S.yunP = { '大运': dyRow, '流年': liuRow }; S.yunSS = { '大运': yunShensha(r, dyRow, '大运'), '流年': yunShensha(r, liuRow, '流年') };   // 岁运神煞无论开关都算好：神煞页「当前大运与流年」要用
    if (showYun) {
      if (riRow) { S.yunP['流日'] = riRow; S.yunSS['流日'] = yunShensha(r, riRow, '流日'); col('流日', riRow.sub, riRow, 'yun ri', { pick: '流日' }); }
      if (moRow) { S.yunP['流月'] = moRow; S.yunSS['流月'] = yunShensha(r, moRow, '流月'); col('流月', moRow.sub, moRow, 'yun mo', { pick: '流月' }); }
      col('流年', `${liu.year} 年`, liuRow, 'yun', { pick: '流年' }); col('大运', `${dy.from}–${dy.to}${dAge(dy) ? ' · ' + dAge(dy) + '起' : ''}`, dyRow, 'yun dy', { pick: '大运' });
    }
  }
  P.forEach((p, i) => col(p.name + '柱', '', p, '', { isHead: i === 0 }));
  const cols = colsMeta.length, perCol = cells.length / cols, rows = perCol;
  const board = `<div class="board-wrap"><div class="board" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:auto repeat(${rows - 1},auto)">
    ${cells.map(([h, c], k) => `<div class="cell ${c}" style="grid-column:${Math.floor(k / perCol) + 1};grid-row:${k % perCol + 1}">${h}</div>`).join('')}
  </div></div>`;
  const gan = [], zhi = [];
  pairRels(P).forEach(x => { if (!['比和', '同类'].includes(x.tg)) gan.push(`<span class="pill">${ganPhrase(x.ga, x.gb, x.tg)}</span>`); if (x.tz.length) zhi.push(`<span class="pill">${paint(x.za + x.zb)}　${x.tz.join('、')}</span>`); });
  const ju = juCheck(P.map(p => p.z));
  let yunRel = '';
  if (showYun) {
    const rd = relLines(dy.g, dy.z, '运', P, yG), rl = relLines(liu.g, liu.z, '年', P, yG);
    const ju2 = juCheck(P.map(p => p.z).concat([dy.z, liu.z]));
    yunRel = `<div class="yun-cols"><div class="yc"><div class="rh">${paint('流年 ' + liu.g + liu.z)} <span class="small">${liu.year}</span></div>${relBox('天干', rl.gs)}${relBox('地支', rl.zs)}</div><div class="yc"><div class="rh">${paint('大运 ' + dy.g + dy.z)} <span class="small">${dy.from}–${dy.to}</span></div>${relBox('天干', rd.gs)}${relBox('地支', rd.zs)}</div></div>${ju2.length ? `<p class="small" style="margin:10px 0 0">岁运加入后成局：${paint(ju2.join('、'))}</p>` : ''}`;
  }
  const relYuan = `<div class="rel-card yuan"><div class="rt">原局关系</div>${relBox('天干 · 合、生、克', gan)}${relBox('地支 · 会、合、冲、刑、害、破', zhi)}${ju.length ? `<p class="small" style="margin:10px 0 0">成局：${paint(ju.join('、'))}</p>` : ''}</div>`;
  const relHtml = showYun
    ? `<div class="rel-wrap"><div class="rel-card yun"><div class="rt">岁运关系</div>${yunRel}</div>${relYuan}</div>`
    : `<div class="rel-wrap" style="grid-template-columns:1fr">${relYuan}</div>`;
  // 大运流年网格：10 列大运，每列纵向 10 个流年（岁运开关关闭时不显示）
  const age = i => dAge(r.dayun[i]);
  const dyList = showYun ? `<h2>大运与流年</h2><p class="small" style="margin:-6px 0 12px">点击大运切换当前大运；点击流年切换当前流年。也可直接点击上方岁运列的干支方块切换。</p><div class="dygrid-wrap"><div class="dygrid">${r.dayun.map((d, i) => `<div><div class="dyh${i === S.dy ? ' on' : ''}" onclick="pickDy(${i})">${vGZ(d.g, d.z, 'h')}<small>${d.from}–${d.to}</small><small>${age(i)}　${eTag(LM.nyElem(d.idx), LM.nayin(d.idx))}</small></div>${d.liu.map((l, j) => `<div class="lgcell${i === S.dy && j === S.liu ? ' on' : ''}" onclick="pickLiu(${i},${j})"><div class="yr">${l.year}</div>${vGZ(l.g, l.z, 's')}</div>`).join('')}</div>`).join('')}</div></div>` : '';
  // 右上角开关：岁运为总开关，关闭时月运 / 日运置灰不可点；按八字输入无岁运，不显示这组开关
  const dim = S.showYun ? '' : ' dim';
  // 起运与大运序列：只要排出了大运就常驻显示（不受岁运开关影响）；点某一步即打开岁运并切到该步
  const dyStrip = r.qy && r.dayun.length ? `<div class="qybar"><div class="qyi"><b>起运</b>　${r.qy.forward ? '顺行' : '逆行'}，${r.qy.year}年${r.qy.month}月起运${dAge(r.dayun[0]) ? '，' + dAge(r.dayun[0]) : ''}<span class="qyh">阳男阴女顺行、阴男阳女逆行；三日折一年，一日折四月，一时辰折十日</span></div><div class="dystrip">${r.dayun.map((d, i) => `<span class="dyc${i === S.dy ? ' on' : ''}" onclick="pickDyOn(${i})">${vGZ(d.g, d.z, 's')}<small>${d.from}年${dAge(d) ? ' · ' + dAge(d) : ''}</small><small>${LM.nayin(d.idx)}</small></span>`).join('')}</div></div>` : '';
  const segYM = r.dayun.length ? `<span class="seg" id="segYM"><span class="${S.showYun ? 'on' : ''}" data-v="yun" onclick="tglYM('yun')">岁运</span><span class="${S.showMo ? 'on' : ''}${dim}" data-v="mo" onclick="tglYM('mo')">月运</span><span class="${S.showRi ? 'on' : ''}${dim}" data-v="ri" onclick="tglYM('ri')">日运</span></span>` : '';
  document.getElementById('v-chart').innerHTML = `<div class="who"><span class="name">${r.name || '未命名'}</span><span class="meta">${r.gender === '男' ? '乾造' : '坤造'}　${paint(P.map(p => p.g + p.z).join('　'))}</span></div><div class="facts">${facts.join('')}<span style="margin-left:auto;display:inline-flex;align-items:center;gap:8px"><span class="mini-btn ghost" onclick="svAdd()" title="保存到本机">保存命盘</span>${inApp() ? '' : '<span class="mini-btn ghost" onclick="svLink()" title="复制分享链接">复制链接</span>'}<span class="mini-btn" onclick="exportDoc()">导出文档</span>${segYM}</div>${dyStrip}${board}${mTable(colsMeta, r)}${relHtml}` + dyList;
}
function yunPicker(kind) {
  const r = S.chart;
  if (kind === '流月') { const liu = r.dayun[S.dy].liu[S.liu], ml = monthList(); openModal(`<h4>切换流月</h4><div class="sub">流年 ${paint(liu.g + liu.z)} · ${liu.year} 年，按节气分月</div><div>${ml.map((m, i) => `<span class="pk-item${i === S.mo ? ' on' : ''}" onclick="pickMo(${i});closeModal()"><span class="yr">${m.jie}起 ${m.from}</span>${vGZ(m.g, m.z, 's')}</span>`).join('')}</div>`); return; }
  if (kind === '流日') { const mo = monthList()[S.mo], dl = dayList(mo); openModal(`<h4>切换流日</h4><div class="sub">流月 ${paint(mo.g + mo.z)} · ${mo.jie}起 ${mo.from}${mo.t1 ? '–' + (() => { const b = SH8(mo.t1); return `${b.m}月${b.d}日`; })() : ''}</div><div>${dl.map((d, i) => `<span class="pk-item${i === S.ri ? ' on' : ''}" onclick="pickRi(${i});closeModal()"><span class="yr">${d.date}</span>${vGZ(d.g, d.z, 's')}</span>`).join('')}</div>`); return; }
  const dyItems = r.dayun.map((d, i) => `<span class="pk-item${i === S.dy ? ' on' : ''}" onclick="pickDy(${i});yunPicker('流年')"><span class="yr">${d.from}–${d.to}</span>${vGZ(d.g, d.z, 's')}</span>`).join('');
  const d = r.dayun[S.dy];
  const liuItems = d.liu.map((l, j) => `<span class="pk-item${j === S.liu ? ' on' : ''}" onclick="pickLiu(${S.dy},${j});closeModal()"><span class="yr">${l.year}</span>${vGZ(l.g, l.z, 's')}</span>`).join('');
  openModal(`<h4>切换${kind}</h4><div class="sub">先选大运，再选该运中的流年</div><div class="pk-sec">大运</div><div>${dyItems}</div><div class="pk-sec">大运 ${paint(d.g + d.z)} 的流年</div><div>${liuItems}</div>`);
  if (kind === '流年') setTimeout(() => { const el = document.querySelectorAll('#mbox .pk-sec')[1]; el && el.scrollIntoView({ block: 'start' }); }, 0);
}
// 手机端紧凑表（参考问真八字：一行一项、六列铺满、不横滑）
function mTable(cols, r) {
  const row = (label, f) => `<div class="ml">${label}</div>` + cols.map((c, k) => `<div class="c" ${f(c, k).onclick || ''}>${f(c, k).html}</div>`).join('');
  const cell = (html, onclick) => ({ html, onclick: onclick ? `onclick="${onclick}"` : '' });
  const yG = r.pillars[0].g;
  let h = (cols.length > 6 ? '<div class="mt-wrap">' : '') + `<div class="mtable" style="grid-template-columns:34px repeat(${cols.length},minmax(${cols.length > 6 ? '50px' : '0px'},1fr))"><div class="ml"></div>` + cols.map(c => `<div class="c hd"><b>${c.title}</b>${c.sub ? `<span>${c.sub}</span>` : ''}</div>`).join('');
  h += row('发用', c => cell(`<span class="${c.o.pick ? 'lk' : ''}">${c.o.isHead ? '年干为头' : FY.names[pos(c.p.g, yG)]}</span>`, c.o.pick ? `yunPicker('${c.o.pick}')` : `fyBox('${c.p.name}','${c.p.g}')`));
  h += row('天干', c => cell(`<span class="g">${paint(c.p.g, true)}</span>`, c.o.pick ? `yunPicker('${c.o.pick}')` : ''));
  h += row('地支', c => cell(`<span class="g">${paint(c.p.z, true)}</span>`, c.o.pick ? `yunPicker('${c.o.pick}')` : ''));
  h += row('纳音', c => cell(nyPaint(c.p)));
  h += row('长生', c => cell(`${paint(c.p.g)}${c.p.ganSelf}<br>${eTag(c.p.nyE, c.p.nyE)}${c.p.csSelf}`));
  h += row('年命<br>对支', c => cell(LM.elemCs(r.yearE, c.p.z)));
  h += row('旬空', c => cell(paint(c.p.kong)));
  h += row('禄马', c => cell(lmChips(c.p, r)));
  h += row('神煞', c => { const ss = c.p.i < 0 ? (S.yunSS[c.p.name] || []) : r.shensha.filter(s => s.i === c.p.i); return cell(ss.length ? `<div class="list">${ss.map((s, k) => `<div onclick="ssBox('${c.p.name}',${k})">${s.name.replace(/（.*$/, '')}</div>`).join('')}</div>` : '<span class="dim">—</span>'); });
  return h + '</div>' + (cols.length > 6 ? '</div>' : '');
}
function fyBox(pname, g) {
  const r = S.chart, yG = r.pillars[0].g, k = pos(g, yG);
  openModal(`<h4>${pname}干 ${paint(g)}　对年干 ${paint(yG)}</h4><div class="sub">十干发用定数 · 阳干顺数、阴干逆数</div>
  <p>第${NUM[k]}位「<b>${FY.names[k]}</b>」：${FY.mean[k]}</p>
  <div class="sec">《五行精纪》口诀</div><p class="q">${FY.koujue}</p>
  <div class="sec">论</div><p class="q">${FY.lun}</p>`);
}
function pickDy(i) { S.dy = i; S.liu = 0; S.mo = 0; S.ri = 0; renderChart(); }
function pickDyOn(i) { if (!S.showYun) { S.showYun = true; } pickDy(i); }        // 从常驻的大运序列点选：岁运未开时先打开
function pickLiu(i, j) { S.dy = i; S.liu = j; S.mo = 0; S.ri = 0; renderChart(); }

// ---- 神煞弹窗 ----
// ---- 神煞补注：诸书论断与今人取象 ----
// n 为诸书原文（只引原文，今人归纳不入引号）；m 以「可以理解为」起头，是今人归纳，不是原文。
const SS_MORE = {
  天乙贵人: [
    "可以理解为：关键时候有人提携、解围，本人也多得上位者赏识；贵人所临之支最怕冲破与空亡。",
    [
      [
        "《三命通会》卷三·论天乙贵人",
        "其神最尊贵，所至之处，一切凶煞隐然而避。"
      ],
      [
        "《三命通会》卷三·论天乙贵人（引壶中子）",
        "贵人分治昼夜，各自专权，以昼生遇昼贵，夜生遇夜贵，为得力。"
      ]
    ]
  ],
  天官贵人: [
    "可以理解为：有正当的职务与名分，行事果断有谋略，能在众人之上拿主意。",
    [
      [
        "《续编星命总括新集》卷一·天官贵",
        "帝座者，时也。君相者，日也。"
      ],
      [
        "《三车一览》卷四·论天官贵人",
        "凡人若值临时日，三合为灾仔细详。"
      ]
    ]
  ],
  太极贵人: [
    "可以理解为：做事有始有终，能守住本分与根基，一生有所归依。",
    [
      [
        "《三命通会》卷三·论太极贵",
        "太极者，太初也，始也，物造于初为太极，成也，收也，物有所归曰极。造化始终相保，乃曰太极贵也。"
      ],
      [
        "《三命通会》卷三·论太极贵（引理愚歌）",
        "四库全时为至贵，位班上列据权衡。"
      ]
    ]
  ],
  天福贵人: [
    "可以理解为：福气临身，衣食丰足，为人厚道稳重，一生少有大风浪。",
    [
      [
        "《续编星命总括新集》卷三·福星贵",
        "时上遇之，一当其二。日上遇之，一当其一。月上遇之，二当其一。胎上遇之，三当其一。"
      ]
    ]
  ],
  福星贵人: [
    "可以理解为：衣食无忧、少劳多获，古人所谓「虽不贵显，亦为富足之命」。",
    [
      [
        "《三车一览》卷五·论福星贵人",
        "遁得本旬中真食神者，斯谓之福星也。若遇之者，虽不贵显，亦为富足之命。"
      ],
      [
        "《续编星命总括新集》卷三·福星贵",
        "时上遇之，一当其二。日上遇之，一当其一。月上遇之，二当其一。胎上遇之，三当其一。"
      ]
    ]
  ],
  文昌贵: [
    "可以理解为：读书、考试、写作顺利，利于学历、文书、研究一类事情。",
    []
  ],
  学堂: [
    "可以理解为：读书学习有天赋，利于学历、考试、著述。",
    [
      [
        "《三命通会》卷三·论学堂词馆",
        "夫学堂者，如人读书之在学堂；词馆者，如今官翰林，谓之词馆，取其学业精专，文章出类。"
      ],
      [
        "《三命通会》卷三·论学堂词馆",
        "兼官印、驿马，其福厚；遇禄、贵、奇、德，其气清；值刑克冲破，其气浊。"
      ]
    ]
  ],
  词馆: [
    "可以理解为：文章、言辞出色，适合文字、学术、传媒一类工作。",
    [
      [
        "《三命通会》卷三·论学堂词馆",
        "清则科名巍峨，厚则官尊荣显，浊则福禄微薄，官职卑贱。"
      ]
    ]
  ],
  正印: [
    "可以理解为：有印章、凭证在手，象征权柄、资质与保障；得本家正印为贵。",
    [
      [
        "《三命通会》卷三·论正印",
        "生逢正印，必拜玉堂。"
      ],
      [
        "《三命通会》卷三·论正印",
        "主人重厚魁梧，功名昭著。"
      ]
    ]
  ],
  德秀: [
    "可以理解为：天资聪明、性情温厚，为人有德行，遇事能化凶为吉。",
    [
      [
        "《三命通会》卷三·论德秀",
        "凡人命中得此德秀，无破冲克压者，赋性聪明，温厚和气。若遇学堂，更带财官，主贵。冲克减力。"
      ]
    ]
  ],
  天德: [
    "可以理解为：一生中重大的灾厄每每有人或事出面化解，属于逢凶化吉一类。",
    [
      [
        "《续编星命总括新集》卷二·天德贵",
        "如此官、威二德，命之难遇也。"
      ],
      [
        "《三命通会》卷三·论天月德",
        "夫德者，利物济人、掩凶作善之谓也。"
      ],
      [
        "《三命通会》卷三·论天月德（引阎东叟）",
        "贵神在位，诸煞伏藏；二德扶持，众凶解散。"
      ]
    ]
  ],
  月德: [
    "可以理解为：心胸宽厚、得人望，危难中常有转机。",
    [
      [
        "《三命通会》卷三·论天月德",
        "盖日月照临之宫，凡天曜地煞，尽可制服，故可回凶作吉。"
      ]
    ]
  ],
  月德合: [
    "可以理解为：与月德同气相求，福气稍减而同样能逢凶化吉。",
    []
  ],
  天赦日: [
    "可以理解为：犯过错而能得到宽宥，一生少受官非缠身之苦。",
    []
  ],
  天喜: [
    "可以理解为：喜事临门，婚姻、添丁、升迁等好事容易应在此柱所主的年限。",
    [
      [
        "《三命通会》卷三·论天月德",
        "有天喜神，春戊，夏丑，秋辰、冬未，遇者主欢欣。"
      ]
    ]
  ],
  天上三奇: [
    "可以理解为：天资与际遇都超出常人，古书视为上等格局。",
    [
      [
        "《三命通会》卷三·论三奇",
        "奇者，异也。"
      ],
      [
        "《续编星命总括新集》卷五·三奇贵",
        "三奇之法但欲五行清秀，支元应格，更得顺而不逆者，富贵十常八九矣。"
      ]
    ]
  ],
  地下三奇: [
    "可以理解为：根基深厚、才华内敛，得贵人扶持而显达。",
    [
      [
        "《三命通会》卷三·论三奇",
        "若甲戊庚亦以为天上三奇，以甲戊庚俱临丑未，乃贵人家在斗牛之次，出乎井鬼之舍，先后天起贵而三干适临之，与别干不同，其理亦通。"
      ]
    ]
  ],
  建禄: [
    "可以理解为：靠自身能力与职守安身立命，衣食自足，不依赖他人。",
    [
      [
        "《三命通会》卷三·论十干禄",
        "禄，爵禄也，当得势而享，乃谓之禄。"
      ],
      [
        "《三车一览》卷四·论十干禄",
        "凡命中有禄，惟嫌于无气，怕衰绝，最不要犯冲，谓之破禄。"
      ],
      [
        "《续编星命总括新集》卷四·贵禄",
        "值正禄者，四柱清秀，食禄大贵之人也，纵四柱驳杂，也不失为大富。"
      ]
    ]
  ],
  他柱见禄: [
    "可以理解为：俸禄来自别处，收入与所从事的岗位不完全对应，身兼数职或另有来源。",
    [
      [
        "《三命通会》卷三·总论禄马",
        "禄为养命之源，"
      ]
    ]
  ],
  天厨禄: [
    "可以理解为：口福好、饮食无忧，靠手艺、才艺或专业特长获得收入。",
    [
      [
        "《三车一览》卷五·论天厨禄",
        "此乃食神就见禄，是谓天厨禄也。"
      ]
    ]
  ],
  驿马: [
    "可以理解为：因外出、调动、旅行、迁移而得到机会，越走动越有发展。",
    [
      [
        "《三车一览》卷五·论驿马",
        "驿马者，三命中发用，喜庆之神。"
      ],
      [
        "《三命通会》卷三·论驿马",
        "又驿马下生人，月日时支干得御策全，并克身者定贵。马前一辰为御，后一辰为策。"
      ]
    ]
  ],
  攀鞍: [
    "可以理解为：出行有所凭借，外出、迁移时能有依靠与助力。",
    [
      [
        "《三车一览》卷五·论攀鞍",
        "鞍者，马之备也，常居马后一辰，"
      ]
    ]
  ],
  将星: [
    "可以理解为：有决断力与指挥能力，在团体中处于能拿主意的位置。",
    [
      [
        "《续编星命总括新集》卷三·将星贵",
        "此贵在时上见之，不问贵贱，市贾、公吏、僧道皆有权，断非愚庸懦弱之人。"
      ]
    ]
  ],
  华盖: [
    "可以理解为：性情孤高、有宗教、哲学或艺术方面的志趣，耐得住独处。",
    [
      [
        "《三命统宗应天歌》卷三",
        "华盖带鬼只利师巫，墓库逢华偏刑骨肉；有气乃缁黄之士，带权为朱紫之流。"
      ]
    ]
  ],
  羊刃: [
    "可以理解为：性格刚强果断、敢作敢为，但也容易刚愎、冲动，须看是否与吉星同宫。",
    [
      [
        "《三命通会》卷三·论羊刃",
        "羊言刚也，刃者取宰割之义。"
      ],
      [
        "《续编星命总括新集》卷六·羊刃杀",
        "羊刃者，为杀中不可当之杀，切忌与亡神、劫杀相见，若见之，定主少年横死之兆。"
      ],
      [
        "《续编星命总括新集》卷八·刃不欲刑",
        "羊刃者，刚强难制之杀也。"
      ]
    ]
  ],
  飞刃: [
    "可以理解为：羊刃的对宫，刚强之气外露，做事有冲劲，需防冲动误事。",
    []
  ],
  亡神: [
    "可以理解为：城府深、有心计，善于谋算；与吉星同宫可掌权，与凶煞并见则多是非。",
    [
      [
        "《三命通会》卷三·论劫煞亡神",
        "劫者，夺也，自外夺之之谓夺；亡者，失也，自内失之之谓亡。"
      ],
      [
        "《续编星命总括新集》卷六·亡神杀",
        "人命值之，若有官禄、正印而贵"
      ],
      [
        "《续编星命总括新集》卷六·亡神杀",
        "若五行驳杂、四柱无归，定知少年夭死。"
      ]
    ]
  ],
  劫杀: [
    "可以理解为：竞争、夺取之力，落在生旺之处又得吉星扶，反主掌权进取；落在衰处则多破耗。",
    [
      [
        "《三命通会》卷三·论劫煞亡神（引古歌）",
        "人命值之，有五福吉神之类，劫杀更在生乡，位居人臣之表"
      ],
      [
        "《续编星命总括新集》卷六·劫杀",
        "劫杀居七杀之首，亡神居七杀之尾，首尾相见，谓之同恶相济，人命值之，定知尸首不全而终。"
      ]
    ]
  ],
  灾杀: [
    "可以理解为：需防意外、血光之灾；若有福神相助，反主武权。",
    [
      [
        "《三命通会》卷三·论灾煞",
        "此煞主血光横死。在水火，防焚溺，金木杖刃，土坠落，瘟疫克身，大凶。若有福神相助，多是武权。"
      ],
      [
        "《三命通会》卷三·论灾煞（引神白经）",
        "灾煞畏乎克生处，却为祥。"
      ]
    ]
  ],
  空亡: [
    "可以理解为：此柱所主之事多虚少实，名义上有、实际上难落实；吉星落空则减福，凶煞落空则减凶。",
    [
      [
        "《三命通会》卷三·论空亡",
        "盖有是位而无禄，曰空；有支而无干，曰亡。"
      ],
      [
        "《续编星命总括新集》卷六·空亡杀",
        "大凡此杀，是有声无形之杀也。"
      ]
    ]
  ],
  元辰: [
    "可以理解为：易与亲近之人隔阂、事多波折，岁运遇到时须防动摇不安。",
    [
      [
        "《三命通会》卷三·论元辰",
        "元辰者，别而不合之名。"
      ],
      [
        "《三命通会》卷三·论元辰",
        "若岁运临之，如物当风，动摇颠倒，不得宁息。"
      ],
      [
        "《续编星命总括新集》卷六·元辰杀",
        "值之者，虽有禄、马、官星、科名、文馆，贵神之类，可尚两府之资，亦恐三十以前，难为及第。"
      ]
    ]
  ],
  孤辰: [
    "可以理解为：性情独立、与六亲缘 分较淡，宜早培养自己的圈子。",
    [
      [
        "《三命通会》卷三·论孤辰寡宿",
        "老而无夫曰寡，幼而无父曰孤，此其义也。"
      ],
      [
        "《三命通会》卷三·论孤辰寡宿（引三车）",
        "是取母绝为孤辰，夫墓、妻墓为寡宿，其义尤切。"
      ]
    ]
  ],
  寡宿: [
    "可以理解为：感情、婚姻上易有孤独之感，宜多主动经营亲密关系。",
    [
      [
        "《三命通会》卷三·论孤辰寡宿",
        "人命犯此星辰，则孤寡如是。"
      ]
    ]
  ],
  六厄: [
    "可以理解为：做事易遇阻力、进展不顺，多一分耐心与准备便可渡过。",
    [
      [
        "《三命通会》卷三·论六厄",
        "厄者，遭乎难者也，常居马前一辰，劫后二辰，死而不生谓之厄。"
      ],
      [
        "《三命通会》卷三·论六厄（引壶中子）",
        "六厄为剥官之煞，李广不封侯是也。"
      ],
      [
        "《续编星命总括新集》卷七·六厄杀",
        "帝座值之，交朋上下有随身害也，而况于父母兄弟乎。"
      ]
    ]
  ],
  勾煞: [
    "可以理解为：易被事务牵连、口舌纠纷缠身；身强能制煞者，反主掌刑法之任。",
    [
      [
        "《三命通会》卷三·论勾绞",
        "勾者，牵连之义；绞者，羁绊之名，二煞尝相对冲，亦"
      ],
      [
        "《三命通会》卷三·论勾绞",
        "大抵此煞，凡命遇之，身若克煞，多心路计巧，主掌刑法之任；或为将帅，专地诛戮。"
      ]
    ]
  ],
  绞煞: [
    "可以理解为：易受人情羁绊、办事受阻，与勾煞同看。",
    [
      [
        "《三命通会》卷三·论勾绞",
        "值两位全者，灾重，一位者轻。又云：有鬼则灾重，无鬼则灾轻。"
      ],
      [
        "《续编星命总括新集》卷七·勾繫杀",
        "值此杀者，二位全见是也，虽富有之家，平生多思多虑，日夜烦恼。"
      ]
    ]
  ],
  天罗: [
    "可以理解为：如身处罗网，做事受牵制；男命尤须防因人受限。",
    [
      [
        "《三命通会》卷三·论天罗地网",
        "罗网之说，其义甚明。"
      ],
      [
        "《三命通会》卷三·论天罗地网（引壶中子）",
        "龙蛇混杂，偏不利于辰生；猪犬侵凌，但独嫌于亥字。"
      ]
    ]
  ],
  地网: [
    "可以理解为：如身处罗网，做事受牵制；女命尤须防因人受限。",
    [
      [
        "《三命通会》卷三·论天罗地网",
        "是男怕天罗，女怕地网。"
      ]
    ]
  ],
  咸池: [
    "可以理解为：人缘、异性缘好，有艺术气质；也须防因酒色、感情而生是非。",
    [
      [
        "《续编星命总括新集》卷七·桃花杀",
        "值之者，男人主淫欲花酒，女人则不媒自嫁。"
      ],
      [
        "《续编星命总括新集》卷七·桃花杀",
        "有此杀，犯三刑定因酒色犯刑，又忌羊刃在四柱，定主酒色中丧命。"
      ]
    ]
  ],
  红艳煞: [
    "可以理解为：容貌、风度出众，感情丰富，需在感情上多一分自持。",
    [
      [
        "《三命通会》卷三·总论诸神煞",
        "甲乙逢午、丙寅、丁未、戊子、己辰、庚戌、辛酉、壬巳、癸申，为红艳煞，女命最忌之。（《星学大成》歌诀另作「甲乙午申庚见戌，戊己怕辰壬怕子」，本页从《三命通会》。）"
      ]
    ]
  ],
  阴阳差错: [
    "可以理解为：婚姻、合作中易有阴差阳错的误会与波折，宜多沟通、晚婚为宜。",
    [
      [
        "《三命通会》卷三·总论诸神煞",
        "阴阳差错煞。"
      ]
    ]
  ],
  孤鸾煞: [
    "可以理解为：婚姻感情上易有孤独之感，宜多经营伴侣关系。",
    [
      [
        "《三命通会》卷三·总论诸神煞",
        "木火逢蛇大不祥，金猪何必强猖狂；土猴木虎夫何在，时对孤"
      ]
    ]
  ],
  八专: [
    "可以理解为：相貌、才情出众，感情丰富，需在感情上自持；与禄旺同论又主聪明少病。",
    []
  ],
  丧门: [
    "可以理解为：易遇丧葬、吊问之事，或心情低落；与吉星同宫则减轻。",
    []
  ],
  吊客: [
    "可以理解为：易遇丧葬、吊问之事，或心情低落；与吉星同宫则减轻。",
    [
      [
        "《续编星命总括新集》卷七·天弔杀",
        "大凡此杀，以人元死绝处推之，万不失一。"
      ]
    ]
  ],
  病符煞: [
    "可以理解为：须留意健康、旧疾，岁运逢之宜及早调养。",
    [
      [
        "《三命通会》卷三·总论诸神煞",
        "病符煞。取太岁后一辰，是犯者多疾病。行年遇之，亦然。（如子年见亥，即太岁退一位、上一年的位置。）"
      ]
    ]
  ],
  死符煞: [
    "可以理解为：岁运逢之宜谨慎行事，避免冒险。",
    [
      [
        "《三命通会》卷三·总论诸神煞",
        "死符煞。取病符对冲，是月时日犯之，无贵神解救，凶恶短折。（如子年病符在亥，死符在巳。）"
      ]
    ]
  ],
  官符煞: [
    "可以理解为：须防口舌、文书、官非方面的小麻烦，行事守规矩即可化解。",
    [
      [
        "《三命通会》卷三·总论诸神煞",
        "官符煞。取太岁前五辰，是日时遇之。平生多官灾，更并羊刃，乃刑徒之命。若官符落天中，多邪诞不实，名妄语煞。"
      ],
      [
        "《三命通会》卷三·总论诸神煞（丧吊煞条引古诗）",
        "古诗云：“五官六死十二病，三丧十一吊来临。”"
      ]
    ]
  ],
  宅煞: [
    "可以理解为：与家宅、居所变迁之事相关，宜留意家宅安宁。",
    [
      [
        "《三命通会》卷三·总论诸神煞",
        "宅墓煞。命前五辰为宅，命后五辰为墓，怕宅墓受岁劫等煞来破本命之灾。主呻吟。"
      ]
    ]
  ],
  吞陷煞: [
    "可以理解为：做事易被牵绊、有始无终，宜量力而行。",
    [
      [
        "《三命通会》卷三·总论诸神煞",
        "凡人若值临时日，三合为灾仔细详。"
      ]
    ]
  ],
  墓煞: [
    "可以理解为：与田宅、祖业、迁葬等事相关，宜留意家宅变迁。",
    [
      [
        "《三命通会》卷三·总论诸神煞",
        "宅墓煞。命前五辰为宅，命后五辰为墓，怕宅墓受岁劫等煞来破本命之灾。主呻吟。"
      ]
    ]
  ],
  天火煞: [
    "可以理解为：须防火患、烫伤等意外，家中用电用火多加小心。",
    [
      [
        "《三命通会》卷三·总论诸神煞",
        "此煞取寅午戌全而天干有丙丁五位中全不见水者是，有水则非。"
      ]
    ]
  ],
  自缢煞: [
    "可以理解为：易钻牛角尖、精神压力重，遇事宜找人倾诉，勿独力硬撑。",
    [
      [
        "《三命通会》卷三·总论诸神煞",
        "此煞取五行反系处，如戌人巳，巳人戌，辰人亥，亥人辰，寅人未，未人寅，卯人申，申人卯，午人丑，丑人午，子人酉，酉人子是也。"
      ],
      [
        "《三命通会》卷三·总论诸神煞",
        "大忌相克，天元是墓，更有天中、官符、大耗者，定凶。"
      ]
    ]
  ]
};
function ssMore(name) { const k = Object.keys(SS_MORE).find(k => name.startsWith(k)); return k ? SS_MORE[k] : null; }
function ssBox(pname, k) {
  const r = S.chart, i = LM.PI.indexOf(pname), p = i >= 0 ? r.pillars[i] : S.yunP[pname], list = i >= 0 ? r.shensha.filter(s => s.i === i) : S.yunSS[pname], s = list[k];
  // 空亡状态：神煞所在柱的地支，是否落在他柱旬空；本柱旬空又是什么
  const voidIn = r.pillars.filter(q => q.i !== i && q.kong.includes(p.z)).map(q => `${q.name}柱${q.g}${q.z}旬空`);
  const isVoidEntry = s.name.startsWith('空亡');
  const st = [`<span class="tag">${p.name}柱 ${paint(p.g + p.z)}</span>`, `<span class="tag">十干${p.ganSelf} · 纳音${p.csSelf}</span>`];
  if (voidIn.length) st.push(`<span class="tag warn">此支落${voidIn.join('、')}</span>`); else st.push(`<span class="tag ok">此支不落他柱旬空</span>`);
  st.push(`<span class="tag">本柱旬空 ${paint(p.kong)}</span>`);
  if (isVoidEntry) st.push(`<span class="tag warn">此条本身即为空亡</span>`);
  openModal(`<h4>${s.name}</h4><div class="sub">${r.name || ''}　${r.gender === '男' ? '乾造' : '坤造'}　${paint(r.pillars.map(q => q.g + q.z).join('　'))}</div>
  <div>${st.join('')}</div>
  <div class="sec">为什么在这一柱</div><p>${paint(s.why)}</p>
  <div class="sec">取法</div><p>${paint(s.rule)}</p>
  <div class="sec">原文 · ${s.src}</div><p class="q">${paint(s.quote)}</p>
  ${ssMean(s.name) ? `<div class="sec">古义</div><p>${ssMean(s.name)}</p>` : ''}
  ${(() => { const m = ssMore(s.name); if (!m) return ''; return (m[1].length ? `<div class="sec">诸书论断</div>${m[1].map(c => `<div class="ss-cr"><div class="ss-cs">${c[0]}</div><p class="q">「${paint(c[1])}」</p></div>`).join('')}` : '') + `<div class="sec">今人取象</div><p>${m[0]}<span class="small">（今人归纳，不是古书原文）</span></p>`; })()}`);
}

// ---- 三级：神煞 ----
function renderSS() {
  const r = S.chart, P = r.pillars, top = S.ssTop || 0;
  const list = i => r.shensha.filter(s => s.i === i);
  const card = i => { const l = list(i); return `<div class="ss-card"><div class="h"><span class="t">${LM.PI[i]}柱　${paint(P[i].g + P[i].z, true)}</span><span class="n">${l.length} 条神煞 · 点击查看取法与原文</span></div>` + (l.length ? l.map((s, k) => `<div class="it" onclick="ssBox('${LM.PI[i]}',${k})"><div class="t">${s.name}</div><div class="w">${paint(s.why)}</div></div>`).join('') : '<p class="small" style="margin:6px 0 0">此柱无所收神煞。</p>') + '</div>'; };
  // 堆叠：当前柱在最上层；其余各柱按年→月→日→时顺序在后方露出页脚，点击页脚即提到最上层
  const order = [0, 1, 2, 3].filter(i => i !== top).sort((a, b) => ((a - top + 4) % 4) - ((b - top + 4) % 4));
  const under = order.map((i, k) => `<div class="ss-under" style="top:calc(100% + ${k * 36}px);left:${(k + 1) * 14}px;right:${(k + 1) * 14}px;z-index:${3 - k}" onclick="ssTop(${i})"><b>${LM.PI[i]}柱</b>${paint(P[i].g + P[i].z)}　${list(i).length} 条</div>`).join('');
  const tabs = `<div class="ss-tabs">${LM.PI.map((n, i) => `<span class="${i === top ? 'on' : ''}" onclick="ssTop(${i})">${n}柱 ${paint(P[i].g + P[i].z)}</span>`).join('')}</div>`;
  // 岁运（大运、流年、流月、流日）也叠成一叠，模式与四柱相同
  const YN = S.yunSS ? Object.keys(S.yunP) : [], yTop = Math.min(S.yunTop || 0, Math.max(YN.length - 1, 0));
  const yList = nm => S.yunSS[nm] || [], item = (nm, x, k) => `<div class="it" onclick="ssBox('${nm}',${k})"><div class="t">${x.name}</div><div class="w">${paint(x.why)}</div></div>`;
  const yCard = nm => { const l = yList(nm), q = S.yunP[nm]; return `<div class="ss-card"><div class="h"><span class="t">${nm}　${paint(q.g + q.z)}</span><span class="n">${q.sub ? q.sub + ' · ' : ''}${l.length} 条神煞 · 点击查看取法与原文</span></div>` + (l.length ? l.map((x, k) => item(nm, x, k)).join('') : '<p class="small" style="margin:6px 0 0">此柱无所收神煞。</p>') + '</div>'; };
  const yOrder = YN.filter((_, i) => i !== yTop).sort((a, b) => ((YN.indexOf(a) - yTop + YN.length) % YN.length) - ((YN.indexOf(b) - yTop + YN.length) % YN.length));
  const yUnder = yOrder.map((nm, k) => `<div class="ss-under" style="top:calc(100% + ${k * 36}px);left:${(k + 1) * 14}px;right:${(k + 1) * 14}px;z-index:${3 - k}" onclick="ssYunTop(${YN.indexOf(nm)})"><b>${nm}</b>${paint(S.yunP[nm].g + S.yunP[nm].z)}　${yList(nm).length} 条</div>`).join('');
  const yTabs = `<div class="ss-tabs">${YN.map((nm, i) => `<span class="${i === yTop ? 'on' : ''}" onclick="ssYunTop(${i})">${nm} ${paint(S.yunP[nm].g + S.yunP[nm].z)}</span>`).join('')}</div>`;
  const yun = YN.length ? `<h2>当前大运与流年</h2><p class="lead" style="margin-bottom:12px">大运、流年${YN.length > 2 ? '、' + YN.slice(2).join('、') : ''}也叠成一叠，点击页脚或标签切换。</p>${yTabs}<div class="ss-stack" style="margin-bottom:40px">${yCard(YN[yTop])}${yUnder}</div>` : '';
  document.getElementById('v-ss').innerHTML = `<h1 style="font-size:32px">神煞</h1><p class="lead">${r.name || ''}　${r.gender === '男' ? '乾造' : '坤造'}　${paint(P.map(p => p.g + p.z).join('　'))}　四柱叠成一叠，点击下方露出的页脚或上方标签切换柱位。</p>${tabs}<div class="ss-stack">${card(top)}${under}</div>${yun}`;
}
function ssYunTop(i) { S.yunTop = i; renderSS(); }
function ssTop(i) { S.ssTop = i; renderSS(); }
// ---- 四级：宫位和六亲（年为本、日为主；只列所主，不作断语） ----
// 宫位、所主、所主之人依《三命法学习手册》表01-1（本主与四柱的归属）、表12-1（太岁刑冲压害各柱的应法）；
// 天干为尊、地支为卑所应之事依表08-1（岁运三层不利的应法）。手册未载的类象不补。
const KIN = [
  { gong: '本', zhu: '根基、祖业、出身', ren: '父母、自身', sui: '初主　约二十岁前', ju: '祖上、祖业；父母宫' },
  { gong: '从本', zhu: '父母、早岁', ren: '兄弟、僚友', sui: '早岁　与初主同期', ju: '父母、兄弟、门户' },
  { gong: '主', zhu: '自身、妻宫', ren: '妻妾、自身', sui: '中主　约二十一至五十岁', ju: '己身（日干）、妻妾（日支）' },
  { gong: '从主', zhu: '子息、晚岁', ren: '子孙', sui: '晚岁　末主，约五十岁后', ju: '子息' },
];
// ---- 格局页：只列出本盘入格者，点击胶囊展开判定原则、入格缘由与原文 ----
const GE_GROUPS = ['官禄十贵门', '禄马印绶门', '印命奇马食库', '贵贱格例门', '兰台妙选贵格', '应天歌格局', '三命通会格局'];
function renderGe() {
  const r = S.chart, P = r.pillars, all = LM.geJu(S.chart); S.ge = all;
  const zheng = all.filter(x => !x.cong), cong = all.filter(x => x.cong);
  const mini = x => `<div class="ge-mini">${P.map((p, i) => `<span class="gm${x.pos && x.pos.includes(i) ? ' on' : ''}"><small>${p.name}</small><b>${paint(p.g + p.z)}</b></span>`).join('')}${x.pos && x.pos.includes(4) ? `<span class="gm on"><small>胎元</small><b>${paint(r.taiYuan)}</b></span>` : ''}</div>`;
  const sec = (t, body, cls) => body ? `<div class="gs${cls ? ' ' + cls : ''}"><div class="gt">${t}</div><div class="gb">${body}</div></div>` : '';
  const card = x => {
    const m = geMore(x), st = (x.status || '').replace(/^从格·?/, '');
    return `<article class="ge-card${x.cong ? ' cong' : ''}">
      <header class="gc-hd"><div class="gc-t"><h3>${x.name}</h3>${x.cong ? '<span class="gc-tag tg-cong">从格</span>' : ''}${st ? `<span class="gc-tag">${st}</span>` : ''}</div><div class="gc-meta"><span>${x.at}</span><span>${x.src}</span></div></header>
      <div class="gc-mini">${mini(x)}<p class="gc-note">${x.cong ? '高亮为此格所借用的柱位。同格而柱位不在正位，力量减等。' : '高亮为成格所在的柱位。'}</p></div>
      <div class="gc-body">
        ${sec('本盘何以成格', paint(x.why))}
        ${x.judge ? sec('原文断语', paint(x.judge), 'judge') : ''}
        ${m.map ? sec('映射现实', m.map) : ''}
        ${m.ex ? sec('古书命例', m.ex) : ''}
        ${sec('原文', `<p class="q">「${paint(x.quote)}」</p>`)}
        <details class="gc-more"><summary>判定原则与他书互证</summary>${sec('判定原则', x.rule)}${m.cross.length ? sec('他书互证', m.cross.map(c => `<div class="cr"><div class="cs">${c[0]}</div><p class="q">「${paint(c[1])}」</p>${c[2] ? `<p class="cn">${c[2]}</p>` : ''}</div>`).join('')) : sec('他书互证', '<p class="small">此项暂未在其他各书中找到同条记载，所据只此一书。</p>')}</details>
      </div></article>`;
  };
  let html = `<h1 style="font-size:32px">格局</h1><p class="lead">以年干为命主、日为君相、时为帝座，逐格核对《续编星命总括新集》诸贵格、《兰台妙选》上篇诸格、《应天歌》诸格与《三命通会》卷六诸格。只列本盘入格者：正位成格为正格；同格而柱位不在正位者为从格，借用成格、力量减等。</p>
    <div class="ge-sum"><span>正格 <b>${zheng.length}</b></span><span class="${cong.length ? '' : 'off'}">从格 <b>${cong.length}</b></span></div>`;
  if (!all.length) html += `<div class="card"><p style="margin:0">本盘未入任何格局。</p><p class="small" style="margin:6px 0 0">古书的贵格本就不是每个盘都有，未入格不等于命不好。</p></div>`;
  GE_GROUPS.forEach(g => { const a = zheng.filter(x => x.group === g), b = cong.filter(x => x.group === g); if (!a.length && !b.length) return;
    html += `<h2 class="ge-rt">${g}</h2>` + a.map(card).join('') + (b.length ? `<div class="ge-sub">从格</div>` + b.map(card).join('') : ''); });
  document.getElementById('v-ge').innerHTML = html;
}
// ---- 格局补充：现实映射、他书互证、古书命例 ----
// 每项为 [映射现实, 他书互证[[书, 引文, 取法说明]], 古书命例]。「可以理解为」起头的句子是今人归纳，不是原文；
// 互证只引各书原文，取法不同或结论相反之处照实注明，不替古书调和。
const GM = {
  // —— 官禄十贵门 ——
  '天官贵': ['官星的禄位落在日、时，是名分与职守都落在自己身上的象。可以理解为：有正当的职务与头衔，升迁走制度内的路子，在上司面前有面子。', [['《三车一览》卷四·论天官贵人', '论天官者，谓官星所居之地，以本旬遁得支元是也。如甲人以辛为官星，本旬遁得辛未，所以未为天官贵。', '取法不同：《三车一览》以本旬遁到官星之干支为准，《续编》以官星之禄支为准，所值柱位因此不同。']], ''],
  '文馆贵': ['年命长生之位落在日、时，古称才调及第之人。可以理解为：读书考试顺遂，凭文才、学历进身，适合文字、研究、教育一类工作。', [['《三命通会》卷三·论学堂词馆', '金命见辛巳，金长生在巳，辛巳纳音又属金是也。……金命见壬申，金临官在申，壬申纳音又属金是也。', '取法不同：学堂、词馆以年命纳音取长生、临官之干支，《续编》文馆贵以年干取长生之位。']], ''],
  '科名贵': ['科名位上日、时得旺、真、带禄。可以理解为：科甲出身的资格，对应今天的学历、资格考试与选拔；值「假」者多试方中，即屡试屡考而晚成。', [['《三命通会》卷三·论学堂词馆', '学堂词馆，主聪明、文章、科名。', '同以科名为言，而取法以纳音。']], ''],
  '天德贵': ['天地福德之辰值于四柱，凶杀得之可以减轻。可以理解为：一生中重大的灾厄每每有人或事出面化解，属于逢凶化吉一类。', [['《三车一览》卷五·论天德贵人', '正丁二坤宫，三壬四辛同，五乾六是甲，七癸八艮宫，九丙十乙取，子巽必有功，丑庚寻月内，值者乃兴隆。', '取法不同：《三车一览》天德按月支取干支，《续编》天德贵按年干取支。'], ['《三车一览》卷五·论天德贵人（引阎东叟）', '贵神在位，诸杀伏藏，一德扶持，众凶皆散。凡人命中带凶杀得之，乃盖之，凶不甚也。又须要在日上见，方为的当。', '两书都强调日上见之最有力。']], ''],
  '福星贵': ['福星所在之位值于月、日、时、胎。可以理解为：衣食无忧、少劳多获的福气，古人所谓「虽不贵显，亦为富足之命」。', [['《三车一览》卷五·论福星贵人', '遁得本旬中真食神者，斯谓之福星也。若遇之者，虽不贵显，亦为富足之命。', '取法不同：《三车一览》以本旬真食神为福星，《续编》以年干定福星之位。'], ['《三车一览》卷五·论天厨禄', '此乃食神就见禄，是谓天厨禄也。', '同主口食之福。']], ''],
  '天乙贵': ['天乙贵人为诸贵人之首，所在之位要不落空亡、不见冲破。可以理解为：关键时候有人提携、解围，本人也多得上位者赏识。', [['《三车一览》卷四·论天乙贵人', '甲戊庚牛羊，乙己猴鼠乡，丙丁猪鸡位，壬癸兔蛇藏，六辛逢马虎，此是贵人方。十干临十位，不临魁与刚。', '取法相同（甲戊庚丑未、乙己子申……），《续编》再以所值柱的天干分真正、本家、恃势、自立、有气、虚名。'], ['《三车一览》卷四·论天乙贵人', '凡贵人所临之处，亦要有生旺无冲破，道理顺，不落空亡为佳。理愚歌曰：贵人或落空亡里，禄马背违如不值。', '《续编》以虚名、空亡为不入格，与此相合。']], '《三命通会》卷三举鲁公命：己亥、丙寅、乙酉、丁丑，亥酉隔位相间、天乙四字全，贵至宰相；但又注明「若酉月生，己禄到酉为败忌，虽四字全，必不至大贵」。'],
  '将星贵': ['将星为三合局的中位，四柱遇之皆有权。可以理解为：有决断力与指挥能力，在团体中处于能拿主意的位置。', [['《三车一览》卷五·论将星华盖', '寅午戌生人，将星在午，华盖在戌；申子辰生人，将星在子，华盖在辰；亥卯未生人，将星在卯，华盖在未；巳酉丑生人，将星在酉，华盖在丑。', '取法完全相同。']], ''],
  '华盖贵': ['华盖为三合局的库位。《续编》以为胸襟无恶、少见官灾。可以理解为：性情孤高、有宗教或艺术方面的志趣，耐得住独处。', [['《三车一览》卷五·论将星华盖', '华盖本为吉，凡人命中得之，多主孤寡，纵贵亦不免为孤独也，遇之多作僧道艺术论。壶中子云：华盖为术艺星。', '取法相同而侧重不同：《三车一览》重孤寡、术艺一面，《续编》重温和善良、少官灾一面。'], ['《三命统宗应天歌》卷三', '华盖带鬼只利师巫，墓库逢华偏刑骨肉；有气乃缁黄之士，带权为朱紫之流。', '应天歌分带鬼、带权两种情形，可补前两书之偏。']], ''],
  '干合贵': ['年月两干或日时两干相合，地支又值贵人或禄神。可以理解为：与人相处和睦，素不相识的人也容易信任自己，合作缘好。', [['《三车一览》卷四·论十干禄', '禄最喜合，如甲禄在寅，命中得亥，虽非见禄，亦曰见禄也。', '《三车一览》说的是地支六合，《续编》干合贵说的是天干五合，都取「合」为贵。'], ['《三车一览》卷三', '男子忌合绝，女人忌合贵。', '提示：合也有忌讳，男命合到绝地、女命合去贵神反不为吉。']], ''],
  '支德贵': ['日时或年月两支六合，所合在贵、禄、马、财之乡。可以理解为：自身所处的环境与资源能互相配合，日时相合者晚景尤其安稳。', [['《三车一览》卷三', '珞琭子云：是从无而立有，谓见不见之形也。……不见寅而见亥，谓之合禄；不见申而见巳，谓之合马；不见丑未而见子午，谓之合贵。经云：明合不如暗合，拱实不拱虚。', '同以支合取贵、禄、马；三车一览把合禄、合马、合贵叫作暗合，以为更妙。']], ''],
  '贵禄': ['年干的禄神落在日、时，再由所值柱的天干分等级。可以理解为：俸禄、待遇落实在自己身上，是靠职守吃饭而不是靠机遇。', [['《五行精纪》卷十五·论禄（引林开五命）', '凡命的一位者为衣食，或多见，更五行相生者为贵；若遇死绝有刑者，作无官闲冗之辈，猥贱之人。', ''], ['《三车一览》卷四·论十干禄', '凡命中有禄，惟嫌于无气，怕衰绝，最不要犯冲，谓之破禄。……又嫌犯空亡。沈芝云：禄入空亡何所知，虚名虚誉是堪嗤。', '《续编》贵禄以破禄、空亡为不入格，与此相合。']], ''],
  '官禄': ['官星之禄落于柱中。可以理解为：职务带来的稳定收入与地位，古时指职官的俸禄。', [['《五行精纪》卷十五·分十干禄气', '甲禄在寅，丑为禄库，卯为羊刃，申为破禄，余皆仿此。见丙寅为福星禄……甲寅谓之长生福星禄，大吉。', '五行精纪把禄按所配天干再分等，与《续编》按柱干分正、伏、旺、进的做法相通。']], ''],
  '马贵': ['驿马之位值于柱中且带贵。可以理解为：因外出、调动、旅行而得到机会，越走动越有发展。', [['《三车一览》卷五·论驿马', '驿者，邮亭也，安也。马者，骏驷，有传受之气，有代劳之功。病处见子，谓之马也。', '取法相同（申子辰马在寅……）。'], ['《三命通会》卷三·论驿马', '又驿马下生人，月日时支干得御策全，并克身者定贵。马前一辰为御，后一辰为策。', '补马贵之外的附加条件：带御、带策更贵。']], ''],
  // —— 禄马印绶门、印命奇马食库 ——
  '朝元禄': ['时柱天干的禄正好朝向年支。可以理解为：晚岁的作为反哺根基，自己在晚年为家族、旧业增光。', [['《三车一览》卷四·论十干禄', '况命中有暗禄，有拱禄，得此更妙。暗禄，谓合禄也。拱禄，谓拱于中也。', '朝元禄是禄的另一种「不见而见」的方式。'], ['《五行精纪》卷十五·论禄【干支合禄格】（引八字金书）', '甲禄在寅，见甲寅、己亥；乙禄在卯，见乙卯、庚戌；丙戊禄在巳，见辛巳、丙申……凡值此主官职崇重，台辅之命。', '取法不同：此以日、时干支自合其禄为言。']], ''],
  '天雄贵禄': ['年干以月、日之干为官，月日之禄又归于时，时禄又朝年，禄气循环。可以理解为：职务、收入、地位互相支撑成环，一生的贵气有始有终。', [['《五行精纪》卷十七·并论禄马（引珞琭子）', '背禄逐马，守穷途而悽惶；禄马同乡，不三台而八座。', '同言禄之贵，此重在禄马并见。']], ''],
  '印贵': ['五行正印之干支落在日、时，再配年命三元。可以理解为：有印章、凭证在手，是权柄、资质与保障的象征，天印主贵、寿印主寿、财印主富。', [['《三命通会》卷三·论正印', '正印者，乃五行之正库。金命见乙丑，木癸未，火甲戌，水土壬辰丙辰。', '取法相同，但三命通会以年命纳音为准，不限定在日、时。']], ''],
  '命印贵': ['年干的五方正印落在日、时。可以理解为：一生有所凭依，做事名正言顺。', [['《三命通会》卷三·论正印', '正印者，乃五行之正库。', '取法不同：命印贵以年干配五方正印（甲辛巳、乙庚寅……），与五行正印并非一表。']], ''],
  '三奇贵': ['乙丙丁、甲戊庚、辛壬癸三奇顺布。可以理解为：天资与际遇都超出常人，古人视为「富贵十常八九」的上等格局。', [['《三命通会》卷三·论三奇', '奇者，异也，谓物以贵为奇也。……甲戊庚俱临丑未，乃贵人家。', '取法不同：三命通会的三奇顺布只论年月日时四干，《续编》把胎元也算在内，并要求支元应格。']], ''],
  '食神贵': ['年干所生之干见于月、日、时、胎，且是顺食。可以理解为：性情宽和、口福好、生计从容，是享福之命。', [['《五行精纪》卷三·十干发用定数', '不拘十干为头（但是十干皆为一数），二损三食四杂求（二损气，三食神，四杂神），见五便为财神用。', '十干发用以数论食神、财神，与《续编》食神贵同以年干所生为食。'], ['《三车一览》卷五·论福星贵人', '遁得本旬中真食神者，斯谓之福星也。', '取法不同：此以本旬遁得的食神为福星。']], ''],
  '库贵': ['禄库、财库之支值于柱中。可以理解为：积蓄丰厚、家资有库，钱财能存得住。', [['《三命通会》卷三·论正印', '正印者，乃五行之正库。', '五行正库即财库之一说。'], ['《三命通会》卷六·日坐天财', '财入库时多谷帛，家豪金物积成堆。', '同以库为富。']], ''],
  // —— 贵贱格例门（卷八） ——
  '青云得路': ['日干的禄落在时柱。可以理解为：起步未必早，但路越走越宽，晚岁有台阶可上。', [['《三命统宗应天歌》卷二', '贵人禄马事非虚，日上须兼帝座居。', '同以禄、贵归于日、时（帝座）为上。']], ''],
  '马头带剑': ['驿马之位上带纳音克身之剑，且须在时柱。可以理解为：在外掌生杀之权，古指带兵、执法、技术性的权威。', [['《三命通会》卷三·论驿马', '又驿马下生人，月日时支干得御策全，并克身者定贵。', '驿马须克身（纳音克年命）方贵，与马头带剑同一取意。'], ['《三命统宗应天歌》卷一', '禄马贵人克入谓之克身，则主其人荣贵也。', '']], ''],
  '天元一字': ['四柱天干同一字。可以理解为：心气专一、一门心思走到底，纯粹者极贵。', [['《三命通会》卷六', '天元一气，乃四壬寅，四辛卯，四庚辰，四己巳，四戊午，四丁未，四丙申，四乙酉，四甲戌，四癸亥是也。', '天元一气要求干支全同，天元一字只要求天干同，范围更宽。'], ['《三命统宗应天歌》卷二', '五行一字以皆然，须明次序。', '五行一字以纳音为准，三者可对看。']], ''],
  '支辰一字': ['四柱地支同一字。可以理解为：根基厚实而集中，纯粹者大贵，驳杂者大富。', [], ''],
  '合神一字': ['四柱地支是六合的一对且各占两位。可以理解为：内外协调、阴阳相配，富贵两全。', [['《三车一览》卷三', '明合不如暗合，拱实不拱虚。', '同以地支之合为吉。']], ''],
  '主本相生': ['年柱（本）与日柱（主）纳音相生。可以理解为：自身与家底、出身互相滋养，一生不愁不恼。', [['《兰台妙选》上篇', '年为本，日为主。', '本主二字所出。'], ['《三命统宗应天歌》卷一', '三命以日为妻宫……三命以时为帝座，则为子息宫也。', '']], ''],
  '君臣相济': ['日支与时支相合或会，时又为日之贵人、禄。可以理解为：自身与晚岁、子息一代相互成全。', [['《兰台妙选》上篇', '年为本，日为主。', ''], ['《三命统宗应天歌》卷一', '三命以日为妻宫……三命以时为帝座，则为子息宫也。', '日为臣、时为君，是《续编》的说法。']], ''],
  '主本相应': ['年柱与日柱干支相同，时柱不相冲刑。可以理解为：中年所成与出身根基相呼应，一生前后一贯。', [['《兰台妙选》上篇', '年为本，日为主。', '']], ''],
  '儿孙同类': ['年干与时干同类。可以理解为：祖辈与晚辈一脉相承，家风延续。', [['《兰台妙选》上篇', '年为本，日为主。', '年、时为首尾两端。']], ''],
  '纯阳不杂': ['四柱干支皆阳。可以理解为：性情光明磊落、行事果断；五行驳杂则只是富人。', [['《三命通会》卷三·论禄（引古命书）', '甲子见丙寅，庚午见壬申，此虽禄马同乡，殊不知甲子乃一阳，乙丑二阳，丙寅三阳，纯阳无阴也……此二者谓之孤孀，禄马虽同乡，亦不吉。', '结论相反：三命通会论孤孀，以纯阳无阴为不吉；《续编》以纯阳不杂为格。两说并存，看五行有无取处。']], ''],
  '纯阴不杂': ['四柱干支皆阴。可以理解为：性情沉静坚韧，古称多出武贵；五行全无所取也不失为富。', [['《三命通会》卷三·论禄（引古命书）', '庚午乃一阴，辛未二阴，壬申三阴，纯阴无阳也……此二者谓之孤孀，禄马虽同乡，亦不吉。', '结论相反，与纯阳不杂同。']], ''],
  '四孟格': ['四柱地支寅巳申亥全。可以理解为：四季之始，有开创之气，五行清秀则贵。', [], ''],
  '四仲格': ['四柱地支子午卯酉全，又称四极。可以理解为：四正之位齐备，气象宏大。', [['《三命统宗应天歌》卷一', '子午卯酉之地支为四极，天干纯阳谓甲庚丙壬也，此四地支更遇此四天干必主男如崔护觅水，女如杨妃幸君也。', '应天歌称四极，与地纪四极同格异名。']], ''],
  '四季格': ['四柱地支辰戌丑未全。可以理解为：四库齐备，厚实聚财。', [], ''],
  '化鬼为官': ['克年命纳音的「鬼」，因柱中配置而化为官。可以理解为：压力与对手反而变成推动自己的力量。', [['《三车一览》卷五·论劫杀', '若杀逢生旺，加以吉神相助，五行有气，当作吉论。又有杀中藏贵，当作权论也。', '杀可化为权、贵，是禄命法通例。'], ['《三命统宗应天歌》卷一', '人命都来字八个，亡神劫杀皆为祸；若逢禄贵及长生，变杀为权声誉播。', '']], ''],
  '属数': ['年干与年命纳音在三合局中同属本家或财。可以理解为：五行之数相合，气象纯粹。', [['《五行精纪》卷三·十干发用定数', '不拘十干为头（但是十干皆为一数），二损三食四杂求。', '同以干支之数论命。']], ''],
  '纯阳属': ['四柱阳干配阳支。可以理解为：阳气纯粹，享福富贵，凶煞不为害。', [], ''],
  '纯阴属': ['四柱阴干配阴支。可以理解为：阴气纯粹，六神藏而不为害，同为享福之命。', [], ''],
  // —— 兰台妙选 ——
  '蚌珠照月': ['甲子、乙丑蚌蛤见己未月宫。可以理解为：才能得遇赏识它的场合，物有所值。', [], ''],
  '金马嘶风': ['庚午、甲午金马见巳时。可以理解为：得其时势，一鸣而止。', [], ''],
  '龙跃天门': ['壬辰龙得癸亥天门。可以理解为：由低处一举跃入高处，社会地位显著上升。', [], ''],
  '剑气冲牛斗': ['壬申、癸酉宝剑得丑。可以理解为：才能终为人所识。', [], ''],
  '苍松冬秀': ['庚寅、辛卯松柏生在冬季。可以理解为：愈是逆境愈显节操，晚岁犹盛。', [], ''],
  '丹桂秋香': ['己未生于申酉戌月。可以理解为：生逢其时，才华在最合适的季节绽放。', [], ''],
  '子归母腹': ['本命纳音的长生宫或胎宫见生我者。可以理解为：晚年回归根基、有所依养，与父母缘深。', [['《三命统宗应天歌》卷三', '戊己得之为人诚实，丙丁值此穷气夭贫，甲乙宝库中，庚辛乃子归母腹。', '取法不同：应天歌以年干庚辛为子归母腹，兰台妙选以纳音论母子（生我者为母），两说不混用。'], ['《三命统宗应天歌》卷三', '庚辛得之，谓之子归母腹，必主为人奸狡也。', '结论相反处：应天歌于此条下的断语偏贬。']], ''],
  '水绕花堤': ['月日纳音木在内，年时纳音水在外。可以理解为：环境安稳、生活优裕，有滋养而无风浪。', [], ''],
  '一旬中睦集和气': ['四柱同出一旬。可以理解为：一家一族同气连枝，四柱之间没有隔阂。', [['《三命统宗应天歌》卷二', '年月日时，共出一旬者是也。又为一旬包裹唤天格。四柱同旬而必贵，当辨吉凶。', '两书同格同名。']], ''],
  // —— 应天歌格局 ——
  '罗纹贵人': ['年干之贵人在时、日时之贵人朝年。可以理解为：一生首尾都有贵人照应，年少与晚岁各有人提携。', [['《三命通会》卷三·论天乙贵人', '凡生月日时遇天乙贵人相间四字全者，为极贵，如酉亥有丙丁之类。', '同以贵人分布四柱为贵。']], ''],
  '自生带贵': ['纳音自坐长生之柱（甲申、己亥、丙寅、辛巳）又带年干之贵人、禄或马。可以理解为：根基自足又得外力，起点与机遇兼备。', [['《三车一览》卷五·论劫杀', '若杀逢生旺，加以吉神相助，五行有气，当作吉论。', '同以长生、吉神并见为吉。']], '应天歌卷一举史丞相：甲申、丙寅、辛巳，三柱皆自生，寅为甲之禄、马。'],
  '变杀为权': ['自生之柱带亡神、劫杀，又逢禄贵长生。可以理解为：压力与风险反而成就权柄，适合竞争性强、风险高的位置。', [['《三车一览》卷五·论劫杀', '大抵见杀则未可便言其凶。……又有杀中藏贵，当作权论也。', '取法相同：杀遇禄贵长生则为权。']], ''],
  '生处聚生': ['日时自生，年月纳音又长生于其支。可以理解为：处处得生机，声价一方，掌一方的权柄。', [['《五行精纪》卷三十四·论太岁（引三命提要）', '欲知人受福之年，须是大运在禄、长生、建库、驿马、马合、禄合、命合上。', '同以长生为受福之位。']], ''],
  '四柱聚生': ['四柱纳音同属一行，又聚于该行之长生。可以理解为：五行纯粹而生机集中，格局清贵。', [], '应天歌卷一：壬寅、辛巳，杨恢为太史中大夫；命中二位亡神贵人皆自生于辛巳。'],
  '聚生帝座': ['四柱纳音聚生于时支（帝座）。可以理解为：生机归于晚岁与子息，晚景与后嗣俱盛。', [], '应天歌卷一：乙酉见甲申，李班位华文待制；三水皆生于甲申，主官居阁职。'],
  '五行一字': ['四柱纳音同属一行。可以理解为：性情、际遇前后一贯，纯粹则吉。', [['《三命通会》卷六', '天元一气，乃四壬寅，四辛卯……是也。', '取法不同：一以纳音，一以干支。']], ''],
  '龙化鹏膊': ['年干之禄马与天乙贵人并在日、时。可以理解为：有文章志气，又得机遇提携，可致高位。', [['《五行精纪》卷十七·并论禄马（引珞琭子）', '禄马同乡，不三台而八座。', ''], ['《三命通会》卷三·论禄（引古命书）', '有孤孀禄马之说……纯阳无阴也……纯阴无阳也。此二者谓之孤孀，禄马虽同乡，亦不吉。', '注意：禄马同乡而干支纯阳或纯阴者，古书以为不吉。']], ''],
  '死中得母': ['年命纳音在日、时支为死地，而该柱纳音生我。可以理解为：在最低处得到扶助，绝处翻身。', [['《三命通会》卷六·还魂借气', '五行自死绝而有救递相还者。如木绝在申，而遇甲申；金绝在寅，而遇戊寅之类。最吉。', '取法相同，名字不同。']], ''],
  '绝处逢生': ['年命纳音在日、时支为绝地，而该柱纳音生我。可以理解为：看似无路之处有救应，大难之后有后福。', [['《三命通会》卷六·还魂借气', '五行自死绝而有救递相还者……最吉。', '']], ''],
  '地纪四极': ['地支子午卯酉全备。可以理解为：四正之位齐备，气象堂皇，古书谓「命宫全带喜风光」。', [['《三命统宗应天歌》卷一', '子午卯酉之地支为四极，天干纯阳谓甲庚丙壬也。', '应天歌另有「天干纯阳」一项，卯酉只配阴干，四极全备时四干必不能全阳，故此处只以四极全备为准。']], ''],
  // —— 三命通会格局 ——
  '日贵': ['日干自坐天乙贵人。可以理解为：为人纯粹、有仁德、姿色出众而不傲物。', [['《三车一览》卷四·论天乙贵人', '甲戊庚牛羊，乙己猴鼠乡，丙丁猪鸡位，壬癸兔蛇藏，六辛逢马虎。', '贵人所在取法相同。']], ''],
  '日德': ['五阳干日德之日。可以理解为：性格慈善、体貌魁梧、怜贫敬老，逢凶有救。', [], ''],
  '魁罡': ['庚辰、壬辰、戊戌、庚戌四日。可以理解为：聪明果断、文章振发，发福非常而性刚。', [['《三车一览》卷四·论十干禄', '辰戌丑未为魁刚，名曰边鄙。丑未乃天乙贵人出入之门，魁刚乃恶地，禄元不寄。', '取法相反：禄命法以辰戌为魁刚恶地，禄元不寄；子平法以日值魁罡为格。两说并存。']], '三命通会卷六举张时佥事：庚午、丁亥、庚戌、戊寅。'],
  '拱禄拱贵': ['日时同干，两支虚夹禄位或贵位。可以理解为：位置虽虚而气数已足，好比空着的席位终归有人来坐。', [['《三车一览》卷四·论十干禄', '况命中有暗禄，有拱禄，得此更妙。暗禄，谓合禄也。拱禄，谓拱于中也。', '拱禄之名两书皆有。'], ['《五行精纪》卷二十一·夹禄夹贵（引阎东叟书）', '甲人得卯、丑，乙人得寅、辰……为夹禄乡。', '夹禄、拱禄同义，五行精纪以年命取，三命通会以日时取。'], ['《五行精纪》卷二十一·禄贵夹扶（引沈芝《源髓》）', '盖戊禄在巳，夹在后，戊贵在未，夹在前也。', '']], ''],
  '冲禄': ['日干之禄不在柱中，冲禄之支多见。可以理解为：虚实相生，缺什么反而有什么。', [['《三车一览》卷三', '是从无而立有，谓见不见之形也。', '同是「不见之形」一类取法。']], ''],
  '六阴朝阳': ['辛日戊子时，取子中癸水合戊为财。可以理解为：以柔和的方式取得，晚岁安然。', [['《三车一览》卷三', '不见寅而见亥，谓之合禄；不见申而见巳，谓之合马。', '暗合取贵禄，与六阴朝阳合戊同意。']], ''],
  '六乙鼠贵': ['乙日丙子时，子中癸水合戊为财。可以理解为：暗中有助力，不显山露水而有所得。', [['《三车一览》卷三', '经云：明合不如暗合，拱实不拱虚。', '']], ''],
  '六壬趋艮': ['壬日甲寅时，暗合亥中壬禄。可以理解为：明处没有的，暗处有。', [['《三车一览》卷四·论十干禄', '况命中有暗禄……暗禄，谓合禄也。', '六壬趋艮即暗禄格。']], ''],
  '六甲趋乾': ['甲日亥时，亥合出寅中甲禄。可以理解为：同样是暗禄，晚岁得禄。', [['《三车一览》卷四·论十干禄', '况命中有暗禄……得此更妙。', '']], ''],
  '壬骑龙背': ['壬辰日，柱中辰多或得寅字。可以理解为：以众力冲起虚位上的财官。', [['《续编星命总括新集》卷三·五曰福星贵', '壬骑龙背喜非常。', '同名异实：续编以壬人福星在辰为「壬骑龙背」，三命通会以壬辰日取格。']], ''],
  '子遥巳禄': ['甲子日甲子时，二子遥合巳中戊土为财。可以理解为：间接取得官禄。', [['《三车一览》卷三', '从无而立有，谓见不见之形也。', '']], ''],
  '丑遥巳禄': ['辛、癸日多见丑，遥合巳中官星。可以理解为：以合取贵，不直接而得。', [['《三车一览》卷三', '明合不如暗合，拱实不拱虚。', '']], ''],
  '虎午奔巳': ['辛、癸日见丑寅，刑合出巳中官星。可以理解为：借力而成。', [], ''],
  '羊击猪蛇': ['辛未、癸未日，未合亥冲出巳中官星。可以理解为：以冲、合取官，贵气自远而至。', [], ''],
  '子午双包': ['子午或双包。可以理解为：水火既济，居帝王所居之位。', [['《三命统宗应天歌》卷一', '子午卯酉之地支为四极。', '子午为四极之二。']], ''],
  '禄元互换': ['两柱互换禄位。可以理解为：你有的正是我需要的，彼此互为禄位。', [['《五行精纪》卷十五·论禄【干支合禄格】（引八字金书）', '甲禄在寅，见甲寅、己亥；乙禄在卯，见乙卯、庚戌……凡值此主官职崇重，台辅之命。', '取法不同：此以干支自合其禄为言。']], ''],
  '还魂借气': ['五行自死绝而有救递相还。可以理解为：在最低处得扶助。', [['《三命统宗应天歌》卷三', '死中得母绝逢生，富贵荣华别样新。', '取法相同，名字不同。']], ''],
  '八专禄旺': ['甲寅、乙卯、庚申、辛酉四日自专禄旺。可以理解为：聪明有寿、平生少病。', [['《三命通会》卷三·总论诸神煞', '八专为淫慾之煞。', '同一组日辰：卷三作神煞论凶，卷六作格论禄旺，须与全局合看。']], ''],
  '曲直': ['甲乙日得亥卯未或寅卯辰全。可以理解为：仁寿之格，性情仁厚而长寿。', [['《五行大义》卷二·论四时休王', '春则木王，火相，水休，金囚，土死。', '一行得气，即得时当旺之意。']], ''],
  '炎上': ['丙丁日得寅午戌全。可以理解为：文明之象，热情而有文采。', [['《五行大义》卷二·论四时休王', '夏则火王，土相，木休，水囚，金死。', '']], ''],
  '从革': ['庚辛日得巳酉丑全。可以理解为：刚健果决，宜武职、技术、法制。', [['《五行大义》卷二·论四时休王', '秋则金王，水相，土休，火囚，木死。', '']], ''],
  '润下': ['壬癸日得申子辰或亥子丑全。可以理解为：智巧流动，宜外出、经商、奔波。', [['《五行大义》卷二·论四时休王', '冬则水王，木相，金休，土囚，火死。', '']], ''],
  '稼穑': ['戊己日生于辰戌丑未月。可以理解为：厚重可信，适于经营产业。', [['《五行大义》卷二·论四时休王', '六月则土王，金相，火休，木囚，水死。', '']], ''],
  '金白水清': ['金水成象而不杂土。可以理解为：文采秀发、思路清明，宜科第文职。', [['《三命通会》卷十·论金水象', '惟金水不杂，生于秋月最贵。如明神宗癸亥、辛酉、癸亥、辛酉，干支俱金水不杂……所谓金白水清，别无夹杂。', '']], '三命通会卷十：明神宗癸亥、辛酉、癸亥、辛酉，尊为天子。'],
  '木火交辉': ['木火成象，柱无金水。可以理解为：通明之象，文章、名声俱显。', [], ''],
  '财官双美': ['壬午、癸巳日自坐财官之禄。可以理解为：名与利同在一处。', [['《五行精纪》卷十七·并论禄马（引珞琭子）', '禄马同乡，不三台而八座。', '禄马同乡即财官双美的古名。']], ''],
  '福德秀气': ['巳酉丑金局全而看所得之干。可以理解为：清秀而有福，宜文职、清要之职。', [['《三车一览》卷五·论劫杀', '又有杀中藏贵，当作权论也。', '']], ''],
  '青龙伏形': ['甲乙日坐金局，身旺有托。可以理解为：得势而能伏藏，有靠山。', [], ''],
  '白虎持势': ['庚辛日坐下财官印。可以理解为：得势，掌生杀之权。', [], ''],
  '朱雀乘风': ['丙丁日坐下财官印。可以理解为：文采、口才得势。', [], ''],
  '玄武当权': ['壬癸日坐下财官印。可以理解为：智谋得当权之位。', [], ''],
  '勾陈得位': ['戊己日坐下财官印。可以理解为：稳重得位，宜守成。', [], ''],
  '一气生成': ['四柱干支一气。可以理解为：纯粹专一。', [['《续编星命总括新集》卷八', '人命四柱值此，不问贵贱，定知一品之贵。', '续编天元一字、支辰一字可对看。']], ''],
  '弃命从财': ['日干无根，满盘皆财。可以理解为：身不由己而顺从大势，随环境、财力雄厚的方面而富贵。', [['《三命统宗应天歌》卷一', '若逢禄贵及长生，变杀为权声誉播。', '禄命法以制化降伏杀为权，子平法于无可奈何时弃命从之；取径相反，可对看。']], ''],
  '弃命从杀': ['日干无根，满盘皆煞。可以理解为：顺从强势一方，借势而贵；一旦自身得根反而生祸。', [['《三命统宗应天歌》卷一', '若逢禄贵及长生，变杀为权声誉播。', '']], '']  ,
  // —— v0.21 补格 ——
  '五行生旺': ['四柱纳音依序递相生，一路生旺。可以理解为：各阶段的境遇彼此滋养，上一段的积累成为下一段的根基，即使出身平常也能越走越顺。', [['《三命统宗应天歌》卷一', '若逢禄贵及长生，变杀为权声誉播。', '同以长生、生旺为福。']], ''],
  '禄之环锁': ['四柱天干的禄位互相往来、不落空亡。可以理解为：名分与收入在各阶段之间互相衔接，一生不缺立足之地；再有驿马相助更好。', [['《五行精纪》卷十五·论禄（引林开五命）', '凡命的一位者为衣食，或多见，更五行相生者为贵；若遇死绝有刑者，作无官闲冗之辈，猥贱之人。', '多见禄且五行相生为贵，与禄之环锁同一取意。']], ''],
  '自生自旺': ['四柱、胎元中有纳音自坐长生或帝旺的干支。可以理解为：根基自足，不必外求也能立得住；但若再见生旺太过，反而不佳。', [['《三车一览》卷二', '假如丙寅自生之火，又见生旺，则炎炎太燥，谓之火出木烬，灰飞烟灭，当用水熄其炎势。', '同一格局的限止条件：自生自旺而不再见生旺才好。']], ''],
  '水火既济': ['火在上、水在下，上下相通。可以理解为：内外协调、冷热相济，做事既有热情又能沉稳。', [], ''],
  '日月分秀': ['戊午太阳之位得亥子丑应格。可以理解为：所在的位置恰好有与之相配的环境，才能得以为用；借日柱成格者力量较轻。', [], ''],
  '灯花拂剑': ['壬申、癸酉剑锋金得甲辰、乙巳覆灯火。可以理解为：锋芒之外另有温润的一面，刚中带柔，利于展示与表达。', [], ''],
  '杨柳拖金': ['壬午、癸未杨柳木生于春天而得金。可以理解为：柔韧之中带着贵气，宜以人缘、才艺立身。', [], ''],
  '蛇化青龙入天池': ['巳人得辰，更逢丙午、丁未天河水。可以理解为：由平凡的处境一跃而上，但仍须生逢其时，否则只是虚名。', [['《兰台妙选》上篇', '入格者佩印乘轩，及时者名登显位。', '入格仍须得时。']], ''],
  '金白水清（纳音）': ['四柱纳音金水俱见，生于秋月。可以理解为：思路清明、文采出众，宜读书、文职。', [['《三命通会》卷十·论金水象', '惟金水不杂，生于秋月最贵。', '三命通会以干支正五行立论，此以纳音立论，口径不同。']], ''],
  '文星': ['柱中见乙亥、丁巳。可以理解为：有文才、学问之名，利于读书、考试、著述。', [], '']
};
function geMore(x) {
  const m = GM[x.name] || [];
  return { map: m[0] || '', cross: m[1] || [], ex: m[2] || '' };
}
function geBox(i) {
  const x = S.ge[i]; if (!x) return;
  const m = geMore(x), srcs = [x.src].concat(m.cross.map(c => c[0].replace(/（.*$/, '')));
  openModal(`<h4>${x.name}${x.status ? ` · ${x.status}` : ''}</h4><div class="sub">见于${x.at}</div>
    <div class="ge-src">${srcs.filter((v, k, a) => a.indexOf(v) === k).map(v => `<span>${v}</span>`).join('')}</div>
    <div class="ge-sec"><div class="t">判定原则</div><p>${x.rule}</p></div>
    <div class="ge-sec"><div class="t">本盘何以入格</div><p>${paint(x.why)}</p></div>
    ${x.judge ? `<div class="ge-sec"><div class="t">原文断语</div><p>${paint(x.judge)}</p></div>` : ''}
    <div class="ge-sec"><div class="t">原文</div><p class="q">「${paint(x.quote)}」</p><p class="small" style="margin:4px 0 0">${x.src}</p></div>
    ${m.map ? `<div class="ge-sec"><div class="t">映射现实</div><p>${m.map}</p></div>` : ''}
    ${m.ex ? `<div class="ge-sec"><div class="t">古书命例</div><p>${m.ex}</p></div>` : ''}
    <div class="ge-sec"><div class="t">他书互证${m.cross.length ? '' : '　<span class="small">此项暂未在其他各书中找到同条记载，所据只此一书</span>'}</div>
      ${m.cross.map(c => `<div class="cr"><div class="cs">${c[0]}</div><p class="q">「${paint(c[1])}」</p>${c[2] ? `<p class="cn">${c[2]}</p>` : ''}</div>`).join('')}</div>`);
}
// ---- 身体部位与脏腑：《三命通会》卷七「论疾病先知五脏六腑所属干支」----
// 歌曰：甲头乙项丙肩求，丁心戊肋己属腹，庚是脐轮辛属股，壬胫癸足一身由。
// 又曰：子属膀胱水道耳，丑为胞肚及脾乡……戌土命门腿踝足，亥水为头及肾囊。又曰：午头巳未两肩均，左右二膊是辰申，卯酉双肋寅戌腿，丑亥属脚子为阴。
const GB = { 甲: '头', 乙: '项', 丙: '肩', 丁: '心', 戊: '肋', 己: '腹', 庚: '脐', 辛: '股', 壬: '胫', 癸: '足' };
const GO = { 甲: '胆', 乙: '肝', 丙: '小肠', 丁: '心', 戊: '胃', 己: '脾', 庚: '大肠', 辛: '肺', 壬: '膀胱', 癸: '肾' };
const ZB = { 子: '膀胱、水道、耳、阴部', 丑: '胞肚、脾、脚', 寅: '胆、发脉、两手、腿', 卯: '十指、肝、肋', 辰: '皮肤、肩、胸、膊', 巳: '面、咽、齿、尻肛、肩', 午: '头、眼目、精神', 未: '胃、腕、膈、脊梁、肩', 申: '大肠、经络、肺、膊', 酉: '精血、小肠、肋', 戌: '命门、腿、踝、足', 亥: '头、肾囊、脚' };
// 五行受亏所主之脏与病证（原文「属肝家甲乙寅卯木受亏主病故也」等五句）
const ZANG = { 木: ['肝', '风晕、眼目昏花、血不调畅、早年落发、筋青爪枯'], 火: ['心', '脓血疮疥、舌苦喑哑'], 土: ['脾', '浮肿、脚气、黄肿、口臭、翻胃、脾寒膈热'], 金: ['肺', '鼻塞、语蹇气结、咳嗽'], 水: ['肾', '白浊、白带、霍乱、泻痢、疝气'] };
// 两五行相遇所应（卷七「赋云」「又云」原文节引，逐句据 smth_6.txt 去换行校对）：键为「克者受克者」
const KE_ILL = { '金木': ['筋骨疼痛，盍因木被金伤', '木逢金克，定主腰肋之灾'], '水火': ['眼目暗昏，必是火遭水克', '火被水伤，必主眼目之疾'], '木土': ['土虚逢木旺之乡，脾伤定论', '甲乙能伤戊已，无救而缺唇'], '火金': ['金弱遇火炎之地，血疾无疑', '心肺喘满，亦干金火相刑', '丙丁善克庚辛，少制而喑哑'], '土水': ['脾胃损伤，盍因土水战克', '水中有土，腹患蛊肿之病'], '火土': ['火中有土，项生瘰疬之灾'], '水木': [], '金水': [], '土木': [] };
// 卷七「论疾病先知五脏六腑所属干支」原文节引（用于弹窗「原文」区，…… 表示中间有删节）
const Q7 = {
  zang: '凡十干受病属六腑，十二支受病属五脏。……诸风晕掉、眼光日昏，血不调畅、早年落发、筋青瓜枯，属肝家甲乙寅卯木受亏主病故也；诸脓血疮疥、舌苦喑哑者，属心家丙丁巳午火受亏主病故也；浮肿、脚气、黄肿、口臭、翻胃、脾寒膈热者，属脾家戊己辰戌丑未土受亏主病故也；鼻塞酒槁、语蹇气结、咳嗽喊者，属肺家庚辛申酉受亏主病故也；白浊、白带、霍乱、泻痢、疝气小肠，属肾家壬癸亥子受亏主病故也。',
  body: '又曰：子属膀胱水道耳，丑为胞肚及脾乡；寅胆发脉并两手，卯本十指内肝方；辰土为皮肩胸类，已面咽齿下宾肛；午火精神司眼目，未土胃腕隔脊梁；申金大肠经络肺，酉中精血小肠藏；戌土命门腿踝足，亥水为头及肾囊；若依此法推人病，歧伯雷公也播扬。又曰：午头巳未两肩均，左右二膊是辰申；卯酉双肋寅戌腿，丑亥属脚子为阴。',
  base: '论曰：康泰生于和合，疾病起于刑伤。',
  chong: '四柱重冲多凶而他乡丧体，五行衰败不足而瘟疫亡身。',
  zhen: '凡命见真冲气散，或真刑气散，多是废疾之人。',
  xing: '日时衰败，大患难疗；干支刑害，小疾不疗。气相得而安和，气相逆而灾殄。'
};
// 按关系取对应的原文：卷七于相冲、相刑各有专说，害与破无专条，只引论刑害总说
const q7Rel = bad => bad.includes('冲') ? [['相冲所应', Q7.base + '……' + Q7.chong + '……' + Q7.zhen]]
  : bad.includes('刑') ? [['相刑所应', Q7.base + '……' + Q7.xing + '……' + Q7.zhen]]
    : [['刑害总说（卷七于相害、相破无专条）', Q7.base + '……' + Q7.xing]];
// 原局关系中涉及冲、克、刑、害、破的条目 → 对应到两柱所主的身体部位
function bodyRels() {
  const P = S.chart.pillars, out = [];
  pairRels(P).forEach(x => {
    if (x.tg.includes('克')) { const k = x.tg.includes('受') ? 1 : 0, kg = k ? x.gb : x.ga, sg = k ? x.ga : x.gb, se = gE(sg), ke = gE(kg), ill = KE_ILL[ke + se] || [];
      out.push({ pair: x.pair, a: LM.PI.indexOf(x.pair[0]), b: LM.PI.indexOf(x.pair[1]), kind: '干克', txt: `${kg}克${sg}`, short: `${ZANG[se][0]}家受亏`, det: `<p>${paint(kg + '克' + sg)}：${paint(sg)}属${eTag(se, se)}，${ZANG[se][0]}家受亏，所应${ZANG[se][1]}${ill.length ? `。${ill.map(t => paint(t)).join('；')}` : ''}</p><p class="small">部位：${paint(kg)}为${GB[kg]}、${GO[kg]}；${paint(sg)}为${GB[sg]}、${GO[sg]}</p>`, quote: [['五脏六腑所属与五行受亏所应', Q7.zang], ['两干五行所应 · 赋文节引', ill.join('；')]].filter(q => q[1]) }); }
    const bad = x.tz.filter(t => /冲|刑|害|破/.test(t)); if (!bad.length) return;
    const ae = zE(x.za), be = zE(x.zb), ill = [...new Set([...(KE_ILL[ae + be] || []), ...(KE_ILL[be + ae] || [])])];
    out.push({ pair: x.pair, a: LM.PI.indexOf(x.pair[0]), b: LM.PI.indexOf(x.pair[1]), kind: '支' + bad.join('').slice(0, 1), txt: `${x.za}${x.zb}　${bad.join('、')}`, short: bad.includes('冲') ? '两处相冲' : bad.includes('刑') ? '相刑' : bad.includes('害') ? '相害' : '相破', det: `<p>${paint(x.za + x.zb)}　${bad.join('、')}：${paint(x.za)}所主${ZB[x.za]}；${paint(x.zb)}所主${ZB[x.zb]}</p>${ill.length ? `<p>${ill.map(t => paint(t)).join('；')}</p>` : ''}<p class="small">卷七：康泰生于和合，疾病起于刑伤。</p>`, quote: [...q7Rel(bad), ...(ill.length ? [['两支五行所应 · 赋文节引', ill.join('；')]] : []), ['两支所主部位 · 歌诀', Q7.body]] });
  });
  return out;
}
function bodyBox(k) { const x = S.bodyRels[k]; if (!x) return; const qs = x.quote.map(([t, q]) => `<div class="cs" style="margin-top:10px">${t}</div><p class="q">${paint(q)}</p>`).join(''); openModal(`<h4>${x.txt}</h4><div class="sub">${x.pair}两柱 · ${x.kind} · 所主身体部位</div>${x.det}<div class="sec" style="margin-top:16px">原文 · 《三命通会》卷七·论疾病先知五脏六腑所属干支（原文节引，「……」表示中间有删节）</div>${qs}<p class="small" style="margin:8px 0 0">以上只列古书所载的对应部位与所应，不作断语。</p>`); }
// 六亲分属：《三命通会》卷六「论六亲」以日干起十干取六亲——「阴干生我为母，我克阳干者为父……食神为孙」
// 女命另取：「我生者为子，克我者为夫，生我夫者为姑，克我姑者为公」
function kinStars() {
  const r = S.chart, dG = r.pillars[2].g, male = r.gender === '男', i = LM.gi(dG), E = Math.floor(i / 2), yang = i % 2 === 0;
  const st = (el, y) => LM.GAN[((el % 5) + 5) % 5 * 2 + (y ? 0 : 1)], he = g => LM.GAN[(LM.gi(g) + 5) % 10];
  const shi = g => { const j = LM.gi(g), e = Math.floor(j / 2), same = (j % 2 === 0) === yang; return e === E ? (same ? '比肩' : '劫财') : e === (E + 1) % 5 ? (same ? '食神' : '伤官') : e === (E + 2) % 5 ? (same ? '偏财' : '正财') : e === (E + 3) % 5 ? (same ? '七杀' : '正官') : (same ? '偏印' : '正印'); };
  const bi = [st(E, true), st(E, false)], zi = st((E + 1) % 5, true), nü = st((E + 1) % 5, false);
  const fu = st((E + 2) % 5, true), mu = st((E + 4) % 5, false), qi = st((E + 2) % 5, false);
  const po = st((E + 1) % 5, false), gong = he(po), zhangmu = st((E + 1) % 5, false), zhangren = he(zhangmu), jiu = st((E + 2) % 5, true), jin = he(jiu);
  const L = male ? [
    ['父', fu, '我克之阳干（偏财）'], ['母', mu, '生我之阴干（正印）'], ['妻', qi, '我克之阴干（正财）'], ['妾', fu, '我克之阳干，与父同干'],
    ['兄、姊', bi[0], '与我同类之阳干'], ['弟、妹', bi[1], '与我同类之阴干'], ['子（男）', st((E + 3) % 5, true), '克我之阳干（七杀）'], ['女', st((E + 3) % 5, false), '克我之阴干（正官）'],
    ['孙', st((E + 1) % 5, yang), '我生之干，同阴阳者（食神）'], ['祖母', po, '生我父者'], ['祖父', gong, '祖母所合之干'], ['丈母', zhangmu, '生我妻者'], ['丈人', zhangren, '丈母所合之干'], ['妻舅', jiu, '妻之兄弟'], ['妗', jin, '妻舅所合之干']
  ] : [
    ['父', fu, '我克之阳干'], ['母', mu, '生我之阴干'], ['夫', st((E + 3) % 5, false), '克我之阴阳相异者（正官）'], ['兄、姊', bi[0], ''], ['弟、妹', bi[1], ''],
    ['子（男）', zi, '我所生之阳干'], ['女', nü, '我所生之阴干'], ['姑', st((E + 2) % 5, false), '生我夫者'], ['公', st(E, true), '克我姑者']
  ];
  const P = r.pillars;
  return L.map(([rel, g, note]) => { const at = P.map((p, k) => p.g === g && k !== 2 ? p.name + '干' : '').filter(Boolean); return { rel, g, note, shi: shi(g), at }; });
}
function kinBox() {
  const L = S.kinStars; if (!L) return;
  openModal(`<h4>六亲分属　以日干${paint(S.chart.pillars[2].g)}起十干</h4><div class="sub">取自《三命通会》卷六·论六亲</div><p>六亲者，父母兄弟妻子也。以日干为我：生我者为母，我克者为妻、为父，克我者为子女（男命），我生者为子女（女命），与我同类者为兄弟姊妹。</p>
  <div class="kin-tb">${L.map(x => `<div class="kr"><b>${x.rel}</b><span class="kg">${paint(x.g)}</span><span class="ks">${x.shi}${x.note ? ' · ' + x.note : ''}</span><span class="ka">${x.at.length ? x.at.join('、') : '原局天干不见'}</span></div>`).join('')}</div>
  <div class="sec">原文 · 《三命通会》卷六·论六亲</div><p class="q">六亲者，父母兄弟妻子也。……阴干生我为母，我克阳干者为父，克我者为官为子，我克者为财为妻，比和者为兄弟姊妹……男取克干为子，女取干生为息……食神为孙，其余六亲俱于十干变化取用。……甲乙生人俱以甲为兄姊，乙为弟妹，以丁为婆，生我父者为祖母，丁生戊也。壬水为公，壬与丁合也。又以丁火为丈母，生我妻者为我外母……壬为丈人，壬与丁合也。妻之兄弟为妻舅。……女人取用与男不同，我生者为子，克我者为夫，生我夫者为姑，克我姑者为公，其余父母兄弟皆与男同断，但须辨其阴阳耳。</p><p class="small" style="margin:8px 0 0">此法以日干起十干，属子平取六亲之法，与上方按宫位所主的禄命法并行；两法所取不同，不互相替代。</p>`);
}
function renderKin() {
  const r = S.chart, P = r.pillars, dG = P[2].g;                       // 日干：手册 4.4 节以日干逐支看十二长生，定各宫之气
  const cell = (k, v, cls) => `<div class="cell ${cls || ''}"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  const rels = S.bodyRels = bodyRels(), KS = S.kinStars = kinStars();
  const relCol = i => rels.map((x, k) => ({ x, k })).filter(o => o.x.a === i || o.x.b === i);
  const rows = [
    ['', (p, i) => `<div class="cell hd"><div class="v">${p.name}柱 · ${KIN[i].gong}</div></div>`],
    ['四柱', (p) => `<div class="cell gz"><div class="v">${vGZ(p.g, p.z, 'main')}</div></div>`],
    ['纳音 · 人元', (p) => `<div class="cell ny"><div class="v">${nyPaint(p)}</div></div>`],
    ['所主', (p, i) => cell('所主', KIN[i].zhu)],
    ['岁月', (p, i) => cell('岁月', KIN[i].sui)],
    ['所主之人', (p, i) => cell('所主之人', KIN[i].ren)],
    ['六亲所居', (p, i) => cell('六亲所居', KIN[i].ju, 'lnk')],
  ];
  const grid = rows.map(([, f]) => P.map((p, i) => f(p, i)).join('')).join('') + [
    ['天元 · 尊', '尊长、上司、名分'], ['地元 · 卑', '卑幼、家宅']
  ].map(([k, v]) => P.map(() => cell(k, v)).join('')).join('') + P.map(p => cell(`日干${paint(dG)}在此支`, LM.ganCs(dG, p.z))).join('');
  document.getElementById('v-kin').innerHTML = `<h1 style="font-size:32px">宫位和六亲</h1><p class="lead">${r.name || ''}　${r.gender === '男' ? '乾造' : '坤造'}　${paint(P.map(p => p.g + p.z).join('　'))}　年为本，日为主；月从年遁，时从日遁。天干为天元，地支为地元。</p>
  <div class="kin">${grid}</div>
  <p class="kin-note">「岁月」：月柱主早岁、时柱主晚岁，见《兰台妙选》；初主、中主、末主之分见《续编星命总括新集》「年为初主、日为中主、时为末主」，又云「初主不出二十，中主不出五十」，岁数即据此推得。同书另有一处按胎、月、日、时分初、中、末，两说并存。</p>
  <div class="kin-stars"><div class="kh"><div><div class="kt">六亲分属</div><div class="kd">以日干${paint(dG)}起十干：父、母、妻、子、女、孙各是何干，本盘落在何柱。取自《三命通会》卷六「论六亲」。</div></div><span class="chip" onclick="kinBox()">查看取法与原文</span></div>
    <div class="chips ks">${KS.map(x => `<span class="chip kchip ${x.at.length ? 'on' : ''}" onclick="kinBox()"><b>${x.rel}</b>${paint(x.g)}<small>${x.at.length ? x.at.join('、') : '原局不见'}</small></span>`).join('')}</div></div>
  <div class="kin-body"><div class="bt">身体部位与原局关系　取自《三命通会》卷七「论疾病先知五脏六腑所属干支」：天干、地支各有所主部位与脏腑；原局中的干克与支冲、刑、害、破，对应两柱所主的部位。只列所应，不作断语，点击橙色条目可看原文。</div>
  <div class="cols">${P.map((p, i) => { const rs = relCol(i); return `<div class="col">
    <div class="pill2"><span class="k">天干 ${paint(p.g)} 所主</span>${GB[p.g]}　·　${GO[p.g]}（腑）</div>
    <div class="pill2"><span class="k">地支 ${paint(p.z)} 所主</span>${ZB[p.z]}</div>
    <div class="rel"><span class="k">关系所及 ${paint(p.g + p.z)}</span>${rs.length ? rs.map(o => `<div class="pill2 bad" onclick="bodyBox(${o.k})"><b>${o.x.txt}</b><span class="rs">${o.x.short}</span></div>`).join('') : '<span class="none">无冲、克、刑、害、破</span>'}</div>
  </div>`; }).join('')}</div></div>`;
}
document.addEventListener('DOMContentLoaded', init);
