from django.conf import settings
from django.db import models
from django.utils import timezone

REGIONS = [
    ("dushanbe", "Dushanbe"), ("sughd", "Sughd"), ("khatlon", "Khatlon"),
    ("gbao", "GBAO"), ("rrs", "Districts of Republican Subordination"),
]
INSTITUTION_TYPES = [
    ("hospital", "Hospital"), ("polyclinic", "Polyclinic"), ("health_center", "Health center"),
    ("laboratory", "Laboratory"), ("diagnostic_center", "Diagnostic center"), ("maternity", "Maternity"),
    ("pharmacy", "Pharmacy"),
]


class Institution(models.Model):
    name_tj = models.CharField(max_length=250)
    name_ru = models.CharField(max_length=250, blank=True)
    name_en = models.CharField(max_length=250, blank=True)
    kind = models.CharField(max_length=30, choices=INSTITUTION_TYPES)
    region = models.CharField(max_length=20, choices=REGIONS)
    district = models.CharField(max_length=120, blank=True)
    address = models.CharField(max_length=300, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    license_number = models.CharField(max_length=60, unique=True)
    accepts_online_appointments = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["region", "name_tj"]

    def name(self, lang: str = "tj") -> str:
        return {"ru": self.name_ru, "en": self.name_en}.get(lang) or self.name_tj

    def __str__(self):
        return self.name_tj


class DoctorProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="doctor")
    institution = models.ForeignKey(Institution, on_delete=models.PROTECT, related_name="doctors")
    specialty = models.CharField(max_length=120)
    license_number = models.CharField(max_length=60, unique=True)
    license_verified = models.BooleanField(default=False)
    license_expires = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(default=timezone.now)

    def license_valid(self) -> bool:
        if not (self.is_active and self.license_verified and self.institution.is_active):
            return False
        return self.license_expires is None or self.license_expires >= timezone.localdate()

    def __str__(self):
        return f"{self.user.full_name()} ({self.specialty})"


class Icd10Code(models.Model):
    """ICD-10 reference. The prototype ships a starter subset; production loads the official
    national edition (see docs/standards.md). Ready for an ICD-11 column alongside."""
    code = models.CharField(max_length=10, unique=True)
    title_tj = models.CharField(max_length=300)
    title_ru = models.CharField(max_length=300)
    title_en = models.CharField(max_length=300)
    icd11_code = models.CharField(max_length=20, blank=True)

    class Meta:
        ordering = ["code"]

    def title(self, lang="tj"):
        return {"ru": self.title_ru, "en": self.title_en}.get(lang) or self.title_tj
