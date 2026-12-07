## Why

The backend of "Chợ Dư" (surplus-food marketplace + shop inventory + demand forecast) is still the untouched framework scaffold: one `User` model, one `/api/version` route, no domain code. Eight bounded contexts will be built one change at a time, mostly by executors that copy the nearest existing pattern, so the architecture and one complete reference slice must exist before the first feature context is started. The owner has chosen a full Clean/Hexagonal architecture; this change records that decision against its alternatives, lays the foundation, and proves it end to end with the "Tài khoản & Hồ sơ quán" slice.

## What Changes

- Record the architecture survey (framework-native / DDD-lite modular monolith vs full Clean/Hexagonal vs hybrid, plus a workspace of crates as a fourth option) and the decision in `design.md`, including the measured cost of going against the framework's grain (files touched per endpoint, schedule risk for one developer, query capability, transactions and locking).
- Document the bounded-context map for the whole product (identity, shop, inventory, marketplace, reservation, feedback, forecast, admin), the owner of every cross-context read model, and the ubiquitous-language glossary (English identifier ↔ Vietnamese UI term) in `be/AGENTS.md`, with one recipe for a new context and one for a read-model context.
- Add the four-layer skeleton inside the single `app` crate: `src/domain/`, `src/application/`, `src/infrastructure/`, `src/http/` (interface), with `src/routes/api.rs` and `src/app.rs` as the composition root. `src/console/`, `src/events/` and `src/listeners/` are classified as entry points with the rules of `src/http/`.
- Add a mechanical dependency-rule check: `be/tests/architecture.rs` scans the source tree against an allow-list per layer and fails on anything that is not listed: crate modules, extern crates (including a dependency in `Cargo.toml` that the test has not classified, also when declared as a table header), one cross-context rule, `super::` and absolute paths, the escapes `crate as` / `#[path` / `include!`, the framework's database API in entry points (grouped imports included), clock and I/O access in the domain and application layers, and fabrication of an aggregate outside adapters and test fakes. It is a convention check on source text; `design.md` lists what it cannot see.
- Add the error convention: use cases return typed application errors carrying an `ErrorKind`; one HTTP mapper turns them into JSON responses (422 with field errors, 401, 403, 404, 409, 500), and every request is checked in one fixed order (authentication, transport validation, role, existence and state, business rules), with the boundary between transport validation and business rules written into the specs field by field.
- Add the reference slice, context `identity`: register, log in, log out, current account, roles `buyer` / `shop_owner` / `admin`, bearer-token authentication through the framework's stateless `RequestGuard` (hashed tokens, 30-day lifetime, malformed tokens refused without a query), and two limits on the public authentication endpoints: 60 requests per minute per client, and 5 log-in attempts per minute per e-mail address.
- Add the reference slice, context `shop`: shop profile submission by its owner with a food-safety certificate file, profile update (a verified shop returns to review when its name, address or position changes), certificate replacement (a verified shop stays verified while its renewal waits for review), verification status (`pending` / `verified` / `rejected`), one admin review queue for first reviews and renewals (oldest first), certificate download for admins only, approve, reject with a reason.
- Add optimistic concurrency on shops: every shop carries a `version`; a save is refused with `409` when the shop changed since it was loaded. An admin's approval or rejection must carry the `version` received in the `X-Shop-Version` header of the certificate download, so a decision is bound to the document the admin actually opened.
- Add four migrations (`users.role` with a lowercase-e-mail constraint, `personal_access_tokens`, `shops`, `shop_documents` with a `current` and a `renewal` slot) with CHECK constraints that repeat the domain's invariants, and three persistence models.
- Add dependencies `async-trait`, `jiff`, `sha2`, `hex`, and the `rt` feature of `tokio`.
- **BREAKING** (conventions only, no shipped API changes): `be/AGENTS.md` no longer forbids repositories; it now requires ports for every context (repository traits, or query ports for a read-model context), forbids persistence models outside the infrastructure layer except `crate::models::User` in handlers, and forbids `#[policy]` structs, `fills = Model` inputs and `unique(Model::column)` rules outside the infrastructure layer.

## Capabilities

### New Capabilities

