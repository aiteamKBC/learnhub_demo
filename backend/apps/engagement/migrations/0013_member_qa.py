"""NEEDS-USER #4, option A (2026-11-29): Q&A and announcements of a company course work from
any workspace for an active member of that company, as they already do in the company's
context. Adds policies only; the existing ones are untouched."""

from django.db import migrations

from core import rls
from core.rls import MEMBER_ORGS, USER

S = "engagement"
MEMBER = f"(owner_org_id = ANY {MEMBER_ORGS})"
OWN_MEMBER = f"(user_id = {USER} AND {MEMBER})"


def member_policies(table: str, *, write: bool) -> tuple[str, str]:
    q = f'"{S}"."{table}"'
    rls._ident(table)
    rules = [("member_read", "SELECT", f"USING {MEMBER}")]
    if write:  # a learner's own question, answer or vote
        rules += [
            ("member_insert", "INSERT", f"WITH CHECK {OWN_MEMBER}"),
            ("member_update", "UPDATE", f"USING {OWN_MEMBER} WITH CHECK {OWN_MEMBER}"),
            ("member_delete", "DELETE", f"USING {OWN_MEMBER}"),
        ]
    fwd = "".join(f"CREATE POLICY {n} ON {q} FOR {c} {clause};\n" for n, c, clause in rules)
    rev = "".join(f"DROP POLICY IF EXISTS {n} ON {q};\n" for n, _, _ in rules)
    return fwd, rev


class Migration(migrations.Migration):
    dependencies = [("engagement", "0012_program_seat_templates"), ("org", "0003_onboarding_state")]

    operations = [
        *(
            migrations.RunSQL(*member_policies(t, write=True))
            for t in ("questions", "answers", "question_votes")
        ),
        migrations.RunSQL(*member_policies("announcements", write=False)),
    ]
