const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(__dirname+'/禄命法排盘.html','utf8');
const scripts=[];const re=/<script>([\s\S]*?)<\/script>/g;let m;while((m=re.exec(html)))scripts.push(m[1]);
const ctx={console};vm.createContext(ctx);
vm.runInContext(scripts[0],ctx);
const code=scripts[1].replace(/if \(typeof module[^\n]*\n/g,'').replace(/^document\.addEventListener.*$/m,'').replace(/^window\.addEventListener.*$/m,'')+'\nthis.LM=LM;this.makeCal=makeCal;this.paipan=(i)=>LM.paipan(i,makeCal({Solar,LunarUtil}));';
vm.runInContext(code,ctx);
for(const inp of [{y:1991,m:12,d:14,hh:20,mm:30,gender:'男',lon:121.47,yearBoundary:'lichun',ziSwitch:'lingdian'},{y:1993,m:6,d:14,hh:14,mm:26,gender:'女',lon:121.47,yearBoundary:'zhengshuo',ziSwitch:'23'}]){
const r=ctx.paipan(inp);console.log(r.pillars.map(p=>p.g+p.z).join(' '),r.lmt.str,'神煞',r.shensha.length,'大运',r.dayun.map(d=>d.g+d.z+d.from).join(' '));}
