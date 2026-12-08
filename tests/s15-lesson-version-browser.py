"""Browser test (synthetic API): the Courses learner view shows the opened revision, sends the
server's version receipt with Check and Submit, and sends research consent only when ticked."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];FX=json.load(open(ROOT/'tests/fixtures/type-scale-lessons.json'))['objective-first-b2']
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=ROOT));Thread(target=srv.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{srv.server_port}";sent=[]
def api(route,*_):
  url=route.request.url.removeprefix(origin)
  if url.startswith('/api/auth/'):return route.fulfill(json={"ok":True,"user":{"role":"student","user_id":"u","student_id":"QA2026A","display_name":"QA"},"memberships":[{"course_id":"objective-first-b2","status":"active"}]})
  if url.startswith('/api/authoring/publish-course'):
    if route.request.method=='POST':
      sent.append(('check',json.loads(route.request.post_data)));return route.fulfill(json={"ok":True,"score":{"correctCount":1,"answeredCount":1,"totalCount":1,"lessonRevision":3}})
    return route.fulfill(json={"ok":True,"lesson":FX['projected'],"version":{"shellId":FX['shellId'],"draftId":"draft-x","revision":3},"versionReceipt":"RECEIPT-R3"})
  if url.startswith('/api/research/assignments'):return route.fulfill(json={"ok":True,"assignments":[{"assignment_id":"a1","status":"active","resource_id":FX['shellId'],"activity_id":"q1","title":"U5.1"}]})
  if url.startswith('/api/research/submissions'):
    if route.request.method=='POST':
      sent.append(('submit',json.loads(route.request.post_data)));return route.fulfill(status=201,json={"ok":True,"submission":{"submission_id":"s"+str(len(sent)),"attempt_no":len([x for x in sent if x[0]=='submit'])}})
    return route.fulfill(json={"ok":True,"submissions":[]})
  return route.fulfill(json={"ok":True,"files":[],"assignments":[]})
with sync_playwright() as p:
  b=p.chromium.launch();ctx=b.new_context(viewport={'width':1366,'height':768},service_workers='block');ctx.route(origin+'/api/**',api);pg=ctx.new_page()
  pg.goto(origin+'/studio/?publishedCourse='+FX['shellId'],wait_until='domcontentloaded');pg.wait_for_selector('.lesson-canvas',timeout=20000)
  revision=pg.locator('.lesson-canvas').get_attribute('data-lesson-revision')
  for _ in range(6):
    if pg.locator('form:has(input[type=radio]:visible)').count():break
    pg.locator('button:visible',has_text='Next').first.click();pg.wait_for_timeout(300)
  form=pg.locator('form:has(input[type=radio]:visible)').first
  form.locator('input[type=radio]').first.check();form.locator('button',has_text='Check').click();pg.wait_for_timeout(400)
  submit=form.locator('button',has_text='Submit')
  for _ in range(20):
    if submit.is_enabled():break
    pg.wait_for_timeout(200)
  submit.click();pg.wait_for_timeout(500)
  form.locator('[data-research-consent]').check();submit.click();pg.wait_for_timeout(500)
  b.close()
srv.shutdown()
checks=[x[1] for x in sent if x[0]=='check'];subs=[x[1] for x in sent if x[0]=='submit']
print(json.dumps({'revision':revision,'checks':checks,'submits':[{k:s.get(k) for k in ('lessonVersionReceipt','researchConsent')} for s in subs]},indent=1))
assert revision=='3'
assert checks and all(c.get('versionReceipt')=='RECEIPT-R3' for c in checks)
assert [s['researchConsent'] for s in subs]==[False,True] and all(s['lessonVersionReceipt']=='RECEIPT-R3' for s in subs)
assert subs[0]['clientRequestId']!=subs[1]['clientRequestId'],'consent change is a different request'
print('PASS: Courses learner sends the opened version with Check and Submit; consent only when ticked')
