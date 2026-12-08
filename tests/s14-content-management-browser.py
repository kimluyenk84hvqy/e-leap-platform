"""Browser test on a local server with the real content API (in-memory database):
Teacher (ESP Y) adds a unit and a lesson, attaches a link resource and publishes them in the
Courses page; a second session of the same teacher reloads them and opens Studio bound to the
new destination; a Pharmacy teacher gets no edit actions in Medicine; a student sees the
published lesson and resource; a skills teacher adds an Advanced Skills Writing topic and gets
its Studio lesson. ESP TEST lessons appear because the server says this is the acceptance
(Preview) deployment."""
import json, subprocess, re, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
srv=subprocess.Popen(['node','--no-warnings','tests/fixtures/content-ui-server.mjs','0'],cwd=ROOT,stdout=subprocess.PIPE,text=True)
port=int(re.search(r'READY (\d+)',srv.stdout.readline()).group(1));origin=f'http://127.0.0.1:{port}'
out={}
def ctx_for(b,who,role):
  c=b.new_context(viewport={'width':1366,'height':768},service_workers='block',extra_http_headers={'X-QA-User':who})
  c.add_init_script(f"localStorage.setItem('e-leap-preview-role','{role}')")
  pg=c.new_page();pg.on('dialog',lambda d:(out.setdefault('dialogs',[]).append(d.message),d.dismiss()))
  pg.goto(origin+'/index.html',wait_until='domcontentloaded');pg.wait_for_selector('[data-shell]',timeout=20000);return c,pg
def open_path(pg,*ids):
  for i in ids:pg.locator(f'[data-shell="{i}"]').first.click();pg.wait_for_timeout(250)
def modal_save(pg,**fields):
  for sel,val in fields.items():
    el=pg.locator('.modal '+sel)
    if el.evaluate('e=>e.tagName')=='SELECT':el.select_option(val)
    else:el.fill(val)
  pg.locator('.modal [data-save]').click();pg.wait_for_selector('.modal-backdrop',state='detached',timeout=10000)
