"""Database-level protection (PostgreSQL): medical records and the audit log become append-only
even for someone with direct SQL access through the application role."""
from django.core.management.base import BaseCommand
from django.db import connection

SQL = r"""
CREATE OR REPLACE FUNCTION tjm_records_append_only() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'medical records are append-only';
  END IF;
  IF (to_jsonb(NEW) - 'is_current') <> (to_jsonb(OLD) - 'is_current') OR NEW.is_current = TRUE THEN
    RAISE EXCEPTION 'medical records are append-only (only is_current may be cleared)';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tjm_records_append_only ON health_medicalrecord;
CREATE TRIGGER tjm_records_append_only BEFORE UPDATE OR DELETE ON health_medicalrecord
  FOR EACH ROW EXECUTE FUNCTION tjm_records_append_only();

CREATE OR REPLACE FUNCTION tjm_audit_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit log is append-only';
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tjm_audit_append_only ON audit_auditlog;
CREATE TRIGGER tjm_audit_append_only BEFORE UPDATE OR DELETE ON audit_auditlog
  FOR EACH ROW EXECUTE FUNCTION tjm_audit_append_only();
"""


class Command(BaseCommand):
    help = "Install append-only triggers (PostgreSQL only)."

    def handle(self, *args, **opts):
        if connection.vendor != "postgresql":
            self.stdout.write(self.style.WARNING("Skipped: triggers are installed only on PostgreSQL."))
            return
        with connection.cursor() as c:
            c.execute(SQL)
        self.stdout.write(self.style.SUCCESS("Append-only triggers installed."))
