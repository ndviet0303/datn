## Purpose

Backend architecture fixes how the Chợ Dư backend is structured so that every bounded context is built the same way: four layers inside one crate, a dependency rule that points inward and is checked by a test, replaceable adapters around every external dependency, a test convention per layer, and a documented context map and glossary that later changes follow.

## ADDED Requirements

### Requirement: Four-layer structure

The backend SHALL organise application code under `be/src/` into four layers: `domain` (entities, value objects, business rules), `application` (use cases, ports, application errors), `infrastructure` (adapters: persistence, hashing, token storage, file storage, clock) and `http` (handlers, input structs, resources, error mapping). Each bounded context that owns data MUST be a submodule with the same name in `domain`, `application` and `infrastructure`; a read-model context, which owns no data and only answers queries over other contexts' data (the `admin` dashboard), has an `application` and an `infrastructure` submodule and no `domain` submodule. `src/console/`, `src/events/` and `src/listeners/` are entry points like `src/http/`: code there translates a command, a schedule or an event into use-case calls and follows the rules of the `http` layer. `src/routes/` and `src/app.rs` are the composition root. `src/models/` holds persistence records and MUST be treated as part of the infrastructure layer.

#### Scenario: The reference contexts exist in every layer

- **WHEN** the change is applied
- **THEN** the directories `be/src/domain/identity`, `be/src/domain/shop`, `be/src/application/identity`, `be/src/application/shop`, `be/src/infrastructure/identity` and `be/src/infrastructure/shop` exist and each contains a `mod.rs`

### Requirement: Inward dependency rule

Source files SHALL reference only what their layer is allowed to reference; everything that is not on a layer's list is forbidden:

- files under `src/domain/` may reference `crate::domain` and the crates `std`, `core`, `alloc`, `jiff` and `thiserror`;
- files under `src/application/` may reference `crate::domain`, `crate::application` and, in addition to the crates above, `async_trait` and `tokio`;
- files under `src/http/` may reference `crate::domain`, `crate::application`, `crate::http` and the single persistence record `crate::models::User`, and MUST NOT reference the framework's database and model APIs (`laravel::db`, `laravel::model`), however the import is written;
- files under the entry points `src/console/`, `src/events/` and `src/listeners/` follow the rule of `src/http/` and may in addition reference `crate::console`, `crate::events` and `crate::listeners`; each of the three directories is checked when it exists;
- files under `src/infrastructure/` may reference `crate::domain`, `crate::application`, `crate::infrastructure` and `crate::models`; files under `src/models/` may reference `crate::models`; neither may reference `crate::http` or `crate::routes`;
- between bounded contexts there is one rule. A file of context X may reference context Y only when the context map lists Y for X, and then: from `domain/X` only `crate::domain::Y`; from `application/X` only `crate::domain::Y` and `crate::application::Y`; from `infrastructure/X` only `crate::domain::Y` and `crate::application::Y`, never `crate::infrastructure::Y`. The `shared` modules of `application` and `infrastructure` may be referenced by every context;
- domain and application code is pure: files under `src/domain/` and `src/application/` MUST NOT read the clock, the file system, the network, the environment or processes (the texts `::now(`, `std::fs`, `std::net`, `std::env`, `std::process`, and in `src/application/` also `tokio::fs`, `tokio::net`, `tokio::process`);
- an aggregate is rebuilt from stored state only by adapters, domain code and test fakes: the texts `::restore(` and `Snapshot {` MUST NOT occur under `src/http/`, the entry points, or `src/application/` outside files named `fakes.rs`;
- no file of a layer may leave its layer through `super::`, through an absolute `::` path, through a crate alias (`crate as`), a `#[path` attribute or an `include!`.

The rule MUST be enforced by the automated test `be/tests/architecture.rs`, which needs no database and reports each violation with its file path and the forbidden reference. The test MUST fail when `be/Cargo.toml` declares a dependency that the test has not classified, whether it is declared as a key of a dependency table or as a table header such as `[dependencies.<name>]`.

#### Scenario: The current tree obeys the rule

- **WHEN** `cargo test --test architecture` runs in `be/`
- **THEN** all its tests pass

#### Scenario: A framework import in the domain layer is detected

- **WHEN** the scanner is given a file under `src/domain/` whose text contains `use laravel::time::Timestamp;`
- **THEN** it reports a violation naming that file and the forbidden reference `laravel`

