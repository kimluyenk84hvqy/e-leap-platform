"""Browser test: one type scale on Studio, Presentation and Courses for B2, PET B1 and LIFE.

Synthetic API (no Neon) and synthetic lessons with long reading passages
(tests/fixtures/type-scale-lessons.json, original text). At 1920x1080 and 1366x768
it checks that every content role on Presentation and Courses renders at the shared
scale for the slide's own width, that choices are visible, that keys and Evidence/Why
appear after Show answer, and that no text is clipped or out of reach.
Set TYPE_SCALE_SHOTS=<dir> to keep screenshots.
"""
import json, os, sys, tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FIX = json.load(open(ROOT / "tests/fixtures/type-scale-lessons.json"))
OUT, LABEL = Path(os.environ.get("TYPE_SCALE_SHOTS") or tempfile.mkdtemp()), "type"
SCALE = {"instruction": 32, "question": 30, "passage": 29, "option": 30, "key": 30, "evidence": 29}
REF, FLOOR = 1896, 12
OUT.mkdir(parents=True, exist_ok=True)
VIEWPORTS = {"1920x1080": (1920, 1080), "1366x768": (1366, 768)}
ROLES = {
    "instruction": ".canvas-instruction, .eleap-role-instruction",
    "question": ".activity-prompt, .eleap-role-question, .local-preview-item > label",
    "passage": "[data-slot=passage] .studio-text-role, .aud-reading-source .studio-text-role, .eleap-role-passage",
    "option": ".option-demo, .eleap-role-option, .local-preview-option, .local-answer-box select",
    "key": ".role-answer, .cert-revealed-key, .local-preview-key",
    "evidence": ".studio-evidence-note, .local-preview-evidence, .local-preview-why",
}
# Courses learner markup before role classes existed (baseline only).
LEGACY_COURSES = {"instruction": "article.lesson-canvas > header ~ p, article.lesson-canvas h2 + p",
                  "question": "article.lesson-canvas form h3, article.lesson-canvas legend",
                  "passage": "article.lesson-canvas > p, article.lesson-canvas section > p",
                  "option": "article.lesson-canvas form label"}

MEASURE = """(roles) => {
  const canvas = document.querySelector('.lesson-canvas');
  if (!canvas) return {error: 'no canvas', text: document.body.innerText.slice(0, 300)};
  const cr = canvas.getBoundingClientRect();
  const cs0 = getComputedStyle(canvas);
  const out = {contentWidth: cr.width - parseFloat(cs0.paddingLeft) - parseFloat(cs0.paddingRight) - parseFloat(cs0.borderLeftWidth) - parseFloat(cs0.borderRightWidth), slideWidth: Math.round(cr.width), slideHeight: Math.round(cr.height), roles: {}, clipped: [], beyond: 0};
  for (const [role, sel] of Object.entries(roles)) {
    let els = [];
    try { els = [...canvas.querySelectorAll(sel)]; } catch (e) {}
    const sizes = [...new Set(els.map(e => getComputedStyle(e).fontSize))];
    out.roles[role] = {count: els.length, sizes, visible: els.filter(e => e.getClientRects().length).length};
  }
  for (const el of canvas.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (!el.getClientRects().length || cs.visibility === 'hidden') continue;
    const clips = /(hidden|clip)/.test(cs.overflowY) || /(hidden|clip)/.test(cs.overflowX);
    if (clips && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) && el.textContent.trim().length > 20)
      out.clipped.push((el.className && el.className.toString() || el.tagName).slice(0, 60) + ` ${el.scrollHeight}>${el.clientHeight}`);
    const r = el.getBoundingClientRect();
    if (el.children.length === 0 && el.textContent.trim() && r.height > 0 && (r.bottom > cr.bottom + 2 || r.right > cr.right + 2)) {
      let a = el.parentElement, scroller = false;
      while (a && a !== canvas.parentElement) { const c = getComputedStyle(a); if (/(auto|scroll)/.test(c.overflowY + c.overflowX) && (a.scrollHeight > a.clientHeight || a.scrollWidth > a.clientWidth)) { scroller = true; break; } a = a.parentElement; }
      if (!scroller) out.beyond++;
    }
  }
  out.canvasScroll = canvas.scrollHeight > canvas.clientHeight + 2 ? `${canvas.scrollHeight}>${canvas.clientHeight}` : null;
  return out;
}"""


