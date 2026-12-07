## Context

"Chợ Dư là nền tảng giúp quán ăn và tiệm bánh quản lý kho, bán nốt đồ ăn làm trong ngày và dự đoán lượng cần làm." The backend (`be/`) is a Laravel for Rust 0.2 application, API-only under `/api`, on PostgreSQL. It is still the generated scaffold:

- `be/src/routes/api.rs:4-8` — one route (`/version`) and a `404` fallback.
- `be/src/models/user.rs:6-19` — the only model, `User` (`id: u64`, `name`, `email`, `password: PasswordHash`, …); its factory is at `be/src/models/user.rs:21-37`. `be/src/models/mod.rs:1-3` declares it with a private `mod user;` plus `pub use user::{User, UserFactory};`.
- `be/src/app.rs:10-28` — `configure()`: migrations, session auth for `User` (`:14-16`), API routing (`:17-22`), one example middleware (`:23-27`).
- `be/src/lib.rs:1-13` — module list; the seeders are the module `seeders` (`#[path = "../database/seeders/mod.rs"]`, `:9-10`). `be/Cargo.toml:9-10` — the library is named `app`.
- `be/Cargo.toml:13` is exactly `laravel-rust = { version = "0.2", default-features = false, features = ["minijinja", "database-postgres", "redis", "sqs"] }` and stays unchanged. `be/Cargo.toml:14-19` — the other dependencies: `mimalloc`, `serde`, `serde_json`, `thiserror`, `tokio` (`fs`, `io-util`, `macros`), `tracing`.
- `be/src/testing.rs:9-28` — test application: `for_testing`, env overrides (`APP_ENV=testing`, `APP_DEBUG=true`, `BCRYPT_ROUNDS=4`, `CACHE_STORE=memory`), `refresh_database()`. `be/tests/api.rs:3-9` is the only test.
- `be/database/seeders/mod.rs:6-17` — the default seeder creates one test user.
- `be/AGENTS.md:31` — "Favor clear domain names, short cohesive functions, and shallow structure over layers of indirection (no speculative repositories or abstract wrappers)". `be/AGENTS.md:29-30` asks for model + factory + policy in one file and resource-style handlers. `be/AGENTS.md:20-24` lists the allowed commands. `be/AGENTS.md:40-41` describe the skills `validation-and-input` ("authorization hooks") and `auth-and-authorization` ("`#[policy]` structs").
- The bundled skills under `be/.agents/skills/` describe the framework-native style: `writing-laravel-rust-apps/SKILL.md:41` ("avoid repository traits or manager wrappers unless there is a real, immediate need"), `:45` and `:57` (policy beside the model), `auth-and-authorization/SKILL.md:22-36` (`#[policy]`), `database-and-models/SKILL.md:14`.

Framework facts this design relies on were read from the version-matched docs and sources bundled with the crate. In this document and in `tasks.md`, `<fw-docs>` means `%USERPROFILE%\.cargo\registry\src\index.crates.io-1949cf8c6b5b557f\laravel-rust-0.2.0\docs`, and `<fw-http>` means `%USERPROFILE%\.cargo\registry\src\index.crates.io-1949cf8c6b5b557f\laravel-rust-http-0.2.0\src`.

- Routes in `src/routes/api.rs` are stateless; session `login`/`attempt`/`logout` "return a server error on those routes". Stateless authentication is a `RequestGuard` on a `#[singleton]` service, applied with `Authenticate::via::<Guard>()` (`<fw-docs>\authentication.md:475-528`). `acting_as` in tests works on guarded routes without running the guard (`<fw-docs>\authentication.md:552`).
- A rejected guest gets a plain `401` when `request.expects_json()` is true or when the application registers no `#[laravel::auth::page(login)]` handler; otherwise the framework redirects to the login page (`<fw-http>\auth\middleware.rs:61-74`). `expects_json()` is true for a matched route of the `api` group or a client that asks for JSON (`<fw-http>\routing\request.rs:15-30`).
- The container supports trait contracts: `#[async_trait] pub trait X: Send + Sync`, registration `#[singleton(as = dyn X)]` on an async factory function, handlers take `Inject<dyn X>`, tests replace a binding with `app.swap_as(..)` (`<fw-docs>\container.md:165-312`, `<fw-docs>\testing.md:899-1009`). Discovery is automatic for any declared module of the `app` crate.
- `laravel::Error::new(status, error)` assigns a status to any `std::error::Error`; `InvalidInput` renders `422` with `{ "message", "errors": { field: [..] } }` for API requests (`<fw-docs>\errors.md:113-165`, `:256-275`). Every request to a route of the `api` group receives errors as JSON (`<fw-docs>\errors.md:330`), and with `APP_DEBUG=false` failure messages are replaced by "Server Error" (`<fw-docs>\errors.md:39`).
- File storage: the `local` disk is private (`storage/app/private`, `<fw-docs>\filesystem.md:30-63`); `laravel::storage::disk("local")` returns a `laravel::Result<Disk>` with `get`, `put`, `delete` (`<fw-docs>\filesystem.md:178-300`, `:357-374`, `:466-476`); `storage::fake("local")` replaces it in tests (`<fw-docs>\filesystem.md:497-532`). A multipart form may be up to 16 MB by default (`<fw-docs>\requests.md:363`). File rules `mimes` and `image` look at the file's bytes, and `max_kilobytes(n)` accepts a file of exactly `n` kilobytes (`<fw-docs>\validation.md:1457-1471`).
- Database: a bulk `update!` over a filtered query returns the number of affected rows (`<fw-docs>\models.md:1336-1375`); `db::transaction(async |_| { .. })` takes a closure returning `laravel::Result<T>` and returns the closure's error unchanged (`<fw-docs>\queries.md:908-921`); `db::is_unique_violation(&error)` recognises a unique-constraint violation (`<fw-docs>\database.md:685-717`); the schema builder has `table.check(name, condition)` (`<fw-docs>\schema.md:427-445`) and `restrict_on_delete()` (`<fw-docs>\schema.md:370-398`); `table.timestamp` is a PostgreSQL `timestamp` that the framework writes in UTC (`<fw-docs>\schema.md:148`).
- `laravel::config().app.env` is an `Environment` with `is_production()`; an unset `APP_ENV` means production, tests run as `testing` (`<fw-docs>\configuration.md:42-66`).
- `Throttle` counts guests by IP address and authenticated users by user id, with a token bucket (`<fw-docs>\rate-limiting.md:29-74`).
- Policy methods take the framework user first and a model only "if applicable" (`<fw-docs>\authorization.md:34`); policies are not bound to models.
- `laravel::time` re-exports `jiff` 1.x types (`Timestamp`, `civil::Date`, `civil::Time`); `be/Cargo.lock` already locks `jiff 1.1.0`, `sha2 0.11.3`, `hex 0.4.3`, `thiserror 2.0.21`. `async-trait` is not locked yet.
- A `#[laravel::test]` without an `Application` parameter is a plain unit test with no application and no database (`<fw-docs>\testing.md:57-96`). Tests with `Application` need PostgreSQL and a user that may `CREATE DATABASE` (`<fw-docs>\testing.md:746-778`). Database assertions are methods of `app` and are awaited: `app.assert_database_has("shops", json!({ .. })).await` (`<fw-docs>\testing.md:841-866`).

Product sources: the owner's design-system artifact "Chợ Dư" (screens by role, component rules) and `docs/de-cuong.md` (thesis outline; §9.1 trust, §13 data model). Where they disagree on the context map, the design wins (owner decision).

## Goals / Non-Goals

**Goals**

- Record the architecture decision with its alternatives and costs.
- Fix the bounded-context map and glossary for the whole product.
- Establish the four layers, the dependency rule and a mechanical check of it.
- Establish conventions for use cases, ports, adapters, errors, HTTP responses and tests.
- Deliver the reference slice (contexts `identity` and `shop`) that later changes copy.

**Non-Goals**

- Any feature of `inventory`, `marketplace`, `reservation`, `feedback`, `forecast` or `admin` beyond shop verification.
- The Nuxt frontend, realtime/broadcasting, online payment, delivery.
- E-mail verification, password reset, token refresh, "log out everywhere", account deletion, changing an account's role.
- Creating an admin account in production (Open Questions).
- The "tạm nghỉ bán" switch on the shop profile, shop suspension, PostGIS.
- A review history (who decided what, earlier certificates), per-account rate limits, pruning of expired tokens.
- Domain events, an outbox, a cross-aggregate unit-of-work port (introduced by the first change that needs them).
- A Cargo workspace split.

## Decisions

### D1. Architecture: full Clean/Hexagonal (owner decision) — survey

Three candidates were compared for this product (eight contexts, one developer, executors that copy patterns, a thesis committee reading the rationale, a pre-1.0 framework).

| | A. Framework-native modular monolith (DDD-lite) | B. Full Clean/Hexagonal | C. Hybrid |
|---|---|---|---|
| Shape | Modules per context; handlers call `#[model]` structs and plain action functions; rules live on models, in handlers and in pure functions | Four layers; domain has no framework types; use cases depend on ports; adapters implement ports; handlers only translate | A for CRUD-like contexts; domain + ports only in rule-heavy contexts (pricing, reservation, forecast) |
| Fit with the framework | Best: this is what the docs, the bundled skills and `be/AGENTS.md:29-31` describe | Against the grain: `#[policy]`, `fills = Model`, `unique(Model::col)`, route model binding, `#[derive(Status)]` are given up outside the infrastructure layer | Mixed |
| Files per feature | 1–2 | 5–7 (entity, use case, port, adapter, record, handler, resource) plus record↔entity mapping | Varies by context |
| Rules testable without a database | Partly: rules written as pure functions are; rules on `#[model]` methods and in handlers need the application. Nothing keeps a rule pure | Yes, by construction (domain and use-case tests are plain unit tests) | Only in the rule-heavy contexts |
| Enforceable by a mechanical check | Context-to-context imports only | Layer and context imports, by a source scan (D3) — a convention check, weaker than a compiler boundary | Hard: the rule differs per context |
| Exposure to framework 0.x churn | Whole codebase | Outer layers only; `identity` stays partly framework-bound (`User`, the guard) | Partial |
| Tooling | Docs, skills and upgrade guide apply as written | Bundled skills contradict the conventions; the upgrade skill does not cover the custom layers | Both problems, per context |
| Consistency for pattern-copying executors | One pattern | One pattern | Two patterns and a judgement call per feature |
| Cost for a solo developer | Lowest | Highest | Medium |

**Chosen: B**, by the owner. What B buys here: business rules of pricing, reservation and forecast are unit-testable in milliseconds without PostgreSQL by construction; the framework (0.2, pre-1.0) is confined to `infrastructure`, `http`, `models`, `routes` and `app.rs`; one uniform pattern for every context; a dependency rule that a test can check and a committee can read.

**What B costs, stated honestly**:

- roughly three times the files of A for the same feature, and hand-written mapping between persistence records and entities;
- two validation passes (transport rules on input structs, business rules in the domain);
- the framework conveniences listed in the table are given up outside the infrastructure layer;
- the bundled skills (`writing-laravel-rust-apps`, `auth-and-authorization`, `database-and-models`) teach the opposite style, so every agent session has to be told that `be/AGENTS.md` wins (D14);
- code generators emit framework-native code (the docs only document `laravel make:migration`, `<fw-docs>\migrations.md:32-38`; whatever else a generator produces has to be moved into the layers by hand);
- the `upgrading-laravel-rust` skill and the framework's upgrade guide do not know the custom layers, so an upgrade has to be applied to the adapters manually;
- `identity` cannot be fully pure: the framework's auth extractor is bound to the `User` record, so handlers see `crate::models::User` and the request guard lives in infrastructure (D8);
- trait-object ports need `async-trait` (one heap allocation per port call, irrelevant at this scale);
- CRUD-only contexts (`feedback`) will carry ceremony they do not strictly need.

The framework's own advice — keep stateless logic as plain `pub async fn` and reserve the container for trait contracts (`<fw-docs>\container.md`) — is kept: use cases are plain functions, only ports go through the container.

Not chosen: A, which is the cheaper option and would also allow pure rule functions, but leaves it to discipline whether a rule stays free of the database, and gives the thesis no checkable layer rule. C, because "which pattern does this feature get" is exactly the decision an executor must not have to make.

### D2. Bounded-context map and ubiquitous language

Eight contexts. `identity` is the shared kernel: every context may use its `AccountId` and `Role`. Beyond that, a context may import the domain types of the contexts listed under "May depend on" and nothing else from them; cross-context reads beyond identifiers go through a port owned by the consuming context.

| Context (module) | UI area | Responsibility | May depend on |
|---|---|---|---|
| `identity` | Đăng ký, đăng nhập · Tài khoản | Accounts, roles, access tokens | — |
| `shop` | Hồ sơ quán · Duyệt quán · Trang quán | Shop profile, food-safety certificate, verification lifecycle; later: "tạm nghỉ bán", suspension | `identity` |
| `inventory` | Kho | Item catalogue with categories, batches with expiry, stock movements (nhập, xuất, hủy), day closing (made / sold / discarded / leftover) | `identity`, `shop` |
| `marketplace` | Chợ dư · Cấu hình giá | Surplus listings of portions, pickup window, time-based discount within the platform's band per category, browsing nearby listings | `identity`, `shop`, `inventory` |
| `reservation` | Giữ chỗ · Đơn của tôi · quét mã | Reserving portions at a locked price, pickup code, handover, expiry and cancellation | `identity`, `marketplace` |
| `feedback` | Đánh giá · Khiếu nại | Reviews and complaints about completed reservations, complaint handling | `identity`, `reservation`, `shop` |
| `forecast` | Dự đoán | Next-day quantity suggestion per item from day-closing history, low-data flag, forecast vs actual | `identity`, `inventory` |
| `admin` | Tổng quan hệ thống | Cross-context read models for the platform dashboard only; owns no write model and has no `domain` module | reads all |

Clarifications that later changes must follow:

- **"admin" means two things.** The `admin` *context* holds read models only. The URL prefix `/api/admin` and the directory `src/http/handlers/admin/` group endpoints by *audience* (the admin role); the code behind such an endpoint belongs to the context that owns the data. Shop verification is in `shop`, discount bands in `marketplace`, complaint handling in `feedback`.
- **`inventory` does not read `reservation`.** Per the design's close-day card ("Chốt cuối ngày"), the numbers "đã bán" and "hủy" are entered by the shop owner with two steppers and the leftover is computed (made − sold − discarded). Whether confirming a pickup also writes a stock movement is an Open Question for the inventory and reservation changes.
- **Adapters and other contexts' tables.** An adapter that implements a port owned by context X may *read* the persistence records of the contexts X may depend on (here: `DbShopReviewQueries` of `shop` reads `User` rows for the owner's name and e-mail). It MUST NOT write them and MUST NOT call another context's adapter. Writes to another context's data go through that context's use cases.

Glossary (one code identifier per row ↔ Vietnamese UI term):

| Identifier | Vietnamese UI term | Context | Note |
|---|---|---|---|
| `Account` | Tài khoản | identity | Domain entity |
| `User` | — (JSON key `user`) | identity | Persistence record bound to the framework's auth; never a domain type |
| `Role::Buyer` | Người mua | identity | |
| `Role::ShopOwner` | Chủ quán | identity | |
| `Role::Admin` | Quản trị | identity | |
| `Shop` | Quán | shop | |
| `ShopProfile` | Hồ sơ quán | shop | |
| `FoodSafetyCertificate` | Giấy chứng nhận an toàn thực phẩm | shop | |
| `VerificationStatus::Pending` | Chờ duyệt | shop | |
| `VerificationStatus::Verified` | Đã xác minh | shop | |
| `VerificationStatus::Rejected` | Bị từ chối | shop | |
| `approve_shop` | Duyệt quán | shop | Use case |
| `reject_shop` | Từ chối | shop | Use case |
| `Item` | Mặt hàng | inventory | Screen "Danh mục mặt hàng" is the item catalogue |
| `Category` | Danh mục | inventory | Group of items a discount band applies to ("biên giảm giá theo danh mục") |
| `Batch` | Lô | inventory | |
| `BatchExpiry::Fresh` | Còn hạn | inventory | |
| `BatchExpiry::ExpiringSoon` | Sắp hết hạn | inventory | |
| `BatchExpiry::Expired` | Hết hạn | inventory | |
| `StockMovement::Receipt` | Nhập | inventory | |
| `StockMovement::Issue` | Xuất | inventory | |
| `StockMovement::Discard` | Hủy | inventory | |
| `DayClosing` | Chốt cuối ngày | inventory | |
| `Listing` | Suất dư | marketplace | One posted offer of an item; the owner's list is "Suất đang đăng" |
| `Portion` | Suất | marketplace | The unit a listing's quantity is counted in ("số suất còn lại") |
| `ListingStatus::Open` | — (shown under "Suất đang đăng", button "Giữ chỗ") | marketplace | |
| `ListingStatus::SoldOut` | Hết suất | marketplace | |
| `ListingStatus::Closed` | Đã đóng | marketplace | Reached by "Đóng sớm" or at the end of the pickup window |
| `PickupWindow` | Khung giờ nhận | marketplace | |
| `DiscountBand` | Biên giảm giá | marketplace | Screen "Cấu hình giá"; `docs/de-cuong.md` §13 calls the table `price_rules` — the code name is `DiscountBand`, the table name is decided by the marketplace change |
| `PriceSchedule` | Lịch giảm giá | marketplace | |
| `Reservation` | Giữ chỗ | reservation | Listed as "Đơn giữ chỗ" |
| `ReservationStatus::Held` | Đang giữ | reservation | |
| `ReservationStatus::PickedUp` | Đã nhận | reservation | |
| `ReservationStatus::Expired` | Quá hạn nhận | reservation | |
| `ReservationStatus::Cancelled` | Đã hủy | reservation | |
| `PickupCode` | Mã nhận hàng | reservation | |
| `Review` | Đánh giá | feedback | |
| `Complaint` | Khiếu nại | feedback | |
| `Forecast` | Dự đoán | forecast | |
| `SurplusAlert` | Cảnh báo dư | forecast | |
| `LowData` | Ít dữ liệu | forecast | |