#### Scenario: A persistence record in the application layer is detected

- **WHEN** the scanner is given a file under `src/application/` whose text contains `use crate::models::ShopRecord;`
- **THEN** it reports a violation naming that file and the forbidden reference `crate::models`

#### Scenario: A grouped import is detected

- **WHEN** the scanner is given a file under `src/application/` whose text contains `use crate::{domain::shop::Shop, models::ShopRecord};`
- **THEN** it reports the forbidden reference `crate::models` and no violation for `crate::domain`

#### Scenario: A handler reaching into infrastructure is detected

- **WHEN** the scanner is given a file under `src/http/` whose text contains `use crate::infrastructure::shop::shop_repository::DbShopRepository;`
- **THEN** it reports a violation naming that file and the forbidden reference `crate::infrastructure`

#### Scenario: The User record is allowed in handlers

- **WHEN** the scanner is given a file under `src/http/` whose only reference to `crate::models` is `crate::models::User`
- **THEN** it reports no violation

#### Scenario: Another record in handlers is detected

- **WHEN** the scanner is given a file under `src/http/` whose text contains `use crate::models::{User, ShopRecord};`
- **THEN** it reports the forbidden reference `crate::models::ShopRecord`

#### Scenario: The User factory in handlers is detected

- **WHEN** the scanner is given a file under `src/http/` whose text contains `use crate::models::UserFactory;`
- **THEN** it reports the forbidden reference `crate::models::UserFactory`

#### Scenario: Climbing out of a layer with super is detected

- **WHEN** the scanner is given the file `src/domain/identity/mod.rs` whose text contains `use super::super::models::User;`
- **THEN** it reports the forbidden reference `super::super`

#### Scenario: A crate module on no list is detected

- **WHEN** the scanner is given a file under `src/application/` whose text contains `use crate::testing::configure;`
- **THEN** it reports the forbidden reference `crate::testing`

#### Scenario: An extern crate on no list is detected

- **WHEN** the scanner is given a file under `src/domain/` whose text contains `tracing::info!("saved");`
- **THEN** it reports the forbidden reference `tracing`

#### Scenario: An adapter reaching into the HTTP layer is detected

- **WHEN** the scanner is given a file under `src/infrastructure/` whose text contains `use crate::http::resources::ShopResource;`
- **THEN** it reports the forbidden reference `crate::http`

#### Scenario: A context reaching into a context it may not depend on is detected

- **WHEN** the scanner is given the file `src/domain/identity/account.rs` whose text contains `use crate::domain::shop::Shop;`
- **THEN** it reports the forbidden reference `crate::domain::shop`

#### Scenario: A context may use the contexts it depends on

- **WHEN** the scanner is given the file `src/domain/shop/aggregate.rs` whose text contains `use crate::domain::identity::AccountId;`
- **THEN** it reports no violation

#### Scenario: An absolute path is detected

- **WHEN** the scanner is given a file under `src/domain/` whose text contains `use ::laravel::prelude::*;`
- **THEN** it reports a violation for the leading `::`

#### Scenario: An unclassified dependency fails the check

- **WHEN** `be/Cargo.toml` lists a dependency that the test's dependency table does not contain
- **THEN** the test `every_dependency_is_classified` fails and names that dependency

#### Scenario: A dependency declared as a table header is detected

- **WHEN** the scanner is given a manifest that contains the headers `[dependencies.rand]` and `[target.'cfg(unix)'.dev-dependencies.fastrand]`
- **THEN** it reports the unclassified dependencies `rand` and `fastrand`

#### Scenario: An adapter reaching into another context's adapter is detected

- **WHEN** the scanner is given the file `src/infrastructure/shop/shop_review_queries.rs` whose text contains `use crate::infrastructure::identity::account_repository::DbAccountRepository;`
- **THEN** it reports the forbidden reference `crate::infrastructure::identity`

#### Scenario: A use case may call a use case of a context it depends on

- **WHEN** the scanner is given the file `src/application/shop/submit_shop.rs` whose text contains `use crate::application::identity::show_current_account;`
- **THEN** it reports no violation

#### Scenario: A crate alias is detected

- **WHEN** the scanner is given a file under `src/http/` whose text contains `use crate as app;`
- **THEN** it reports the forbidden reference `crate as`

