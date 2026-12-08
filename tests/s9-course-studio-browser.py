"""Browser test: Courses -> Lesson -> Author in Studio keeps the course destination.

Synthetic HTTP API (no Neon). Covers acceptance A and B in the browser:
B2 U4.1 and LIFE U4.1 open from Courses into separate drafts bound to
(course, lesson key); saving and reloading reopens the same draft; the draft
menu lists only drafts of the open course.
"""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def run(browser, origin):
    drafts = {}
    context = browser.new_context(service_workers="block")
    page = context.new_page()
    page.on("dialog", lambda d: d.accept())

    def api(route):
        request = route.request
        url = request.url.removeprefix(origin)
        if url.startswith("/api/auth/me"):
            return route.fulfill(json={"ok": True, "user": {
                "role": "teacher", "user_id": "synthetic-teacher", "email": "t@qa.test",
                "display_name": "Course QA", "permissions": ["studio:edit"]}})
        if url.startswith("/api/authoring/lessons"):
            if request.method == "POST":
                lesson = request.post_data_json["lesson"]
                row = drafts.get(lesson["id"])
                if row and (row["lesson"]["courseProfileId"] != lesson["courseProfileId"]
                            or row["lesson"].get("courseLessonKey") != lesson.get("courseLessonKey")):
                    return route.fulfill(status=409, json={"ok": False, "code": "DESTINATION_CHANGED", "error": "moved"})
                revision = (row["revision"] + 1) if row else 1
                drafts[lesson["id"]] = {"lesson": lesson, "revision": revision}
                return route.fulfill(json={"ok": True, "saved": True, "revision": revision, "savedAt": "now"})
            if "id=" in url:
                row = drafts.get(url.split("id=")[1].split("&")[0])
                if not row:
                    return route.fulfill(status=404, json={"ok": False, "error": "Draft not found"})
                return route.fulfill(json={"ok": True, "draft": row["lesson"], "revision": row["revision"], "savedAt": "now"})
            return route.fulfill(json={"ok": True, "drafts": [{
                "id": k, "courseProfileId": v["lesson"]["courseProfileId"], "title": v["lesson"]["title"],
                "lessonNumber": v["lesson"]["lessonNumber"], "courseLessonKey": v["lesson"].get("courseLessonKey"),
                "revision": v["revision"], "savedAt": "now"} for k, v in drafts.items()]})
        if url.startswith("/api/authoring/publish-course"):
            return route.fulfill(json={"ok": True, "publication": None})
        return route.fulfill(json={"ok": True, "files": [], "configured": False})

    context.route(origin + "/api/**", api)

    def open_from_courses(course, lesson):
        page.goto(origin + "/index.html", wait_until="domcontentloaded")
        page.get_by_role("button", name=course, exact=False).first.click()
        page.get_by_role("button", name="Unit 4", exact=False).first.click()
        page.get_by_role("button", name=lesson, exact=False).first.click()
        page.locator("[data-studio-author]").click()
        page.wait_for_url("**/studio/**")

    def destination():
        return page.locator("[data-studio-destination]").inner_text()

    def save_and_wait(count):
        page.locator("[data-save]").click()
        page.wait_for_function("n => true", arg=count)
        for _ in range(50):
            if len(drafts) == count and all(v["revision"] >= 1 for v in drafts.values()):
                break
            page.wait_for_timeout(100)
        assert len(drafts) == count, drafts.keys()

    # A. B2 U4.1: new draft bound to the destination, saved, reopened after reload.
    open_from_courses("Objectives B2", "U4.1")
    expect(page.locator("[data-studio-destination]")).to_contain_text("Objective First B2 · U4.1")
    save_and_wait(1)
    b2_id, b2 = next(iter(drafts.items()))
    assert b2["lesson"]["courseProfileId"] == "objective-first-b2"
    assert b2["lesson"]["courseLessonKey"] == "objective-first-b2:U4.1"
    page.reload(wait_until="domcontentloaded")
    page.wait_for_url("**serverDraft=" + b2_id + "**")
    expect(page.locator("[data-studio-destination]")).to_contain_text("Objective First B2 · U4.1")
    assert page.locator("input[readonly][title*='objective-first-b2:U4.1']").count() == 1
    print("A: B2 U4.1 draft created from Courses, saved and reopened after reload")

    # B. LIFE U4.1 is a different destination with its own draft and progression.
    open_from_courses("Life", "U4. A&B")
    expect(page.locator("[data-studio-destination]")).to_contain_text("LIFE · U4.1")
    save_and_wait(2)
    life = [v for v in drafts.values() if v["lesson"]["courseProfileId"] == "life"]
    assert len(life) == 1 and life[0]["lesson"]["courseLessonKey"] == "life:U4.1"
    assert drafts[b2_id]["lesson"]["courseProfileId"] == "objective-first-b2", "B2 draft untouched"
    options = page.locator("[data-open-draft] option").all_inner_texts()
    assert all("objective-first-b2" not in o and "Objective First B2" not in o for o in options), options
    page.goto(origin + "/studio/?lessonShell=objective-first-b2-u04-l01", wait_until="domcontentloaded")
    page.wait_for_url("**serverDraft=" + b2_id + "**")
    expect(page.locator("[data-studio-destination]")).to_contain_text("Objective First B2 · U4.1")
    print("B: LIFE U4.1 draft independent; reopening B2 U4.1 returns the B2 draft, not LIFE")
    context.close()


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            with playwright.chromium.launch() as browser:
                run(browser, f"http://127.0.0.1:{server.server_port}")
    finally:
        server.shutdown()
