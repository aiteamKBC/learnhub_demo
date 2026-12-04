"""Quality checks (M34, docs/milestones/M34-curriculum-quality.md).

Postgres schema: quality. Provider staff only: no company rows, so no org_id; FORCE RLS with
staff-only policies (plan §3).

    CheckTemplate   the provider's own check form: a list of items to judge
    QualityCheck    one run of a form on a programme, a module of it or a group: each item's
                    result and note (a snapshot of the form, so editing the form later never
                    rewrites a check), who ran it, and the sign-off
    QualityAction   something to do because of a check: who, by when, done or not
"""

from django.conf import settings
from django.db import models
from django.db.models import Q

from core.db import table
from core.models import BaseModel

SCHEMA = "quality"
User = settings.AUTH_USER_MODEL


class AppliesTo(models.TextChoices):
    PROGRAMME = "programme", "Programme"
    MODULE = "module", "Module"
    GROUP = "group", "Group"


class CheckTemplate(BaseModel):
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, max_length=2000)  # plain text
    applies_to = models.CharField(max_length=12, choices=AppliesTo.choices)
    # [{"key": "<uuid>", "text": "...", "help": "..."}]; the key ties a check's answer to its item
    items = models.JSONField(default=list)
    use_count = models.PositiveIntegerField(default=0)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="+")
    archived_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = table(SCHEMA, "check_templates")
        indexes = [models.Index(fields=["archived_at", "title", "id"], name="ix_check_templates_live")]


class QualityCheck(BaseModel):
    class Status(models.TextChoices):
        IN_PROGRESS = "in_progress", "In progress"
        COMPLETED = "completed", "Completed"  # every item judged; waiting for sign-off
        SIGNED_OFF = "signed_off", "Signed off"  # final: read only (actions can still be closed)

    class Outcome(models.TextChoices):
        MET = "met", "All met"
        NOT_MET = "not_met", "Some not met"

    template = models.ForeignKey(
        CheckTemplate, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    title = models.CharField(max_length=200)
    applies_to = models.CharField(max_length=12, choices=AppliesTo.choices)
    programme = models.ForeignKey("catalog.Course", on_delete=models.PROTECT, related_name="+")
    # a module is named by its key (the same in every version of the programme)
    module_key = models.UUIDField(null=True, blank=True)
    module_title = models.CharField(max_length=200, blank=True)
    group = models.ForeignKey(
        "delivery.Group", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    group_name = models.CharField(max_length=200, blank=True)  # kept if the group is deleted
    # [{"key", "text", "help", "result": "" | "met" | "not_met" | "na", "note"}]
    results = models.JSONField(default=list)
    summary = models.TextField(blank=True, max_length=4000)  # plain text
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.IN_PROGRESS)
    outcome = models.CharField(max_length=8, choices=Outcome.choices, blank=True)
    run_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="+")
    completed_at = models.DateTimeField(null=True, blank=True)
    signed_off_by = models.ForeignKey(User, on_delete=models.PROTECT, null=True, blank=True, related_name="+")
    signed_off_at = models.DateTimeField(null=True, blank=True)
    sign_off_note = models.TextField(blank=True, max_length=2000)

    class Meta:
        db_table = table(SCHEMA, "checks")
        indexes = [
            models.Index(fields=["status", "id"], name="ix_checks_status"),
            models.Index(fields=["programme", "id"], name="ix_checks_programme"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(applies_to="programme")
                | Q(applies_to="module", module_key__isnull=False)
                | Q(applies_to="group", group_name__gt=""),
                name="ck_check_target",
            ),
        ]


class QualityAction(BaseModel):
    quality_check = models.ForeignKey(QualityCheck, on_delete=models.CASCADE, related_name="actions")
    text = models.CharField(max_length=500)
    owner = models.CharField(max_length=120, blank=True)  # who does it (a name; may be outside the LMS)
    due_on = models.DateField(null=True, blank=True)
    done_at = models.DateTimeField(null=True, blank=True)
    done_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="+")

    class Meta:
        db_table = table(SCHEMA, "actions")
        indexes = [
            models.Index(fields=["quality_check", "id"], name="ix_actions_check"),
            models.Index(fields=["done_at", "due_on"], name="ix_actions_open"),
        ]
