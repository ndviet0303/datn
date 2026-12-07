## Why

The backend of "Chợ Dư" (surplus-food marketplace + shop inventory + demand forecast) is still the untouched framework scaffold: one `User` model, one `/api/version` route, no domain code. Eight bounded contexts will be built one change at a time, mostly by executors that copy the nearest existing pattern, so the architecture and one complete reference slice must exist before the first feature context is started. The owner has chosen a full Clean/Hexagonal architecture; this change records that decision against its alternatives, lays the foundation, and proves it end to end with the "Tài khoản & Hồ sơ quán" slice.

## What Changes

- Record the architecture survey (framework-native / DDD-lite modular monolith vs full Clean/Hexagonal vs hybrid) and the decision in `design.md`, including the honest cost of going against the framework's grain.
- Document the bounded-context map for the whole product (identity, shop, inventory, marketplace, reservation, feedback, forecast, admin) and the ubiquitous-language glossary (English identifier ↔ Vietnamese UI term) in `be/AGENTS.md`.
- Add the four-layer skeleton inside the single `app` crate: `src/domain/`, `src/application/`, `src/infrastructure/`, `src/http/` (interface), with `src/routes/api.rs` and `src/app.rs` as the composition root.
- Add a mechanical dependency-rule check: `be/tests/architecture.rs` scans the source tree against an allow-list per layer (crate modules, extern crates, bounded contexts, `super::` and absolute paths) and fails on anything that is not listed, including a dependency in `Cargo.toml` that the test has not classified.
- Add the error convention: use cases return typed application errors carrying an `ErrorKind`; one HTTP mapper turns them into JSON responses (422 with field errors, 401, 403, 404, 409, 500), and every request is checked in one fixed order (authentication, transport validation, role, existence and state, business rules).
- Add the reference slice, context `identity`: register, log in, log out, current account, roles `buyer` / `shop_owner` / `admin`, bearer-token authentication through the framework's stateless `RequestGuard` (hashed tokens, 30-day lifetime), throttled auth endpoints.
- Add the reference slice, context `shop`: shop profile submission by its owner with a food-safety certificate file, profile update, certificate replacement, verification status (`pending` / `verified` / `rejected`), admin review queue (oldest first), certificate download for admins only, approve, reject with a reason.
- Add optimistic concurrency on shops: every shop carries a `version`; a save is refused with `409` when the shop changed since it was loaded, and an admin's approval or rejection must carry the `version` shown in the review queue, so a decision never applies to a shop the admin has not seen.
- Add four migrations (`users.role`, `personal_access_tokens`, `shops`, `shop_documents`) with CHECK constraints that repeat the domain's invariants, and three persistence models.
- Add dependencies `async-trait`, `jiff`, `sha2`, `hex`, and the `rt` feature of `tokio`.
- **BREAKING** (conventions only, no shipped API changes): `be/AGENTS.md` no longer forbids repositories; it now requires repository traits (ports) for every context, forbids persistence models outside the infrastructure layer except `crate::models::User` in handlers, and forbids `#[policy]` structs, `fills = Model` inputs and `unique(Model::column)` rules outside the infrastructure layer.

## Capabilities

### New Capabilities

- `account-access`: registration, log in, log out, bearer-token authentication, current account, roles, throttling of authentication endpoints.
- `shop-profile`: a shop owner's own shop profile and food-safety certificate: submit, view, update, replace certificate, no lost updates, certificate file confidentiality.
- `shop-verification`: verification status lifecycle, the rule that only a verified shop may sell, and the admin review workflow: queue, certificate download, version-bound approve and reject with reason.
- `api-error-responses`: the JSON error envelope, one status per kind of failure, the order of checks and the success-response conventions shared by every `/api` endpoint.
- `backend-architecture`: the four layers, the dependency rule and its mechanical check, ports and adapters, per-layer test conventions, and the documented context map and glossary.

### Modified Capabilities

None. `openspec/specs/` is empty; this is the first change.

## Impact

**Code (all under `be/`)**

