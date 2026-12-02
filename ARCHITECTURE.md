# Architecture

## Components

```
Browser ──► Vercel (Next.js SSR/ISR, EN/AR, edge caching)
              │  HTTPS, JWT bearer
              ▼
        Render Web Service (Docker)
        ┌─────────────────────────────┐
        │ ASP.NET Core 8 API          │──► Neon PostgreSQL (EF Core, pooled)
        │ Redis (co-located process)  │
        └─────────────────────────────┘
              │ on failure / threshold
              ▼
        Telegram alert bot → developer chat
```

## Roles and authorization

| Role | Scope |
|---|---|
| Admin | Full access, including user management and role assignment |
| Manager | Requests, approvals, employees, products, projects, reports for their scope |
| Employee | Own dashboard, tasks, requests, notifications |
| Customer | Own requests, products, projects, notifications |

- Role and identity claims live in a signed JWT (short-lived, access token only for the first release).
- Authorization is enforced in the API via policies (`RequireRole`, ownership checks) on every endpoint — never in the UI alone. The UI only hides what the role cannot use.
- Ownership rules: employees and customers only read and mutate their own records; managers act within their scope; admins act globally.

## Data model (core)

- `Users` — id, name, email (unique), password hash, role, timestamps
- `Products` — id, name, description, price, active
- `Requests` — id, customer id, product id, quantity, status (pending/approved/rejected/fulfilled), timestamps; approval writes `RequestApprovals` and `Notifications`
- `RequestApprovals` — request id, manager id, decision, note, timestamp
- `Projects` — id, name, description, status, progress 0-100, timestamps
- `ProjectAssignments` — project id, employee id, role-on-project
- `Tasks` — id, project id, assignee id, title, status, due date
- `DashboardReports` — id, role scope, metric key, value, generated at
- `Notifications` — id, user id, type, payload, read flag, timestamp

## Caching (Redis)

Cache-aside for read-heavy aggregates: per-role dashboard payloads, product listings, report snapshots. Keys are namespaced per role/user; writes invalidate their affected keys. The cache is ephemeral by design — a cold cache degrades latency, never correctness.

## Localization

next-intl with `[locale]` routing (`/en`, `/ar`). Arabic renders full RTL (direction, layout mirroring, Arabic numerals where appropriate). All user-facing strings live in message catalogs; no hardcoded copy in components.

## Failure handling and alerts

- Health endpoint (`/health`) consumed by an external cron ping (GitHub Actions schedule) to keep the free instance warm.
- On unhandled exception, failed health check, or deploy failure, the API posts an alert to a private Telegram chat via a bot token (stored server-side only).

## Deployment and rollback

- Frontend: Vercel Git integration (push-to-deploy; rollback by redeploying the previous deployment).
- API: Render Docker deploy; rollback by redeploying the previous image (one click) or reverting the merge.
- Database: Neon PITR on the free tier (limited window) plus SQL export scripts in `api/scripts/`.

## Security

- Secrets only in environment variables (Vercel/Render dashboards); none committed.
- bcrypt password hashing; CORS restricted to the frontend origin; rate limiting on auth endpoints; EF Core parameterized queries; Zod (frontend) and data annotations (API) validation.
