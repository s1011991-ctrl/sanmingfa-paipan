# 把 lunar.js + cal.js + engine.js + app.js 内联进单文件网页
import pathlib, json
here = pathlib.Path(__file__).parent
tpl = (here/'src/page.html').read_text(encoding='utf8')
CITIES = 'const CITY_FULL = ' + json.dumps(json.load(open(here/'src/cities.json', encoding='utf8')), ensure_ascii=False) + ';'
parts = {
  '/*__CITIES__*/': CITIES,
  '/*__LUNAR__*/': (here/'lunar.js').read_text(encoding='utf8'),
  '/*__CAL__*/': (here/'src/cal.js').read_text(encoding='utf8'),
  '/*__ENGINE__*/': (here/'src/engine.js').read_text(encoding='utf8'),
  '/*__APP__*/': (here/'src/app.js').read_text(encoding='utf8'),
}
for k, v in parts.items(): tpl = tpl.replace(k, v)
out = here/'禄命法排盘.html'
out.write_text(tpl, encoding='utf8', newline='\n'); print(out, len(tpl))