#### Scenario: A path attribute is detected

- **WHEN** the scanner is given a file under `src/domain/` whose text contains `#[path = "../../models/user.rs"]`
- **THEN** it reports the forbidden reference `#[path`

#### Scenario: An include is detected

- **WHEN** the scanner is given a file under `src/application/` whose text contains `include!("../../models/shop.rs");`
- **THEN** it reports the forbidden reference `include!`

#### Scenario: A grouped framework database import in a handler is detected

- **WHEN** the scanner is given a file under `src/http/` whose text contains `use laravel::{db, model};`
- **THEN** it reports the forbidden references `laravel::db` and `laravel::model`

#### Scenario: Reading the clock in the domain is detected

- **WHEN** the scanner is given a file under `src/domain/` whose text contains `let now = jiff::Timestamp::now();`
- **THEN** it reports the forbidden reference `::now(`

#### Scenario: File access in the domain is detected

- **WHEN** the scanner is given a file under `src/domain/` whose text contains `let text = std::fs::read_to_string(path);`
- **THEN** it reports the forbidden reference `std::fs`

#### Scenario: Network access in a use case is detected

- **WHEN** the scanner is given a file under `src/application/` whose text contains `let stream = tokio::net::TcpStream::connect(address).await;`
- **THEN** it reports the forbidden reference `tokio::net`

#### Scenario: Fabricating an aggregate in a handler is detected

- **WHEN** the scanner is given a file under `src/http/` whose text contains `let shop = Shop::restore(snapshot);`
- **THEN** it reports the forbidden reference `::restore(`

#### Scenario: Building a snapshot in a use case is detected

- **WHEN** the scanner is given the file `src/application/shop/approve_shop.rs` whose text contains `let snapshot = ShopSnapshot { version: 0, ..shop.snapshot() };`
- **THEN** it reports the forbidden reference `Snapshot {`

#### Scenario: Test fakes may restore aggregates

- **WHEN** the scanner is given the file `src/application/shop/fakes.rs` whose text contains `Shop::restore(ShopSnapshot { version: 1, ..shop.snapshot() })`
- **THEN** it reports no violation

#### Scenario: A console command reaching into infrastructure is detected

- **WHEN** the scanner is given the file `src/console/expire_reservations.rs` whose text contains `use crate::infrastructure::shop::shop_repository::DbShopRepository;`
- **THEN** it reports the forbidden reference `crate::infrastructure`

#### Scenario: A listener may reference events

- **WHEN** the scanner is given the file `src/listeners/mod.rs` whose text contains `use crate::events::ExampleEvent;`
- **THEN** it reports no violation

#### Scenario: A listener using the framework's database API is detected

- **WHEN** the scanner is given a file under `src/listeners/` whose text contains `use laravel::db;`
- **THEN** it reports the forbidden reference `laravel::db`

#### Scenario: A missing entry-point directory is not a failure

- **WHEN** the scan of the `console` entry point runs below a base directory that has no `src/console`
- **THEN** it reports no violation and does not fail

#### Scenario: The check runs without a database

- **WHEN** PostgreSQL is not reachable and `cargo test --test architecture` runs
- **THEN** the tests still pass

### Requirement: Ports and adapters

Every dependency of a use case on something outside the process's memory (database, password hashing, token storage, file storage, the clock) SHALL be replaceable: every use case MUST run in a unit test with an in-memory substitute for each such dependency, without a database, a network or an application instance, and each adapter MUST be replaceable in an HTTP feature test without changing a handler or a use case. Every bounded context that owns data MUST access its persistence through repository ports; a read-model context MUST access data through query ports that return plain values.

#### Scenario: A use case runs against in-memory substitutes

- **WHEN** the use case that registers an account is called in a unit test with an in-memory account repository, a substitute password hasher and an in-memory token store
- **THEN** it returns the registered account and a token without an application instance or a database

#### Scenario: An adapter is replaced in a feature test

- **WHEN** a feature test replaces the shop repository with a substitute that fails every call and a shop owner sends `GET /api/shop`
- **THEN** the response status is `500`

### Requirement: Tests per layer

The backend SHALL test each layer at its own level: domain rules with plain unit tests inside `src/domain/`, use cases with unit tests inside `src/application/` using in-memory substitutes of the ports, and adapters plus handlers with tests in `be/tests/` against PostgreSQL. Domain and application tests MUST pass without a database or an application instance.

