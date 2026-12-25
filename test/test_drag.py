import asyncio,json,random,sys
from playwright.async_api import async_playwright
from browser import launch
def mk(rnd,n):
    cards=[{'type':'x','name':f'c{i}','layout':{'key':f'k{i}'}} for i in range(n)]
    # valid non-overlapping start: shelf rows with uneven sizes
    lay=[];h=[0]*12
    for i in range(n):
        w=rnd.choice([2,3,4,6]);ht=rnd.choice([2,3,4,5]);x=rnd.randrange(0,13-w);y=max(h[x:x+w]);h[x:x+w]=[y+ht]*w
        lay.append({'width':w,'height':ht,'posX':x,'posY':y,'key':f'k{i}'})
    return {'views':[{'type':'custom:grid-dnd','cards':cards,'layout':lay}]}
def overlaps(p):
    v=[tuple(map(int,s.split(','))) for s in p.values()]
    return sum(a[0]<b[0]+b[2] and b[0]<a[0]+a[2] and a[1]<b[1]+b[3] and b[1]<a[1]+a[3] for i,a in enumerate(v) for b in v[:i])
async def run(js,seeds):
  st=dict(runs=0,dragged=0,save_changed=0,reload_changed=0,overlap=0,moved=0,del_wrong=0,add_wrong=0,errs=set())
  async with async_playwright() as p:
    b=await launch(p)
    for s in range(seeds):
      rnd=random.Random(s);cfg=mk(rnd,9);c=await b.new_context(viewport={'width':1300,'height':1500});pg=await c.new_page()
      await pg.goto('http://localhost:8765/blank.html');await pg.evaluate('c=>{localStorage.cfg=JSON.stringify(c)}',cfg)
      u='http://localhost:8765/ha.html?js='+js
      await pg.goto(u);await pg.wait_for_function('window.ready');await pg.wait_for_timeout(500)
      await pg.evaluate('setEdit(true)');await pg.wait_for_timeout(300)
      st['runs']+=1;b0=await pg.evaluate('pos()')
      for _ in range(3):
        k=f'c{rnd.randrange(9)}';r=await pg.evaluate('k=>rect(k)',k)
        if not r: continue
        x,y=r[0]+r[2]/2,r[1]+min(12,r[3]/3);tx=rnd.uniform(60,1240);ty=rnd.uniform(20,900)
        await pg.mouse.move(x,y);await pg.mouse.down();await pg.mouse.move(tx,ty,steps=6);await pg.mouse.up();await pg.wait_for_timeout(250)
      seen=await pg.evaluate('pos()');st['dragged']+=seen!=b0
      await pg.evaluate('save()');await pg.wait_for_timeout(250);await pg.evaluate('setEdit(false)');await pg.wait_for_timeout(250)
      a=await pg.evaluate('pos()');st['save_changed']+=a!=seen
      await pg.goto(u);await pg.wait_for_function('window.ready');await pg.wait_for_timeout(500)
      r=await pg.evaluate('pos()');st['reload_changed']+=r!=seen;st['moved']+=sum(r.get(k)!=seen.get(k) for k in seen);st['overlap']+=overlaps(r)>0
      # delete card c2 in edit mode, then add one
      await pg.evaluate('setEdit(true)');await pg.wait_for_timeout(150)
      await pg.evaluate("()=>{const c=JSON.parse(JSON.stringify(cfg()));c.views[0].cards=c.views[0].cards.filter(x=>x.name!=='c2');return apply(c)}");await pg.wait_for_timeout(300)
      d=await pg.evaluate('pos()');st['del_wrong']+= set(d)!=set(r)-{'c2'} or any(d[k].split(',')[2:]!=r[k].split(',')[2:] for k in d if k in r)
      await pg.evaluate("()=>{const c=JSON.parse(JSON.stringify(cfg()));c.views[0].cards.push({type:'x',name:'new'});return apply(c)}");await pg.wait_for_timeout(400)
      n=await pg.evaluate('pos()');st['add_wrong']+= set(n)!=set(d)|{'new'} or any(n.get(k)!=d[k] for k in d)
      st['errs']|=set(await pg.evaluate('errs'));await c.close()
    await b.close()
  print(js,st)
asyncio.run(run(sys.argv[1],int(sys.argv[2])))
