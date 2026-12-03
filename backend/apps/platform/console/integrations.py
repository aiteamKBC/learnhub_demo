"""Admin console › Integrations (M35): Teams, email, Stripe, video, file storage and Breathe HR.

Read only: each service's status from a live check (cached for a minute, healthchecks.py) and,
for Breathe HR, the companies whose connection needs attention. Never a key or a secret: only
whether it works. `settings.manage`."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from django.conf import settings
from django.db.models import Max
from django.utils import timezone
from ninja import Schema

from apps.integrations.models import HrConnection

from . import healthchecks
from .common import router, staff


class ConsoleIntegrationTileOut(Schema):
    key: str
    label: str
    status: Literal["ok", "warning", "down"]
    detail: str
    latency_ms: int | None


class ConsoleHrProblemOut(Schema):
    org_id: UUID
    org_name: str
    status: str
    last_error: str
    last_sync_at: datetime | None


class ConsoleHrSummaryOut(Schema):
    connected: int
    attention: int
    paused: int
    last_sync_at: datetime | None
    problems: list[ConsoleHrProblemOut]  # needs attention or paused, up to 20


class ConsoleIntegrationsOut(Schema):
    tiles: list[ConsoleIntegrationTileOut]
    hr: ConsoleHrSummaryOut
    teams_organiser_set: bool  # the mailbox that owns meetings (the address itself is not shown)
    mail_mode: Literal["graph", "console", "other"]
    checked_at: datetime


@router.get("/admin/integrations", response=ConsoleIntegrationsOut)
def integrations(request):
    staff(request, "settings")
    S = HrConnection.Status
    live = HrConnection.objects.exclude(status=S.DISABLED)
    problems = (
        live.filter(status__in=(S.ATTENTION, S.PAUSED)).select_related("org").order_by("-updated_at")[:20]
    )
    mode = getattr(settings, "MAIL_MODE", "console")
    return {
        "tiles": healthchecks.integration_tiles(),
        "hr": {
            "connected": live.filter(status=S.ACTIVE).count(),
            "attention": live.filter(status=S.ATTENTION).count(),
            "paused": live.filter(status=S.PAUSED).count(),
            "last_sync_at": live.aggregate(t=Max("last_sync_at"))["t"],
            "problems": [
                {
                    "org_id": c.org_id,
                    "org_name": c.org.name,
                    "status": c.status,
                    "last_error": c.last_error,
                    "last_sync_at": c.last_sync_at,
                }
                for c in problems
            ],  # fmt: skip
        },
        "teams_organiser_set": bool(settings.TEAMS_MEETING_ORGANIZER.strip()),
        "mail_mode": mode if mode in ("graph", "console") else "other",
        "checked_at": timezone.now(),
    }
