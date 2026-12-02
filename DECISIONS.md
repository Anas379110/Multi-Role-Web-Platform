# Decisions

## 2026-12-02 — Production hosting: Vercel + Render + Neon (Option A)

**Context.** The portfolio concept card for this project mentions AWS (Elastic Beanstalk, RDS, ElastiCache, CloudFront) and Slack alerting. The binding constraint for every project in this portfolio is zero cost and no new third-party accounts; AWS's free tier does not cover an always-on multi-service deployment, and Slack would be a new account on a new platform.

**Decision.** Host the frontend on Vercel, the API as a single Docker service on Render (free web service), PostgreSQL on Neon (free tier), and Redis co-located inside the API container. Failure and threshold alerts go to a private Telegram chat through an existing bot instead of Slack.

**Card mapping (published honestly on the portfolio card):**

| Card item | Implementation |
|---|---|
| AWS Elastic Beanstalk / CloudFront | Vercel (SSR/ISR + edge caching) |
| AWS RDS | Neon PostgreSQL (serverless) |
| AWS ElastiCache | Redis co-located in the API container (ephemeral) |
| Slack alerting | Telegram bot alerting |
| 99.8% uptime target | Health monitoring + failure/threshold alerts + documented rollback |

**Alternatives considered.**
- (B) Everything on one Render Docker service (SSR Next.js + API + Redis + Postgres in one container). Rejected: couples scaling and failures, no edge caching for the frontend, weaker portfolio story.
- (C) Cloudflare stack (Pages + Workers + D1/KV). Rejected: forces a non-ASP.NET API rewrite, which contradicts the card's stack.

**Operational risks accepted.**
- Render free services sleep after 15 idle minutes; mitigated by a scheduled health ping (GitHub Actions cron) so the API stays warm during the day.
- Render free workspaces share 750 instance-hours/month across services. This project adds exactly one always-on service, and the pool is monitored.
- In-container Redis is lost on redeploy; caches are ephemeral by design and rebuild from PostgreSQL.

## 2026-12-02 — One API service serving all four roles

**Decision.** A single ASP.NET Core API with policy-based authorization, not per-role services. **Why:** four services would multiply free-tier instance-hours and operational surface for no functional gain; RBAC in one API keeps authorization logic in one audited place.

## 2026-12-02 — next-intl for EN/AR instead of a bespoke i18n layer

**Decision.** next-intl with `[locale]` segments and message catalogs. **Why:** maintained, App-Router-native, supports RTL layout concerns cleanly, no custom plumbing to maintain.
