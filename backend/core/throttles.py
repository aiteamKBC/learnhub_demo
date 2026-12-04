"""API rate limits. Counters live in the cache (Redis in production, so limits are
shared across all app servers). Behind a load balancer set NINJA_NUM_PROXIES so the
real client IP is used, not the proxy's.
"""

from ninja.throttling import AnonRateThrottle, AuthRateThrottle, SimpleRateThrottle

# Applied to every endpoint unless an endpoint overrides `throttle=`.
DEFAULT_THROTTLES = [
    AnonRateThrottle("120/m"),
    AuthRateThrottle("1200/m"),
]

# Brute-force protection for credential endpoints.
LOGIN_THROTTLES = [AnonRateThrottle("10/m")]


class SignupThrottle(SimpleRateThrottle):
    """Its own counter ("signup"), keyed by the client address for everyone, signed in or not:
    AnonRateThrottle shares the "anon" key with the site-wide limit, so ordinary page loads
    would use up a small sign-up allowance (M37 review)."""

    scope = "signup"

    def get_cache_key(self, request) -> str:
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


# Public sign-ups that send email (M37: the intake interest list, unsubscribe links).
SIGNUP_THROTTLES = [SignupThrottle("5/m")]
