import asyncio, sys
from playwright.async_api import async_playwright
from browser import launch
JS = '''()=>{const g=el.shadowRoot.querySelector('lit-grid-layout');const it=[...g.shadowRoot.querySelectorAll('lit-grid-item')];
const vis=it.filter(i=>{const r=(i.shadowRoot.querySelector('.grid-item-wrapper')||i.shadowRoot.firstElementChild||i).getBoundingClientRect();return r.width>5&&r.height>5&&getComputedStyle(i).opacity!=0});
return {iw:innerWidth,cols:String(el._columns),lay:el._layout&&el._layout.length,gw:g._width,glay:g._layout.length,items:it.length,visible:vis.length,obs:!!g._resizeObserver,h:g.style.height,errs:errs.slice(0,4)}}'''

async def main(js):
    bad = 0
    async with async_playwright() as p:
        b = await launch(p)
        for mode in ('', 'latecards', 'hidden'):
            for w, h in ((280, 650), (384, 800), (1300, 900)):
                c = await b.new_context(viewport={'width': w, 'height': h})
                pg = await c.new_page()
                await pg.goto(f'http://localhost:8765/screens.html?js={js}&m={mode}')
                await pg.wait_for_timeout(2600)
                r = await pg.evaluate(JS)
                ok = r['visible'] == 8 and not r['errs']
                bad += not ok
                print('ok  ' if ok else 'FAIL', mode or 'normal', f'{w}px', 'columns', r['cols'], 'cards shown', r['visible'], 'of 8')
                await c.close()
        await b.close()
    print(js, 'screens failed:', bad)
asyncio.run(main(sys.argv[1]))