"Suất" is used by the design for both the offer and the unit; in code the offer is always `Listing` and the unit is always `Portion`. Only `identity` and `shop` get code in this change. The other rows fix names so later changes do not invent competing ones. The map and glossary are published in `be/AGENTS.md` (D14).

### D3. One crate; layers are modules; the rule is an allow-list checked by a source-scan test

Layers are modules of the existing `app` crate, not workspace crates. Reason: the framework discovers `#[singleton]` services, seeders and migrations inside the application crate named `app` (`be/Cargo.toml:9-10`), and the `laravel` CLI and the test harness (`be/src/testing.rs`) assume one crate rooted at `be/`. A workspace would let the compiler enforce the rule but would fight all of those. The test below is a convention check on source text: cheaper than a workspace and weaker than a compiler boundary (Risks).

The rule (an arrow means "may reference"): `http → application → domain`, `infrastructure → application → domain`, `routes`/`app.rs` → everything. `be/tests/architecture.rs` reads every `.rs` file under a layer directory and reports everything that is **not on the layer's allow-list**:

| Files under | `crate::X` allowed for X in | Extern crates allowed | Extra |
|---|---|---|---|
| `src/domain/` | `domain` | `jiff`, `thiserror` (plus `std`, `core`, `alloc`) | context rule |
| `src/application/` | `domain`, `application` | `jiff`, `thiserror`, `async_trait`, `tokio` | context rule |
| `src/http/` | `domain`, `application`, `http`, `models` | every classified dependency | the only allowed item of `crate::models` is `User`; the texts `laravel::db` and `laravel::model` are forbidden |
| `src/infrastructure/` | `domain`, `application`, `infrastructure`, `models` | every classified dependency | context rule |
| `src/models/` | `models` | every classified dependency | — |

Five checks, each on the whole file text (comments and strings included; this is intentional — no parser):

1. **Crate modules.** Every path that starts with `crate::` is flattened, including grouped imports (`crate::{a::B, c::{D, E}}` gives `a::B`, `c::D`, `c::E`). Its first segment must be on the layer's list, otherwise the needle is `crate::<segment>`. In `src/http/`, a path whose first segment is `models` must have `User` as its second segment, otherwise the needle is `crate::models::<second segment>` (this catches `ShopRecord`, `UserFactory`, `*` and `self`).
2. **Contexts.** In `domain`, `application` and `infrastructure` the first directory below the layer root is the file's context. A path `crate::<layer>::<other>` where `<other>` is a context name different from the file's context, different from `shared`, and not in the file context's row of the table below is reported as `crate::<layer>::<other>`.
3. **`super::`.** The longest run of consecutive `super::` in the file must not exceed the file's module depth below the layer root (`mod.rs` of the layer root has depth 0, `shop/mod.rs` depth 1, `shop/aggregate.rs` depth 2); the needle is the run itself, e.g. `super::super`. Inside a nested `mod tests` this is stricter than necessary; write a `crate::` path there instead.
4. **Extern crates.** Every dependency of `be/Cargo.toml` is listed in the test's `DEPENDENCIES` table (package name, identifier in code). For `domain` and `application`, an identifier that is not allowed and occurs as a path root (`ident::`, not preceded by an identifier character or `:`) or directly after `use ` / `extern crate ` is reported with the needle `<ident>`. The test `every_dependency_is_classified` fails when `Cargo.toml` declares a dependency that the table does not list, so a new crate cannot stay unclassified.
5. **Absolute paths.** A `::` that starts a path (the character before it is not an identifier character, `>` or `:`, and an identifier character follows) is reported with the needle `leading ::`.

Context table for check 2 (D2 "May depend on"; `shared` is `application/shared` and `infrastructure/shared`):

| File's context | May reference contexts |
|---|---|
| `identity` | — |
| `shared` | `identity` |
| `shop` | `identity` |
| `inventory` | `identity`, `shop` |
| `marketplace` | `identity`, `shop`, `inventory` |
| `reservation` | `identity`, `marketplace` |
| `feedback` | `identity`, `reservation`, `shop` |
| `forecast` | `identity`, `inventory` |
| `admin` | all of the above |

Reference implementation (copy verbatim; `std` only, no `laravel` import; when the compiler rejects a line, correct that line without changing a function signature or a rule — the synthetic tests below are the acceptance criteria):

```rust
// be/tests/architecture.rs
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Clone, Copy, PartialEq, Eq)]
enum Layer {
    Domain,
    Application,
    Http,
    Infrastructure,
    Models,
}

/// Package name in `Cargo.toml` and the identifier it has in code. Every dependency is listed.
const DEPENDENCIES: &[(&str, &str)] = &[
    ("async-trait", "async_trait"),
    ("hex", "hex"),
    ("jiff", "jiff"),
    ("laravel-rust", "laravel"),
    ("mimalloc", "mimalloc"),
    ("serde", "serde"),
    ("serde_json", "serde_json"),
    ("sha2", "sha2"),
    ("thiserror", "thiserror"),
    ("tokio", "tokio"),
    ("tracing", "tracing"),
];

/// The contexts each context may reference (design D2). `shared` is allowed for everyone.
const CONTEXTS: &[(&str, &[&str])] = &[
    ("identity", &[]),
    ("shared", &["identity"]),
    ("shop", &["identity"]),
    ("inventory", &["identity", "shop"]),
    ("marketplace", &["identity", "shop", "inventory"]),
    ("reservation", &["identity", "marketplace"]),
    ("feedback", &["identity", "reservation", "shop"]),
    ("forecast", &["identity", "inventory"]),
    (
        "admin",
        &["identity", "shop", "inventory", "marketplace", "reservation", "feedback", "forecast"],
    ),
];

impl Layer {
    fn root(self) -> &'static str {
        match self {
            Layer::Domain => "src/domain",
            Layer::Application => "src/application",
            Layer::Http => "src/http",
            Layer::Infrastructure => "src/infrastructure",
            Layer::Models => "src/models",
        }
    }

    fn crate_modules(self) -> &'static [&'static str] {
        match self {
            Layer::Domain => &["domain"],
            Layer::Application => &["domain", "application"],
            Layer::Http => &["domain", "application", "http", "models"],
            Layer::Infrastructure => &["domain", "application", "infrastructure", "models"],
            Layer::Models => &["models"],
        }
    }

    /// `None` means every classified dependency is allowed.
    fn extern_crates(self) -> Option<&'static [&'static str]> {
        match self {
            Layer::Domain => Some(&["jiff", "thiserror"]),
            Layer::Application => Some(&["jiff", "thiserror", "async_trait", "tokio"]),
            Layer::Http | Layer::Infrastructure | Layer::Models => None,
        }
    }

    fn has_contexts(self) -> bool {
        matches!(self, Layer::Domain | Layer::Application | Layer::Infrastructure)
    }
}

/// One message per forbidden reference found: "<path>: forbidden reference `<needle>`".
/// `path` is relative to `be/` and uses forward slashes, e.g. `src/domain/shop/aggregate.rs`.
fn violations(layer: Layer, path: &str, text: &str) -> Vec<String> {
    let mut needles = BTreeSet::new();

    let below_root = path.strip_prefix(layer.root()).unwrap_or(path);
    let mut modules: Vec<&str> = below_root.split('/').filter(|part| !part.is_empty()).collect();
    if let Some(file) = modules.pop() {
        let stem = file.strip_suffix(".rs").unwrap_or(file);
        if stem != "mod" {
            modules.push(stem);
        }
    }
    let depth = modules.len();
    let context = if layer.has_contexts() { modules.first().copied() } else { None };
    let may_reference = context
        .and_then(|context| CONTEXTS.iter().find(|(name, _)| *name == context))
        .map(|(_, allowed)| *allowed);

    for reference in crate_paths(text) {
        let Some(module) = reference.first().map(String::as_str) else {
            continue;
        };
        let second = reference.get(1).map(String::as_str);

        if !layer.crate_modules().contains(&module) {
            needles.insert(format!("crate::{module}"));
            continue;
        }
        if module == "models" {
            if layer == Layer::Http && second != Some("User") {
                needles.insert(format!("crate::models::{}", second.unwrap_or("")));
            }
            continue;
        }
        if let (Some(context), Some(may_reference), Some(other)) = (context, may_reference, second) {
            let is_context = CONTEXTS.iter().any(|(name, _)| *name == other);
            let allowed = other == context || other == "shared" || may_reference.contains(&other);
            if matches!(module, "domain" | "application" | "infrastructure") && is_context && !allowed {
                needles.insert(format!("crate::{module}::{other}"));
            }
        }
    }

    let run = longest_super_run(text);
    if run > depth {
        needles.insert(vec!["super"; run].join("::"));
    }

    if let Some(allowed) = layer.extern_crates() {
        for (_, ident) in DEPENDENCIES {
            if !allowed.contains(ident) && mentions_crate(text, ident) {
                needles.insert((*ident).to_owned());
            }
        }
    }

    if layer == Layer::Http {
        for needle in ["laravel::db", "laravel::model"] {
            if text.contains(needle) {
                needles.insert(needle.to_owned());
            }
        }
    }

    if has_absolute_path(text) {
        needles.insert("leading ::".to_owned());
    }

    needles
        .into_iter()
        .map(|needle| format!("{path}: forbidden reference `{needle}`"))
        .collect()
}

fn is_ident(character: char) -> bool {
    character.is_alphanumeric() || character == '_'
}

/// Every path that starts with `crate::`, flattened: `crate::{a::B, c::{D, E}}` gives
/// `[a, B]`, `[c, D]`, `[c, E]`.
fn crate_paths(text: &str) -> Vec<Vec<String>> {
    let chars: Vec<char> = text.chars().collect();
    let needle: Vec<char> = "crate::".chars().collect();
    let mut paths = Vec::new();
    let mut index = 0;
    while index + needle.len() <= chars.len() {
        let starts_word = index == 0 || !is_ident(chars[index - 1]);
        if starts_word && chars[index..index + needle.len()] == needle[..] {
            let mut position = index + needle.len();
            use_tree(&chars, &mut position, &mut Vec::new(), &mut paths);
            index = position;
        } else {
            index += 1;
        }
    }
    paths
}

fn skip_whitespace(chars: &[char], position: &mut usize) {
    while *position < chars.len() && chars[*position].is_whitespace() {
        *position += 1;
    }
}

/// Reads one use-tree at `position`: `name`, `name::tree`, `{tree, tree}` or `*`. An `as alias`
/// after a name is skipped.
fn use_tree(chars: &[char], position: &mut usize, prefix: &mut Vec<String>, paths: &mut Vec<Vec<String>>) {
    skip_whitespace(chars, position);
    if *position < chars.len() && chars[*position] == '{' {
        *position += 1;
        loop {
            skip_whitespace(chars, position);
            if *position >= chars.len() {
                return;
            }
            if chars[*position] == '}' {
                *position += 1;
                return;
            }
            if chars[*position] == ',' {
                *position += 1;
                continue;
            }
            let before = *position;
            use_tree(chars, position, prefix, paths);
            if *position == before {
                *position += 1;
            }
        }
    }
    if *position < chars.len() && chars[*position] == '*' {
        *position += 1;
        let mut path = prefix.clone();
        path.push("*".to_owned());
        paths.push(path);
        return;
    }

    let start = *position;
    while *position < chars.len() && is_ident(chars[*position]) {
        *position += 1;
    }
    if *position == start {
        if !prefix.is_empty() {
            paths.push(prefix.clone());
        }
        return;
    }
    prefix.push(chars[start..*position].iter().collect());

    if chars[*position..].starts_with(&[':', ':']) {
        *position += 2;
        use_tree(chars, position, prefix, paths);
    } else {
        paths.push(prefix.clone());
        let mut after = *position;
        skip_whitespace(chars, &mut after);
        if chars[after..].starts_with(&['a', 's']) && chars.get(after + 2).is_some_and(|next| next.is_whitespace()) {
            after += 2;
            skip_whitespace(chars, &mut after);
            while after < chars.len() && is_ident(chars[after]) {
                after += 1;
            }
            *position = after;
        }
    }
    prefix.pop();
}

fn longest_super_run(text: &str) -> usize {
    let mut longest = 0;
    let mut rest = text;
    while let Some(start) = rest.find("super::") {
        let mut run = 0;
        let mut tail = &rest[start..];
        while let Some(next) = tail.strip_prefix("super::") {
            run += 1;
            tail = next;
        }
        longest = longest.max(run);
        rest = tail;
    }
    longest
}

/// Whether `ident` is used as a crate: a path root (`ident::`) or the target of `use` / `extern crate`.
fn mentions_crate(text: &str, ident: &str) -> bool {
    let mut from = 0;
    while let Some(found) = text[from..].find(ident) {
        let start = from + found;
        let end = start + ident.len();
        let before = &text[..start];
        let after = &text[end..];
        let starts_word = before.chars().next_back().is_none_or(|previous| !is_ident(previous) && previous != ':');
        let ends_word = after.chars().next().is_none_or(|next| !is_ident(next));
        let imported = before.ends_with("use ") || before.ends_with("extern crate ");
        if starts_word && ends_word && (after.starts_with("::") || imported) {
            return true;
        }
        from = end;
    }
    false
}

/// Whether the text has a `::` that starts a path, such as `::laravel::now()`.
fn has_absolute_path(text: &str) -> bool {
    let chars: Vec<char> = text.chars().collect();
    (0..chars.len()).any(|index| {
        chars[index] == ':'
            && chars.get(index + 1) == Some(&':')
            && chars.get(index + 2).is_some_and(|next| is_ident(*next))
            && (index == 0 || !(is_ident(chars[index - 1]) || chars[index - 1] == '>' || chars[index - 1] == ':'))
    })
}

/// Dependencies declared in a `Cargo.toml` text that `DEPENDENCIES` does not list.
fn unclassified(manifest: &str) -> Vec<String> {
    let mut missing = Vec::new();
    let mut in_dependencies = false;
    for line in manifest.lines() {
        let line = line.trim();
        if line.starts_with('[') && line.ends_with(']') {
            let header = line.trim_matches(|character: char| character == '[' || character == ']');
            in_dependencies = ["dependencies", "dev-dependencies", "build-dependencies"]
                .iter()
                .any(|section| header == *section || header.ends_with(&format!(".{section}")));
            continue;
        }
        if !in_dependencies {
            continue;
        }
        let Some((key, _)) = line.split_once('=') else {
            continue;
        };
        let name = key.trim().split('.').next().unwrap_or("").trim_matches('"');
        let is_name = !name.is_empty()
            && name.chars().all(|character| character.is_ascii_alphanumeric() || character == '-' || character == '_');
        if is_name && !DEPENDENCIES.iter().any(|(package, _)| *package == name) {
            missing.push(name.to_owned());
        }
    }
    missing
}

fn rust_files(directory: &Path) -> Vec<PathBuf> {
    let mut files = Vec::new();
    let mut pending = vec![directory.to_path_buf()];
    while let Some(current) = pending.pop() {
        for entry in fs::read_dir(&current).expect("readable directory") {
            let path = entry.expect("readable entry").path();
            if path.is_dir() {
                pending.push(path);
            } else if path.extension().is_some_and(|extension| extension == "rs") {
                files.push(path);
            }
        }
    }
    files.sort();
    files
}

fn scan(layer: Layer) -> Vec<String> {
    let base = Path::new(env!("CARGO_MANIFEST_DIR"));
    let root = base.join(layer.root());
    assert!(root.is_dir(), "{} does not exist", layer.root());
    rust_files(&root)
        .iter()
        .flat_map(|file| {
            let relative = file.strip_prefix(base).expect("file below the manifest directory");
            let path = relative.to_string_lossy().replace('\\', "/");
            let text = fs::read_to_string(file).expect("readable source file");
            violations(layer, &path, &text)
        })
        .collect()
}
```

