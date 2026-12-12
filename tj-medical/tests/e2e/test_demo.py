"""End-to-end test of the interactive demo (web/dist/TJ-MEDICAL-Demo.html) in Chromium.

Runs every role through its main flows and fails on any JavaScript error.
Usage: python3 tests/e2e/test_demo.py [path-to-html] [screenshot-dir]
"""
import json
import re
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
HTML = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "web" / "dist" / "TJ-MEDICAL-Demo.html"
SHOTS = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "tests" / "e2e" / "screens"
SHOTS.mkdir(parents=True, exist_ok=True)
URL = HTML.resolve().as_uri()
PW = "Demo-2026-pass"
KEYS = set(json.loads((ROOT / "web/src/i18n/en.json").read_text()).keys())
errors: list[str] = []
step_no = 0


def step(name):
    global step_no
    step_no += 1
    print(f"[{step_no:02d}] {name}")


def go(page, path):
    page.evaluate(f"location.hash = '{path}'")
    page.wait_for_timeout(150)


def shot(page, name):
    page.screenshot(path=str(SHOTS / f"{name}.png"), full_page=False)


def no_raw_keys(page, where):
    text = page.inner_text("body")
    raw = sorted({w for w in re.findall(r"\b[a-z_]+(?:\.[a-z0-9_]+)+\b", text) if w in KEYS})
    assert not raw, f"untranslated keys on {where}: {raw}"


def login(page, username, portal="citizen", personal=False, password=PW):
    go(page, "/login")
    if portal == "staff":
        page.get_by_role("tab", name="Medical staff / admin").click()
    page.locator("#u").fill(username)
    page.locator("#pw").fill(password)
    if personal:
        page.get_by_label("This is my personal device").check()
    page.get_by_role("button", name="Continue").click()
    code = page.get_by_test_id("dev-code").inner_text(timeout=5000)
    page.locator("#otp").fill(code)
    page.get_by_role("button", name="Confirm").click()
    page.wait_for_function("location.hash !== '#/login'", timeout=5000)
    page.wait_for_timeout(300)


def logout(page):
    page.evaluate("localStorage.removeItem('tjm.demo.session')")
    page.reload()
    page.wait_for_timeout(300)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1366, "height": 860}, accept_downloads=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("console", lambda m: errors.append(f"console: {m.text}") if m.type == "error" else None)
        try:
            run(page)
        except Exception:
            shot(page, "FAILED")
            print("URL at failure:", page.url)
            raise
        browser.close()
    real = [e for e in errors if "Failed to fetch (simulated offline)" not in e and "net::ERR" not in e]
    if real:
        print("\n".join(real))
        raise SystemExit(f"{len(real)} browser errors")
    print(f"\nALL {step_no} STEPS PASSED, no browser errors")


