# Tech stack

## Frontend
- Next.js 15 (App Router, SSR/ISR), React 19, TypeScript 5
- TanStack Query 5 — server state and caching in the client
- next-intl 3 — English/Arabic localization with full RTL
- Zod — client-side validation
- Hosted on **Vercel** (free hobby plan, Git integration)

## API
- ASP.NET Core 8 (net8.0), C# 12
- JWT bearer authentication (role + identity claims)
- EF Core 8 + Npgsql — PostgreSQL access, pooled connections, migrations
- bcrypt (BCrypt.Net-Next) — password hashing
- xUnit + FluentAssertions — tests
- Docker (multi-stage, `mcr.microsoft.com/dotnet/aspnet:8.0` base)
- Hosted on **Render** free web service (Frankfurt region)

## Data
- **Neon PostgreSQL 16** free tier — 1 project, 1 GB storage, pooled connection string
- **Redis 7** (co-located process in the API container) — ephemeral cache, no persistence requirement

## CI/CD
- GitHub Actions: API build+test, frontend build, Docker build on push/PR
- Deploy: Vercel Git integration (frontend), Render deploy hook (API)
- Keep-alive: scheduled `/health` ping via GitHub Actions cron

## Monitoring and alerts
- `/health` endpoint (DB + Redis checks)
- Telegram bot alerts (token server-side only) on failures and deploy events

## Local toolchain
- .NET SDK 8.0.x, Node.js 22.x