- New: `src/domain/**`, `src/application/**`, `src/infrastructure/**`, `src/http/errors.rs`, `src/http/actor.rs`, `src/http/resources/**`, `src/http/handlers/**`, `src/models/{personal_access_token,shop,shop_document}.rs`, four files in `database/migrations/`, `tests/{adapters,architecture,auth,shop_profile,shop_verification}.rs`, `tests/support/mod.rs`.
- Modified: `Cargo.toml`, `Cargo.lock`, `src/lib.rs`, `src/routes/api.rs`, `src/http/mod.rs`, `src/http/handlers/mod.rs`, `src/models/mod.rs`, `src/models/user.rs`, `database/seeders/mod.rs` (admin account outside production), `tests/api.rs`, `AGENTS.md`.
- Untouched: `src/app.rs` (adapters are discovered through `#[singleton]`, the guard through `Authenticate::via`), `.agents/skills/`, `fe/`, `docs/`.

**Agent tooling**: the bundled skills under `be/.agents/skills/` (`writing-laravel-rust-apps`, `auth-and-authorization`, `database-and-models`) teach the framework-native style and now contradict the conventions (repositories, policies, `fills`, model-bound authorization). The skill files are not edited; `be/AGENTS.md` gains the sentence that its Conventions win over a skill, and its two skill descriptions that mention authorization hooks and `#[policy]` are rewritten.

**API**: twelve new endpoints under `/api` (four under `/api/auth`, four under `/api/shop`, four under `/api/admin/shop-reviews`). `/api/version` is unchanged.

**Data**: three new tables and one new column. All migrations are additive and forward-only. A user who owns a shop cannot be deleted (`shops.owner_id` restricts the delete).

**Assumptions (settled here, not reopened by the executor)**

- Identifiers, routes and table names are English; Vietnamese appears only in the glossary and in UI labels quoted from the design.
- One deployable, one crate (`app`); layers are modules, not workspace crates (design D3).
- Authentication is bearer tokens, because routes in `src/routes/api.rs` are stateless and the framework documents `RequestGuard` for that case (design D8).
- One account has exactly one role, chosen at registration (`buyer` or `shop_owner`), and the role never changes in this change.
- Admin accounts cannot self-register. The default seeder creates one admin only when the environment is not `production`.
- Certificate files go to the framework's private `local` disk behind a storage port (design D9) and are served to admins only, never to the owner.
- One shop per shop-owner account. A shop is created together with its certificate and starts as `pending`.
- A certificate that expires today is still accepted; "today" is evaluated in `Asia/Ho_Chi_Minh`.
- Editing the profile of a `pending` or `verified` shop keeps its status and its `submitted_at`; any owner change to a `rejected` shop resubmits it; replacing the certificate always returns the shop to `pending` and resets `submitted_at`, also when it was already pending.
- The backend refuses to approve a shop whose certificate has expired (the design only shows a danger alert); a pending shop with an expired certificate can still be rejected.
- A `verified` shop whose certificate expires later keeps its status in this change; the marketplace change must check the expiry date when a listing is posted.
- Requests are checked in the order authentication, transport validation, role, existence and state, business rules.
- "The reason is sent to the shop owner" means the reason is returned by `GET /api/shop`; no e-mail or push notification.
- "The admin must open the certificate before approving" is a UI rule and is not enforced by the API.
- Opening hours are within one calendar day (`opens_at` earlier than `closes_at`); overnight hours are not supported.
- The "tạm nghỉ bán" switch, automatic suspension on complaints, e-mail verification, password reset, a review history and per-account rate limits are excluded.

**Owner actions**

- PostgreSQL must be running and `DATABASE_URL` must be set in `be/.env` (or `be/.env.testing`); the database user must be allowed to `CREATE DATABASE`, because the test harness creates numbered copies.
- Network access to crates.io is needed once: `async-trait` is not in `be/Cargo.lock` yet.
- `cargo` and `laravel` must be reachable; on this machine they live in `%USERPROFILE%\.cargo\bin` and `%USERPROFILE%\.laravel\bin` and are not on `PATH` by default.
- Before any deployment: set `APP_DEBUG=false`, serve the API only over HTTPS, choose a shared disk for certificate files (the `local` disk is per instance), restrict the CORS origin to the Nuxt origin, and decide how the first production admin account is created (design, Open Questions).
