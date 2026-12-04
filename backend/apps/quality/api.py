"""Quality checks have no endpoints of their own: provider staff use them through the console
(apps/platform/console/quality.py)."""

from ninja import Router

router = Router(tags=["quality"])
