"""HARNESS ONLY: make sure one seeded program can be bought as company seats (M24 E2E).

A recorded whole-program offer and a recorded offer for its first module, both with a price
tier. Idempotent: existing offers are reused (and given a tier if they had none). Prints the
program title and the first module's title as JSON."""

import json
import os

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
import django  # noqa: E402

django.setup()
from apps.catalog.models import Course, Module  # noqa: E402
from apps.commerce import programs  # noqa: E402
from apps.commerce.models import PriceTier, ProgramOffer  # noqa: E402
from core.tenancy import tenant_context  # noqa: E402

TITLE = "Marketing Executive (Level 4)"

with tenant_context(staff=True):
    program = Course.objects.get(title=TITLE, kind="program", owner_org__isnull=True, deleted_at__isnull=True)
    tier = PriceTier.objects.filter(is_active=True).order_by("name").first()
    module = Module.objects.filter(version_id=program.live_version_id).order_by("position").first()
    for key in (None, module.module_key):
        offer = ProgramOffer.objects.filter(program=program, mode="recorded", module_key=key).first()
        if offer is None:
            programs.save_offer(program=program, mode="recorded", module_key=key, tier_id=tier.id)
        elif offer.tier_id is None or not offer.is_active:
            programs.save_offer(program=program, offer=offer, tier_id=offer.tier_id or tier.id, is_active=True)
    print(json.dumps({"program": program.title, "module": module.title}))
