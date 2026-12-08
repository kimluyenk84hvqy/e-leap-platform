"""Browser test: matching, ordering and categorising rows keep a selector on Presentation and Courses;
single-answer choices are radios (see s11). Synthetic API and lessons (tests/fixtures/type-scale-lessons.json)."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];FIX=json.load(open(ROOT/'tests/fixtures/type-scale-lessons.json'))
results=[]
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=ROOT));Thread(target=srv.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{srv.server_port}"
with sync_playwright() as p:
  b=p.chromium.launch()
  for course,fx in FIX.items():
    for role in ('student','admin'):
      ctx=b.new_context(viewport={'width':1366,'height':768},service_workers='block')
      def mk(role,fx):
        def api(route,*_):
          url=route.request.url.removeprefix(origin)
          if url.startswith('/api/auth/'):return route.fulfill(json={"ok":True,"user":{"role":role,"user_id":"u","email":"q@t","student_id":"T1","display_name":"QA","permissions":["studio:edit"]},"memberships":[{"course_id":fx['lesson']['courseProfileId'],"status":"active"}]})
          if url.startswith('/api/authoring/lessons'):return route.fulfill(json={"ok":True,"draft":fx['lesson'],"revision":1,"savedAt":"n"} if 'id=' in url else {"ok":True,"drafts":[]})
          if url.startswith('/api/authoring/publish-course'):return route.fulfill(json={"ok":True,"publication":{"shell_id":fx['shellId'],"title":"t"},"lesson":fx['projected'] if role=='student' else fx['lesson']})
          return route.fulfill(json={"ok":True,"files":[],"assignments":[]})
        return api
      ctx.route(origin+'/api/**',mk(role,fx));pg=ctx.new_page()
      url=f"/studio/?publishedCourse={fx['shellId']}" if role=='student' else f"/studio/?serverDraft={fx['lesson']['id']}"
      pg.goto(origin+url,wait_until='domcontentloaded');pg.wait_for_selector('.lesson-canvas',timeout=20000)
      if role=='admin':pg.locator('[data-preview-role="presentation"]').first.click()
      for _ in range(2):
        pg.locator('button:visible',has_text='Next').first.click();pg.wait_for_timeout(400)
      c=pg.locator('.lesson-canvas')
      sel,rad=c.locator('select:visible').count(),c.locator('input[type=radio]:visible').count()
      results.append((course,role,sel,rad));print(course,role,'selects',sel,'radios',rad)
      ctx.close()
  b.close()
srv.shutdown()
assert all(sel==6 and rad==0 for _,_,sel,rad in results),results
print('PASS: matching, ordering and categorising keep one selector per row in Presentation and Courses for B2, PET B1, LIFE')