- `account-access`: registration, log in, log out, bearer-token authentication, current account, roles and the environment-gated seeder, throttling of authentication endpoints per client and per e-mail address.
- `shop-profile`: a shop owner's own shop profile and food-safety certificate: submit, view, update (with return to review), replace certificate (with renewal for a verified shop), no lost updates, certificate file confidentiality.
- `shop-verification`: verification status lifecycle, the rule that only a verified shop may sell, and the admin review workflow: one queue for shops and certificate renewals, certificate download carrying the shop version, version-bound approve and reject with reason.
- `api-error-responses`: the JSON error envelope, one status per kind of failure, the order of checks with the transport/business boundary, and the success-response conventions shared by every `/api` endpoint.
- `backend-architecture`: the four layers and the entry points, the dependency rule and its mechanical check, ports and adapters, per-layer test conventions, and the documented context map, recipes and glossary.

### Modified Capabilities

None. `openspec/specs/` is empty; this is the first change.

## Impact

**Size**: 31 requirements with 249 scenarios in five capabilities; 39 tasks in 9 groups; 391 tests (168 unit tests in the library, 39 in the dependency-rule check, 184 feature and adapter tests that need PostgreSQL).

**Code (all under `be/`)**

- New: `src/domain/**`, `src/application/**`, `src/infrastructure/**`, `src/http/errors.rs`, `src/http/actor.rs`, `src/http/throttles.rs`, `src/http/resources/**`, `src/http/handlers/**`, `src/models/{personal_access_token,shop,shop_document}.rs`, four files in `database/migrations/`, `tests/{adapters,architecture,auth,shop_profile,shop_verification}.rs`, `tests/support/mod.rs`.
- Modified: `Cargo.toml`, `Cargo.lock`, `src/lib.rs`, `src/routes/api.rs`, `src/http/mod.rs`, `src/http/handlers/mod.rs`, `src/models/mod.rs`, `src/models/user.rs`, `src/config/cors.rs` (one import and one field: the response header `x-shop-version` is exposed to browsers on other origins), `database/seeders/mod.rs` (demo accounts only in the `local` and `testing` environments; an admin only when `SEED_ADMIN_PASSWORD` is set), `tests/api.rs`, `AGENTS.md`.
- Untouched: `src/app.rs` (adapters are discovered through `#[singleton]`, the guard through `Authenticate::via`), every other file under `src/config/`, `.env*`, `.agents/skills/`, `fe/`, `docs/`.

**Agent tooling**: the bundled skills under `be/.agents/skills/` (`writing-laravel-rust-apps`, `auth-and-authorization`, `database-and-models`) teach the framework-native style and now contradict the conventions (repositories, policies, `fills`, model-bound authorization). The skill files are not edited; `be/AGENTS.md` gains the sentence that its Conventions win over a skill, and its two skill descriptions that mention authorization hooks and `#[policy]` are rewritten.

**API**: twelve new endpoints under `/api` (four under `/api/auth`, four under `/api/shop`, four under `/api/admin/shop-reviews`). `/api/version` is unchanged. Responses under `/api` gain `Access-Control-Expose-Headers: x-shop-version`.

**Data**: three new tables and one new column. All migrations are additive and forward-only, with one data statement: existing e-mail addresses in `users` are lowercased, and the migration stops when two existing addresses differ only in letter case. A user who owns a shop cannot be deleted (`shops.owner_id` restricts the delete).

**Assumptions (settled here, not reopened by the executor)**

