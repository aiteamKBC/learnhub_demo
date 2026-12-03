# Running LearnHub from scratch (Windows)

A step-by-step guide for a new developer. Commands are for **PowerShell** unless marked.
Allow about 30 minutes the first time.

---

## 0. What you need installed

| Tool | Version | Check with |
|---|---|---|
| Git | any recent | `git --version` |
| Python | **3.12 or newer** | `py -3.12 --version` |
| Node.js | **24.x** (the project uses 24.18) | `node -v` |
| Docker Desktop | optional, only for Redis | `docker --version` |
| Stripe CLI | optional, only to test payments locally | `stripe --version` |

You also need **two files with secrets**. They are never in Git. Ask the project owner for them
and send them through a password manager, never by email or chat:

- `backend/.env`: the database connection strings, Django secret key, Stripe test keys,
  Bunny Stream, Azure Blob and Microsoft Graph settings.
- `frontend/.env`: optional. Only needed if the API isn't on `localhost:8000`.

Templates with every setting name are in `backend/.env.example` and `frontend/.env.example`.

---

## 1. Get the code

```powershell
git clone https://github.com/aiteamKBC/learnhub_demo.git lms-demo
cd lms-demo
git checkout company-signup      # the branch with the latest work
```

---

## 2. Backend (Django)

```powershell
cd backend
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1      # your prompt now starts with (venv)
pip install -r requirements-dev.txt
```

If PowerShell refuses to run `Activate.ps1`, run this once, then try again:
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

Put the `backend/.env` you were given into the `backend` folder. Then check everything loads:

```powershell
python manage.py check           # expect: "System check identified no issues"
```


### Start the API

```powershell
python manage.py runserver
```

- API docs: http://localhost:8000/api/docs
- Health check: http://localhost:8000/api/v1/health

Leave this window open.

---

## 3. Frontend (React + Vite)

In a **second** PowerShell window:

```powershell
cd lms-demo\frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite forwards `/api` to Django on port 8000, so both must be running.
Sign in with the superuser from step 2.

---

## 4. Optional extras

### Redis and background jobs (Celery)

Without Redis everything still works: background jobs run immediately, inside the request.
To run it like production:

```powershell
cd lms-demo
docker compose up -d redis
```

Add `REDIS_URL=redis://localhost:6379/0` to `backend/.env`. Then, in two more windows with the
venv active, inside `backend`:

```powershell
celery -A config worker -l info --pool=solo   # --pool=solo is needed on Windows
celery -A config beat -l info                 # scheduled jobs (reminders, nightly tasks)
```

### Card payments in Stripe test mode

Checkout uses Stripe **test** keys from `backend/.env`. For payments to complete locally, Stripe
must reach your machine:

```powershell
stripe login
stripe listen --forward-to localhost:8000/api/v1/commerce/webhooks/stripe
```

`stripe listen` prints a `whsec_...` secret. Put it in `STRIPE_WEBHOOK_SECRET` in
`backend/.env`, then restart `runserver`. Pay with the test card `4242 4242 4242 4242`, any
future expiry date and any CVC.

---

## 5. Everyday commands

Run these inside `backend` with the venv active:

```powershell
python manage.py test apps.corporate --keepdb --noinput   # one app's tests (Neon is slow: ~1 min per test)
python manage.py test core apps --keepdb --noinput        # the full suite (long)
ruff check . ; ruff format --check .                      # lint and format
python manage.py makemigrations --check --dry-run         # model changes without a migration?
```

Run these inside `frontend`:

```powershell
npx tsc -b              # type check
npx vite build          # production build
npm run gen:api         # regenerate API types (Django must be running) after any backend API change
```

Quiet wrapper for long checks, run from the repo root. The full output goes to `logs/<name>.log`:

```powershell
python tools/run_check.py backend-tests -- python manage.py test core apps --keepdb --noinput --cwd backend
```

End-to-end browser tests have their own setup, including a separate `e2e` Neon branch. See
`tools/harness/README.md`. Never run them against the shared `dev` branch.

---

## 6. Read before changing code

1. `CLAUDE.md`: the project rules (layers, security, database, frontend conventions).
2. `docs/STRUCTURE.md`: how the backend and frontend are organised.
3. `docs/build-status.md`: what is built, what is pending, and migrations still to run.
4. `docs/client-questions.md`: open business decisions. Don't decide these yourself.
5. `frontend/README.md`: the artwork and motion rules.

---

## 7. Common problems

| Symptom | Fix |
|---|---|
| `Activate.ps1 cannot be loaded` | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| A page shows an error about a missing column or table | Migrations aren't applied on your database. Run `showmigrations` (step 2) and ask before migrating a shared branch |
| The frontend loads but every request fails | Django isn't running on port 8000 |
| A payment stays "waiting" forever | `stripe listen` isn't running, or `STRIPE_WEBHOOK_SECRET` doesn't match it |
| `permission denied for table ...` while migrating | You used the pooled URL. Migrations need `--database owner` |
| Tests are very slow | Normal on Neon. Always pass `--keepdb`, and run one app at a time while working |
| `npm run gen:api` fails | Start `runserver` first |

---

## 8. Current state (2026-12-03)

- Branch `company-signup` has M37 to M40 (live intakes, weekly slots, live-seat upgrades, private
  intakes) **uncommitted** in the original working copy. Commit and push them before your
  co-worker clones, or they won't get them.
- Migrations not yet applied on the shared `dev` branch: `corporate 0024`, `corporate 0025` and
  `engagement 0021` (M40). Until they run, the private intake pages fail on `dev`.
- Tests for M39 and M40 are written but haven't been run yet.