Tests in that file (plain `#[test]`). Six run on the real tree or manifest; fifteen call `violations` or `unclassified` on literal text and compare the whole result with `assert_eq!` (an expected needle `n` stands for the message ``"<path>: forbidden reference `n`"``):

| Test | Input | Expected result |
|---|---|---|
| `the_domain_layer_obeys_the_dependency_rule` | `scan(Layer::Domain)` | empty (the assert message prints the violations joined by newlines) |
| `the_application_layer_obeys_the_dependency_rule` | `scan(Layer::Application)` | empty |
| `the_http_layer_obeys_the_dependency_rule` | `scan(Layer::Http)` | empty |
| `the_infrastructure_layer_obeys_the_dependency_rule` | `scan(Layer::Infrastructure)` | empty |
| `the_models_obey_the_dependency_rule` | `scan(Layer::Models)` | empty |
| `every_dependency_is_classified` | `unclassified(&fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("Cargo.toml")).unwrap())` | empty (the assert message names the missing packages) |
| `an_unclassified_dependency_is_reported` | `unclassified("[package]\nname = \"datn\"\n\n[dependencies]\nserde = \"1\"\nrand = \"0.9\"\n\n[profile.dev]\ndebug = false\n")` | `["rand"]` |
| `a_framework_import_in_the_domain_is_detected` | `Domain`, `src/domain/shop/aggregate.rs`, `use laravel::time::Timestamp;` | `laravel` |
| `a_persistence_record_in_the_application_is_detected` | `Application`, `src/application/shop/submit_shop.rs`, `use crate::models::ShopRecord;` | `crate::models` |
| `a_grouped_import_is_detected` | `Application`, `src/application/shop/submit_shop.rs`, `use crate::{domain::shop::Shop, models::ShopRecord};` | `crate::models` |
| `a_handler_reaching_into_infrastructure_is_detected` | `Http`, `src/http/handlers/shop.rs`, `use crate::infrastructure::shop::shop_repository::DbShopRepository;` | `crate::infrastructure` |
| `the_user_record_is_allowed_in_handlers` | `Http`, `src/http/actor.rs`, `use crate::models::User;` | no message |
| `another_record_in_handlers_is_detected` | `Http`, `src/http/handlers/shop.rs`, `use crate::models::{User, ShopRecord};` | `crate::models::ShopRecord` |
| `the_user_factory_in_handlers_is_detected` | `Http`, `src/http/handlers/shop.rs`, `use crate::models::UserFactory;` | `crate::models::UserFactory` |
| `climbing_out_of_a_layer_with_super_is_detected` | `Domain`, `src/domain/identity/mod.rs`, `use super::super::models::User;` | `super::super` |
| `an_unlisted_crate_module_is_detected` | `Application`, `src/application/identity/log_in.rs`, `use crate::testing::configure;` | `crate::testing` |
| `an_unlisted_extern_crate_is_detected` | `Domain`, `src/domain/shop/aggregate.rs`, `tracing::info!("saved");` | `tracing` |
| `an_adapter_reaching_into_http_is_detected` | `Infrastructure`, `src/infrastructure/shop/shop_repository.rs`, `use crate::http::resources::ShopResource;` | `crate::http` |
| `a_context_reaching_into_a_foreign_context_is_detected` | `Domain`, `src/domain/identity/account.rs`, `use crate::domain::shop::Shop;` | `crate::domain::shop` |
| `a_context_may_use_the_contexts_it_depends_on` | `Domain`, `src/domain/shop/aggregate.rs`, `use crate::domain::identity::AccountId;` | no message |
| `an_absolute_path_is_detected` | `Domain`, `src/domain/shop/aggregate.rs`, `let now = ::laravel::now();` | `leading ::` |

When a later change adds a dependency, it adds a row to `DEPENDENCIES`; when it adds a context that is not one of the eight, it adds a row to `CONTEXTS`.

### D4. Directory layout

Layer-first, context inside each layer. `src/models/` stays where the framework expects it and is classified as infrastructure.

```
be/src/
  app.rs  lib.rs  testing.rs  main.rs          (app.rs unchanged)
  routes/api.rs                                composition root: URLs → handlers, guard, throttle
  domain/
    mod.rs
    identity/  mod.rs  account.rs  error.rs
    shop/      mod.rs  aggregate.rs  certificate.rs  error.rs  location.rs  opening_hours.rs  profile.rs  verification.rs
  application/
    mod.rs
    shared/    mod.rs  actor.rs  clock.rs  error.rs
    identity/  mod.rs  error.rs  ports.rs  fakes.rs(test only)
               register_account.rs  log_in.rs  log_out.rs  show_current_account.rs
    shop/      mod.rs  error.rs  ports.rs  fakes.rs(test only)
               submit_shop.rs  show_own_shop.rs  update_shop_profile.rs  replace_shop_certificate.rs
               list_pending_shop_reviews.rs  read_shop_certificate.rs  approve_shop.rs  reject_shop.rs
  infrastructure/
    mod.rs
    shared/    mod.rs  clock.rs
    identity/  mod.rs  account_repository.rs  access_token_store.rs  api_token_guard.rs  password_hasher.rs
    shop/      mod.rs  certificate_file_store.rs  mapping.rs  shop_repository.rs  shop_review_queries.rs
  http/
    mod.rs  actor.rs  errors.rs
    resources/ mod.rs  account.rs  shop.rs  shop_review.rs
    handlers/  mod.rs  registrations.rs  access_tokens.rs  current_user.rs  shop.rs  shop_certificate.rs
               admin/  mod.rs  shop_reviews.rs  shop_review_certificates.rs  shop_approvals.rs  shop_rejections.rs
    middleware/mod.rs                           (unchanged)
  models/      mod.rs  user.rs  personal_access_token.rs  shop.rs  shop_document.rs
be/database/migrations/   four new files (D10)
be/database/seeders/mod.rs   admin account outside production (D10)
be/tests/                 adapters.rs  api.rs  architecture.rs  auth.rs  shop_profile.rs  shop_verification.rs  support/mod.rs
```

`src/lib.rs` gains `pub mod application;`, `pub mod domain;`, `pub mod infrastructure;` (alphabetical position among the existing lines). File names never repeat their parent module's name (avoids `clippy::module_inception`); that is why the shop aggregate lives in `aggregate.rs`.

**Module files.** Every `mod.rs` under `src/domain/`, `src/application/`, `src/infrastructure/` and `src/http/` declares its children with `pub mod`, with exactly two exceptions: `#[cfg(test)] pub mod fakes;` and the private `mod mapping;` of `infrastructure/shop`. `src/models/mod.rs` keeps the scaffold's form (private `mod`, then `pub use`). The final content of each `mod.rs` (lines are added by the task that creates the child):

| File | `pub mod` lines | `pub use` lines |
|---|---|---|
| `domain/mod.rs` | `identity`, `shop` | — |
| `domain/identity/mod.rs` | `account`, `error` | `account::{Account, AccountId, AccountName, EmailAddress, NewAccount, Role, check_password_strength}`, `error::IdentityRuleViolation` |
| `domain/shop/mod.rs` | `aggregate`, `certificate`, `error`, `location`, `opening_hours`, `profile`, `verification` | `aggregate::{NewShop, Shop, ShopId, ShopSnapshot}`, `certificate::{CertificateDetails, FoodSafetyCertificate}`, `error::ShopRuleViolation`, `location::GeoPoint`, `opening_hours::OpeningHours`, `profile::ShopProfile`, `verification::VerificationStatus` |
| `application/mod.rs` | `identity`, `shared`, `shop` | — |
| `application/shared/mod.rs` | `actor`, `clock`, `error` | `actor::Actor`, `clock::Clock`, `error::{ApplicationError, ErrorKind, InsertError, PortError, SaveError}` |
| `application/identity/mod.rs` | `error`, `log_in`, `log_out`, `ports`, `register_account`, `show_current_account`, and `#[cfg(test)] pub mod fakes;` | `error::IdentityError`, `log_in::{LogIn, log_in}`, `log_out::log_out`, `ports::{AccessTokenStore, AccountRepository, PasswordHasher}`, `register_account::{AuthenticatedAccount, RegisterAccount, register_account}`, `show_current_account::show_current_account` |
| `application/shop/mod.rs` | `approve_shop`, `error`, `list_pending_shop_reviews`, `ports`, `read_shop_certificate`, `reject_shop`, `replace_shop_certificate`, `show_own_shop`, `submit_shop`, `update_shop_profile`, and `#[cfg(test)] pub mod fakes;` | `approve_shop::approve_shop`, `error::ShopError`, `list_pending_shop_reviews::{REVIEW_QUEUE_LIMIT, ShopReviewItem, list_pending_shop_reviews}`, `ports::{CertificateFileStore, CertificateUpload, PendingShopReview, ShopRepository, ShopReviewQueries}`, `read_shop_certificate::{CertificateFile, read_shop_certificate}`, `reject_shop::reject_shop`, `replace_shop_certificate::{ReplaceShopCertificate, replace_shop_certificate}`, `show_own_shop::show_own_shop`, `submit_shop::{SubmitShop, submit_shop}`, `update_shop_profile::{UpdateShopProfile, update_shop_profile}` |
| `infrastructure/mod.rs` | `identity`, `shared`, `shop` | — |
| `infrastructure/shared/mod.rs` | `clock` | — |
| `infrastructure/identity/mod.rs` | `access_token_store`, `account_repository`, `api_token_guard`, `password_hasher` | `api_token_guard::ApiTokenGuard` |
| `infrastructure/shop/mod.rs` | `certificate_file_store`, `shop_repository`, `shop_review_queries`, and the private `mod mapping;` | — |
| `http/mod.rs` | `actor`, `errors`, `handlers`, `middleware`, `resources` | — |
| `http/resources/mod.rs` | `account`, `shop`, `shop_review` | `account::{AccountResource, AuthResource}`, `shop::{CertificateResource, ShopResource}`, `shop_review::{ShopOwnerResource, ShopReviewCollection, ShopReviewResource}` |
| `http/handlers/mod.rs` | `access_tokens`, `admin`, `current_user`, `registrations`, `shop`, `shop_certificate` | — |
| `http/handlers/admin/mod.rs` | `shop_approvals`, `shop_rejections`, `shop_review_certificates`, `shop_reviews` | — |
| `models/mod.rs` | private `mod personal_access_token;`, `mod shop;`, `mod shop_document;`, `mod user;` | `personal_access_token::PersonalAccessTokenRecord`, `shop::ShopRecord`, `shop_document::ShopDocumentRecord`, `user::{User, UserFactory}` |

**Import paths.** Code outside a context imports through these re-exports and never names the file module: `crate::domain::identity::{AccountId, Role}`, `crate::domain::shop::{Shop, ShopId}`, `crate::application::shared::{Actor, Clock, PortError}`, `crate::application::identity::{AccountRepository, register_account}`, `crate::application::shop::{ShopRepository, submit_shop}`, `crate::http::resources::ShopResource`, `crate::http::actor::actor`, `crate::http::errors::api_error`, `crate::models::User`. Adapters are named by their file module (`crate::infrastructure::shop::shop_repository::DbShopRepository`); the only infrastructure re-export is `ApiTokenGuard`.

### D5. Domain layer

Rules: plain structs and enums; private fields with getters wherever an invariant exists; constructors return `Result<_, <Ctx>RuleViolation>`; no I/O, no `async`, no clock access (time is passed in as `jiff::Timestamp` / `jiff::civil::Date`); errors derive `thiserror::Error`. Every type derives `Debug` and `Clone`; add `PartialEq` (and `Eq` where no `f64` is involved); id and enum types also derive `Copy`. "Characters" always means `str::chars().count()`.

**`domain/identity/error.rs`**

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
pub enum IdentityRuleViolation {
    #[error("The name is required.")] NameRequired,
    #[error("The name must not be longer than 255 characters.")] NameTooLong,
    #[error("The email must be a valid email address.")] EmailInvalid,
    #[error("The selected role is invalid.")] RoleUnknown,
    #[error("This role cannot be chosen at registration.")] RoleNotSelfRegistrable,
    #[error("The password must be at least 8 characters.")] PasswordTooShort,
    #[error("The password must not be longer than 72 bytes.")] PasswordTooLong,
}
```

**`domain/identity/account.rs`**

```rust
pub struct AccountId(pub u64);                         // Copy, Eq, Hash
pub enum Role { Buyer, ShopOwner, Admin }              // Copy, Eq
impl Role {
    pub fn parse(raw: &str) -> Result<Self, IdentityRuleViolation>;   // "buyer" | "shop_owner" | "admin", else RoleUnknown
    pub fn as_str(self) -> &'static str;
    pub fn ensure_self_registrable(self) -> Result<(), IdentityRuleViolation>;  // Admin → RoleNotSelfRegistrable
}
pub struct AccountName(String);                        // parse(raw): trim; empty → NameRequired; > 255 chars → NameTooLong; as_str()
pub struct EmailAddress(String);                       // parse(raw): trim, to_lowercase; see rule below; as_str()
pub fn check_password_strength(plain: &str) -> Result<(), IdentityRuleViolation>;
        // chars().count() < 8 → PasswordTooShort; len() (bytes) > 72 → PasswordTooLong
pub struct NewAccount { pub name: AccountName, pub email: EmailAddress, pub role: Role, pub password_hash: String }
pub struct Account    { pub id: AccountId, pub name: AccountName, pub email: EmailAddress, pub role: Role, pub password_hash: String }
```

`EmailAddress::parse` accepts the normalised text when all hold, else `EmailInvalid`: at most 255 characters; no whitespace character; exactly one `@`; the part before `@` is not empty; the part after `@` contains a `.`, and neither starts nor ends with `.`.

An account has exactly one role and the domain offers no operation that changes it.

**`domain/shop/error.rs`**

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
pub enum ShopRuleViolation {
    #[error("The shop name is required.")] NameRequired,
    #[error("The shop name must not be longer than 120 characters.")] NameTooLong,
    #[error("The address is required.")] AddressRequired,
    #[error("The address must not be longer than 255 characters.")] AddressTooLong,
    #[error("The latitude must be between -90 and 90.")] LatitudeOutOfRange,
    #[error("The longitude must be between -180 and 180.")] LongitudeOutOfRange,
    #[error("The opening time must use the HH:MM format.")] OpensAtMalformed,
    #[error("The closing time must use the HH:MM format.")] ClosesAtMalformed,
    #[error("The closing time must be after the opening time.")] ClosesBeforeOpens,
    #[error("The phone number must be 8 to 15 digits, optionally starting with +.")] PhoneInvalid,
    #[error("The certificate number is required.")] CertificateNumberRequired,
    #[error("The certificate number must not be longer than 100 characters.")] CertificateNumberTooLong,
    #[error("The certificate has already expired.")] CertificateAlreadyExpired,
    #[error("A rejection reason is required.")] RejectionReasonRequired,
    #[error("The rejection reason must not be longer than 500 characters.")] RejectionReasonTooLong,
    #[error("Only a shop that is pending review can be reviewed.")] NotPending,
    #[error("A shop with an expired certificate cannot be approved.")] CertificateExpiredAtReview,
}
```

**Value objects** (`jiff::civil::{Date, Time}`, `jiff::Timestamp`)

