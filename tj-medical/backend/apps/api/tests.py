"""Integration tests for the API. Run: ``python -m pytest`` (or ``python manage.py test apps.api``
with DJANGO_SETTINGS_MODULE=tjmedical.settings_test)."""
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.audit import services as audit
from apps.health.models import AppendOnlyError, MedicalRecord, Patient

PW = "Demo-2026-pass"


def login(client: APIClient, username: str, portal: str = "staff", password: str = PW) -> dict:
    r = client.post("/api/v1/auth/login", {"username": username, "password": password, "portal": portal,
                                           "device_name": "test", "platform": "test"}, format="json")
    assert r.status_code == 200, r.content
    r2 = client.post("/api/v1/auth/login/verify", {"challenge_id": r.data["challenge_id"], "code": r.data["dev_code"]},
                     format="json")
    assert r2.status_code == 200, r2.content
    client.credentials(HTTP_AUTHORIZATION="Bearer " + r2.data["access"])
    return r2.data


@override_settings(DEV_EXPOSE_OTP=True)
class FlowTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        # The Django test runner always runs with DEBUG off, so the guard needs --force here.
        call_command("seed_demo", force=True, verbosity=0)

    def setUp(self):
        self.c = APIClient()

    # ---------------------------------------------------------- authentication
    def test_wrong_password_and_lockout(self):
        for _ in range(5):
            r = self.c.post("/api/v1/auth/login", {"username": "dr.karimova", "password": "wrong-password!",
                                                    "portal": "staff"}, format="json")
            self.assertEqual(r.status_code, 401)
        r = self.c.post("/api/v1/auth/login", {"username": "dr.karimova", "password": PW, "portal": "staff"}, format="json")
        self.assertEqual(r.status_code, 423)

    def test_citizen_and_staff_portals_are_separate(self):
        r = self.c.post("/api/v1/auth/login", {"username": "dr.karimova", "password": PW, "portal": "citizen"}, format="json")
        self.assertEqual(r.status_code, 401)
        r = self.c.post("/api/v1/auth/login", {"username": "+992900000001", "password": PW, "portal": "staff"}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_wrong_otp_rejected_and_refresh_rotation(self):
        r = self.c.post("/api/v1/auth/login", {"username": "+992900000001", "password": PW, "portal": "citizen"},
                        format="json")
        bad = "000000" if r.data["dev_code"] != "000000" else "111111"
        r2 = self.c.post("/api/v1/auth/login/verify", {"challenge_id": r.data["challenge_id"], "code": bad}, format="json")
        self.assertEqual(r2.status_code, 401)
        r3 = self.c.post("/api/v1/auth/login/verify", {"challenge_id": r.data["challenge_id"], "code": r.data["dev_code"]},
                         format="json")
        self.assertEqual(r3.status_code, 200)
        old = r3.data["refresh"]
        r4 = self.c.post("/api/v1/auth/refresh", {"refresh": old}, format="json")
        self.assertEqual(r4.status_code, 200)
        # reusing the rotated token signs the device out
        r5 = self.c.post("/api/v1/auth/refresh", {"refresh": old}, format="json")
        self.assertEqual(r5.status_code, 401)
        r6 = self.c.post("/api/v1/auth/refresh", {"refresh": r4.data["refresh"]}, format="json")
        self.assertEqual(r6.status_code, 401)

    def test_device_revoke_cuts_access(self):
        data = login(self.c, "+992900000001", "citizen")
        self.assertEqual(self.c.get("/api/v1/me/card").status_code, 200)
        self.c.post(f"/api/v1/auth/devices/{data['device_id']}/revoke")
        self.assertEqual(self.c.get("/api/v1/me/card").status_code, 401)

    # ---------------------------------------------------------- registration + identity
    def test_registration_requires_consent_and_identity_check(self):
        body = {"phone": "+992 90 555 44 33", "password": "Strong-pass-2026", "first_name": "Тест", "last_name": "Тестов",
                "birth_date": "1990-01-01", "sex": "male"}
        self.assertEqual(self.c.post("/api/v1/auth/register/start", body, format="json").status_code, 400)
        r = self.c.post("/api/v1/auth/register/start", {**body, "consent_accepted": True,
                                                         "institution_id": 1}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        r = self.c.post("/api/v1/auth/register/verify", {"challenge_id": r.data["challenge_id"], "code": r.data["dev_code"]},
                        format="json")
        self.assertEqual(r.status_code, 200)
        cit = APIClient()
        login(cit, "+992905554433", "citizen", "Strong-pass-2026")
        r = cit.get("/api/v1/me/card")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["error"], "identity_not_verified")
        reg = APIClient()
        login(reg, "registrar.mc5")
        uid = User.objects.get(username="+992905554433").pk
        self.assertIn(uid, [q["user_id"] for q in reg.get("/api/v1/institution/identity-queue").data])
        r = reg.post(f"/api/v1/institution/identity/{uid}/verify", {"document_type": "passport", "document_number": "A1234567",
                                                                   "national_id": "1234567890"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        r = cit.get("/api/v1/me/card")
        self.assertEqual(r.status_code, 200)
        p = Patient.objects.get(user__username="+992905554433")
        self.assertNotIn("1234567890", p.national_id_enc)

    # ---------------------------------------------------------- doctor access rules
    def test_doctor_needs_grant_then_writes_versioned_signed_records(self):
        patient = Patient.objects.get(user__username="+992900000002")  # Khujand patient
        doc = APIClient()
        login(doc, "dr.karimova")  # works in Dushanbe, no grant
        r = doc.get(f"/api/v1/doctor/patients/{patient.pk}/card")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["reason"], "no_active_grant")

        cit = APIClient()
        login(cit, "+992900000002", "citizen")
        doc_uid = User.objects.get(username="dr.karimova").pk
        r = cit.post("/api/v1/me/access", {"doctor_user_id": doc_uid, "hours": 24}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        grant_id = r.data["id"]

        r = doc.get(f"/api/v1/doctor/patients/{patient.pk}/card")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data["records"])

        r = doc.post(f"/api/v1/doctor/patients/{patient.pk}/records", {
            "section": "medication", "data": {"name": "Монтелукаст", "dose": "10 мг", "instructions": "бегоҳ",
                                              "start": "2026-12-11", "times": ["21:00"]}}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        gid = r.data["id"]
        self.assertEqual(r.data["signature"]["alg"], "Ed25519")

        r = doc.post(f"/api/v1/doctor/records/{gid}/correct", {"data": {"name": "Монтелукаст", "dose": "5 мг",
                                                                        "instructions": "бегоҳ", "start": "2026-12-11"},
                                                               "reason": ""}, format="json")
        self.assertEqual(r.status_code, 409)  # reason required
        r = doc.post(f"/api/v1/doctor/records/{gid}/correct", {"data": {"name": "Монтелукаст", "dose": "5 мг",
                                                                        "instructions": "бегоҳ", "start": "2026-12-11"},
                                                               "reason": "Миқдор ислоҳ шуд", "base_version": 1}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["version"], 2)
        hist = cit.get(f"/api/v1/records/{gid}/history").data
        self.assertEqual([h["version"] for h in hist], [1, 2])
        self.assertEqual(hist[0]["data"]["dose"], "10 мг")  # original kept

        # patient revokes -> doctor loses access immediately
        cit.post(f"/api/v1/me/access/{grant_id}/revoke")
        self.assertEqual(doc.get(f"/api/v1/doctor/patients/{patient.pk}/card").status_code, 403)
        log = cit.get("/api/v1/me/access-log").data
        self.assertTrue(any(e["action"] == "card.view" for e in log))

    def test_emergency_access_is_limited(self):
        patient = Patient.objects.get(user__username="+992900000001")
        doc = APIClient()
        login(doc, "dr.saidov")
        r = doc.post(f"/api/v1/doctor/patients/{patient.pk}/emergency-access", {"justification": "short"}, format="json")
        self.assertEqual(r.status_code, 400)
        r = doc.post(f"/api/v1/doctor/patients/{patient.pk}/emergency-access",
                     {"justification": "Бемор беҳуш, бо ёрии таъҷилӣ оварда шуд"}, format="json")
        self.assertEqual(r.status_code, 201)
        card = doc.get(f"/api/v1/doctor/patients/{patient.pk}/card").data
        secs = {x["section"] for x in card["records"]}
        self.assertIn("allergy", secs)
        self.assertNotIn("lab_result", secs)
        self.assertNotIn("document", secs)

    def test_qr_token_grants_once(self):
        cit = APIClient()
        login(cit, "+992900000001", "citizen")
        tok = cit.post("/api/v1/me/share-tokens", {"purpose": "doctor_access", "hours": 2}, format="json").data
        info = APIClient().get(f"/api/v1/public/qr/{tok['token']}").data
        self.assertTrue(info["valid"])
        self.assertNotIn("public_emergency", info)  # no medical data without opt-in
        doc = APIClient()
        login(doc, "dr.saidov")
        self.assertEqual(doc.post("/api/v1/doctor/redeem", {"token": tok["url"]}, format="json").status_code, 201)
        self.assertEqual(doc.post("/api/v1/doctor/redeem", {"token": tok["token"]}, format="json").status_code, 410)

    def test_admin_roles_cannot_read_cards(self):
        patient = Patient.objects.get(user__username="+992900000001")
        for username in ("registrar.mc5", "national.admin", "superadmin"):
            c = APIClient()
            login(c, username)
            self.assertEqual(c.get(f"/api/v1/doctor/patients/{patient.pk}/card").status_code, 403)
            self.assertEqual(c.get("/api/v1/me/card").status_code, 403)
        nat = APIClient()
        login(nat, "national.admin")
        s = nat.get("/api/v1/national/stats").data
        self.assertGreaterEqual(s["citizens_verified"], 2)
        self.assertNotIn("records", s)

    # ---------------------------------------------------------- integrity
    def test_records_append_only_and_audit_chain(self):
        rec = MedicalRecord.objects.first()
        rec.data = {"tampered": True}
        with self.assertRaises(AppendOnlyError):
            rec.save()
        with self.assertRaises(AppendOnlyError):
            rec.delete()
        c = APIClient()
        login(c, "+992900000001", "citizen")
        c.get("/api/v1/me/card")
        self.assertTrue(audit.verify().ok)

    def test_exports(self):
        c = APIClient()
        login(c, "+992900000001", "citizen")
        r = c.get("/api/v1/me/card.pdf")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.content.startswith(b"%PDF"))
        r = c.get("/api/v1/me/card.fhir")
        self.assertEqual(r.data["resourceType"], "Bundle")
        self.assertEqual(c.get("/api/v1/me/emergency").data["blood_type"], "A(II) Rh+")

    # ---------------------------------------------------------- offline sync
    def test_sync_push_idempotent_and_conflicts(self):
        c = APIClient()
        login(c, "+992900000001", "citizen")
        pulled = c.get("/api/v1/sync/pull").data
        self.assertTrue(pulled["full"] and pulled["records"])
        rid = "6f1c9a2e-0000-4000-8000-000000000001"
        ops = [{"client_op_id": "op-1", "kind": "create", "entity": "reminder", "entity_id": rid,
                "payload": {"title": "Витамин D", "times": ["09:00"], "kind": "medication"}}]
        r = c.post("/api/v1/sync/push", {"ops": ops}, format="json").data["results"][0]
        self.assertEqual(r["status"], "applied")
        r = c.post("/api/v1/sync/push", {"ops": ops}, format="json").data["results"][0]
        self.assertEqual(r["status"], "duplicate")
        upd = {"client_op_id": "op-2", "kind": "update", "entity": "reminder", "entity_id": rid, "base_version": 1,
               "payload": {"times": ["10:00"]}}
        self.assertEqual(c.post("/api/v1/sync/push", {"ops": [upd]}, format="json").data["results"][0]["status"], "applied")
        stale = {**upd, "client_op_id": "op-3", "payload": {"times": ["11:00"]}}
        self.assertEqual(c.post("/api/v1/sync/push", {"ops": [stale]}, format="json").data["results"][0]["status"], "conflict")
        delta = c.get("/api/v1/sync/pull", {"cursor": pulled["cursor"]}).data
        self.assertFalse(delta["full"])
        self.assertTrue(any(x["id"] == rid for x in delta["reminders"]))
