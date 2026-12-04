# Multi-Role Business Web Application Platform

A multi-role operations platform (admin, manager, employee, customer) for a sample services company, **Masar Operations**. One login, four role-specific workspaces, with authorization enforced in the API on every endpoint.

## Stack

- **Frontend:** Next.js (App Router, SSR/ISR) + TypeScript + TanStack Query + next-intl (English/Arabic, full RTL)
- **API:** ASP.NET Core 8, JWT auth, policy-based RBAC, EF Core
- **Database:** PostgreSQL (Neon free tier in production)
- **Cache:** Redis (co-located in the API container; ephemeral by design)
- **CI/CD:** GitHub Actions (build, test, Docker image, deploy hooks)
- **Hosting:** Vercel (frontend) + Render (API, Docker) + Neon (database) — zero cost, see [DECISIONS.md](./DECISIONS.md)

## Repository layout

```
api/          ASP.NET Core solution (src + tests)
frontend/     Next.js application
docs/         Planning and reference notes
.github/      CI workflows
```

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — components, data flow, RBAC model
- [DECISIONS.md](./DECISIONS.md) — stack and hosting decisions with alternatives
- [TECHSTACK.md](./TECHSTACK.md) — pinned versions and services

## Local development

```bash
# API (requires .NET 8 SDK)
cd api && dotnet restore && dotnet test

# Frontend (requires Node 22)
cd frontend && npm install && npm run build
```

All seeded data is sample content.

## Run with Docker

`docker build -t multirole-api ./api && docker run -p 8080:8080 multirole-api` runs the API container. The image build is tested in CI on every push (see the `docker` workflow).