def run():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for course, fx in FIX.items():
            for vp, (w, h) in VIEWPORTS.items():
                for surface in ("studio", "presentation", "presentation-key", "courses"):
                    role = "student" if surface == "courses" else "admin"
                    ctx = browser.new_context(viewport={"width": w, "height": h}, service_workers="block")
                    lesson, shell = fx["lesson"], fx["shellId"]

                    def make_api(role, lesson, fx):
                      def api(route, *_):
                          url = route.request.url.removeprefix(origin)
                          if url.startswith("/api/auth/me") or url.startswith("/api/auth/student"):
                              return route.fulfill(json={"ok": True, "user": {"role": role, "user_id": "u-" + role, "email": "qa@test",
                                                   "student_id": "TEST001", "display_name": "QA", "permissions": ["studio:edit", "studio:publish:all"]},
                                                   "memberships": [{"course_id": lesson["courseProfileId"], "status": "active"}]})
                          if url.startswith("/api/authoring/lessons"):
                              if "id=" in url:
                                  return route.fulfill(json={"ok": True, "draft": lesson, "revision": 1, "savedAt": "now"})
                              return route.fulfill(json={"ok": True, "drafts": []})
                          if url.startswith("/api/authoring/publish-course"):
                              return route.fulfill(json={"ok": True, "publication": {"shell_id": fx["shellId"], "title": lesson["title"]},
                                                   "lesson": fx["projected"] if role == "student" else lesson})
                          return route.fulfill(json={"ok": True, "files": [], "assignments": [], "configured": False})

                      return api
                    api = make_api(role, lesson, fx)
                    ctx.route(origin + "/api/**", api)
                    page = ctx.new_page()
                    page.on("dialog", lambda d: d.accept())
                    url = (f"/studio/?publishedCourse={shell}" if surface == "courses" else f"/studio/?serverDraft={lesson['id']}")
                    page.goto(origin + url, wait_until="domcontentloaded")
                    try:
                        page.wait_for_selector(".lesson-canvas", timeout=20000)
                    except Exception as e:
                        shot = OUT / f"{LABEL}_{course}_{surface}_{vp}_ERROR.png"; page.screenshot(path=str(shot))
                        results.append({"course": course, "viewport": vp, "surface": surface, "error": "no canvas", "text": page.locator("body").inner_text()[:200]})
                        ctx.close(); continue
                    if surface.startswith("presentation"):
                        page.locator('[data-preview-role="presentation"]').first.click()
                        page.wait_for_timeout(600)
                        show = page.locator("button:visible", has_text="Show answer")
                        if surface == "presentation-key" and show.count():
                            show.first.click(); page.wait_for_timeout(300)
                            for _ in range(3):
                                b = page.locator("[data-local-reveal]:visible")
                                if not b.count(): break
                                try: b.first.click(timeout=1500); page.wait_for_timeout(150)
                                except Exception: break
                    page.wait_for_timeout(400)
                    roles = dict(ROLES)
                    m = page.evaluate(MEASURE, roles)
                    shot = OUT / f"{LABEL}_{course}_{surface}_{vp}.png"
                    page.screenshot(path=str(shot), full_page=False)
                    m.update(course=course, viewport=vp, surface=surface, screenshot=shot.name)
                    results.append(m)
                    ctx.close()
        browser.close()
    server.shutdown()
    failures = []
    expect_roles = {"presentation": ["instruction", "question", "passage", "option"], "presentation-key": ["key", "evidence"],
                    "courses": ["instruction", "question", "passage", "option"], "studio": []}
    for r in results:
        tag = f"{r['course']} {r['surface']} {r['viewport']}"
        if "error" in r:
            failures.append(tag + " no canvas"); continue
        if r["clipped"] or r["beyond"]:
            failures.append(f"{tag} clipped={r['clipped']} beyond={r['beyond']}")
        for role in expect_roles[r["surface"]]:
            info = r["roles"][role]
            want = max(FLOOR, SCALE[role] * r["contentWidth"] / REF)
            if not info["visible"]:
                failures.append(f"{tag} {role} not visible"); continue
            got = [float(s[:-2]) for s in info["sizes"]]
            if any(abs(g - want) > 0.6 for g in got):
                failures.append(f"{tag} {role} {got} != {want:.1f}")
        print(f"{tag}: W={r.get('slideWidth')} " + " ".join(f"{k}={'/'.join(v['sizes'])}" for k, v in r.get("roles", {}).items() if v["visible"]))
    assert not failures, "\n".join(failures)
    print("PASS: one type scale on Presentation and Courses for B2, PET B1, LIFE at 1920x1080 and 1366x768; choices visible; keys and Evidence/Why shown; no clipped text")


run()
