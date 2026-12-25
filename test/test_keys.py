import asyncio,random,sys
from playwright.async_api import async_playwright
from browser import launch
from drag_mk import mk
# A card that is pasted on the same page brings the key of the original along. Both have to be shown, and stay.
PASTE="()=>{const c=JSON.parse(JSON.stringify(cfg()));const v=c.views[0];v.cards.push({...v.cards[2],name:'pasted'});return apply(c)}"
KEYS="()=>cfg().views[0].cards.map(c=>c.layout.key)"
async def main(js,seeds):
  st=dict(runs=0,not_shown=0,same_key=0,moved=0,reload_changed=0,errs=set())
  async with async_playwright() as p:
    b=await launch(p)
    for s in range(seeds):
      c=await b.new_context(viewport={'width':1300,'height':1500});pg=await c.new_page()
      await pg.goto('http://localhost:8765/blank.html');await pg.evaluate('c=>{localStorage.cfg=JSON.stringify(c)}',mk(random.Random(s),7))
      u='http://localhost:8765/ha.html?js='+js
      await pg.goto(u);await pg.wait_for_function('window.ready');await pg.wait_for_timeout(400);before=await pg.evaluate('pos()');st['runs']+=1
      await pg.evaluate('setEdit(true)');await pg.evaluate(PASTE);await pg.wait_for_timeout(500)
      q=await pg.evaluate('pos()');k=await pg.evaluate(KEYS)
      st['not_shown']+=set(q)!=set(before)|{'pasted'};st['same_key']+=len(set(k))!=len(k);st['moved']+=any(q.get(n)!=before[n] for n in before)
      await pg.evaluate('save()');await pg.wait_for_timeout(200);await pg.evaluate('setEdit(false)')
      await pg.goto(u);await pg.wait_for_function('window.ready');await pg.wait_for_timeout(400);st['reload_changed']+=(await pg.evaluate('pos()'))!=q
      st['errs']|=set(await pg.evaluate('errs'));await c.close()
    await b.close()
  print(js,st)
asyncio.run(main(sys.argv[1],int(sys.argv[2])))