def run(page):
    if True:

        step("home page renders in Tajik by default")
        page.goto(URL)
        expect(page.locator("h1")).to_contain_text("Корти тиббии шумо")
        no_raw_keys(page, "home tj")
        shot(page, "01-home-tj")

        step("public pages in all three languages")
        for lang, label in (("tj", "TJ"), ("ru", "RU"), ("en", "EN")):
            page.get_by_role("button", name=label, exact=True).first.click()
            for path in ["/", "/about", "/services", "/citizens", "/doctors", "/security", "/faq", "/contact", "/privacy", "/terms", "/login", "/register", "/reset"]:
                go(page, path)
                page.wait_for_selector("main#main", timeout=3000)
                no_raw_keys(page, f"{path} {lang}")
        expect(page.locator("html")).to_have_attribute("lang", "en")
        go(page, "/")
        shot(page, "02-home-en")

        step("wrong password is rejected")
        go(page, "/login")
        page.locator("#u").fill("+992900000001")
        page.locator("#pw").fill("wrong-password-1")
        page.get_by_role("button", name="Continue").click()
        expect(page.get_by_role("alert")).to_contain_text("Wrong username or password")

        step("citizen signs in with SMS code (personal device -> offline copy)")
        login(page, "+992900000001", personal=True)
        expect(page.locator(".topbar h1")).to_have_text("Home")
        expect(page.locator(".content")).to_contain_text("Firuza".replace("Firuza", "Фирӯза"))
        expect(page.locator(".card.critical")).to_contain_text("Пенитсиллин")
        card_no = page.locator(".medcard .num").inner_text().replace(" ", "")
        assert re.fullmatch(r"TJM\d{12}", card_no), card_no
        no_raw_keys(page, "patient home")
        shot(page, "03-patient-home")

        step("medical card: sections, lab flags, history tabs")
        go(page, "/patient/card")
        page.get_by_role("tab", name=re.compile(r"^Lab results")).click()
        expect(page.locator("table.lab td.H").first).to_contain_text("↑")
        page.get_by_role("tab", name=re.compile(r"^Conditions")).click()
        expect(page.locator(".content")).to_contain_text("E11.9")
        shot(page, "04-card-labs")
        with page.expect_download() as dl:
            page.get_by_role("button", name="HL7 FHIR").click()
        bundle = json.loads(Path(dl.value.path()).read_text())
        assert bundle["resourceType"] == "Bundle" and len(bundle["entry"]) > 20
        go(page, "/patient/history")
        page.get_by_role("tab", name="Surgeries").click()
        expect(page.locator(".content")).to_contain_text("Аппендэктомия")
        for s in ["diagnostic", "lab_result", "medication", "allergy", "document", "vaccination"]:
            go(page, f"/patient/s/{s}")
            expect(page.locator(".rec").first).to_be_visible()
        no_raw_keys(page, "section pages")

        step("emergency card + QR (decoded independently)")
        go(page, "/patient/emergency")
        expect(page.locator(".card.critical").first).to_contain_text("A(II) Rh+")
        page.get_by_role("button", name="Show QR").click()
        page.get_by_role("button", name="Create QR code").click()
        qr = page.locator("svg[data-qr]")
        expect(qr).to_be_visible()
        qr.screenshot(path=str(SHOTS / "qr-emergency.png"))
        emergency_url = qr.get_attribute("data-qr")
        page.keyboard.press("Escape")

        step("doctor-access QR")
        go(page, "/patient/doctors")
        page.get_by_role("button", name="QR for doctor").click()
        page.get_by_role("button", name="Create QR code").click()
        doctor_token = page.locator(".modal .mono").inner_text()
        page.locator("svg[data-qr]").screenshot(path=str(SHOTS / "qr-doctor.png"))
        page.keyboard.press("Escape")
        expect(page.locator(".content")).to_contain_text("Назаров")  # consent grant from demo data
        shot(page, "05-my-doctors")

        step("reminders online, then offline (queued) and synced")
        go(page, "/patient/reminders")
        page.locator("#rt").fill("Vitamin D 1000 IU")
        page.get_by_role("button", name="Add").click()
        expect(page.locator(".content")).to_contain_text("Vitamin D 1000 IU")
        go(page, "/patient/settings")
        page.get_by_label("Simulate no internet (to test offline mode)").check()
        expect(page.locator(".banner-offline")).to_be_visible()
        go(page, "/patient/card")
        expect(page.locator(".alert.warn").first).to_contain_text("Offline copy")
        expect(page.locator(".content")).to_contain_text("Пенитсиллин")
        go(page, "/patient/reminders")
        page.locator("#rt").fill("Offline reminder")
        page.get_by_role("button", name="Add").click()
        expect(page.locator(".content")).to_contain_text("pending")
        go(page, "/patient/settings")
        expect(page.locator(".content")).to_contain_text("Queued: 1")
        shot(page, "06-offline")
        page.get_by_label("Simulate no internet (to test offline mode)").uncheck()
        page.wait_for_timeout(500)
        page.get_by_role("button", name="Sync now").click()
        expect(page.locator(".content")).to_contain_text("Queued: 0")
        go(page, "/patient/reminders")
        expect(page.locator(".content")).to_contain_text("Offline reminder")
        expect(page.locator(".content")).not_to_contain_text("pending")

        step("encrypted offline copy is not plaintext")
        raw = page.evaluate("""async () => {
            const db = await new Promise(r => { const q = indexedDB.open('tjm-offline', 1); q.onsuccess = () => r(q.result); });
            const keys = await new Promise(r => { const q = db.transaction('kv').objectStore('kv').getAllKeys(); q.onsuccess = () => r(q.result); });
            const snap = keys.find(k => String(k).endsWith(':card'));
            const row = await new Promise(r => { const q = db.transaction('kv').objectStore('kv').get(snap); q.onsuccess = () => r(q.result); });
            return { n: keys.length, text: new TextDecoder().decode(row.data) };
        }""")
        assert raw["n"] >= 2 and "Пенитсиллин" not in raw["text"] and "TJM" not in raw["text"], "snapshot must be encrypted"

        step("appointment request")
        go(page, "/patient/appointments")
        page.get_by_role("button", name="Book appointment").click()
        page.locator(".modal .chip").first.click()
        page.locator("#ad").fill("2027-01-20")
        page.locator("#at").fill("09:30")
        page.locator("#ar").fill("Annual check-up")
        page.get_by_role("button", name="Send request").click()
        expect(page.locator(".content")).to_contain_text("Annual check-up")

        step("mobile layout")
        page.set_viewport_size({"width": 390, "height": 844})
        go(page, "/patient")
        expect(page.locator(".tabbar")).to_be_visible()
        shot(page, "07-mobile-home")
        go(page, "/patient/emergency")
        shot(page, "08-mobile-emergency")
        for path in ["/patient", "/patient/card", "/patient/doctors", "/patient/reminders", "/patient/appointments", "/patient/settings", "/patient/history"]:
            go(page, path)
            page.wait_for_timeout(250)
            w = page.evaluate("document.documentElement.scrollWidth")
            assert w <= 392, f"horizontal overflow on {path}: {w}px"
        go(page, "/patient/emergency")
        page.get_by_role("button", name="More").click()
        expect(page.locator(".sheet")).to_be_visible()
        page.keyboard.press("Escape")
        page.set_viewport_size({"width": 1366, "height": 860})
        logout(page)

        step("doctor without access is refused; emergency access is limited")
        login(page, "dr.saidov", "staff")
        expect(page.locator(".topbar h1")).to_have_text("Patients")
        page.locator("#sq").fill(card_no)
        page.get_by_role("button", name="Search").click()
        page.get_by_role("button", name="Open").first.click()
        expect(page.locator(".content")).to_contain_text("You have no access to this card")
        page.get_by_role("tab", name="Emergency access").click()
        page.locator("#ej").fill("Patient unconscious after road accident, brought by ambulance")
        page.get_by_role("button", name="Open emergency access").click()
        expect(page.locator(".content")).to_contain_text("Emergency access: life-critical data only")
        tabs = page.get_by_role("tab").all_inner_texts()
        assert not any(t.startswith("Lab results") for t in tabs), tabs
        shot(page, "09-doctor-emergency")

        step("doctor redeems patient's QR -> full access, adds and corrects a signed record")
        go(page, "/doctor/scan")
        page.get_by_label("QR code or link").fill(doctor_token)
        page.get_by_role("button", name="Open").click()
        page.wait_for_function("location.hash.startsWith('#/doctor/patient/')")
        page.get_by_role("tab", name=re.compile(r"^Lab results")).click()
        page.get_by_role("button", name="Record visit").click()
        page.locator("#f-reason").fill("Follow-up after accident")
        page.locator("#icd").fill("R07")
        page.get_by_role("button", name=re.compile(r"R07\.4")).click()
        page.get_by_role("button", name="Save and sign").click()
        page.get_by_role("tab", name=re.compile(r"^Doctor visits")).click()
        expect(page.locator(".rec").first).to_contain_text("Follow-up after accident")
        page.get_by_role("button", name="Add: Medications").click() if False else None
        page.locator(".rec").first.get_by_role("button", name="Correct").click()
        page.locator("#f-reason").fill("Follow-up after road accident")
        page.locator("#cr").fill("More precise reason")
        page.get_by_role("button", name="Save new version").click()
        expect(page.locator(".rec").first).to_contain_text("version 2")
        page.locator(".rec").first.get_by_role("button", name="Change history").click()
        expect(page.locator(".modal")).to_contain_text("More precise reason")
        shot(page, "10-record-history")
        page.keyboard.press("Escape")
        logout(page)

        step("patient sees who opened the card")
        login(page, "+992900000001")
        go(page, "/patient/doctors")
        expect(page.locator(".content")).to_contain_text("used emergency access")
        expect(page.locator(".content")).to_contain_text("got access via QR")
        page.locator("li", has_text="Саидов").get_by_role("button", name="Revoke").first.click()
        page.wait_for_timeout(400)
        go(page, "/patient/notifications")
        expect(page.locator(".content")).to_contain_text("Emergency access to your card")
        logout(page)

        step("new citizen registers (consent + SMS)")
        go(page, "/register")
        page.locator("#ln").fill("Тестов")
        page.locator("#fn").fill("Тест")
        page.locator("#bd").fill("1995-05-05")
        page.locator("#ph").fill("+992 93 111 22 33")
        page.locator("#p1").fill("Strong-pass-2026")
        page.locator("#p2").fill("Strong-pass-2026")
        page.locator("#in").select_option(label="Bokhtar City Polyclinic (demo)")
        page.get_by_label(re.compile("I give informed consent")).check()
        page.get_by_role("button", name="Register and get code").click()
        page.locator("#otp").fill(page.get_by_test_id("dev-code").inner_text())
        page.get_by_role("button", name="Confirm").click()
        expect(page.locator(".alert.ok")).to_contain_text("Your account is created")
        login(page, "+992931112233", password="Strong-pass-2026")
        expect(page.locator(".content")).to_contain_text("Identity confirmation required")
        expect(page.get_by_test_id("demo-verify")).to_contain_text("registrar.bokhtar")
        shot(page, "10a-identity-pending")

        step("demo: the registrar of the chosen institution verifies identity, then back to the citizen")
        page.get_by_role("button", name="Verify as the registrar").click()
        expect(page.locator("#u")).to_have_value("registrar.bokhtar")
        expect(page.get_by_role("tab", name="Medical staff / admin")).to_have_attribute("aria-selected", "true")
        page.get_by_role("button", name="Continue").click()
        page.locator("#otp").fill(page.get_by_test_id("dev-code").inner_text(timeout=5000))
        page.get_by_role("button", name="Confirm").click()
        page.wait_for_function("location.hash !== '#/login'", timeout=5000)
        go(page, "/institution/identity")
        page.locator("li", has_text="Тестов").get_by_role("button", name="Verify").click()
        page.locator("#dn").fill("A0001234")
        page.get_by_role("button", name="Confirm identity").click()
        expect(page.locator(".modal")).to_contain_text("TJM")
        page.get_by_role("button", name="Sign in as the citizen").click()
        expect(page.locator("#u")).to_have_value("+992931112233")
        page.locator("#pw").fill("Strong-pass-2026")
        page.get_by_role("button", name="Continue").click()
        page.locator("#otp").fill(page.get_by_test_id("dev-code").inner_text(timeout=5000))
        page.get_by_role("button", name="Confirm").click()
        page.wait_for_function("location.hash !== '#/login'", timeout=5000)
        page.wait_for_timeout(300)
        go(page, "/patient/card")
        expect(page.locator(".medcard")).to_be_visible()
        logout(page)

        step("institution registrar: reviews, doctors, overview")
        login(page, "registrar.mc5", "staff")
        go(page, "/institution/reviews")
        page.get_by_role("button", name="justified", exact=True).first.click() if page.get_by_role("button", name="justified", exact=True).count() else None
        go(page, "/institution/doctors")
        expect(page.locator("table")).to_contain_text("Каримова")
        go(page, "/institution")
        shot(page, "11-institution")
        logout(page)

        step("national administration: aggregates only")
        login(page, "national.admin", "staff")
        expect(page.locator(".content")).to_contain_text("Registered citizens")
        shot(page, "12-national")
        go(page, "/national/institutions")
        page.get_by_role("button", name="Add institution").click()
        page.locator("#ni-name_tj").fill("Маркази нав")
        page.locator("#ni-license_number").fill("DEMO-NEW-0001")
        page.get_by_role("button", name="Save").click()
        expect(page.locator("table")).to_contain_text("Маркази нав")
        go(page, "/national/security")
        expect(page.locator(".content")).to_contain_text("Emergency access")
        go(page, "/national/system")
        expect(page.locator(".content")).to_contain_text("Database")
        go(page, "/patient")
        page.wait_for_timeout(400)
        assert page.evaluate("location.hash") == "#/national", "role guard must redirect"
        logout(page)

        step("super admin: audit chain verifies, tampering is detected")
        login(page, "superadmin", "staff")
        go(page, "/super/audit")
        page.get_by_role("button", name="Verify log integrity").click()
        expect(page.locator(".alert.ok")).to_contain_text("Log intact")
        page.get_by_role("button", name="Demo: tamper with one entry").click()
        page.get_by_role("button", name="Verify log integrity").click()
        expect(page.locator(".alert.danger")).to_contain_text("Log broken")
        shot(page, "13-audit")
        go(page, "/super/users")
        expect(page.locator("table")).to_contain_text("registrar.mc5")
        logout(page)

        step("QR landing without sign-in shows no medical data")
        token = emergency_url.rsplit("/", 1)[-1]
        go(page, f"/qr/{token}")
        expect(page.locator(".content, main")).to_contain_text("Sign in as medical staff")
        assert "Пенитсиллин" not in page.inner_text("body")

        step("Tajik and Russian app screens have no untranslated keys")
        for lang in ("TJ", "RU"):
            page.get_by_role("button", name=lang, exact=True).first.click()
            login_label = {"TJ": "Ворид шудан", "RU": "Войти"}[lang]
            go(page, "/login")
            page.locator("#u").fill("+992900000001"); page.locator("#pw").fill(PW)
            page.locator("form button[type=submit]").click()
            page.locator("#otp").fill(page.get_by_test_id("dev-code").inner_text())
            page.locator("form button[type=submit]").click()
            page.wait_for_function("location.hash === '#/patient'")
            for path in ["/patient", "/patient/card", "/patient/emergency", "/patient/doctors", "/patient/reminders", "/patient/appointments", "/patient/settings", "/patient/notifications"]:
                go(page, path)
                page.wait_for_timeout(200)
                no_raw_keys(page, f"{path} {lang}")
            shot(page, f"14-settings-{lang.lower()}")
            go(page, "/patient")
            shot(page, f"15-home-{lang.lower()}")
            logout(page)
            assert login_label


if __name__ == "__main__":
    main()
