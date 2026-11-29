from playwright.sync_api import sync_playwright
import json, os, mimetypes
ROOT='/home/claude/jointhebunker'
API='https://bunker-api.ejcosmedia.workers.dev'
def serve(route):
    u=route.request.url.split('https://test.local',1)[1].split('#')[0].split('?')[0]
    if u.endswith('/'): u+='index.html'
    f=ROOT+u
    if os.path.isfile(f): route.fulfill(status=200, body=open(f,'rb').read(), content_type=mimetypes.guess_type(f)[0] or 'text/plain')
    else: route.fulfill(status=404, body='nf')
state={'me':{}, 'redeem':{'num':7,'tier':'qm'}}
def api(route):
    u=route.request.url; h={'access-control-allow-origin':'*'}
    def j(o,s=200): route.fulfill(status=s, content_type='application/json', headers=h, body=json.dumps(o))
    if '/hidden' in u: return j({'hidden':['badname1']})
    if '/supply/me' in u: return j(state['me'])
    if '/supply/redeem' in u:
        b=json.loads(route.request.post_data or '{}'); state['body']=b
        if b.get('conf')!='XPAV284CT': return j({'error':'no match'},404)
        return j(state['redeem'])
    if '/supply/ledger' in u: return j({'rows':[{'num':1,'tier':'qm','handle':'alice','bed':123},{'num':2,'tier':'sup','handle':'badname1','bed':45000},{'num':3,'tier':'sup','handle':'cara','bed':2}]})
    if '/board' in u: return j({'rows':[{'handle':'alice','bed':123,'v':900,'t':'qm'},{'handle':'bob','bed':45000,'v':500,'t':'sup'},{'handle':'cara','bed':2,'v':100,'t':None}]})
    if '/visit' in u: return j({'handle':'alice','bed':123,'eq':{'desk':'desk-qm','wallB':'wall-qm-ledger'},'coat':None,'likes':2,'tier':'qm','supNum':1})
    if '/save' in u: return j({'ok':True,'code':'BUNK-AAAA-BBBB-CCCC','earned':0})
    return j({'ok':True})
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    def page():
        c=b.new_context(viewport={'width':390,'height':844}); c.route('https://test.local/**',serve); c.route(API+'/**',api)
        c.route('**/gc.zgo.at/**', lambda r: r.fulfill(status=200, body=''))
        c.route('**/fonts.googleapis.com/**', lambda r: r.fulfill(status=200, body='', content_type='text/css'))
        pg=c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); return pg
    # 1. flag off: no supply box
    pg=page(); pg.goto('https://test.local/room/#h=alice&b=123'); pg.wait_for_timeout(1200)
    print('flag off box:', pg.locator('#supply').count())
    # 2. flag on, logged room, not a supporter
    pg=page(); pg.goto('https://test.local/room/'); pg.evaluate("localStorage.setItem('bunkerCode:alice','BUNK-AAAA-BBBB-CCCC')")
    pg.goto('https://test.local/room/#h=alice&b=123&supply=1'); pg.wait_for_timeout(1500)
    print('flag on box:', pg.locator('#supply').count(), '|', pg.inner_text('#supply')[:80].replace('\n',' '))
    pg.fill('#supOrd','WRONG123'); pg.fill('#supEm','a@b.co'); pg.click('#supForm button'); pg.wait_for_timeout(600)
    print('wrong order msg:', pg.inner_text('#supMsg'))
    pg.fill('#supOrd','xpav-284ct'); pg.click('#supForm button'); pg.wait_for_timeout(800)
    print('after redeem:', pg.inner_text('#supply').replace('\n',' ')[:120]); print('sent:', state['body'])
    svg=pg.inner_html('#room'); print('desk drawn:', 'Ledger open' in svg or '#854f0b' in svg, '| board #7:', '#7<' in svg)
    pg.locator('#supply').scroll_into_view_if_needed(); pg.screenshot(path='/tmp/sup_box.png')
    pg.evaluate("window.scrollTo(0,0)"); pg.screenshot(path='/tmp/sup_room.png')
    # reload: cached + me says qm -> stays; then server says revoked -> items removed
    state['me']={}; pg.reload(); pg.wait_for_timeout(1500)
    print('after revoke: box', pg.inner_text('#supply')[:40].replace('\n',' '), '| desk gone:', 'corner-qm' not in pg.evaluate("localStorage.getItem('bunkerRoom:alice')"))
    # 3. boards badges (flag stored in this context)
    state['me']={'num':7,'tier':'qm'}; pg.reload(); pg.wait_for_timeout(1200)
    pg.evaluate("document.querySelector('#cboard') && document.querySelector('#cboard').click()"); pg.wait_for_timeout(900)
    print('board badges:', pg.locator('.boardov .sbdg').count(), [t for t in pg.locator('.boardov .sbdg').all_inner_texts()])
    pg.screenshot(path='/tmp/sup_board.png')
    # 4. ledger page
    pg=page(); pg.goto('https://test.local/ledger/'); pg.wait_for_timeout(1200)
    print('ledger:', pg.locator('#list li').all_inner_texts()); pg.fill('#q','cara'); pg.wait_for_timeout(300); print('ledger find:', pg.inner_text('#msg'))
    pg.screenshot(path='/tmp/sup_ledger.png', full_page=True)
    # 5. visit
    pg=page(); pg.goto('https://test.local/room/#h=alice&b=123&v=1&supply=1'); pg.wait_for_timeout(1500)
    svg=pg.inner_html('#room'); print('visit badge:', pg.locator('.rtitle .sbdg').count(), '| board #1:', '#1<' in svg)
    pg.screenshot(path='/tmp/sup_visit.png')
    print('errors:', errs)
    b.close()
