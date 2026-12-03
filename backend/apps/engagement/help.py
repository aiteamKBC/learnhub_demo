"""The knowledge base (M35, Q6): help articles written by support staff, public once published.

Writes only (reads: selectors.published_articles). The body is rich text cleaned
with core.html.clean; the title and summary are plain text. The slug is the public address and
never changes once the article has been published, so links people saved keep working."""

import secrets

from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.text import slugify

from core import html
from core.errors import ServiceError

from .models import HelpArticle

A = HelpArticle


def _fields(title: str, category: str, summary: str, body: str) -> dict:
    title = html.plain(title, 200).strip()
    if not title:
        raise ServiceError("missing_title", "Give the article a title.")
    if category not in A.Category.values:
        raise ServiceError("bad_category", "Choose a category.")
    body = html.clean(body, 40_000).strip()
    if not html.plain(body, 40_000).strip():
        raise ServiceError("missing_body", "Write the article.")
    return {"title": title, "category": category, "summary": html.plain(summary, 300).strip(), "body": body}


def _slug(title: str, exclude=None) -> str:
    base = slugify(title)[:100] or "article"
    qs = A.objects.exclude(pk=exclude) if exclude else A.objects.all()
    return base if not qs.filter(slug=base).exists() else f"{base}-{secrets.token_hex(3)}"


def create_article(*, by, title: str, category: str, summary: str = "", body: str) -> HelpArticle:
    f = _fields(title, category, summary, body)
    try:
        with transaction.atomic():
            return A.objects.create(**f, slug=_slug(f["title"]), created_by=by, updated_by=by)
    except IntegrityError:  # someone saved the same title at the same moment
        return A.objects.create(**f, slug=f"{_slug(f['title'])[:93]}-{secrets.token_hex(3)}",
                                created_by=by, updated_by=by)  # fmt: skip


def update_article(
    *, article: HelpArticle, by, title: str, category: str, summary: str = "", body: str
) -> HelpArticle:
    f = _fields(title, category, summary, body)
    for k, v in f.items():
        setattr(article, k, v)
    if article.published_at is None:  # never published: the address follows the title
        article.slug = _slug(f["title"], exclude=article.pk)
    article.updated_by = by
    article.save()
    return article


def set_status(*, article: HelpArticle, by, status: str) -> HelpArticle:
    if status not in A.Status.values:
        raise ServiceError("bad_status", "Choose draft, published or archived.")
    article.status = status
    if status == A.Status.PUBLISHED and article.published_at is None:
        article.published_at = timezone.now()
    article.updated_by = by
    article.save(update_fields=["status", "published_at", "updated_by", "updated_at"])
    return article