```rust
// verification.rs
pub enum VerificationStatus { Pending, Verified, Rejected }        // Copy, Eq
impl VerificationStatus { pub fn parse(raw: &str) -> Option<Self>; pub fn as_str(self) -> &'static str; }  // "pending" | "verified" | "rejected"

// location.rs
pub struct GeoPoint { latitude: f64, longitude: f64 }
impl GeoPoint {
    pub fn new(latitude: f64, longitude: f64) -> Result<Self, ShopRuleViolation>;
        // latitude not finite or outside -90..=90 → LatitudeOutOfRange; longitude not finite or outside -180..=180 → LongitudeOutOfRange
    pub fn latitude(&self) -> f64;  pub fn longitude(&self) -> f64;
}

// opening_hours.rs
pub struct OpeningHours { opens_at: Time, closes_at: Time }
impl OpeningHours {
    pub fn parse(opens_at: &str, closes_at: &str) -> Result<Self, ShopRuleViolation>;  // OpensAtMalformed, ClosesAtMalformed, then new()
    pub fn new(opens_at: Time, closes_at: Time) -> Result<Self, ShopRuleViolation>;    // opens_at >= closes_at → ClosesBeforeOpens
    pub fn opens_at(&self) -> Time;  pub fn closes_at(&self) -> Time;
    pub fn opens_at_text(&self) -> String;  pub fn closes_at_text(&self) -> String;    // format!("{:02}:{:02}", t.hour(), t.minute())
}
```

`HH:MM` is well-formed when the text is exactly 5 bytes, byte 2 is `:`, the other four bytes are ASCII digits, hour ≤ 23 and minute ≤ 59; build the value with `jiff::civil::Time::new(hour, minute, 0, 0)` (arguments `i8, i8, i8, i32`) and map its error to the malformed variant.

```rust
// certificate.rs
pub struct CertificateDetails { number: String, expires_on: Date }
impl CertificateDetails {
    pub fn new(number: &str, expires_on: Date, today: Date) -> Result<Self, ShopRuleViolation>;
        // trim number; empty → CertificateNumberRequired; > 100 chars → CertificateNumberTooLong; expires_on < today → CertificateAlreadyExpired
}
pub struct FoodSafetyCertificate { number: String, expires_on: Date, file_path: String, content_type: String }
impl FoodSafetyCertificate {
    pub fn new(details: CertificateDetails, file_path: String, content_type: String) -> Self;
    pub fn restore(number: String, expires_on: Date, file_path: String, content_type: String) -> Self;   // repositories only, no validation
    pub fn number(&self) -> &str;  pub fn expires_on(&self) -> Date;  pub fn file_path(&self) -> &str;  pub fn content_type(&self) -> &str;
    pub fn is_expired(&self, today: Date) -> bool;      // expires_on < today
}

// profile.rs
pub struct ShopProfile { name: String, address: String, location: GeoPoint, opening_hours: OpeningHours, phone: Option<String> }
impl ShopProfile {
    pub fn new(name: &str, address: &str, location: GeoPoint, opening_hours: OpeningHours, phone: Option<&str>) -> Result<Self, ShopRuleViolation>;
    pub fn name(&self) -> &str;  pub fn address(&self) -> &str;  pub fn location(&self) -> &GeoPoint;
    pub fn opening_hours(&self) -> &OpeningHours;  pub fn phone(&self) -> Option<&str>;
}
```

`ShopProfile::new`: trim `name` (empty → `NameRequired`, > 120 chars → `NameTooLong`); trim `address` (empty → `AddressRequired`, > 255 chars → `AddressTooLong`); `phone`: trim, an empty result becomes `None`; otherwise strip one optional leading `+`, the rest must be 8 to 15 ASCII digits, else `PhoneInvalid`; store the trimmed text including the `+`.

**Aggregate — `domain/shop/aggregate.rs`**

```rust
pub struct ShopId(pub u64);                             // Copy, Eq, Hash
pub struct NewShop { pub owner: AccountId, pub profile: ShopProfile, pub certificate: FoodSafetyCertificate, pub submitted_at: Timestamp }
pub struct ShopSnapshot {
    pub id: ShopId, pub owner: AccountId, pub profile: ShopProfile, pub certificate: FoodSafetyCertificate,
    pub status: VerificationStatus, pub rejection_reason: Option<String>,
    pub submitted_at: Timestamp, pub reviewed_at: Option<Timestamp>, pub reviewed_by: Option<AccountId>,
    pub version: u64,
}
pub struct Shop { /* the same ten fields, private */ }
impl Shop {
    pub fn restore(snapshot: ShopSnapshot) -> Self;                       // repositories and fakes only
    pub fn snapshot(&self) -> ShopSnapshot;                               // a copy of all ten fields
    pub fn id(&self) -> ShopId;  pub fn owner(&self) -> AccountId;  pub fn profile(&self) -> &ShopProfile;
    pub fn certificate(&self) -> &FoodSafetyCertificate;  pub fn status(&self) -> VerificationStatus;
    pub fn rejection_reason(&self) -> Option<&str>;  pub fn submitted_at(&self) -> Timestamp;
    pub fn reviewed_at(&self) -> Option<Timestamp>;  pub fn reviewed_by(&self) -> Option<AccountId>;
    pub fn version(&self) -> u64;                                         // the version this copy was loaded with
    pub fn may_sell(&self) -> bool;                                       // status == Verified

    pub fn update_profile(&mut self, profile: ShopProfile, now: Timestamp);
    pub fn replace_certificate(&mut self, certificate: FoodSafetyCertificate, now: Timestamp) -> FoodSafetyCertificate;
    pub fn approve(&mut self, reviewer: AccountId, now: Timestamp, today: Date) -> Result<(), ShopRuleViolation>;
    pub fn reject(&mut self, reviewer: AccountId, reason: &str, now: Timestamp) -> Result<(), ShopRuleViolation>;
}
```

Behaviour:

- `version` is the optimistic-concurrency token: a newly inserted shop has version `0`; no domain method changes it; only a repository's `save` produces the next version (D6, D10).
- `may_sell` is the single rule "only a verified shop may sell"; it does not look at the certificate's expiry date (recorded decision, spec `shop-verification`).
- private `resubmit(now)`: `status = Pending`, `rejection_reason = None`, `submitted_at = now`, `reviewed_at = None`, `reviewed_by = None`.
- `update_profile`: replace the profile; when the status is `Rejected`, call `resubmit(now)`; otherwise leave status and timestamps untouched (a pending shop keeps its `submitted_at`).
- `replace_certificate`: swap in the new certificate, call `resubmit(now)` whatever the status (a pending shop gets a new `submitted_at` too), return the previous certificate.
- `approve`: status not `Pending` → `NotPending`; `certificate.is_expired(today)` → `CertificateExpiredAtReview`; else `status = Verified`, `rejection_reason = None`, `reviewed_at = Some(now)`, `reviewed_by = Some(reviewer)`.
- `reject`: status not `Pending` → `NotPending`; trim `reason`, empty → `RejectionReasonRequired`, > 500 chars → `RejectionReasonTooLong`; else `status = Rejected`, `rejection_reason = Some(trimmed)`, `reviewed_at = Some(now)`, `reviewed_by = Some(reviewer)`. The certificate's expiry is not looked at: a pending shop with an expired certificate can be rejected.

`domain::shop` imports `crate::domain::identity::AccountId` (allowed by D2).

### D6. Application layer: use cases, ports, actor, errors

**Use cases are plain functions**: one file per use case, one `pub async fn` named like the file, taking its ports as `&dyn Port` arguments first, then `actor: &Actor` when the caller must be authorized, then one input struct (or scalar values). They return `Result<Output, <Ctx>Error>`. No use-case structs, no generics over ports.

**Shared — `application/shared/`**

```rust
// error.rs
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ErrorKind { Invalid { field: &'static str }, Unauthenticated, Forbidden, NotFound, Conflict, Unexpected }

pub trait ApplicationError: std::error::Error + Send + Sync + 'static {
    fn kind(&self) -> ErrorKind;
}

/// A failed port call (database, hashing, storage). Always maps to `ErrorKind::Unexpected`.
#[derive(Debug)]
pub struct PortError(Box<dyn std::error::Error + Send + Sync>);

impl PortError {
    pub fn new(error: impl Into<Box<dyn std::error::Error + Send + Sync>>) -> Self { Self(error.into()) }
}
impl std::fmt::Display for PortError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result { write!(f, "{}", self.0) }
}
impl std::error::Error for PortError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> { Some(self.0.as_ref()) }
}

/// Why a repository refused to insert a new record.
#[derive(Debug)]
pub enum InsertError {
    /// A unique constraint already holds a record with the same key.
    Duplicate,
    Port(PortError),
}
impl From<PortError> for InsertError { fn from(error: PortError) -> Self { Self::Port(error) } }

/// Why a repository refused to save a loaded record.
#[derive(Debug)]
pub enum SaveError {
    /// The stored record changed after this copy was loaded.
    Stale,
    Port(PortError),
}
impl From<PortError> for SaveError { fn from(error: PortError) -> Self { Self::Port(error) } }

// actor.rs
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Actor { pub account_id: AccountId, pub role: Role }
impl Actor { pub fn has_role(&self, role: Role) -> bool { self.role == role } }

// clock.rs
pub trait Clock: Send + Sync {
    fn now(&self) -> jiff::Timestamp;
    fn today(&self) -> jiff::civil::Date;       // the calendar date in Asia/Ho_Chi_Minh
}
```

**Identity ports — `application/identity/ports.rs`**

```rust
#[async_trait]
pub trait AccountRepository: Send + Sync {
    async fn find_by_id(&self, id: AccountId) -> Result<Option<Account>, PortError>;
    async fn find_by_email(&self, email: &EmailAddress) -> Result<Option<Account>, PortError>;
    /// `InsertError::Duplicate` when an account with this e-mail address already exists.
    async fn insert(&self, account: NewAccount) -> Result<Account, InsertError>;
}
#[async_trait]
pub trait PasswordHasher: Send + Sync {
    async fn hash(&self, plain: &str) -> Result<String, PortError>;
    /// `hash` is `None` when the account does not exist; implementations still spend the hashing time.
    async fn verify(&self, plain: &str, hash: Option<&str>) -> bool;
}
#[async_trait]
pub trait AccessTokenStore: Send + Sync {
    /// Issues a token for the account and returns its plain text (shown to the client once).
    async fn issue(&self, account: AccountId) -> Result<String, PortError>;
    async fn revoke(&self, plain_token: &str) -> Result<(), PortError>;
}
```

**Identity error — `application/identity/error.rs`**

```rust
#[derive(Debug, thiserror::Error)]
pub enum IdentityError {
    #[error(transparent)] Rule(#[from] IdentityRuleViolation),
    #[error("The email has already been taken.")] EmailTaken,
    #[error("These credentials do not match our records.")] InvalidCredentials,
    #[error("The account was not found.")] AccountNotFound,
    #[error(transparent)] Port(#[from] PortError),
}

impl From<InsertError> for IdentityError {
    fn from(error: InsertError) -> Self {
        match error {
            InsertError::Duplicate => Self::EmailTaken,
            InsertError::Port(error) => Self::Port(error),
        }
    }
}
```

`kind()`: `Rule(v)` → `Invalid { field }` with `NameRequired | NameTooLong` → `"name"`, `EmailInvalid` → `"email"`, `RoleUnknown | RoleNotSelfRegistrable` → `"role"`, `PasswordTooShort | PasswordTooLong` → `"password"`; `EmailTaken` → `Invalid { field: "email" }`; `InvalidCredentials` → `Invalid { field: "email" }`; `AccountNotFound` → `NotFound`; `Port` → `Unexpected`.

**Identity use cases**

```rust
// register_account.rs
pub struct RegisterAccount { pub name: String, pub email: String, pub password: String, pub role: String }
pub struct AuthenticatedAccount { pub account: Account, pub token: String }
pub async fn register_account(accounts: &dyn AccountRepository, hasher: &dyn PasswordHasher, tokens: &dyn AccessTokenStore,
                              input: RegisterAccount) -> Result<AuthenticatedAccount, IdentityError>;
// log_in.rs  (reuses AuthenticatedAccount from register_account.rs)
pub struct LogIn { pub email: String, pub password: String }
pub async fn log_in(accounts: &dyn AccountRepository, hasher: &dyn PasswordHasher, tokens: &dyn AccessTokenStore,
                    input: LogIn) -> Result<AuthenticatedAccount, IdentityError>;
// log_out.rs
pub async fn log_out(tokens: &dyn AccessTokenStore, plain_token: &str) -> Result<(), IdentityError>;
// show_current_account.rs
pub async fn show_current_account(accounts: &dyn AccountRepository, actor: &Actor) -> Result<Account, IdentityError>;
```

- `register_account`, in this order: `AccountName::parse`; `EmailAddress::parse`; `Role::parse` then `ensure_self_registrable`; `check_password_strength`; `accounts.find_by_email` → `Some` → `EmailTaken`; `hasher.hash`; `accounts.insert(NewAccount { .. }).await?` (a `Duplicate` from a concurrent registration becomes `EmailTaken` through `From<InsertError>`); `tokens.issue(account.id)`; return both.
- `log_in`: `EmailAddress::parse` — on error return `InvalidCredentials`; `accounts.find_by_email`; `hasher.verify(&input.password, account.as_ref().map(|a| a.password_hash.as_str()))`; when the account is `None` or `verify` is false → `InvalidCredentials`; else `tokens.issue` and return.
- `log_out`: `tokens.revoke(plain_token)`.
- `show_current_account`: `accounts.find_by_id(actor.account_id)`; `None` → `AccountNotFound`.

**Shop ports — `application/shop/ports.rs`**

```rust
#[async_trait]
pub trait ShopRepository: Send + Sync {
    async fn find_by_id(&self, id: ShopId) -> Result<Option<Shop>, PortError>;
    async fn find_by_owner(&self, owner: AccountId) -> Result<Option<Shop>, PortError>;
    /// `InsertError::Duplicate` when the owner already has a shop. The stored shop has version 0.
    async fn insert(&self, shop: NewShop) -> Result<Shop, InsertError>;
    /// Persists the whole aggregate (shop and certificate) atomically, but only when the stored
    /// version still equals `shop.version()`; then the stored version is incremented and the stored
    /// aggregate is returned. Otherwise nothing is written and the result is `SaveError::Stale`.
    async fn save(&self, shop: &Shop) -> Result<Shop, SaveError>;
}
pub struct CertificateUpload { pub bytes: Vec<u8>, pub extension: String, pub content_type: String }
#[async_trait]
pub trait CertificateFileStore: Send + Sync {
    /// Stores the file under a generated name and returns its path on the private disk.
    async fn put(&self, file: CertificateUpload) -> Result<String, PortError>;
    async fn read(&self, path: &str) -> Result<Vec<u8>, PortError>;
    async fn delete(&self, path: &str) -> Result<(), PortError>;
}
#[derive(Clone)]
pub struct PendingShopReview { pub shop: Shop, pub owner_name: String, pub owner_email: String }
#[async_trait]
pub trait ShopReviewQueries: Send + Sync {
    /// Pending shops, oldest `submitted_at` first, ties by ascending id, at most `limit`.
    async fn pending(&self, limit: u64) -> Result<Vec<PendingShopReview>, PortError>;
}
```

**Shop error — `application/shop/error.rs`**

```rust
#[derive(Debug, thiserror::Error)]
pub enum ShopError {
    #[error(transparent)] Rule(#[from] ShopRuleViolation),
    #[error("This action is unauthorized.")] Forbidden,
    #[error("The shop was not found.")] NotFound,
    #[error("This account already has a shop.")] AlreadyExists,
    #[error("The shop was changed by another request. Reload it and try again.")] Stale,
    #[error(transparent)] Port(#[from] PortError),
}

impl From<InsertError> for ShopError {
    fn from(error: InsertError) -> Self {
        match error {
            InsertError::Duplicate => Self::AlreadyExists,
            InsertError::Port(error) => Self::Port(error),
        }
    }
}

impl From<SaveError> for ShopError {
    fn from(error: SaveError) -> Self {
        match error {
            SaveError::Stale => Self::Stale,
            SaveError::Port(error) => Self::Port(error),
        }
    }
}
```

`kind()`: `Forbidden` → `Forbidden`; `NotFound` → `NotFound`; `AlreadyExists` → `Conflict`; `Stale` → `Conflict`; `Port` → `Unexpected`; `Rule(v)`:

| Violation | Kind |
|---|---|
| `NameRequired`, `NameTooLong` | `Invalid { field: "name" }` |
| `AddressRequired`, `AddressTooLong` | `Invalid { field: "address" }` |
| `LatitudeOutOfRange` | `Invalid { field: "latitude" }` |
| `LongitudeOutOfRange` | `Invalid { field: "longitude" }` |
| `OpensAtMalformed` | `Invalid { field: "opens_at" }` |
| `ClosesAtMalformed`, `ClosesBeforeOpens` | `Invalid { field: "closes_at" }` |
| `PhoneInvalid` | `Invalid { field: "phone" }` |
| `CertificateNumberRequired`, `CertificateNumberTooLong` | `Invalid { field: "certificate_number" }` |
| `CertificateAlreadyExpired` | `Invalid { field: "certificate_expires_on" }` |
| `RejectionReasonRequired`, `RejectionReasonTooLong` | `Invalid { field: "reason" }` |
| `NotPending`, `CertificateExpiredAtReview` | `Conflict` |

