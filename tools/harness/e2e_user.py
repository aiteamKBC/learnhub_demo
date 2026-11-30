"""HARNESS ONLY: a brand-new verified learner for one E2E run."""
import os
import sys
import time

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
import django  # noqa: E402

django.setup()
from allauth.account.models import EmailAddress  # noqa: E402

from apps.identity.models import User  # noqa: E402

# argv: password [email [full name]] (M24 needs people on one company's own domain)
email = sys.argv[2] if len(sys.argv) > 2 else f"e2e.buyer.{int(time.time())}@learnhub.example.com"
u = User.objects.create_user(email, sys.argv[1], full_name=sys.argv[3] if len(sys.argv) > 3 else "Eve Buyer")
EmailAddress.objects.create(user=u, email=email, verified=True, primary=True)
print(email)
