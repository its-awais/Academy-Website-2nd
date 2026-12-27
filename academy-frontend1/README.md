# Academy Management System — Frontend (React + TypeScript + Vite)

Phases 2–3: public website (Home, About, Courses, Course details, Contact), separate Admin and Staff login pages, protected dashboard, staff accounts, academy settings.

```bash
npm install
cp .env.example .env.local    # VITE_API_BASE_URL=http://localhost:8002/api/v1
npm run dev                   # http://localhost:5173  (the backend must be running)
npm test                      # unit/integration tests
npm run lint && npm run build
```
The backend's `CORS_ORIGINS` must include the URL you open the app on.

## Pages
Public: `/`, `/about`, `/courses`, `/courses/:slug`, `/contact` · Login: `/admin/login`, `/staff/login` · Private: `/app`, `/app/users` (Admin), `/app/settings` (Admin), `/app/change-password`.
All public content (courses, academy details) is loaded from the backend; run `Scripts/seed_courses.py` in the backend once.



### everytime you change in the backend you must run alembic migrations and restart the backend server. The frontend will automatically pick up changes in the backend API.

uv run almebic upgrade head
uv run alembic current

# This command check an typescript errors in the frontend codebase. It will not compile the code, but it will check for type errors and report them.
npx tsc --noEmit