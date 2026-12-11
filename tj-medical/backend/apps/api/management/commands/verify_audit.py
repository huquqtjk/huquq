from django.core.management.base import BaseCommand, CommandError

from apps.audit import services as audit


class Command(BaseCommand):
    help = "Verify the hash chain of the audit log (run daily from cron)."

    def handle(self, *args, **opts):
        report = audit.verify()
        if not report.ok:
            audit.alert("audit_chain_broken", f"Audit chain broken at seq {report.broken_at_seq}: {report.reason}",
                        "critical")
            raise CommandError(f"BROKEN at seq {report.broken_at_seq}: {report.reason}")
        self.stdout.write(self.style.SUCCESS(f"Audit chain OK ({report.checked} entries)"))
