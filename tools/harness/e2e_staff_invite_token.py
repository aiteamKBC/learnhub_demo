"""HARNESS ONLY: the accept link token of the newest pending staff invitation for an email
(e2e database only). Stands in for opening the invitation email.

    python tools/harness/e2e_staff_invite_token.py someone@learnhub.example.com
"""

import os
import sys

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
import django

django.setup()
from apps.identity import staff_invites
from apps.identity.models import StaffInvite
from core.tenancy import tenant_context

with tenant_context(staff=True):
    invite = (
        StaffInvite.objects.filter(email=sys.argv[1].strip().lower(), accepted_at__isnull=True, revoked_at__isnull=True)
        .order_by("-sent_at")
        .first()
    )
if invite is None:
    sys.exit("no pending invitation for that email")
print(staff_invites.make_token(invite))
