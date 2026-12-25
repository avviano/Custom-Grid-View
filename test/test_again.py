import asyncio,random,sys
from playwright.async_api import async_playwright
from browser import launch
from drag_mk import mk
# Edit again without a reload: after saving, and after Save + Done + edit. Home Assistant freezes what is saved.
STUCK="()=>!!el.shadowRoot.querySelector('lit-grid-layout').shadowRoot.querySelector('[placeholder]')"
async def drag(pg,rnd,resize=False):
    k=f'c{rnd.randrange(9)}';r=await pg.evaluate('k=>rect(k)',k)
    x,y=(r[0]+r[2]-6,r[1]+r[3]-6) if resize else (r[0]+r[2]/2,r[1]+min(12,r[3]/3))
    tx,ty=(x+rnd.choice([-120,120,230]),y+rnd.choice([60,150])) if resize else (rnd.uniform(60,1240),rnd.uniform(20,900))
    await pg.mouse.move(x,y);await pg.mouse.down();await pg.mouse.move(tx,ty,steps=6);await pg.mouse.up();await pg.wait_for_timeout(250)
async def main(js,seeds):
  st=dict(runs=0,stuck=0,save_changed=0,reload_changed=0,errs=set())
  async with async_playwright() as p:
    b=await launch(p)
    for s in range(seeds):
      rnd=random.Random(s);c=await b.new_context(viewport={'width':1300,'height':1500});pg=await c.new_page()
      await pg.goto('http://localhost:8765/blank.html');await pg.evaluate('c=>{localStorage.cfg=JSON.stringify(c)}',mk(rnd,9))
      u='http://localhost:8765/ha.html?js='+js
      await pg.goto(u);await pg.wait_for_function('window.ready');await pg.wait_for_timeout(500);st['runs']+=1
      for n in range(4):
        if n!=1:
          await pg.evaluate('setEdit(true)');await pg.wait_for_timeout(200)
        await drag(pg,rnd,n==2);await drag(pg,rnd);st['stuck']+=await pg.evaluate(STUCK)
        seen=await pg.evaluate('pos()');await pg.evaluate('save()');await pg.wait_for_timeout(250)
        if n:
          await pg.evaluate('setEdit(false)');await pg.wait_for_timeout(200)
        st['save_changed']+=(await pg.evaluate('pos()'))!=seen
      st['errs']|=set(await pg.evaluate('errs'))
      await pg.goto(u);await pg.wait_for_function('window.ready');await pg.wait_for_timeout(500);st['reload_changed']+=(await pg.evaluate('pos()'))!=seen
      await c.close()
    await b.close()
  print(js,st)
asyncio.run(main(sys.argv[1],int(sys.argv[2])))
