"""Quality checks (M34, docs/milestones/M34-curriculum-quality.md): every write.

A check copies its form's items when it starts, so editing or archiving the form later never
rewrites a check. A check moves in_progress -> completed (every item judged) -> signed_off (read
only). Actions can be added until sign-off and closed at any time.
"""

import uuid

from django.db import transaction
from django.db.models import F
from django.utils import timezone

from core import html
from core.errors import ServiceError

from .models import AppliesTo, CheckTemplate, QualityAction, QualityCheck

MAX_ITEMS = 60
RESULTS = ("", "met", "not_met", "na")


# ---------------------------------------------------------------- forms
def _items(items: list[dict], old: list[dict] | None = None) -> list[dict]:
    """Cleaned items. An item keeps its key when the person edits its text (matched by the key the
    form sends back), so nothing that refers to it breaks; a new item gets a new key."""
    known = {i["key"] for i in old or []}
    used: set[str] = set()
    out = []
    for i in items[:MAX_ITEMS]:
        text = html.plain(str(i.get("text") or ""), 500).strip()
        if not text:
            continue
        key = str(i.get("key") or "")
        key = key if key in known and key not in used else str(uuid.uuid4())
        used.add(key)
        out.append({
            "key": key,
            "text": text,
            "help": html.plain(str(i.get("help") or ""), 1000).strip(),
        })  # fmt: skip
    if not out:
        raise ServiceError("no_items", "Add at least one thing to check.")
    return out


def _applies(applies_to: str) -> str:
    if applies_to not in AppliesTo.values:
        raise ServiceError("bad_target", "Choose a programme, a module or a group.")
    return applies_to


def create_template(*, by, title: str, description: str, applies_to: str, items: list[dict]) -> CheckTemplate:
    title = html.plain(title, 200).strip()
    if not title:
        raise ServiceError("missing_title", "Give the form a name.")
    return CheckTemplate.objects.create(
        title=title, description=html.plain(description, 2000).strip(), applies_to=_applies(applies_to),
        items=_items(items), created_by=by,
    )  # fmt: skip


def update_template(*, template: CheckTemplate, title: str, description: str, applies_to: str,
                    items: list[dict]) -> CheckTemplate:  # fmt: skip
    title = html.plain(title, 200).strip()
    if not title:
        raise ServiceError("missing_title", "Give the form a name.")
    template.title = title
    template.description = html.plain(description, 2000).strip()
    template.applies_to = _applies(applies_to)
    template.items = _items(items, template.items)
    template.save(update_fields=["title", "description", "applies_to", "items", "updated_at"])
    return template


def set_template_archived(*, template: CheckTemplate, archived: bool) -> CheckTemplate:
    template.archived_at = (template.archived_at or timezone.now()) if archived else None
    template.save(update_fields=["archived_at", "updated_at"])
    return template


# ---------------------------------------------------------------- checks
def start_check(*, by, template: CheckTemplate, programme, module=None, group=None) -> QualityCheck:
    """`module` (a catalog Module of the programme) or `group` (a delivery Group of one of its
    cohorts), as the form asks."""
    if template.archived_at is not None:
        raise ServiceError("archived", "This form is archived. Restore it first.")
    target = {"module_key": None, "module_title": "", "group": None, "group_name": ""}
    if template.applies_to == AppliesTo.MODULE:
        if module is None:
            raise ServiceError("missing_module", "Choose the module to check.")
        target.update(module_key=module.module_key, module_title=module.title)
    elif template.applies_to == AppliesTo.GROUP:
        if group is None:
            raise ServiceError("missing_group", "Choose the group to check.")
        target.update(group=group, group_name=f"{group.cohort.name} · {group.name}")
    with transaction.atomic():
        check = QualityCheck.objects.create(
            template=template, title=template.title, applies_to=template.applies_to, programme=programme,
            results=[{**i, "result": "", "note": ""} for i in template.items], run_by=by, **target,
        )  # fmt: skip
        CheckTemplate.objects.filter(pk=template.pk).update(use_count=F("use_count") + 1)
    return check


NEEDS_ACTION = ("needs_action", "Something isn't met: add at least one action first.")


def _open(check: QualityCheck) -> None:
    if check.status == QualityCheck.Status.SIGNED_OFF:
        raise ServiceError("signed_off", "This check is signed off and can't change.")