- Identifiers, routes and table names are English; Vietnamese appears only in the glossary and in UI labels quoted from the design.
- One deployable, one crate (`app`); layers are modules, not workspace crates (design D1, D3).
- Authentication is bearer tokens, because routes in `src/routes/api.rs` are stateless and the framework documents `RequestGuard` for that case (design D8).
- One account has exactly one role, chosen at registration (`buyer` or `shop_owner`), and the role never changes in this change.
- Admin accounts cannot self-register. Owner decision: the default seeder creates accounts only in the `local` and `testing` environments — the scaffold's "Test User", and an admin only when the environment variable `SEED_ADMIN_PASSWORD` holds a non-empty value, which becomes its password. No `.env*` file is written by this change.
- Certificate files go to the framework's private `local` disk behind a storage port (design D9) and are served to admins only, never to the owner.
- One shop per shop-owner account. A shop is created together with its certificate and starts as `pending`.
- A certificate that expires today is still accepted; "today" is the calendar date at the fixed offset UTC+07:00 (`Asia/Ho_Chi_Minh` has no daylight saving time).
- Owner decision: editing a `pending` shop keeps its status and its `submitted_at`; any owner change to a `rejected` shop resubmits it; a `verified` shop returns to `pending` (back of the queue) when the update changes `name`, `address`, `latitude` or `longitude`, and stays `verified` when it changes only `phone`, `opens_at`, `closes_at` or nothing. Values are compared after normalisation.
- Owner decision: replacing the certificate of a `pending` or `rejected` shop makes the shop `pending` with a new `submitted_at`. Replacing the certificate of a `verified` shop is a renewal: the shop stays `verified` with its approved certificate while the replacement waits in the same review queue (`kind` "certificate_renewal"); approval promotes the replacement and removes the old file, rejection discards it and leaves the reason readable through `GET /api/shop` until the next replacement; a second replacement takes the place of the waiting one. No new endpoint: still twelve.
- Settled by this change, not by the owner: when a `verified` shop returns to `pending` through a profile edit while a renewal waits, the renewal becomes the shop's certificate and the previously approved certificate is removed (the shop is reviewed as a whole with its newest document).
- Every accepted write to a shop advances its `version`, an update that resends identical values included.
- The backend refuses to approve a certificate that has expired (the design only shows a danger alert); a shop or a renewal with an expired certificate can still be rejected.
- A `verified` shop whose certificate expires later keeps its status in this change; the marketplace change must check the expiry date when a listing is posted.
- Requests are checked in the order authentication, transport validation, role, existence and state, business rules.
- "The reason is sent to the shop owner" means the reason is returned by `GET /api/shop`; no e-mail or push notification.
- Owner decision: a decision is bound to the certificate that was opened. The download answers with the shop's `version` in `X-Shop-Version`; the client sends that value with the approval or rejection; a decision that carries an older version is answered `409`. The API cannot prove that an admin looked at the document; it guarantees that the document did not change after the download the decision refers to.
- Opening hours are within one calendar day (`opens_at` earlier than `closes_at`); overnight hours are not supported.
- Owner decision: the public authentication endpoints allow 60 requests per minute per client IP address (a value a campus NAT can live with), and log in additionally allows 5 attempts per minute per e-mail address, failed and successful alike. The per-e-mail limit is HTTP-layer code (`src/http/throttles.rs`), so the application layer stays free of the framework. A third party can lock an address out of logging in for a minute at a time; that is accepted.
- The "tạm nghỉ bán" switch, automatic suspension on complaints, e-mail verification, password reset, a review history, an admin action that moves a shop out of `verified`, and the creation of a production admin are excluded.

**Owner actions**

- PostgreSQL must be running and `DATABASE_URL` must be set in `be/.env` (or `be/.env.testing`); the database user must be allowed to `CREATE DATABASE`, because the test harness creates numbered copies.
- Network access to crates.io is needed once: `async-trait` is not in `be/Cargo.lock` yet.
- `cargo` and `laravel` must be reachable; on this machine they live in `%USERPROFILE%\.cargo\bin` and `%USERPROFILE%\.laravel\bin` and are not on `PATH` by default.
- To get a local admin account: set `SEED_ADMIN_PASSWORD` in the local environment file and run the seeder. The tests do not need it (they set the variable themselves).
- Before any deployment: configure `trust_proxies` in `be/src/app.rs` when the API runs behind a reverse proxy, otherwise every client shares the proxy's address and one per-client allowance (framework docs `deployment.md`, line 101); set `APP_DEBUG=false` (the example environment file has `true`, which puts internal error text into `500` bodies); serve the API only over HTTPS; restrict the CORS origin, which is `Any` today, to the Nuxt origin; choose a shared disk for certificate files (the `local` disk is per instance); remember that certificate PDFs are stored and served unmodified, so the admin's PDF reader must be kept up to date; and decide how the first production admin account is created (design, Open Questions).
