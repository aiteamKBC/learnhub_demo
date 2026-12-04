"""Support › Overview and Knowledge base (M35, docs/milestones/M35-finance-support.md).

Tickets, moderation and messages keep their endpoints (communications.py, moderation.py); this
adds the Support home's figures and the help articles. `support.manage` for everything; the
announcements figure only for `settings.manage` (announcements stay with Admin, as before)."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Field, Schema

from apps.engagement import help as articles
from apps.engagement.models import Broadcast, ContentReport, HelpArticle, Ticket
from core import cursor as keyset
from core.staff_perms import has_perm

from ..services import audit_request
from .common import clamp, router, staff
from .delivery import _after

# "not resolved", the same as the ticket list's default filter, so a count opens exactly its list
LIVE = ("open", "progress", "waiting")


# ---------------------------------------------------------------- overview
class ConsoleSupportTicketsFigOut(Schema):
    new: int  # open, nobody has answered
    in_progress: int
    waiting_on_customer: int
    urgent: int  # new or in progress, urgent
    unassigned: int  # new or in progress, no one assigned


class ConsoleSupportArticlesFigOut(Schema):
    published: int
    drafts: int


class ConsoleSupportOverviewOut(Schema):
    tickets: ConsoleSupportTicketsFigOut
    reports_open: int
    articles: ConsoleSupportArticlesFigOut
    announcements_live: int | None  # None: announcements are Admin's (settings.manage)


@router.get("/support/overview", response=ConsoleSupportOverviewOut)
def support_overview(request):
    staff(request, "support")
    t = Ticket.objects.aggregate(
        new=Count("id", filter=Q(status="open")),
        in_progress=Count("id", filter=Q(status="progress")),
        waiting_on_customer=Count("id", filter=Q(status="waiting")),
        urgent=Count("id", filter=Q(status__in=LIVE, priority="urgent")),
        unassigned=Count("id", filter=Q(status__in=LIVE, assigned_to__isnull=True)),
    )
    a = HelpArticle.objects.aggregate(
        published=Count("id", filter=Q(status=HelpArticle.Status.PUBLISHED)),
        drafts=Count("id", filter=Q(status=HelpArticle.Status.DRAFT)),
    )
    now = timezone.now()
    live = None
    if has_perm(request, "settings.manage"):
        live = (
            Broadcast.objects.filter(show_as_banner=True, sent_at__isnull=False)
            .filter(Q(banner_starts_at__isnull=True) | Q(banner_starts_at__lte=now))
            .filter(Q(banner_ends_at__isnull=True) | Q(banner_ends_at__gt=now))
            .count()
        )
    return {
        "tickets": t,
        "reports_open": ContentReport.objects.filter(status="open").count(),
        "articles": a,
        "announcements_live": live,
    }


# ---------------------------------------------------------------- knowledge base
class ConsoleHelpArticleRowOut(Schema):
    id: UUID
    title: str
    slug: str
    category: str
    summary: str
    status: str
    published_at: datetime | None
    updated_at: datetime
    updated_by: str


class ConsoleHelpArticlePageOut(Schema):
    items: list[ConsoleHelpArticleRowOut]
    next_cursor: str | None


class ConsoleHelpArticleOut(ConsoleHelpArticleRowOut):
    body: str


class ConsoleHelpArticleIn(Schema):
    title: str = Field(..., max_length=200)
    category: str = Field(..., max_length=16)
    summary: str = Field("", max_length=300)
    body: str = Field(..., max_length=60_000)


class ConsoleHelpStatusIn(Schema):
    status: Literal["draft", "published", "archived"]


class ConsoleHelpIdOut(Schema):
    id: UUID
    slug: str


def _row(a: HelpArticle) -> dict:
    who = a.updated_by
    return {
        "id": a.id, "title": a.title, "slug": a.slug, "category": a.category, "summary": a.summary,
        "status": a.status, "published_at": a.published_at, "updated_at": a.updated_at,
        "updated_by": (who.full_name or who.email) if who else "",
    }  # fmt: skip


@router.get("/help/articles", response=ConsoleHelpArticlePageOut)
def help_articles(
    request,
    q: str = "",
    status: Literal["", "draft", "published", "archived"] = "",
    category: str = "",
    cursor: str | None = None,
    limit: int = 25,
):
    """Every article, last changed first (archived ones only when asked for)."""
    staff(request, "support")
    limit = clamp(limit, 50)
    qs = HelpArticle.objects.select_related("updated_by")
    qs = qs.filter(status=status) if status else qs.exclude(status=HelpArticle.Status.ARCHIVED)
    if category:
        qs = qs.filter(category=category)
    for word in q.split()[:6]:
        qs = qs.filter(Q(title__icontains=word) | Q(summary__icontains=word))
    if after := _after(cursor, 2, datetime.fromisoformat):
        qs = qs.filter(Q(updated_at__lt=after[0]) | Q(updated_at=after[0], id__lt=after[1]))
    fetched = list(qs.order_by("-updated_at", "-id")[: limit + 1])
    page = fetched[:limit]
    last = page[-1] if page else None
    return {
        "items": [_row(a) for a in page],
        "next_cursor": keyset.encode(last.updated_at.isoformat(), last.id) if len(fetched) > limit else None,
    }


@router.get("/help/articles/{article_id}", response=ConsoleHelpArticleOut)
def help_article(request, article_id: UUID):
    staff(request, "support")
    a = get_object_or_404(HelpArticle.objects.select_related("updated_by"), pk=article_id)
    return {**_row(a), "body": a.body}


@router.post("/help/articles", response=ConsoleHelpIdOut)
def create_help_article(request, body: ConsoleHelpArticleIn):
    staff(request, "support")
    a = articles.create_article(by=request.user, **body.dict())
    audit_request(request, "help.article_create", "help_article", a.id, {"title": a.title})
    return {"id": a.id, "slug": a.slug}


@router.put("/help/articles/{article_id}", response=ConsoleHelpIdOut)
def update_help_article(request, article_id: UUID, body: ConsoleHelpArticleIn):
    staff(request, "support")
    a = articles.update_article(
        article=get_object_or_404(HelpArticle, pk=article_id), by=request.user, **body.dict()
    )
    audit_request(request, "help.article_update", "help_article", a.id, {"title": a.title})
    return {"id": a.id, "slug": a.slug}


@router.post("/help/articles/{article_id}/status", response=ConsoleHelpIdOut)
def help_article_status(request, article_id: UUID, body: ConsoleHelpStatusIn):
    staff(request, "support")
    a = articles.set_status(
        article=get_object_or_404(HelpArticle, pk=article_id), by=request.user, status=body.status
    )
    audit_request(request, "help.article_status", "help_article", a.id, {"status": a.status})
    return {"id": a.id, "slug": a.slug}