def manage(pg,shell,action):
  pg.locator(f'[data-selfmanage="{shell}"]').click();pg.locator(f'.modal [data-a="{action}"]').click();pg.wait_for_timeout(600)
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    # 1. Teacher Y builds and publishes in the Courses page.
    cy,y=ctx_for(b,'y','teacher')
    open_path(y,'esp-courses','medical-english')
    out['y_test_units']=y.locator('[data-shell^="medical-english-u0"] h3').all_inner_texts()
    y.locator('[data-add="medical-english"]').click();modal_save(y,**{'#sName':'Patient history'})
    y.wait_for_selector('[data-shell="medical-english-u03"]');open_path(y,'medical-english-u03')
    y.locator('[data-add="medical-english-u03"]').click();modal_save(y,**{'#sName':'Taking a history'})
    y.wait_for_selector('[data-shell="medical-english-u03-l01"]');open_path(y,'medical-english-u03-l01')
    y.locator('[data-resource-add="medical-english-u03-l01"]').click()
    modal_save(y,**{'#rTitle':'History checklist','#rKind':'link','#rUrl':'https://example.org/checklist'})
    y.wait_for_selector('[data-server-resources] [data-resource-row]')
    y.locator('[data-resource-status][data-status="published"]').click();y.wait_for_timeout(500)
    manage(y,'medical-english-u03-l01','Publish')
    y.locator('#back').click();y.wait_for_timeout(300);manage(y,'medical-english-u03','Publish')
    cy.close()
    # 2. Same teacher, new session: everything is on the server.
    cy2,y2=ctx_for(b,'y','teacher');open_path(y2,'esp-courses','medical-english','medical-english-u03','medical-english-u03-l01')
    out['y2_resources']=y2.locator('[data-resource-row] b').all_inner_texts()
    out['y2_author_link']=y2.locator('[data-studio-author]').get_attribute('href')
    y2.goto(origin+'/studio/?lessonShell=medical-english-u03-l01',wait_until='domcontentloaded');y2.wait_for_selector('.lesson-canvas',timeout=20000);y2.wait_for_timeout(1500)
    cy2.close()
    # 3. Pharmacy teacher: no edit actions in Medicine, edit actions in Pharmacy.
    cd,dc=ctx_for(b,'dc','teacher');open_path(dc,'esp-courses','medical-english','medical-english-u03')
    out['dc_medicine_actions']=dc.locator('[data-add],[data-resource-add],[data-selfmanage],[data-manage]').count()
    dc.locator('#back').click();dc.wait_for_timeout(300);dc.locator('#back').click();dc.wait_for_timeout(300)
    open_path(dc,'english-for-pharmacy','english-for-pharmacy-u01')
    out['dc_pharmacy_add']=dc.locator('[data-add="english-for-pharmacy-u01"]').count()
    cd.close()
    # 4. Student of the Medicine class sees the published lesson and resource.
    cs,st=ctx_for(b,'st','student');open_path(st,'esp-courses','medical-english','medical-english-u03','medical-english-u03-l01')
    out['student_resources']=st.locator('[data-resource-row] b').all_inner_texts()
    out['student_actions']=st.locator('[data-add],[data-resource-add],[data-selfmanage],[data-resource-status]').count()
    cs.close()
    # 5. Skills teacher adds an Advanced Skills Writing topic: it gets its own Studio lesson.
    ck,sk=ctx_for(b,'sk','teacher');open_path(sk,'advanced-skills','adv-writing','adv-writing-paragraph-writing')
    sk.locator('[data-add="adv-writing-paragraph-writing"]').click();modal_save(sk,**{'#sName':'Hedging claims'})
    sk.wait_for_timeout(500);card=sk.locator('.card-open',has_text='Hedging claims');card.click();sk.wait_for_timeout(300)
    out['skills_lesson']=sk.locator('[data-shell^="adv-writing-u02-"]').get_attribute('data-shell')
    # 6. Studio authoring path for the four skills in Advanced Skills (lecture) and Skills Lab (practice).
    first={}
    for line in (ROOT/'data/course-shells.json').read_text().splitlines():
      m=re.search(r'"id":"((adv|lab)-[a-z]+-u\d\d-l\d\d)"',line)
      if m and m.group(1).rsplit('-u',1)[0] not in first:first[m.group(1).rsplit('-u',1)[0]]=m.group(1)
    out['skill_slots']=first
    for slot in first.values():
      sk.goto(origin+'/studio/?lessonShell='+slot,wait_until='domcontentloaded');sk.wait_for_selector('.lesson-canvas',timeout=20000);sk.wait_for_timeout(1200)
    ck.close();b.close()
  out['saved']=[{k:d.get(k) for k in ('courseProfileId','courseLibraryShellId','lessonNumber','courseLessonKey','title')} for d in json.load(urllib.request.urlopen(origin+'/__saved'))]
finally:
  srv.terminate()
print(json.dumps(out,ensure_ascii=False,indent=1))
assert out['y_test_units']==['Unit 1 · TEST','Unit 2 · TEST'],out['y_test_units']
assert out['y2_resources']==['History checklist']
assert out['y2_author_link']=='studio/?lessonShell=medical-english-u03-l01'
assert {'courseProfileId':'esp-medicine','courseLibraryShellId':'medical-english','lessonNumber':'U3.1','courseLessonKey':'esp-medicine:U3.1','title':'Taking a history'} in out['saved'],out['saved']
assert out['dc_medicine_actions']==0 and out['dc_pharmacy_add']==1
assert out['student_resources']==['History checklist'] and out['student_actions']==0
assert out['skills_lesson']=='adv-writing-u02-l15'
skill_saved={d['courseLibraryShellId']:d for d in out['saved'] if d['courseProfileId'].startswith(('adv-','lab-'))}
assert sorted(skill_saved)==sorted(out['skill_slots']),skill_saved
for root,slot in out['skill_slots'].items():
  m=re.search(r'-u(\d\d)-l(\d\d)$',slot);assert skill_saved[root]['courseLessonKey']==f"{root}:U{int(m.group(1))}.{int(m.group(2))}",skill_saved[root]
print('PASS: Teacher content management on the server, reload in a new session, Studio destinations (ESP Y and 8 skill branches), role and area refusals')
