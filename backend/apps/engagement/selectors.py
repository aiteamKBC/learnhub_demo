"""Optimised READ queries (engagement): select_related/prefetch_related, no N+1."""


def published_articles(q: str = "", category: str = ""):
    """The knowledge base's public list (M35): published help articles matching every word of
    `q` in the title, summary or body, optionally one category. Ordered by title."""
    from django.db.models import Q

    from core import html

    from .models import HelpArticle

    qs = HelpArticle.objects.filter(status=HelpArticle.Status.PUBLISHED)
    if category:
        qs = qs.filter(category=category)
    for word in html.plain(q, 100).split()[:6]:
        qs = qs.filter(Q(title__icontains=word) | Q(summary__icontains=word) | Q(body__icontains=word))
    return qs.order_by("title", "id")


# Words that say nothing about the subject of a support request.
_STOP = frozenset(
    "the and for you your can can't cant how what why when where who does did not dont don't "
    "with this that have has had are was were from into about please help need want get got "
    "will would could should my our its it's i'm ive i've just still any some".split()
)


def suggested_articles(q: str, limit: int = 3):
    """Help articles for a support request's subject (M35): any meaningful word (3+ letters, no
    filler words) in the title, summary or body; title hits rank first."""
    from django.db.models import Case, IntegerField, Q, Value, When

    from core import html

    from .models import HelpArticle

    words = [
        w for w in html.plain(q, 200).lower().replace("?", " ").split() if len(w) >= 3 and w not in _STOP
    ][:8]
    if not words:
        return HelpArticle.objects.none()
    hit = Q()
    score = Value(0)
    for w in words:
        hit |= Q(title__icontains=w) | Q(summary__icontains=w) | Q(body__icontains=w)
        score = (
            score
            + Case(When(title__icontains=w, then=Value(3)), default=Value(0), output_field=IntegerField())
            + Case(When(summary__icontains=w, then=Value(1)), default=Value(0), output_field=IntegerField())
        )
    return (
        HelpArticle.objects.filter(hit, status=HelpArticle.Status.PUBLISHED)
        .annotate(score=score)
        .order_by("-score", "title", "id")[:limit]
    )