**Shop use cases** (`Date` is `jiff::civil::Date`)

```rust
// submit_shop.rs
pub struct SubmitShop {
    pub name: String, pub address: String, pub latitude: f64, pub longitude: f64,
    pub opens_at: String, pub closes_at: String, pub phone: Option<String>,
    pub certificate_number: String, pub certificate_expires_on: Date, pub certificate_file: CertificateUpload,
}
pub async fn submit_shop(shops: &dyn ShopRepository, files: &dyn CertificateFileStore, clock: &dyn Clock,
                         actor: &Actor, input: SubmitShop) -> Result<Shop, ShopError>;
// show_own_shop.rs
pub async fn show_own_shop(shops: &dyn ShopRepository, actor: &Actor) -> Result<Shop, ShopError>;
// update_shop_profile.rs
pub struct UpdateShopProfile { pub name: String, pub address: String, pub latitude: f64, pub longitude: f64,
                               pub opens_at: String, pub closes_at: String, pub phone: Option<String> }
pub async fn update_shop_profile(shops: &dyn ShopRepository, clock: &dyn Clock, actor: &Actor,
                                 input: UpdateShopProfile) -> Result<Shop, ShopError>;
// replace_shop_certificate.rs
pub struct ReplaceShopCertificate { pub certificate_number: String, pub certificate_expires_on: Date, pub certificate_file: CertificateUpload }
pub async fn replace_shop_certificate(shops: &dyn ShopRepository, files: &dyn CertificateFileStore, clock: &dyn Clock,
                                      actor: &Actor, input: ReplaceShopCertificate) -> Result<Shop, ShopError>;
// list_pending_shop_reviews.rs
pub const REVIEW_QUEUE_LIMIT: u64 = 100;
pub struct ShopReviewItem { pub shop: Shop, pub owner_name: String, pub owner_email: String, pub certificate_expired: bool }
pub async fn list_pending_shop_reviews(queries: &dyn ShopReviewQueries, clock: &dyn Clock, actor: &Actor)
                                       -> Result<Vec<ShopReviewItem>, ShopError>;
// read_shop_certificate.rs
pub struct CertificateFile { pub bytes: Vec<u8>, pub content_type: String }
pub async fn read_shop_certificate(shops: &dyn ShopRepository, files: &dyn CertificateFileStore, actor: &Actor,
                                   shop_id: ShopId) -> Result<CertificateFile, ShopError>;
// approve_shop.rs
pub async fn approve_shop(shops: &dyn ShopRepository, clock: &dyn Clock, actor: &Actor,
                          shop_id: ShopId, expected_version: u64) -> Result<Shop, ShopError>;
// reject_shop.rs
pub async fn reject_shop(shops: &dyn ShopRepository, clock: &dyn Clock, actor: &Actor,
                         shop_id: ShopId, expected_version: u64, reason: String) -> Result<Shop, ShopError>;
```

Steps. Every use case starts with the role check; a failed check returns `ShopError::Forbidden` before any port is called. Every use case that writes returns the aggregate that `insert` or `save` returned (it carries the new version).

- `submit_shop` (role `ShopOwner`): `shops.find_by_owner` → `Some` → `AlreadyExists`; build `GeoPoint::new`, `OpeningHours::parse`, `ShopProfile::new`, `CertificateDetails::new(.., clock.today())` — all before touching storage; `files.put(input.certificate_file)` (clone `content_type` first); `FoodSafetyCertificate::new(details, path, content_type)`; `shops.insert(NewShop { owner: actor.account_id, profile, certificate, submitted_at: clock.now() })`; when `insert` fails (`Duplicate` or `Port`), call `files.delete(&path)` ignoring its result, then return the error converted with `ShopError::from`.
- `show_own_shop` (role `ShopOwner`): `find_by_owner`; `None` → `NotFound`.
- `update_shop_profile` (role `ShopOwner`): `find_by_owner` (`None` → `NotFound`); build the profile as above; `shop.update_profile(profile, clock.now())`; `Ok(shops.save(&shop).await?)`.
- `replace_shop_certificate` (role `ShopOwner`): `find_by_owner` (`None` → `NotFound`); `CertificateDetails::new`; `files.put`; `let previous = shop.replace_certificate(new, clock.now())`; `shops.save(&shop)` — on failure (`Stale` or `Port`) delete the new file (ignore the result) and return the converted error; on success delete `previous.file_path()` (ignore the result) and return the saved shop.
- `list_pending_shop_reviews` (role `Admin`): `queries.pending(REVIEW_QUEUE_LIMIT)`; map each row to `ShopReviewItem` with `certificate_expired = shop.certificate().is_expired(clock.today())`.
- `read_shop_certificate` (role `Admin`): `find_by_id` (`None` → `NotFound`); `files.read(path)`; return bytes with the certificate's `content_type`.
- `approve_shop` (role `Admin`): `find_by_id` (`None` → `NotFound`); `shop.version() != expected_version` → `Stale`; `shop.approve(actor.account_id, clock.now(), clock.today())?`; `Ok(shops.save(&shop).await?)`.
- `reject_shop` (role `Admin`): `find_by_id` (`None` → `NotFound`); `shop.version() != expected_version` → `Stale`; `shop.reject(actor.account_id, &reason, clock.now())?`; `Ok(shops.save(&shop).await?)`.

**Order of checks** (spec `api-error-responses`, "Order of checks"): the route group answers `401`; `Valid<T>` answers transport `422`; then each use case checks role (`403`), existence (`404`), state (`409`: an existing shop, a stale version, a status that is not pending, an expired certificate at approval) and last the business rules on the submitted values (`422`). `reject` checks the status before the reason, so `409` comes before the reason's `422`.

**Concurrency.** One use case writes one aggregate through one repository call; the repository method is the transaction boundary. Lost updates are prevented by the version: `save` writes only when the stored version equals the loaded one, so of two requests that loaded the same version exactly one saves and the other gets `Stale` (`409`). The explicit `expected_version` of approval and rejection additionally ties an admin's decision to what the admin saw in the queue: if the owner replaced the certificate in between, the version differs and the decision is refused. Concurrent duplicates (two registrations with one e-mail, two submissions by one owner) are caught by the unique indexes and reported by the adapters as `InsertError::Duplicate`.

**Authorization** is a role check plus ownership-by-construction (owner endpoints carry no shop id and always resolve the shop from `actor.account_id`). The framework's `#[policy]` structs are not used: policies themselves are not tied to models, but every policy method takes the framework's `User` record as its first argument and is called through it (`user.authorize(..)`), which would pull `laravel` and `crate::models` into the application layer.

### D7. Error mapping to HTTP

One function, `be/src/http/errors.rs`:

```rust
use laravel::validation::InvalidInput;

use crate::application::shared::{ApplicationError, ErrorKind};

pub fn api_error<E: ApplicationError>(error: E) -> laravel::Error {
    match error.kind() {
        ErrorKind::Invalid { field } => {
            let mut errors = InvalidInput::new();
            errors.add(field, error.to_string());
            errors.into()
        }
        ErrorKind::Unauthenticated => laravel::Error::new(401, error),
        ErrorKind::Forbidden => laravel::Error::new(403, error),
        ErrorKind::NotFound => laravel::Error::new(404, error),
        ErrorKind::Conflict => laravel::Error::new(409, error),
        ErrorKind::Unexpected => laravel::Error::new(500, error),
    }
}
```

Handlers call use cases as `use_case(..).await.map_err(api_error)?`. The framework renders the JSON (`{ "message" }`, plus `errors` for `InvalidInput`), hides `5xx` messages outside debug mode and logs `5xx` only. Nothing is registered in `with_errors`; `#[derive(Status)]` is not used (it would pull the framework into the application layer). `ErrorKind::Unauthenticated` exists for later contexts; in this slice `401` is produced by the guard middleware.

Success conventions: `201` via `laravel::http::Created(resource)`; `200` via `Json(resource)`; a list via `Json` of a collection resource, a struct whose only field is `data` — here `Json(ShopReviewCollection { data })`, built by `ShopReviewCollection::new(&items)`; `204` via `laravel::http::NoContent`. Single resources are bare objects. `Created` and `NoContent` are always imported from `laravel::http` (never `laravel::model::Created`, which is a model event).

### D8. Authentication: bearer tokens through the framework's `RequestGuard`

Chosen because API routes are stateless and the session API errors on them (Context); the Nuxt app runs on another origin and CORS is configured without credentials (`be/src/config/cors.rs`). The existing `with_auth` session block in `be/src/app.rs:14-16` is left untouched.

- Table `personal_access_tokens` (D10). The plain token is `laravel::str::random(64)`, returned once; only `hex::encode(Sha256::digest(token))` is stored. Lifetime 30 days: `expires_at = laravel::now().plus(30.days()).timestamp()`. The guard refuses a token whose `expires_at` is not later than now, so a token is refused from exactly 30 days on.
- `be/src/infrastructure/identity/api_token_guard.rs`:

```rust
use laravel::auth::RequestGuard;
use laravel::container::singleton;
use laravel::prelude::*;

use super::access_token_store::hash_token;
use crate::models::{PersonalAccessTokenRecord, User};

#[singleton]
pub struct ApiTokenGuard;

impl RequestGuard for ApiTokenGuard {
    type User = User;

    async fn user(&self, request: &Request) -> laravel::Result<Option<User>> {
        let Some(token) = request.bearer_token() else {
            return Ok(None);
        };
        let hash = hash_token(token);
        let Some(record) =
            PersonalAccessTokenRecord::first_where(PersonalAccessTokenRecord::token_hash.eq(hash)).await?
        else {
            return Ok(None);
        };
        if record.expires_at <= laravel::now().timestamp() {
            return Ok(None);
        }
        User::find(record.user_id).await
    }
}
```

- Protected routes sit in `route.middleware(Authenticate::via::<ApiTokenGuard>()).group(..)` with `use laravel::auth::Authenticate;`. Handlers take `Authenticated(user): Authenticated<User>` and convert it with `crate::http::actor::actor(&user)?`:

```rust
// be/src/http/actor.rs
use crate::application::shared::Actor;
use crate::domain::identity::{AccountId, Role};
use crate::models::User;

pub fn actor(user: &User) -> laravel::Result<Actor> {
    let role = Role::parse(&user.role).map_err(|error| laravel::Error::new(500, error))?;
    Ok(Actor { account_id: AccountId(user.id), role })
}
```

- **Why a guest gets `401` and not a redirect.** The framework answers a rejected guest with a plain `401` when the request expects JSON or when no `#[laravel::auth::page(login)]` handler is registered, and redirects to the login page otherwise (Context). This application registers no login page and MUST NOT register one; that is what keeps the `401` independent of the client's `Accept` header. Feature tests that expect `401` still send `Accept: application/json` (`.header("accept", "application/json")`), so they hold under either condition.
- Log out reads the token from `request.bearer_token()` and revokes it; when the header is absent (only possible under `acting_as` in tests) the handler returns `204` without calling the use case.
- A failed log in is a `422` on `email` (the framework's own convention for failed logins), not a `401`.
- `POST /auth/register` and `POST /auth/login` share `Throttle::per_minute(10).bucket("auth")` with `use laravel::http::middleware::Throttle;` (`<fw-docs>\rate-limiting.md:29-74`). Both routes are outside the authenticated group, so the counter is keyed by the client's IP address.
- Input structs use `#[validate(anyone)]` everywhere; authentication is enforced by the route group, authorization by the use case. `#[validate(authenticated)]` is not used, so there is exactly one place that authenticates.

### D9. Certificate storage: the framework's private disk behind a port

`be/src/infrastructure/shop/certificate_file_store.rs` (copy verbatim). The disk is resolved inside every call and never stored in the adapter or its factory, so `laravel::storage::fake("local")` is the disk a test's requests write to:

```rust
use async_trait::async_trait;
use laravel::container::singleton;

use crate::application::shared::PortError;
use crate::application::shop::{CertificateFileStore, CertificateUpload};

pub struct DiskCertificateFileStore;

#[singleton(as = dyn CertificateFileStore)]
async fn certificate_file_store() -> laravel::Result<DiskCertificateFileStore> {
    Ok(DiskCertificateFileStore)
}

#[async_trait]
impl CertificateFileStore for DiskCertificateFileStore {
    async fn put(&self, file: CertificateUpload) -> Result<String, PortError> {
        let disk = laravel::storage::disk("local").map_err(PortError::new)?;
        let path = format!("shop-certificates/{}.{}", laravel::str::random(40), file.extension);
        disk.put(&path, file.bytes).await.map_err(PortError::new)?;

        Ok(path)
    }

    async fn read(&self, path: &str) -> Result<Vec<u8>, PortError> {
        let disk = laravel::storage::disk("local").map_err(PortError::new)?;
        let bytes = disk.get(path).await.map_err(PortError::new)?;

        Ok(bytes.to_vec())
    }

    async fn delete(&self, path: &str) -> Result<(), PortError> {
        let disk = laravel::storage::disk("local").map_err(PortError::new)?;
        disk.delete(path).await.map_err(PortError::new)?;

        Ok(())
    }
}
```

The stored name is `laravel::str::random(40)` plus the extension the framework derived from the file's bytes; nothing of the uploaded file name is used. The handler extracts `bytes`, `extension` and `content_type` from the validated `UploadedFile` (both derived from file content by the framework, never from the client's file name or declared type) and passes them in `CertificateUpload`; the 5120 KB cap makes in-memory handling safe and is below the framework's 16 MB form limit. Files are served only through the admin use case (`read_shop_certificate`), never by URL, and never to the owner.

Rejected: calling `UploadedFile::store` in the handler (the use case could not order "validate → store → persist → clean up"), and the `public` disk (certificates are personal documents).

### D10. Persistence

**Migrations** (forward-only, fixed names, function shape per `<fw-docs>\migrations.md:43-62`; every file has `use laravel::db::AnyTransaction;`, and files 1 and 3 also `use laravel::db::col;`):

`2026_12_07_000001_add_role_to_users_table.rs`

```rust
tx.schema()
    .alter("users", |table| {
        table.string("role").length(20).default("buyer");
        table.check("users_role_check", col("role").is_in(["buyer", "shop_owner", "admin"]));
    })
    .await
```

`2026_12_07_000002_create_personal_access_tokens_table.rs`

```rust
table.id();
table.foreign_id("user_id").constrained().cascade_on_delete();
table.string("token_hash").length(64).unique();
table.timestamp("expires_at");
table.timestamps();
table.index(["user_id"]);
```

`2026_12_07_000003_create_shops_table.rs`

```rust
table.id();
table.foreign_id("owner_id").references("users").restrict_on_delete();
table.string("name").length(120);
table.string("address");
table.double("latitude");
table.double("longitude");
table.time("opens_at");
table.time("closes_at");
table.string("phone").length(20).nullable();
table.string("verification_status").length(20);
table.text("rejection_reason").nullable();
table.timestamp("submitted_at");
table.timestamp("reviewed_at").nullable();
table.foreign_id("reviewed_by").nullable().references("users").null_on_delete();
table.big_integer("version").default(0);
table.timestamps();
table.unique(["owner_id"]);
table.index(["verification_status", "submitted_at", "id"]);
table.check(
    "shops_verification_status_check",
    col("verification_status").is_in(["pending", "verified", "rejected"]),
);
table.check("shops_latitude_check", col("latitude").ge(-90.0) & col("latitude").le(90.0));
table.check("shops_longitude_check", col("longitude").ge(-180.0) & col("longitude").le(180.0));
table.check("shops_opening_hours_check", col("opens_at").lt(col("closes_at")));
table.check(
    "shops_rejection_reason_check",
    (col("verification_status").eq("rejected") & col("rejection_reason").is_not_null())
        | (col("verification_status").ne("rejected") & col("rejection_reason").is_null()),
);
```

`2026_12_07_000004_create_shop_documents_table.rs`

```rust
table.id();
table.foreign_id("shop_id").constrained().cascade_on_delete();
table.string("certificate_number").length(100);
table.date("expires_on");
table.string("file_path");
table.string("content_type").length(100);
table.timestamps();
table.unique(["shop_id"]);
```

Data-model decisions:

- The CHECK constraints repeat the domain's invariants so that a write that bypasses the domain (a console command, a manual fix) cannot store a state the mapping in D10 would reject. `rejection_reason` is non-null exactly when the status is `rejected`.
- `shops.owner_id` uses `restrict_on_delete()`: a user who owns a shop cannot be deleted, so a shop row and its certificate file are never orphaned by a cascade. `personal_access_tokens.user_id` cascades (tokens die with the user); `shops.reviewed_by` is set to NULL when the reviewing admin is deleted. This change has no account-deletion feature.
- `shops.version` is the optimistic-concurrency counter (default 0, incremented by every `save`).
- The queue index covers the queue's filter and its complete ordering: `(verification_status, submitted_at, id)`.
- `table.timestamp` is a PostgreSQL `timestamp` without time zone. It is correct only while every write goes through the framework, which writes UTC; a manual SQL write in a session with another time zone would be misread.

**Records** (`#[model]`; new ones carry the `Record` suffix and an explicit table so they are never mistaken for domain entities; `User` keeps its name because the framework's auth types are bound to it):

```rust
// models/user.rs — add after `email_verified_at`
#[default]
pub role: String,
// and two factory states after `unverified`
pub fn shop_owner(self) -> Self { self.state(|user, _| user.role("shop_owner")) }
pub fn admin(self) -> Self { self.state(|user, _| user.role("admin")) }

// models/personal_access_token.rs
#[model(table = "personal_access_tokens")]
pub struct PersonalAccessTokenRecord { pub id: u64, pub user_id: u64, pub token_hash: String, pub expires_at: Timestamp,
                                       pub created_at: Timestamp, pub updated_at: Timestamp }

// models/shop.rs
#[model(table = "shops")]
pub struct ShopRecord { pub id: u64, pub owner_id: u64, pub name: String, pub address: String, pub latitude: f64, pub longitude: f64,
                        pub opens_at: Time, pub closes_at: Time, pub phone: Option<String>, pub verification_status: String,
                        pub rejection_reason: Option<String>, pub submitted_at: Timestamp, pub reviewed_at: Option<Timestamp>,
                        pub reviewed_by: Option<u64>, #[default] pub version: u64,
                        pub created_at: Timestamp, pub updated_at: Timestamp }

// models/shop_document.rs
#[model(table = "shop_documents")]
pub struct ShopDocumentRecord { pub id: u64, pub shop_id: u64, pub certificate_number: String, pub expires_on: Date,
                                pub file_path: String, pub content_type: String, pub created_at: Timestamp, pub updated_at: Timestamp }
```

`Timestamp` is `laravel::time::Timestamp`; `Date`/`Time` are `laravel::time::civil::{Date, Time}` (the same types as `jiff`'s). No factories for the three new records: tests create rows with `create!` in `tests/support/mod.rs` (D12). Records are never returned from handlers.

**Adapters** — one unit struct per port (`pub struct`, no fields), registered with the documented factory form:

```rust
pub struct DbAccountRepository;

#[singleton(as = dyn AccountRepository)]
async fn account_repository() -> laravel::Result<DbAccountRepository> {
    Ok(DbAccountRepository)
}
```

| Port | Adapter (file) | Factory fn |
|---|---|---|
| `AccountRepository` | `DbAccountRepository` (`infrastructure/identity/account_repository.rs`) | `account_repository` |
| `PasswordHasher` | `BcryptPasswordHasher` (`…/identity/password_hasher.rs`) | `password_hasher` |
| `AccessTokenStore` | `DbAccessTokenStore` (`…/identity/access_token_store.rs`) | `access_token_store` |
| `ShopRepository` | `DbShopRepository` (`…/shop/shop_repository.rs`) | `shop_repository` |
| `ShopReviewQueries` | `DbShopReviewQueries` (`…/shop/shop_review_queries.rs`) | `shop_review_queries` |
| `CertificateFileStore` | `DiskCertificateFileStore` (`…/shop/certificate_file_store.rs`) | `certificate_file_store` |
| `Clock` | `SystemClock` (`infrastructure/shared/clock.rs`) | `clock` |

Every framework error in an adapter is converted with `.map_err(PortError::new)` (`laravel::Error` converts into `Box<dyn Error + Send + Sync>`), except that an insert first asks `laravel::db::is_unique_violation(&error)` and reports `InsertError::Duplicate`. Every insert runs inside `laravel::db::transaction`: a nested transaction is a savepoint (`<fw-docs>\database.md:771`), so a refused insert rolls back alone — this matters in tests, where each test runs inside one transaction that is never committed (`<fw-docs>\testing.md:769`). Reference adapter:

```rust
#[async_trait]
impl AccountRepository for DbAccountRepository {
    async fn find_by_id(&self, id: AccountId) -> Result<Option<Account>, PortError> {
        let user = User::find(id.0).await.map_err(PortError::new)?;
        user.map(to_account).transpose()
    }

    async fn find_by_email(&self, email: &EmailAddress) -> Result<Option<Account>, PortError> {
        let user = User::first_where(User::email.eq(email.as_str())).await.map_err(PortError::new)?;
        user.map(to_account).transpose()
    }

    async fn insert(&self, account: NewAccount) -> Result<Account, InsertError> {
        // Its own transaction: inside an outer one (every test runs in one) it is a savepoint, so a
        // refused insert does not abort the outer transaction.
        let created = laravel::db::transaction(async |_| {
            create!(User {
                name: account.name.as_str(),
                email: account.email.as_str(),
                password: PasswordHash::from(account.password_hash.clone()),
                role: account.role.as_str(),
            })
            .await
        })
        .await;

        match created {
            Ok(user) => Ok(to_account(user)?),
            Err(error) if laravel::db::is_unique_violation(&error) => Err(InsertError::Duplicate),
            Err(error) => Err(InsertError::Port(PortError::new(error))),
        }
    }
}

fn to_account(user: User) -> Result<Account, PortError> {
    Ok(Account {
        id: AccountId(user.id),
        name: AccountName::parse(&user.name).map_err(PortError::new)?,
        email: EmailAddress::parse(&user.email).map_err(PortError::new)?,
        role: Role::parse(&user.role).map_err(PortError::new)?,
        password_hash: user.password.into_string(),
    })
}
```

`BcryptPasswordHasher` (copy verbatim). A password longer than 72 bytes can never belong to an account (registration refuses it) and `hash::make` rejects it immediately, so `verify` hashes its first 72 bytes instead; an unknown e-mail and an over-long password therefore cost the same hashing time as a wrong password:

```rust
#[async_trait]
impl PasswordHasher for BcryptPasswordHasher {
    async fn hash(&self, plain: &str) -> Result<String, PortError> {
        let hash = laravel::hash::make(plain).await.map_err(PortError::new)?;

        Ok(hash.into_string())
    }

    async fn verify(&self, plain: &str, hash: Option<&str>) -> bool {
        match hash {
            Some(hash) if plain.len() <= 72 => laravel::hash::check(plain, hash).await,
            _ => {
                let _ = laravel::hash::make(first_72_bytes(plain)).await;
                false
            }
        }
    }
}

fn first_72_bytes(plain: &str) -> &str {
    let mut end = plain.len().min(72);
    while !plain.is_char_boundary(end) {
        end -= 1;
    }
    &plain[..end]
}
```

`DbShopRepository` writes (copy verbatim). The transaction closure returns `laravel::Result<_>`; port and domain types are produced only after the transaction, by `to_shop`:

```rust
async fn insert(&self, shop: NewShop) -> Result<Shop, InsertError> {
    let profile = &shop.profile;
    let certificate = &shop.certificate;

    let created = laravel::db::transaction(async |_| {
        let record = create!(ShopRecord {
            owner_id: shop.owner.0,
            name: profile.name(),
            address: profile.address(),
            latitude: profile.location().latitude(),
            longitude: profile.location().longitude(),
            opens_at: profile.opening_hours().opens_at(),
            closes_at: profile.opening_hours().closes_at(),
            phone: profile.phone().map(str::to_owned),
            verification_status: "pending",
            submitted_at: shop.submitted_at,
        })
        .await?;
        let document = create!(ShopDocumentRecord {
            shop_id: record.id,
            certificate_number: certificate.number(),
            expires_on: certificate.expires_on(),
            file_path: certificate.file_path(),
            content_type: certificate.content_type(),
        })
        .await?;

        Ok((record, document))
    })
    .await;

    match created {
        Ok((record, document)) => Ok(to_shop(record, document)?),
        Err(error) if laravel::db::is_unique_violation(&error) => Err(InsertError::Duplicate),
        Err(error) => Err(InsertError::Port(PortError::new(error))),
    }
}

async fn save(&self, shop: &Shop) -> Result<Shop, SaveError> {
    let id = shop.id().0;
    let loaded_version = shop.version();
    let profile = shop.profile();
    let certificate = shop.certificate();

    let saved = laravel::db::transaction(async |_| {
        let changed = update!(ShopRecord::query()
            .filter(ShopRecord::id.eq(id) & ShopRecord::version.eq(loaded_version)) {
            name: profile.name(),
            address: profile.address(),
            latitude: profile.location().latitude(),
            longitude: profile.location().longitude(),
            opens_at: profile.opening_hours().opens_at(),
            closes_at: profile.opening_hours().closes_at(),
            phone: profile.phone().map(str::to_owned),
            verification_status: shop.status().as_str(),
            rejection_reason: shop.rejection_reason().map(str::to_owned),
            submitted_at: shop.submitted_at(),
            reviewed_at: shop.reviewed_at(),
            reviewed_by: shop.reviewed_by().map(|reviewer| reviewer.0),
            version: loaded_version + 1,
        })
        .await?;
        if changed == 0 {
            return Ok(None);
        }

        update!(ShopDocumentRecord::query().filter(ShopDocumentRecord::shop_id.eq(id)) {
            certificate_number: certificate.number(),
            expires_on: certificate.expires_on(),
            file_path: certificate.file_path(),
            content_type: certificate.content_type(),
        })
        .await?;

        let Some(record) = ShopRecord::find(id).await? else {
            return Ok(None);
        };
        let Some(document) = ShopDocumentRecord::first_where(ShopDocumentRecord::shop_id.eq(id)).await? else {
            return Err(laravel::Error::msg("shop document is missing"));
        };

        Ok(Some((record, document)))
    })
    .await
    .map_err(PortError::new)?;

    match saved {
        Some((record, document)) => Ok(to_shop(record, document)?),
        None => Err(SaveError::Stale),
    }
}
```

The guarded `UPDATE … WHERE id = ? AND version = ?` is what makes `save` safe under PostgreSQL's default isolation: the second of two concurrent saves waits for the first, then matches zero rows. Zero affected rows means "stale" (or the row is gone) and nothing else is written.

Other adapters:

- `DbAccessTokenStore`: `pub fn hash_token(plain: &str) -> String { hex::encode(Sha256::digest(plain.as_bytes())) }` in the same file (with `use sha2::{Digest, Sha256};`); `issue` generates `laravel::str::random(64)`, creates a `PersonalAccessTokenRecord` (`user_id`, `token_hash: hash_token(&token)`, `expires_at` per D8) and returns the plain token; `revoke` runs `PersonalAccessTokenRecord::query().filter(PersonalAccessTokenRecord::token_hash.eq(hash_token(plain_token))).delete().await`.
- `SystemClock`: `now()` = `laravel::now().timestamp()`; `today()` = `laravel::now().in_tz("Asia/Ho_Chi_Minh").map(|local| local.date()).unwrap_or_else(|_| laravel::time::today())`.
- `infrastructure/shop/mapping.rs`: `pub(super) fn to_shop(record: ShopRecord, document: ShopDocumentRecord) -> Result<Shop, PortError>` — `GeoPoint::new`, `OpeningHours::new(record.opens_at, record.closes_at)`, `ShopProfile::new(&record.name, &record.address, location, hours, record.phone.as_deref())`, `FoodSafetyCertificate::restore(..)`, `VerificationStatus::parse(..).ok_or_else(|| PortError::new("unknown verification status"))`, then `Shop::restore(ShopSnapshot { .., version: record.version })`; rule violations become `PortError::new(violation)` (corrupt stored data is an infrastructure failure).
- `DbShopRepository` reads: `find_by_id` = `ShopRecord::find(id.0)`; `find_by_owner` = `ShopRecord::first_where(ShopRecord::owner_id.eq(owner.0))`; both then load `ShopDocumentRecord::first_where(ShopDocumentRecord::shop_id.eq(record.id))` (a missing document is `PortError::new("shop document is missing")`) and call `to_shop`.
- `DbShopReviewQueries::pending(limit)`: `ShopRecord::query().filter(ShopRecord::verification_status.eq("pending")).order_by(ShopRecord::submitted_at).order_by(ShopRecord::id).limit(limit).get()`; then one query each for `ShopDocumentRecord` (`shop_id.is_in(ids)`) and `User` (`id.is_in(owner_ids)`), joined in memory in the order of the shop rows (three queries, no N+1). A shop whose document or owner is missing is a `PortError`.

**Seeder** (`be/database/seeders/mod.rs`): keep the test user; the admin account is created only outside production, decided by one pure function that a unit test covers:

```rust
use laravel::config::app::Environment;
use laravel::db::seeder;
use laravel::model::create;

use crate::models::User;

#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    // User::factory().count(10).create().await?;

    create!(User::factory() {
        name: "Test User",
        email: "test@example.com",
    })
    .await?;

    if seeds_admin_account(&laravel::config().app.env) {
        User::factory().admin().create().name("Admin").email("admin@example.com").await?;
    }

    Ok(())
}

/// The demo admin account exists only outside production.
fn seeds_admin_account(environment: &Environment) -> bool {
    !environment.is_production()
}
```

The seeded admin's password is the factory's `password`. How a production admin is created is out of scope (Open Questions).

### D11. HTTP layer

Handlers are resource-style modules (`be/AGENTS.md:30` is kept) and do exactly three things: build the use-case input from validated transport input, call the use case, wrap the output in a resource.

**Routes** (`be/src/routes/api.rs`; all under `/api`):

| Method & path | Handler | Use case | Success |
|---|---|---|---|
| `POST /auth/register` | `registrations::store` | `register_account` | `201` `{ user, token }` |
| `POST /auth/login` | `access_tokens::store` | `log_in` | `200` `{ user, token }` |
| `POST /auth/logout` | `access_tokens::destroy` | `log_out` | `204` |
| `GET /auth/me` | `current_user::show` | `show_current_account` | `200` account |
| `GET /shop` | `shop::show` | `show_own_shop` | `200` shop |
| `POST /shop` (multipart) | `shop::store` | `submit_shop` | `201` shop |
| `PUT /shop` (JSON) | `shop::update` | `update_shop_profile` | `200` shop |
| `POST /shop/certificate` (multipart) | `shop_certificate::store` | `replace_shop_certificate` | `200` shop |
| `GET /admin/shop-reviews` | `admin::shop_reviews::index` | `list_pending_shop_reviews` | `200` `{ data }` |
| `GET /admin/shop-reviews/{shop}/certificate` | `admin::shop_review_certificates::show` | `read_shop_certificate` | `200` file bytes |
| `POST /admin/shop-reviews/{shop}/approval` (JSON) | `admin::shop_approvals::store` | `approve_shop` | `200` shop |
| `POST /admin/shop-reviews/{shop}/rejection` (JSON) | `admin::shop_rejections::store` | `reject_shop` | `200` shop |

```rust
use laravel::auth::Authenticate;
use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::handlers::{access_tokens, admin, current_user, registrations, shop, shop_certificate};
use crate::infrastructure::identity::ApiTokenGuard;

pub fn routes(route: &mut Router) {
    route.get("/version", async || Json(json!({ "laravel": laravel::VERSION })));

    route
        .prefix("/auth")
        .middleware(Throttle::per_minute(10).bucket("auth"))
        .group(|route| {
            route.post("/register", registrations::store);
            route.post("/login", access_tokens::store);
        });

    route.middleware(Authenticate::via::<ApiTokenGuard>()).group(|route| {
        route.post("/auth/logout", access_tokens::destroy);
        route.get("/auth/me", current_user::show);

        route.get("/shop", shop::show);
        route.post("/shop", shop::store);
        route.put("/shop", shop::update);
        route.post("/shop/certificate", shop_certificate::store);

        route.prefix("/admin").group(|route| {
            route.get("/shop-reviews", admin::shop_reviews::index);
            route.get("/shop-reviews/{shop}/certificate", admin::shop_review_certificates::show);
            route.post("/shop-reviews/{shop}/approval", admin::shop_approvals::store);
            route.post("/shop-reviews/{shop}/rejection", admin::shop_rejections::store);
        });
    });

    route.fallback(async || laravel::abort(404));
}
```

The existing `use` lines of `be/src/routes/api.rs` stay; the four lines above are added to them. Multipart endpoints use `POST` (file replacement is modelled as creating a new certificate for the shop). There is no `/admin` middleware: the `Admin` role is checked in the use case, like every other role; `/admin` groups endpoints by audience (D2).

**Transport validation vs business rules**: input structs check presence, type and a coarse size cap only; exact limits, formats and cross-field rules live in the domain and come back as `422` field errors through D7. The two exceptions are the certificate file's type and size (`mimes`, `max_kilobytes`): they need the framework's content sniffing and the multipart parser, so they are transport rules. The framework's `unique(Model::col)`, `exists(..)` and `fills = Model` are not used in `src/http/`.

Input structs (all `#[laravel::input]` + `#[validate(anyone)]`; `Valid<T>` is the last handler argument):

| Struct (file) | Fields and transport rules |
|---|---|
| `StoreRegistration` (`registrations.rs`) | `name: String` `required, max_length(255)`; `email: String` `#[transform(lowercase)]` `required, email, max_length(255)`; `password: laravel::hash::Password` `required, password, confirmed`; `role: String` `required, max_length(20)` |
| `StoreAccessToken` (`access_tokens.rs`) | `email: String` `#[transform(lowercase)]` `required, max_length(255)`; `password: String` `required, max_length(255)` |
| `StoreShop` (`shop.rs`) | `name: String` `required, max_length(255)`; `address: String` `required, max_length(500)`; `latitude: f64` `required`; `longitude: f64` `required`; `opens_at: String` `required, max_length(5)`; `closes_at: String` `required, max_length(5)`; `phone: Option<String>` `max_length(30)`; `certificate_number: String` `required, max_length(255)`; `certificate_expires_on: laravel::time::civil::Date` `required`; `certificate: laravel::http::UploadedFile` `required, mimes("pdf", "jpg", "png"), max_kilobytes(5120)` |
| `UpdateShop` (`shop.rs`) | the seven profile fields of `StoreShop`, same rules |
| `StoreShopCertificate` (`shop_certificate.rs`) | the three certificate fields of `StoreShop`, same rules |
| `StoreShopApproval` (`admin/shop_approvals.rs`) | `version: u64` `required` |
| `StoreShopRejection` (`admin/shop_rejections.rs`) | `reason: String` `required, max_length(2000)`; `version: u64` `required` |

`role` is deliberately not restricted with `one_of` at the transport level: the domain decides (`RoleUnknown`, `RoleNotSelfRegistrable`), and both come back as `422` on `role`.

Reference handlers (the `use` lines shown are exact; `Created` and `NoContent` come from `laravel::http`):

```rust
// be/src/http/handlers/registrations.rs
use laravel::hash::Password;
use laravel::http::Created;
use laravel::prelude::*;

use crate::application::identity::{
    AccessTokenStore, AccountRepository, PasswordHasher, RegisterAccount, register_account,
};
use crate::http::errors::api_error;
use crate::http::resources::AuthResource;

#[laravel::input]
#[validate(anyone)]
pub struct StoreRegistration {
    #[validate(required, max_length(255))]
    pub name: String,
    #[transform(lowercase)]
    #[validate(required, email, max_length(255))]
    pub email: String,
    #[validate(required, password, confirmed)]
    pub password: Password,
    #[validate(required, max_length(20))]
    pub role: String,
}

pub async fn store(
    accounts: Inject<dyn AccountRepository>,
    hasher: Inject<dyn PasswordHasher>,
    tokens: Inject<dyn AccessTokenStore>,
    Valid(form): Valid<StoreRegistration>,
) -> laravel::Result<Created<AuthResource>> {
    let input = RegisterAccount {
        name: form.name,
        email: form.email,
        password: form.password.as_str().to_owned(),
        role: form.role,
    };
    let registered = register_account(&*accounts, &*hasher, &*tokens, input).await.map_err(api_error)?;

    Ok(Created(AuthResource::new(&registered.account, registered.token)))
}

// be/src/http/handlers/shop.rs
use laravel::http::{Created, UploadedFile};
use laravel::prelude::*;
use laravel::time::civil::Date;

use crate::application::shared::Clock;
use crate::application::shop::{
    CertificateFileStore, CertificateUpload, ShopRepository, SubmitShop, UpdateShopProfile, show_own_shop,
    submit_shop, update_shop_profile,
};
use crate::http::actor::actor;
use crate::http::errors::api_error;
use crate::http::resources::ShopResource;
use crate::models::User;

pub async fn store(
    Authenticated(user): Authenticated<User>,
    shops: Inject<dyn ShopRepository>,
    files: Inject<dyn CertificateFileStore>,
    clock: Inject<dyn Clock>,
    Valid(form): Valid<StoreShop>,
) -> laravel::Result<Created<ShopResource>> {
    let certificate_file = CertificateUpload {
        bytes: form.certificate.bytes().await?,
        extension: form.certificate.extension().unwrap_or("bin").to_owned(),
        content_type: form.certificate.content_type().unwrap_or("application/octet-stream").to_owned(),
    };
    let input = SubmitShop {
        name: form.name,
        address: form.address,
        latitude: form.latitude,
        longitude: form.longitude,
        opens_at: form.opens_at,
        closes_at: form.closes_at,
        phone: form.phone,
        certificate_number: form.certificate_number,
        certificate_expires_on: form.certificate_expires_on,
        certificate_file,
    };
    let shop = submit_shop(&*shops, &*files, &*clock, &actor(&user)?, input).await.map_err(api_error)?;

    Ok(Created(ShopResource::new(&shop)))
}

// be/src/http/handlers/admin/shop_approvals.rs
use laravel::prelude::*;

use crate::application::shared::Clock;
use crate::application::shop::{ShopRepository, approve_shop};
use crate::domain::shop::ShopId;
use crate::http::actor::actor;
use crate::http::errors::api_error;
use crate::http::resources::ShopResource;
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct StoreShopApproval {
    #[validate(required)]
    pub version: u64,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    shops: Inject<dyn ShopRepository>,
    clock: Inject<dyn Clock>,
    Params(shop): Params<u64>,
    Valid(form): Valid<StoreShopApproval>,
) -> laravel::Result<Json<ShopResource>> {
    let shop = approve_shop(&*shops, &*clock, &actor(&user)?, ShopId(shop), form.version)
        .await
        .map_err(api_error)?;

    Ok(Json(ShopResource::new(&shop)))
}

// be/src/http/handlers/admin/shop_review_certificates.rs
use laravel::http::IntoResponse;
use laravel::prelude::*;

use crate::application::shop::{CertificateFileStore, ShopRepository, read_shop_certificate};
use crate::domain::shop::ShopId;
use crate::http::actor::actor;
use crate::http::errors::api_error;
use crate::models::User;

pub async fn show(
    Authenticated(user): Authenticated<User>,
    shops: Inject<dyn ShopRepository>,
    files: Inject<dyn CertificateFileStore>,
    Params(shop): Params<u64>,
) -> laravel::Result<Response> {
    let file = read_shop_certificate(&*shops, &*files, &actor(&user)?, ShopId(shop)).await.map_err(api_error)?;
    let disposition = format!("attachment; filename=\"certificate-{shop}.{}\"", extension_of(&file.content_type));

    Ok(file
        .bytes
        .with_header("content-type", file.content_type)
        .with_header("content-disposition", disposition)
        .with_header("x-content-type-options", "nosniff")
        .with_header("cache-control", "private, no-store"))
}

fn extension_of(content_type: &str) -> &'static str {
    match content_type {
        "application/pdf" => "pdf",
        "image/jpeg" => "jpg",
        "image/png" => "png",
        _ => "bin",
    }
}

// be/src/http/handlers/access_tokens.rs
pub async fn destroy(tokens: Inject<dyn AccessTokenStore>, request: Request) -> laravel::Result<NoContent> {
    if let Some(token) = request.bearer_token() {
        log_out(&*tokens, token).await.map_err(api_error)?;
    }

    Ok(NoContent)
}
```

`with_header` is a method of the `IntoResponse` trait; `use laravel::http::IntoResponse;` is written explicitly in the download handler (it compiles whether or not the prelude also re-exports the trait). The four download headers make the browser save the file instead of rendering it, forbid content sniffing and keep the personal document out of caches.

Argument order in every handler: `Authenticated<User>`, then `Inject<..>` ports, then `Params<..>`, then `Valid<..>` or `Request` last. A `{shop}` that is not a number is a `404` from `Params<u64>`.

**Resources** (`#[derive(serde::Serialize)]` structs; the only place JSON shapes are defined):

```rust
// resources/account.rs
pub struct AccountResource { pub id: u64, pub name: String, pub email: String, pub role: &'static str }
impl AccountResource { pub fn new(account: &Account) -> Self; }
pub struct AuthResource { pub user: AccountResource, pub token: String }
impl AuthResource { pub fn new(account: &Account, token: String) -> Self; }
// resources/shop.rs
pub struct CertificateResource { pub number: String, pub expires_on: String, pub content_type: String }
impl CertificateResource { pub fn new(certificate: &FoodSafetyCertificate) -> Self; }
pub struct ShopResource {
    pub id: u64, pub name: String, pub address: String, pub latitude: f64, pub longitude: f64,
    pub opens_at: String, pub closes_at: String, pub phone: Option<String>,
    pub verification_status: &'static str, pub rejection_reason: Option<String>,
    pub submitted_at: String, pub reviewed_at: Option<String>, pub certificate: CertificateResource,
}
impl ShopResource { pub fn new(shop: &Shop) -> Self; }
// resources/shop_review.rs
pub struct ShopOwnerResource { pub name: String, pub email: String }
impl ShopOwnerResource { pub fn new(name: &str, email: &str) -> Self; }
pub struct ShopReviewResource { pub shop: ShopResource, pub owner: ShopOwnerResource, pub certificate_expired: bool, pub version: u64 }
impl ShopReviewResource { pub fn new(item: &ShopReviewItem) -> Self; }      // version = item.shop.version()
pub struct ShopReviewCollection { pub data: Vec<ShopReviewResource> }
impl ShopReviewCollection { pub fn new(items: &[ShopReviewItem]) -> Self; }
```

Formatting: `submitted_at`/`reviewed_at` = `Timestamp::to_string()` (RFC 3339 UTC, e.g. `2026-12-07T03:00:00Z`); `expires_on` = `Date::to_string()` (`YYYY-MM-DD`); times via `opens_at_text()`/`closes_at_text()`; `Option` fields serialize as `null` (no `skip_serializing_if`). `reviewed_by` and `file_path` are never exposed. `version` appears only on the review-queue entry, the one place a client needs it.

### D12. Test conventions

| Layer | Where | Kind | Needs PostgreSQL | Run with |
|---|---|---|---|---|
| domain | `#[cfg(test)] mod tests` at the bottom of each domain file | `#[test]` | no | `cargo test --lib domain::` |
| application | `#[cfg(test)] mod tests` at the bottom of each use-case file, fakes in `application/<ctx>/fakes.rs` | `#[tokio::test]` | no | `cargo test --lib application::` |
| http (pure parts) | `#[cfg(test)] mod tests` in `src/http/errors.rs`, `src/http/resources/*.rs`, `src/http/handlers/admin/shop_review_certificates.rs` | `#[test]` | no | `cargo test --lib http::` |
| seeder gate | `#[cfg(test)] mod tests` in `database/seeders/mod.rs` | `#[test]` | no | `cargo test --lib seeders` |
| architecture | `be/tests/architecture.rs` | `#[test]` | no | `cargo test --test architecture` |
| adapters | `be/tests/adapters.rs` (adapters called directly) | `#[laravel::test]` with `app: Application` | yes | `cargo test --test adapters` |
| infrastructure + http | `be/tests/auth.rs`, `shop_profile.rs`, `shop_verification.rs`, `api.rs` | `#[laravel::test]` with `app: Application` | yes | `cargo test --test <name>` |

**Fakes** (in-memory, `std::sync::Mutex`, no framework types), compiled only for tests:

- `application/identity/fakes.rs`:
  - `InMemoryAccounts` (`Default`): `insert` returns `Err(InsertError::Duplicate)` when an account with the same e-mail is stored, else stores it with `AccountId(n + 1)`. `pub fn hiding_reads(self) -> Self`: afterwards `find_by_email` always returns `Ok(None)` (a registration that committed after this request's availability check). `pub fn count(&self) -> usize`.
  - `FakeHasher`: `hash` → `format!("hashed:{plain}")`; `verify(plain, Some(h))` → `h == format!("hashed:{plain}")`; `None` → `false`.
  - `InMemoryTokens` (`Default`): `issue` → `format!("token-{n}")`; `revoke` removes it; `pub fn holds(&self, token: &str) -> bool`.
- `application/shop/fakes.rs`:
  - `InMemoryShops` (`Default`): `insert` returns `Err(InsertError::Duplicate)` when a shop of that owner is stored, else stores `Shop::restore(..)` with `ShopId(n + 1)`, status `Pending`, no reason, no review fields, version `0`. `save` returns `Err(SaveError::Stale)` when no shop with that id is stored or the stored version differs from `shop.version()`; else it stores and returns `Shop::restore(snapshot)` where `snapshot = shop.snapshot()` with `version + 1`. Builders: `pub fn with(shop: Shop) -> Self`; `pub fn fail_writes(self) -> Self` (afterwards `insert` returns `Err(InsertError::Port(PortError::new("write failed")))` and `save` returns `Err(SaveError::Port(PortError::new("write failed")))`, reads keep working); `pub fn hiding_reads(self) -> Self` (afterwards `find_by_owner` returns `Ok(None)`); `pub fn concurrently_modified(self) -> Self` (afterwards every `find_by_id` / `find_by_owner` that returns a shop increments the stored copy's version right after reading, as if another request saved in between). `pub fn all(&self) -> Vec<Shop>`.
  - `InMemoryCertificateFiles` (`Default`; `pub fn with(path: &str, bytes: &[u8]) -> Self`): `put` stores under `format!("shop-certificates/file-{n}.{extension}")`; `pub fn paths(&self) -> Vec<String>` sorted.
  - `FixedClock { pub now: jiff::Timestamp, pub today: jiff::civil::Date }` with `pub fn at_test_time() -> Self` (now `2026-12-07T03:00:00Z`, today 2026-12-07).
  - `StubShopReviewQueries`: `pub fn new(rows: Vec<PendingShopReview>) -> Self`, `pub fn seen_limit(&self) -> Option<u64>`; `pending` records the limit and returns clones of the rows.
  - `pub fn sample_shop(id: u64, owner: u64, status: VerificationStatus, expires_on: jiff::civil::Date) -> Shop`: name "Bánh mì Cô Ba", address "12 Lê Lợi, Quận 1", point (10.7769, 106.7009), hours "06:30"–"21:30", no phone, certificate number "0412/2025", file path "shop-certificates/old.png", content type "image/png", `submitted_at` `2026-12-01T00:00:00Z`, version `0`; for `Rejected` a `rejection_reason` "Ảnh giấy chứng nhận bị mờ"; for `Verified` and `Rejected` a `reviewed_at` and `reviewed_by`.

**Feature-test fixtures** — `be/tests/support/mod.rs`, included with `mod support;`. This is the single definition; `tasks.md` refers to it:

```rust
#![allow(dead_code)]

pub const FIXTURE_FILE: &str = "shop-certificates/fixture.png";

pub async fn buyer() -> laravel::Result<User>;        // User::factory().create().await
pub async fn shop_owner() -> laravel::Result<User>;   // User::factory().shop_owner().create().await
pub async fn admin() -> laravel::Result<User>;        // User::factory().admin().create().await

pub fn valid_until() -> Date;                         // 2099-12-31
pub fn expired_on() -> Date;                          // 2000-01-01
pub fn today() -> laravel::Result<Date>;              // laravel::now().in_tz("Asia/Ho_Chi_Minh")?.date()

/// Creates a shop row and its document row with `create!`. It writes no file.
pub async fn shop_for(owner: &User, status: &str, certificate_expires_on: Date) -> laravel::Result<ShopRecord>;

pub fn shop_form() -> Vec<(&'static str, String)>;
pub fn shop_form_with(overrides: &[(&'static str, &str)]) -> Vec<(&'static str, String)>;
pub fn shop_form_without(key: &str) -> Vec<(&'static str, String)>;
pub fn certificate_form() -> Vec<(&'static str, String)>;
pub fn shop_profile_json() -> serde_json::Value;
pub fn registration(email: &str, role: &str) -> serde_json::Value;
pub fn png_of(bytes: usize) -> Vec<u8>;
```

- `shop_for`: `ShopRecord` with `owner_id`, name "Bánh mì Cô Ba", address "12 Lê Lợi, Quận 1", latitude 10.7769, longitude 106.7009, `opens_at` `jiff::civil::time(6, 30, 0, 0)`, `closes_at` `jiff::civil::time(21, 30, 0, 0)`, `verification_status: status`, `submitted_at: laravel::now().timestamp()`, `rejection_reason` `Some("Ảnh giấy chứng nhận bị mờ")` exactly when `status` is "rejected" (the CHECK constraint requires it exactly then) and `None` otherwise, `reviewed_at` `Some(laravel::now().timestamp())` exactly when `status` is not "pending". `ShopDocumentRecord` with `shop_id`, number "0412/2025", the given expiry, `file_path: FIXTURE_FILE`, `content_type` "image/png". The shop's version is `0`. A test that needs the file to exist writes it itself: `disk.put(support::FIXTURE_FILE, b"old".to_vec()).await?`.
- `shop_form`: `name` "Bánh mì Cô Ba", `address` "12 Lê Lợi, Quận 1", `latitude` "10.7769", `longitude` "106.7009", `opens_at` "06:30", `closes_at` "21:30", `phone` "0901234567", `certificate_number` "0412/2025", `certificate_expires_on` "2099-12-31". `shop_form_with` replaces the value of each named key; `shop_form_without` drops one key.
- `certificate_form`: `certificate_number` "0999/2026", `certificate_expires_on` "2099-12-31".
- `shop_profile_json`: the seven profile fields with the values of `shop_form`, latitude and longitude as JSON numbers.
- `registration`: `name` "Lan", the given `email` and `role`, `password` and `password_confirmation` "matkhau123".
- `png_of(bytes)`: the eight PNG signature bytes `[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]` followed by zero bytes, `bytes` long in total — the framework detects it as `image/png` from the signature, so it tests the size rule alone.

Conventions for feature tests: requests authenticate with `.acting_as(&user)` except where the token itself is under test (`.token(..)`); every request that is expected to answer `401` also sends `.header("accept", "application/json")`; uploads use `Attachment::fake_image(..)` (a valid PNG) for accepted files and `Attachment::fake(..)` (zero bytes) for a file of unsupported type, with `use laravel::http::client::Attachment;`; every test that uploads or downloads starts with `let disk = laravel::storage::fake("local")?;`; time-dependent tests use `app.freeze_time()` and `app.travel(..)`; database assertions are `app.assert_database_has(..).await` and its siblings; the fake disk's `disk.assert_exists(..).await` and `disk.assert_missing(..).await` are async as well and assert nothing unless awaited. Never assert fixed ids.

**`be/tests/api.rs`** holds the cross-cutting tests: the original version test, the JSON error envelope (unknown route, `Accept: text/html`, `401`), the order of checks, and the port-swap test. The failing repository lives only there — a feature test cannot see `#[cfg(test)]` items of the library:

```rust
struct FailingShops;

#[async_trait]
impl ShopRepository for FailingShops {
    async fn find_by_id(&self, _: ShopId) -> Result<Option<Shop>, PortError> { Err(PortError::new("database is down")) }
    async fn find_by_owner(&self, _: AccountId) -> Result<Option<Shop>, PortError> { Err(PortError::new("database is down")) }
    async fn insert(&self, _: NewShop) -> Result<Shop, InsertError> { Err(InsertError::Port(PortError::new("database is down"))) }
    async fn save(&self, _: &Shop) -> Result<Shop, SaveError> { Err(SaveError::Port(PortError::new("database is down"))) }
}

fn app_without_debug() -> Application {
    app::testing::configure().with_env("APP_DEBUG", "false").create()
}
```

The port-swap test is `#[laravel::test(app = app_without_debug)]` (`<fw-docs>\testing.md:155-168`): the default test application runs with `APP_DEBUG=true`, so the "Server Error" message can only be observed with this override.

**`be/tests/adapters.rs`** calls adapters directly inside an application (unit structs are constructed in place: `DbShopRepository.save(&shop).await`). It covers what a single HTTP request cannot show: a duplicate insert, a stale save, and the over-long password in `verify`.

### D13. Dependencies and toolchain

`be/Cargo.toml` `[dependencies]` gains, in alphabetical position: `async-trait = "0.1"`, `hex = "0.4"`, `jiff = "1"`, `sha2 = "0.11"`; the `tokio` line becomes `tokio = { version = "1", features = ["fs", "io-util", "macros", "rt"] }`. Line 13 (`laravel-rust`, quoted in Context) and every other line stay unchanged. `jiff = "1"` resolves to the `1.1.0` the framework already uses, so `jiff::Timestamp` and `laravel::time::Timestamp` are one type. No other crate is added. After this change the dependency list is exactly the eleven packages of the `DEPENDENCIES` table in D3.

`cargo` and `laravel` are not on `PATH` on this machine; every shell session starts with
`$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:USERPROFILE\.laravel\bin;$env:PATH"` (PowerShell), working directory `be/`.

### D14. `be/AGENTS.md` amendment

The file keeps its title, its first paragraph and the "Commands" list (plus one line). "Project Layout" and "Conventions" are replaced, two sections are inserted, and three lines of "Skills" change. The skill files under `be/.agents/skills/` are not edited. The exact text:

Project Layout (replaces lines 7-16):

```markdown
- `src/domain/<context>/` — Entities, value objects and business rules. Pure Rust: `std`, `jiff`, `thiserror` only.
- `src/application/<context>/` — Use cases (one `pub async fn` per file), ports (traits in `ports.rs`), application errors. `src/application/shared/` holds `Actor`, `Clock`, `ErrorKind`, `PortError`, `InsertError`, `SaveError`.
- `src/infrastructure/<context>/` — Adapters that implement ports with the framework: repositories, hashing, token storage, file storage, the request guard.
- `src/models/` — Persistence records (`#[model]`) and their factories. Infrastructure only; never returned from handlers.
- `src/http/handlers/` — Request handlers organized by resource. They validate transport input, call one use case, and return a resource. `src/http/handlers/admin/` groups the endpoints for the admin role.
- `src/http/resources/` — Serializable response shapes built from domain values.
- `src/http/errors.rs` — `api_error`, the single mapping from application errors to HTTP responses.
- `src/http/middleware/` — Application middleware.
- `src/routes/` and `src/app.rs` — Composition root: URLs, guard, throttling, application configuration.
- `src/config/`, `src/console/`, `src/events/`, `src/listeners/` — As generated by the framework.
- `database/migrations/` — Forward-only migrations. `database/seeders/` — Seeders.
- `tests/` — HTTP feature tests (`#[laravel::test]`), `tests/adapters.rs` (adapters called directly), `tests/architecture.rs` (dependency rule), `tests/support/` (fixtures).
```

Commands (add one line after "Run tests"):

```markdown
- Check the dependency rule: `cargo test --test architecture`. Layer tests without a database: `cargo test --lib domain::`, `cargo test --lib application::`
```

Conventions (replaces lines 28-32):

```markdown
- Check the installed framework docs first. Never guess Laravel for Rust APIs from Laravel PHP or other Rust frameworks—use the `writing-laravel-rust-apps` skill to locate and read the exact Markdown docs for the installed `laravel-rust` version.
- Check sibling files before adding new code and match the application's existing patterns; the `shop` context is the reference slice. Be disciplined about creating new folders, and group small sets of events or listeners together rather than splitting every type into its own file.
- The backend is Clean/Hexagonal in four layers. Dependencies point inward: `http → application → domain` and `infrastructure → application → domain`. Each layer may reference only what `tests/architecture.rs` allows (check with `cargo test --test architecture`): `src/domain` only `crate::domain`, `std`, `jiff`, `thiserror`; `src/application` in addition `crate::application`, `async_trait`, `tokio`; `src/http` no `crate::infrastructure`, no framework database or model API, and no persistence record other than `crate::models::User`; `src/infrastructure` and `src/models` no `crate::http` or `crate::routes`. A new dependency in `Cargo.toml` and a new context are registered in the tables of that test.
- Every bounded context reaches persistence and other I/O through ports: `#[async_trait]` traits in `src/application/<context>/ports.rs`, implemented by adapters in `src/infrastructure/<context>/` and registered with `#[singleton(as = dyn Port)]`. Handlers receive ports as `Inject<dyn Port>` and pass `&*port` to the use case. An adapter may read, never write, the records of the contexts its context may depend on.
- A use case is one `pub async fn` in its own file: ports first, then `actor: &Actor`, then an input struct. It checks in this order: the actor's role, existence, state, then business rules; it returns `Result<_, <Context>Error>` and writes one aggregate through one repository call.
- Aggregates carry a `version`. `insert` reports a unique-constraint violation as `InsertError::Duplicate`; `save` writes only when the stored version equals the loaded one and reports `SaveError::Stale` otherwise. Both become `409` or `422` through the context's error, never `500`.
- Business rules live in domain constructors and methods and return `<Context>RuleViolation`. The context's application error maps each violation to an `ErrorKind` (`Invalid { field }`, `Forbidden`, `NotFound`, `Conflict`, `Unexpected`); handlers convert with `.map_err(api_error)?`.
- Input structs (`#[laravel::input]`, `#[validate(anyone)]`) check presence, type and coarse size only. Do not use `fills = Model`, `unique(Model::column)`, `exists(..)`, `#[policy]` structs, route model binding or `#[derive(Status)]` outside `src/infrastructure/`. Authorization is a role check inside each use case. Do not register a login page (`#[laravel::auth::page(login)]`): API guests must get `401`.
- Keep handlers lean and resource-oriented, using the CRUD actions of an API (`index`, `show`, `store`, `update`, `destroy`). When an operation doesn't fit those verbs, create a focused sub-resource handler module rather than adding custom verb functions to an existing resource.
- New persistence records are named `<Thing>Record` with an explicit `#[model(table = "...")]`; mapping between records and domain types lives in the adapter. Keep a record's factory in the same file as the record.
- Write expressive, direct, idiomatic Rust with clear domain names and short cohesive functions. Add a port only for I/O a use case needs; do not wrap pure domain logic in traits. Use comments sparingly—only for a non-obvious *why*, never to narrate what the code does.
- Test each layer at its level: domain rules with `#[test]` next to the code, use cases with `#[tokio::test]` and the in-memory fakes in `src/application/<context>/fakes.rs`, adapters and handlers with HTTP feature tests in `tests/` (`acting_as`, `storage::fake`, `app.travel`) and subsystem fakes (`queue::fake`, `mail::fake`, etc.). Test jobs, listeners, and scheduled logic directly in their own test files. Verify changes with real tests rather than throwaway scripts, and do not test framework behavior itself.
- To add a context: create `src/domain/<context>/`, `src/application/<context>/` and `src/infrastructure/<context>/`, copy the shape of the `shop` context (the reference slice), add handlers, resources, routes, migrations and tests, then run `cargo test` and `cargo clippy --all-targets`.
```

What the replacement keeps and drops from the old Conventions, on purpose: kept — "check sibling files", "group small sets of events or listeners", "subsystem fakes", "test jobs, listeners, and scheduled logic directly", "never to narrate what the code does". Dropped — "keep a model's factory and policy in the same file as the model" (policies are not used; the factory half is kept for records), "no speculative repositories or abstract wrappers" (replaced by the port rule), and the actions `create` and `edit` in the verb list (they render HTML forms; this API has none).

New sections, inserted between "Conventions" and "Skills":

- `## Bounded Contexts` — the three sentences "`identity` is the shared kernel: every context may use its `AccountId` and `Role`. Beyond that, a context may import the domain types of the contexts it may depend on, and nothing else from them. \"admin\" means two things: the `admin` context holds read models only, while `/api/admin` and `src/http/handlers/admin/` group endpoints by audience and their code belongs to the context that owns the data.", followed by the context table of D2 (columns Context, UI area, Responsibility, May depend on).
- `## Glossary` — the glossary table of D2 (columns Identifier, Vietnamese UI term, Context, Note), followed by the sentence "\"Suất\" is used by the design for both the offer and the unit; in code the offer is always `Listing` and the unit is always `Portion`."

Skills section — three changes, everything else unchanged:

1. After the line "Load the relevant skill under `.agents/skills/` when working on these areas:" insert a blank line and the paragraph: "The skills describe the framework's default style. Where a skill conflicts with the Conventions above (repositories, policies, `fills`, model-bound authorization), the Conventions win."
2. Line 40 becomes: "- `validation-and-input` — Typed request bodies (`Valid<T>`), query structs (`Query<T>`), and custom rules. Input structs here use `#[validate(anyone)]`; authorization is not done on input structs."
3. Line 41 becomes: "- `auth-and-authorization` — Session/request authentication and auth pages. Authentication here is the bearer-token `RequestGuard` in `src/infrastructure/identity/api_token_guard.rs`; authorization is a role check inside each use case, not a policy."

## Risks / Trade-offs

- [Boilerplate and slower feature work than the framework-native style] → accepted cost of the owner's decision (D1); mitigated by one copyable reference slice and uniform file naming.
- [The dependency check is textual, not a compiler boundary] → it reads comments and strings too (a comment that mentions `laravel::` in `src/domain/` fails it, which is accepted), and it cannot see what a name resolves to: `use laravel::prelude::*` in `src/http/` brings model methods into scope, so a handler could call `User::find` without tripping the check. Handlers that query through `User` are caught by review, not by the test.
- [The bundled skills contradict `be/AGENTS.md`] → the Skills section says the Conventions win (D14); an agent that loads a skill and ignores that sentence will produce framework-native code, which `tests/architecture.rs` catches only where it crosses a layer.
- [A non-owner's multipart body is parsed before the `403`] → by the locked order of checks, transport validation runs before the role check, so a buyer can make the server read up to 16 MB before being refused. Accepted; the endpoint is authenticated, and a per-route upload limit can be added later.
- [The auth throttle counts per IP address] → clients behind one NAT (a campus network) share the bucket of 10 requests per minute and can lock each other out; per-account limits are deferred.
- [Registration reveals whether an e-mail address has an account] → `422` "The email has already been taken." is kept for usability; log in does not reveal it.
- [No review history] → a decision overwrites the previous one, and a replaced certificate file is deleted; who rejected what and why is not kept after a resubmission. An append-only review table is deferred.
- [Expired tokens are never pruned] → rows accumulate in `personal_access_tokens`; a scheduled prune is deferred.
- [A crash between `files.put` and `shops.insert`/`save` leaves an orphan file; a download that races a replacement can find its file already deleted and answer `500`] → clean-up runs on the error path; a periodic sweep is deferred; the admin reloads.
- [`restrict_on_delete` on `shops.owner_id`] → a user who owns a shop cannot be deleted until an account-deletion feature decides what happens to the shop and its file.
- [`local` disk is per instance] → fine for the thesis deployment; owner action before scaling out.
- [Tokens are long-lived (30 days) bearer secrets without refresh or device list] → hashed at rest, revocable by log out; refresh/rotation deferred. The API must only be served over HTTPS (owner action).
- [Log in answers `422` for wrong credentials, which the Nuxt client must treat as a form error] → documented in the spec; consistent with the framework.
- [The framework is 0.2: an API named here may differ slightly at compile time] → every task names the doc section to follow; names, signatures of ports, routes, statuses and JSON shapes in this document are not negotiable, the exact framework call is whatever that doc section shows.
- [Feature tests need PostgreSQL with `CREATE DATABASE` rights] → owner action; domain, application and architecture tests do not.
- [Throttle state lives in the cache store (`database` in development)] → works with the scaffold's cache table; tests use the in-memory store.

## Migration Plan

1. Additive only: four forward-only migrations; existing `users` rows get `role = 'buyer'` from the column default, which satisfies the new CHECK constraint.
2. Apply with `laravel migrate` (development: `laravel migrate:fresh --seed` to also get the admin account). Tests rebuild their databases automatically when sources change.
3. Rollback: the framework has no down migrations. Before any real data exists, revert the commit and run `laravel migrate:fresh`. Afterwards, write a new forward migration.
4. No deployed client exists, so the new endpoints and the convention change in `be/AGENTS.md` break nothing in production.

## Open Questions

None blocking. Recorded for the owner; the executor must not act on them:

- How is the first admin account created in production? The seeder creates one only outside production; a console command or a manual insert is to be decided before deployment.
- Should editing a `verified` shop's name or address send it back to review? This change keeps it `verified`.
- Should the API also require the admin to have downloaded the certificate before approving? This change leaves it a UI rule.
- Should a rejection also notify the owner by e-mail? This change only exposes the reason on `GET /api/shop`.
- Should confirming a pickup write a stock movement in `inventory`? The context map lets `inventory` stay independent of `reservation`; the inventory and reservation changes decide.