def save_results(*, check: QualityCheck, results: list[dict], summary: str | None = None) -> QualityCheck:
    """Answers by item key. Saving a completed check's answers puts it back in progress (it must
    be completed again, so the outcome always matches the answers)."""
    _open(check)
    given = {str(r.get("key")): r for r in results}
    for row in check.results:
        r = given.get(row["key"])
        if r is None:
            continue
        result = str(r.get("result") or "")
        if result not in RESULTS:
            raise ServiceError("bad_result", "Each item is met, not met or not applicable.")
        row["result"] = result
        row["note"] = html.plain(str(r.get("note") or ""), 2000).strip()
    if summary is not None:
        check.summary = html.plain(summary, 4000).strip()
    check.status = QualityCheck.Status.IN_PROGRESS
    check.outcome = ""
    check.completed_at = None
    check.save(update_fields=["results", "summary", "status", "outcome", "completed_at", "updated_at"])
    return check


def complete_check(*, check: QualityCheck) -> QualityCheck:
    _open(check)
    left = sum(1 for r in check.results if not r["result"])
    if left:
        raise ServiceError("unanswered", f"{left} item{'s' if left != 1 else ''} still to judge.")
    failed = any(r["result"] == "not_met" for r in check.results)
    if failed and not check.actions.exists():
        raise ServiceError(*NEEDS_ACTION)
    check.status = QualityCheck.Status.COMPLETED
    check.outcome = QualityCheck.Outcome.NOT_MET if failed else QualityCheck.Outcome.MET
    check.completed_at = timezone.now()
    check.save(update_fields=["status", "outcome", "completed_at", "updated_at"])
    return check


def sign_off(*, check: QualityCheck, by, note: str = "") -> QualityCheck:
    if check.status != QualityCheck.Status.COMPLETED:
        raise ServiceError("not_completed", "Complete the check before signing it off.")
    if check.outcome == QualityCheck.Outcome.NOT_MET and not check.actions.exists():
        raise ServiceError(*NEEDS_ACTION)
    check.status = QualityCheck.Status.SIGNED_OFF
    check.signed_off_by = by
    check.signed_off_at = timezone.now()
    check.sign_off_note = html.plain(note, 2000).strip()
    check.save(update_fields=["status", "signed_off_by", "signed_off_at", "sign_off_note", "updated_at"])
    return check


# ---------------------------------------------------------------- actions
def add_action(*, check: QualityCheck, by, text: str, owner: str = "", due_on=None) -> QualityAction:
    _open(check)
    text = html.plain(text, 500).strip()
    if not text:
        raise ServiceError("missing_text", "Say what needs doing.")
    return QualityAction.objects.create(
        quality_check=check, text=text, owner=html.plain(owner, 120).strip(), due_on=due_on, created_by=by
    )


def update_action(*, action: QualityAction, by, done: bool | None = None, text: str | None = None,
                  owner: str | None = None, due_on=..., ) -> QualityAction:  # fmt: skip
    """Closing or reopening is allowed at any time (follow-up after sign-off); the wording only
    until the check is signed off."""
    fields = []
    if text is not None or owner is not None or due_on is not ...:
        _open(action.quality_check)
        if text is not None:
            clean = html.plain(text, 500).strip()
            if not clean:
                raise ServiceError("missing_text", "Say what needs doing.")
            action.text = clean
            fields.append("text")
        if owner is not None:
            action.owner = html.plain(owner, 120).strip()
            fields.append("owner")
        if due_on is not ...:
            action.due_on = due_on
            fields.append("due_on")
    if done is not None:
        action.done_at = (action.done_at or timezone.now()) if done else None
        action.done_by = (action.done_by or by) if done else None
        fields += ["done_at", "done_by"]
    if fields:
        action.save(update_fields=[*fields, "updated_at"])
    return action


def delete_action(*, action: QualityAction) -> None:
    """A completed check with something not met keeps at least one action (the rule it was
    completed under); save its answers to reopen it first."""
    check = action.quality_check
    _open(check)
    if (
        check.status == QualityCheck.Status.COMPLETED
        and check.outcome == QualityCheck.Outcome.NOT_MET
        and not check.actions.exclude(pk=action.pk).exists()
    ):
        raise ServiceError(
            "last_action",
            "This check has something not met, so it needs at least one action. Add another first.",
        )
    action.delete()
