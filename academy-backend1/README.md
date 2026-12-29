# Academy Management System — Backend (FastAPI + PostgreSQL)

Phases 2–3: staff authentication (separate Admin and Staff login portals), Admin/Subadmin permissions, staff-account management, audit log, public website API (courses and academy info), academy settings.

## Setup
```bash
uv sync
cp .env.example .env          # then edit DATABASE_URL and SECRET_KEY (never commit .env)
uv run alembic upgrade head   # builds the schema
ADMIN_EMAIL=you@example.com ADMIN_FULL_NAME="Your Name" ADMIN_PASSWORD='...' uv run python Scripts/create_admin.py
uv run python Scripts/seed_courses.py   # loads the 14 starting courses (safe to re-run; never overwrites edits)
uv run python main.py         # API on http://localhost:8002 , docs at /docs
```
The Admin password must be 10+ characters with a letter and a number. Only one Admin can exist.

## Tests (use a throwaway database; its public schema is dropped)
```bash
TEST_DATABASE_URL=postgresql+asyncpg://USER:PASS@localhost:5432/academy_test uv run pytest
```

## Notes
- All routes are under `/api/v1`. Login sets httpOnly cookies; state-changing requests need the `X-CSRF-Token` header (double-submit cookie). Frontend and API must be served from the same site in production (e.g. behind one reverse proxy) with `COOKIE_SECURE=true`.
- Schema changes go through Alembic only (no `create_all`).
- Permissions live in `app/core/permissions.py` and are enforced on the server.
- Login requires a `portal` (`admin` or `staff`). The server checks it against the account's role: the Admin can only log in through `admin`, Subadmins only through `staff`.
- Public endpoints (no login): `GET /api/v1/public/courses`, `/public/courses/{slug}`, `/public/academy-info`. They return only whitelisted fields (no fees, no ids).
- The Admin edits the academy name, address, phone, About text etc. through `PATCH /api/v1/settings/academy` (the Settings page in the frontend).



# For testing type 
$env:TEST_DATABASE_URL="postgresql+asyncpg://postgres:admin321@localhost:5432/academy_test"
uv run pytest -q

# This command will collect the tests 
Public website accounts (sign-up, login, Google/Facebook): see `../PUBLIC_AUTH_SETUP.md`.
