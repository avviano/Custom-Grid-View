import asyncio,json,random,sys
from playwright.async_api import async_playwright
from browser import launch
from drag_mk import mk
# Every screen size has its own layout: a phone never changes the layout for wide screens
WIDE,PHONE,TABLET=(1300,1500),(384,900),(800,1100)
VIEW="()=>cfg().views[0]"
BTN="n=>{const b=el.shadowRoot.querySelector(n);if(b)b.click();return !!b}"
HAS="n=>!!el.shadowRoot.querySelector(n)"
async def size(pg,s):
    await pg.set_viewport_size({'width':s[0],'height':s[1]});await pg.wait_for_timeout(500)
async def drag(pg,k,dx,dy):
    r=await pg.evaluate('k=>rect(k)',k);x,y=r[0]+r[2]/2,r[1]+10
    await pg.mouse.move(x,y);await pg.mouse.down();await pg.mouse.move(x+dx,y+dy,steps=8);await pg.mouse.up();await pg.wait_for_timeout(250)
async def main(js,seeds):
  st=dict(runs=0,failed={},errs=set())
  def check(name,ok):
      if not ok: st['failed'][name]=st['failed'].get(name,0)+1
  async with async_playwright() as p:
    b=await launch(p)
    for s in range(seeds):
      c=await b.new_context(viewport={'width':WIDE[0],'height':WIDE[1]});pg=await c.new_page();cfg=mk(random.Random(s),7)
      await pg.goto('http://localhost:8765/blank.html');await pg.evaluate('c=>{localStorage.cfg=JSON.stringify(c)}',cfg)
      u='http://localhost:8765/ha.html?js='+js
      async def load():
          await pg.goto(u);await pg.wait_for_function('window.ready');await pg.wait_for_timeout(500)
      pos=lambda:pg.evaluate('pos()')
      edit=lambda v:pg.evaluate('v=>setEdit(v)',v)
      await load();wide=await pos();main=json.dumps((await pg.evaluate(VIEW))['layout'],sort_keys=True)
      ismain=lambda v:json.dumps(v['layout'],sort_keys=True)==main
      st['runs']+=1
      # phone: arrange, save, reload
      await size(pg,PHONE);auto=await pos();await edit(True);await pg.wait_for_timeout(300)
      check('reset hidden before a change',not await pg.evaluate(HAS,'.reset'))
      await pg.evaluate('save()');await pg.wait_for_timeout(200)
      v=await pg.evaluate(VIEW);check('save without a change',ismain(v) and 'layouts' not in v)
      for k in ('c4','c5','c6'):
          r=await pg.evaluate('k=>rect(k)',k)
          if r and r[1]+20<PHONE[1]: await drag(pg,k,0,-(r[1]-20));break
      else: await drag(pg,'c0',0,450)
      moved=await pos();check('phone moved',moved!=auto);check('reset shown',await pg.evaluate(HAS,'.reset'));check('bar changes',await pg.evaluate(HAS,'.changed'))
      # turning the phone or resizing keeps the unsaved change of this size apart
      await size(pg,WIDE);check('wide untouched while editing',await pos()==wide)
      await size(pg,PHONE);check('edit kept after resizing',await pos()==moved)
      await pg.evaluate(BTN,'.save');await pg.wait_for_timeout(400)
      v=await pg.evaluate(VIEW);check('main layout untouched',ismain(v));check('saved for phone only',list(v.get('layouts',{}))==['2'])
      check('bar is normal again',not await pg.evaluate(HAS,'.changed'))
      await edit(False);await load();check('phone after reload',await pos()==moved)
      await size(pg,TABLET);tab=await pos()
      await size(pg,WIDE);check('wide after phone save',await pos()==wide)
      # wide: move, add and delete a card, the phone layout stays
      await edit(True);await pg.wait_for_timeout(200);await drag(pg,'c1',260,380);await pg.evaluate(BTN,'.save');await pg.wait_for_timeout(300);wide2=await pos()
      check('no reset on wide screens',not await pg.evaluate(HAS,'.reset'))
      await pg.evaluate("()=>{const c=JSON.parse(JSON.stringify(cfg()));c.views[0].cards=c.views[0].cards.filter(x=>x.name!=='c2');c.views[0].cards.push({type:'x',name:'new'});return apply(c)}");await pg.wait_for_timeout(400)
      await pg.evaluate(BTN,'.save');await pg.wait_for_timeout(300);await edit(False)
      await size(pg,PHONE);q=await pos();bottom=max(int(a.split(',')[1]) for k,a in q.items() if k!='new')
      check('new card at the bottom of the phone',set(q)==set(moved)-{'c2'}|{'new'} and int(q['new'].split(',')[1])>=bottom)
      check('phone order kept',sorted((k for k in q if k!='new'),key=lambda k:[int(q[k].split(',')[1]),int(q[k].split(',')[0])])==sorted((k for k in moved if k!='c2'),key=lambda k:[int(moved[k].split(',')[1]),int(moved[k].split(',')[0])]))
      # changes that are not saved are gone after Done
      await edit(True);await pg.wait_for_timeout(200);await drag(pg,'c0',0,500);await edit(False);await pg.wait_for_timeout(300);check('discarded after Done',await pos()==q)
      # reset: automatic at once, saved with Save Layout
      await edit(True);await pg.wait_for_timeout(200);await pg.evaluate(BTN,'.reset');await pg.wait_for_timeout(400);a2=await pos()
      check('reset waits for save','layouts' in await pg.evaluate(VIEW) and await pg.evaluate(HAS,'.changed'));check('reset button gone',not await pg.evaluate(HAS,'.reset'))
      await pg.evaluate(BTN,'.save');await pg.wait_for_timeout(300);check('reset saved','layouts' not in await pg.evaluate(VIEW));await edit(False);await load()
      check('automatic after reload',await pos()==a2)
      # reset of a change that is not saved
      await edit(True);await pg.wait_for_timeout(200);await drag(pg,'c0',0,500);await pg.evaluate(BTN,'.reset');await pg.wait_for_timeout(300)
      check('reset of an unsaved change',await pos()==a2 and not await pg.evaluate(HAS,'.changed'))
      st['errs']|=set(await pg.evaluate('errs'));await c.close()
    await b.close()
  print(js,st)
asyncio.run(main(sys.argv[1],int(sys.argv[2])))
