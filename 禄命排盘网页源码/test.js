const L=require('./lunar.js'); const {Solar,LunarUtil}=L;
const LM=require('./src/engine.js'); const {makeCal}=require('./src/cal.js');
const cal=makeCal({Solar, LunarUtil});
function run(label,inp){const r=LM.paipan(inp,cal);
console.log('\n==',label,'== 平太阳时',r.lmt.str,'节',r.jie,'年命',r.pillars[0].nayin,'月令旺相',r.wuxx);
console.log(r.pillars.map(p=>`${p.name}${p.g}${p.z} ${p.nayin} 纳音自坐${p.csSelf} 十干自坐${p.ganSelf} 月令十干${p.ganMonth} 旬空${p.kong} 发用${r.faYong[p.i].fy}`).join('\n'));
console.log('胎元',r.taiYuan,r.taiYuanNy,'起运',r.qy.yy,'年',r.qy.mo,'月',r.qy.da,'天',r.qy.forward?'顺':'逆',r.qy.date.toISOString().slice(0,10));
console.log('大运',r.dayun.map(d=>`${d.g}${d.z}(${d.from}-${d.to})`).join(' '));
console.log('关系',r.rel.map(x=>x.pair+x.t.join('/')).join(' ; '));
console.log('神煞');r.shensha.forEach(s=>console.log(' ',LM.PI[s.i],s.name,'|',s.why));}
run('本人 辛未乾造',{y:1991,m:12,d:14,hh:20,mm:30,gender:'男',lon:121.47,yearBoundary:'lichun',ziSwitch:'lingdian'});
run('妻子 癸酉坤造',{y:1993,m:6,d:14,hh:14,mm:26,gender:'女',lon:121.47,yearBoundary:'lichun',ziSwitch:'lingdian'});
run('夜子时测试',{y:2024,m:2,d:3,hh:23,mm:20,gender:'男',lon:120,yearBoundary:'lichun',ziSwitch:'lingdian'});
