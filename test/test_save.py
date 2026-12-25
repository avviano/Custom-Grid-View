import asyncio,json,random,sys
from playwright.async_api import async_playwright
from browser import launch
from drag_mk import mk
async def run(js,seeds):
  r=dict(runs=0,edit_open_save=0,add_save=0,delete_save=0,layout_lost=0,errs=set())
  async with async_playwright() as p:
    b=await launch(p)
    for s in range(seeds):
     for case in ('edit_open_save','add_save','delete_save'):
      cfg=mk(random.Random(s),9);c=await b.new_context(viewport={'width':1300,'height':1500});pg=await c.new_page()
      await pg.goto('http://localhost:8765/blank.html');await pg.evaluate('c=>{localStorage.cfg=JSON.stringify(c)}',cfg)
      u='http://localhost:8765/ha.html?js='+js
      await pg.goto(u+'&edit=1');await pg.wait_for_function('window.ready');await pg.wait_for_timeout(500)
      if case=='add_save': await pg.evaluate("()=>{const c=JSON.parse(JSON.stringify(cfg()));c.views[0].cards.push({type:'x',name:'new'});return apply(c)}")
      if case=='delete_save': await pg.evaluate("()=>{const c=JSON.parse(JSON.stringify(cfg()));c.views[0].cards=c.views[0].cards.filter(x=>x.name!=='c2');return apply(c)}")
      await pg.wait_for_timeout(400);seen=await pg.evaluate('pos()')
      await pg.evaluate('save()');await pg.wait_for_timeout(250)
      r['layout_lost']+= not await pg.evaluate("()=>!!cfg().views[0].layout?.length")
      await pg.goto(u);await pg.wait_for_function('window.ready');await pg.wait_for_timeout(500)
      r[case]+= (await pg.evaluate('pos()'))!=seen; r['errs']|=set(await pg.evaluate('errs')); r['runs']+=1
      await c.close()
    await b.close()
  print(js,r)
asyncio.run(run(sys.argv[1],int(sys.argv[2])))