#### Scenario: Domain tests need no database

- **WHEN** PostgreSQL is not reachable and `cargo test --lib domain::` runs in `be/`
- **THEN** the domain tests run and pass

#### Scenario: Application tests need no database

- **WHEN** PostgreSQL is not reachable and `cargo test --lib application::` runs in `be/`
- **THEN** the use-case tests run and pass

#### Scenario: Every slice endpoint has a feature test

- **WHEN** `cargo test` runs in `be/` with PostgreSQL available
- **THEN** at least one passing feature test sends a request to each of the twelve slice endpoints

### Requirement: Documented conventions, context map and glossary

`be/AGENTS.md` SHALL describe the architecture for whoever works on the backend next. It MUST contain exactly these second-level headings, in this order: `## Project Layout`, `## Commands`, `## Conventions`, `## Bounded Contexts`, `## Glossary`, `## Skills`. "Conventions" MUST state the four layers and the entry points, the dependency rule and the command that checks it, the port/adapter and error conventions, the concurrency conventions (`version` for conflicts between human edits, atomic conditional commands for contended counters, the unit-of-work port for a write to two aggregates), the per-layer test conventions, and one bullet each that starts with "To add a context:" and "To add a read-model context:". "Bounded Contexts" MUST list the eight contexts (identity, shop, inventory, marketplace, reservation, feedback, forecast, admin) with each context's responsibility and allowed dependencies. "Glossary" MUST map English code identifiers to the Vietnamese UI terms of the design, one identifier per row. "Skills" MUST contain the sentence "Where a skill conflicts with the Conventions above (repositories, policies, `fills`, model-bound authorization), the Conventions win." The file MUST NOT contain any of these phrases of the previous version: "no speculative repositories", "keep a model's factory and policy in the same file", "authorization hooks", "`#[policy]` structs, and permission checks".

#### Scenario: The section headings are in place

- **WHEN** a reader lists the second-level headings of `be/AGENTS.md`
- **THEN** they are `## Project Layout`, `## Commands`, `## Conventions`, `## Bounded Contexts`, `## Glossary`, `## Skills`, in this order

#### Scenario: The contradicting phrases are gone

- **WHEN** a reader searches `be/AGENTS.md` for "no speculative repositories", "keep a model's factory and policy in the same file", "authorization hooks" and "`#[policy]` structs, and permission checks"
- **THEN** none of the four phrases has a match

#### Scenario: Skills are subordinate to the conventions

- **WHEN** a reader opens the "Skills" section of `be/AGENTS.md`
- **THEN** it contains the sentence "Where a skill conflicts with the Conventions above (repositories, policies, `fills`, model-bound authorization), the Conventions win."

#### Scenario: The context map is complete

- **WHEN** a reader opens the "Bounded Contexts" section of `be/AGENTS.md`
- **THEN** it lists the eight contexts `identity`, `shop`, `inventory`, `marketplace`, `reservation`, `feedback`, `forecast` and `admin`, each with a responsibility and the contexts it may depend on

#### Scenario: The glossary covers the design's key terms

- **WHEN** a reader opens the "Glossary" section of `be/AGENTS.md`
- **THEN** it has one row for each of the identifiers `Account`, `User`, `Shop`, `VerificationStatus::Pending`, `FoodSafetyCertificate`, `Category`, `Batch`, `DayClosing`, `Listing`, `Portion`, `Reservation`, `PickupCode`, `Review`, `Complaint` and `Forecast`, each with its Vietnamese UI term

#### Scenario: A new context can be started from the document

- **WHEN** a reader searches the "Conventions" section of `be/AGENTS.md` for the bullet that starts with "To add a context:"
- **THEN** that bullet names the directories `src/domain/<context>/`, `src/application/<context>/` and `src/infrastructure/<context>/`, the `shop` context as the reference slice, and the commands `cargo test` and `cargo clippy --all-targets`

#### Scenario: A read-model context can be started from the document

- **WHEN** a reader searches the "Conventions" section of `be/AGENTS.md` for the bullet that starts with "To add a read-model context:"
- **THEN** that bullet names the directories `src/application/<context>/` and `src/infrastructure/<context>/`, states that there is no `src/domain/<context>/`, and names query ports in `ports.rs` that return plain structs
