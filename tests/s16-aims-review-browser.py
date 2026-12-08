"""Browser test (synthetic API): a U4.1 Aims slide converted to the certified Aims template
(Knowledge · Skills · Attitude mapped automatically) can be approved in Studio: approve source
mapping -> record projection review -> Template QA PASSED -> Quality Check has no blocking item."""
import json, subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
txt=lambda i,t:{"id":i,"type":"text","content":{"text":t}}
lesson={"id":"lesson-u41-aims-qa","title":"Endangered","status":"draft","courseProfileId":"objective-first-b2","courseLabel":"Objective First B2","courseLibraryShellId":"objective-first-b2","lessonNumber":"U4.1","courseLessonKey":"objective-first-b2:U4.1","theme":{"fontFamily":"Poppins"},
 "screens":[{"id":"s1","title":"Cover","templateId":"lesson-cover","stage":"Cover","layout":"hero","blocks":[txt("c1","VIETNAM MILITARY MEDICAL UNIVERSITY"),txt("c2","FACULTY OF FOREIGN LANGUAGES"),txt("c3","Unit 4 · Endangered")]},
  {"id":"s2","title":"Aims","stage":"Aims","templateId":"lesson-aims","layout":"three-cards","blocks":[txt("a0","By the end of the lesson you will be able to:"),txt("a1","Knowledge"),txt("a2","Identify vocabulary about endangered animals\nRecognise noun and adjective suffixes"),txt("a3","Skills"),txt("a4","Scan a text for specific information\nMatch paragraphs to multiple-matching questions"),txt("a5","Attitude"),txt("a6","Show respect for wildlife protection\nShare opinions politely in pairs")]}]}
class Quiet(SimpleHTTPRequestHandler):
  def log_message(self,*a):pass
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=ROOT));Thread(target=srv.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{srv.server_port}";out={}
def api(route,*_):
  url=route.request.url.removeprefix(origin)
  if url.startswith('/api/auth/'):return route.fulfill(json={"ok":True,"user":{"role":"admin","user_id":"a","email":"a@t","display_name":"QA","permissions":["studio:edit"]}})
  if url.startswith('/api/authoring/lessons'):
    if route.request.method=='POST':return route.fulfill(json={"ok":True,"saved":True,"revision":2,"savedAt":"n"})
    return route.fulfill(json={"ok":True,"draft":lesson,"revision":1,"savedAt":"n"} if 'id=' in url else {"ok":True,"drafts":[]})
  return route.fulfill(json={"ok":True,"files":[],"assignments":[]})
with sync_playwright() as p:
  b=p.chromium.launch();ctx=b.new_context(viewport={'width':1920,'height':1080},service_workers='block');ctx.route(origin+'/api/**',api)
  pg=ctx.new_page();pg.on('dialog',lambda d:d.accept())
  pg.goto(origin+'/studio/?serverDraft=lesson-u41-aims-qa',wait_until='domcontentloaded');pg.wait_for_selector('.lesson-canvas',timeout=20000)
  pg.locator('.slide-thumb, [data-screen]').nth(1).click();pg.wait_for_timeout(500)
  pg.locator('[data-certify-current="aims"]').click();pg.wait_for_timeout(1500)
  out['slots']={k:pg.locator(f'[data-certified-slot="{k}"]').input_value() for k in ['knowledge1','knowledge2','skills1','skills2','attitudes1','attitudes2']}
  out['before']=pg.locator('.cert-qa-panel h3').inner_text()
  pg.locator('[data-certify-review-source]').click();pg.wait_for_timeout(1200)
  out['afterSource']=pg.locator('.cert-qa-panel h3').inner_text()
  pg.locator('[data-certify-review-projection]').click();pg.wait_for_timeout(1200)
  out['afterProjection']=pg.locator('.cert-qa-panel h3').inner_text()
  pg.locator('[data-quality]').click();pg.wait_for_timeout(400)
  out['quality']=[x for x in pg.locator('[data-quality-panel] .quality-item.error').all_inner_texts()]
  out['ok']=pg.locator('[data-quality-panel] .quality-item.ok').count()
  b.close()
srv.shutdown()
print(json.dumps(out,ensure_ascii=False,indent=1))
assert out['slots']['skills2']=='Match paragraphs to multiple-matching questions' and out['slots']['attitudes1']=='Show respect for wildlife protection'
assert 'BLOCKED' in out['before'] and 'AWAITING QA' in out['afterSource'] and 'PASSED' in out['afterProjection'],out
assert out['quality']==[] and out['ok']==1,out['quality']
print('PASS: certified Aims approval path in Studio reaches PASSED and Quality Check has no blocking item')
