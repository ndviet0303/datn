## Purpose

Backend architecture fixes how the Chợ Dư backend is structured so that every bounded context is built the same way: four layers inside one crate, a dependency rule that points inward and is checked by a test, replaceable adapters around every external dependency, a test convention per layer, and a documented context map and glossary that later changes follow.

## ADDED Requirements

### Requirement: Four-layer structure

The backend SHALL organise application code under `be/src/` into four layers: `domain` (entities, value objects, business rules), `application` (use cases, ports, application errors), `infrastructure` (adapters: persistence, hashing, token storage, file storage, clock) and `http` (handlers, input structs, resources, error mapping). Each bounded context that owns data MUST be a submodule with the same name in `domain`, `application` and `infrastructure`; a context that owns no data (the `admin` read models) has no `domain` submodule. `src/routes/` and `src/app.rs` are the composition root. `src/models/` holds persistence records and MUST be treated as part of the infrastructure layer.

#### Scenario: The reference contexts exist in every layer

- **WHEN** the change is applied
- **THEN** the directories `be/src/domain/identity`, `be/src/domain/shop`, `be/src/application/identity`, `be/src/application/shop`, `be/src/infrastructure/identity` and `be/src/infrastructure/shop` exist and each contains a `mod.rs`

### Requirement: Inward dependency rule

Source files SHALL reference only what their layer is allowed to reference; everything that is not on a layer's list is forbidden:

- files under `src/domain/` may reference `crate::domain` and the crates `std`, `core`, `alloc`, `jiff` and `thiserror`;
- files under `src/application/` may reference `crate::domain`, `crate::application` and, in addition to the crates above, `async_trait` and `tokio`;
- files under `src/http/` may reference `crate::domain`, `crate::application`, `crate::http` and the single persistence record `crate::models::User`, and MUST NOT reference the framework's database and model APIs;
- files under `src/infrastructure/` may reference `crate::domain`, `crate::application`, `crate::infrastructure` and `crate::models`; files under `src/models/` may reference `crate::models`; neither may reference `crate::http` or `crate::routes`;
- inside `domain`, `application` and `infrastructure`, a file of one bounded context may reference another context only when the context map allows that dependency;
- no file of a layer may leave its layer through `super::` or through an absolute `::` path.

The rule MUST be enforced by the automated test `be/tests/architecture.rs`, which needs no database and reports each violation with its file path and the forbidden reference. The test MUST fail when `be/Cargo.toml` gains a dependency that the test has not classified.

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

- **WHEN** the scanner is given a file under `src/domain/` whose text contains `let now = ::laravel::now();`
- **THEN** it reports a violation for the leading `::`

#### Scenario: An unclassified dependency fails the check

- **WHEN** `be/Cargo.toml` lists a dependency that the test's dependency table does not contain
- **THEN** the test `every_dependency_is_classified` fails and names that dependency

#### Scenario: The check runs without a database

- **WHEN** PostgreSQL is not reachable and `cargo test --test architecture` runs
- **THEN** the tests still pass

### Requirement: Ports and adapters

Every dependency of a use case on something outside the process's memory (database, password hashing, token storage, file storage, the clock) SHALL be replaceable: every use case MUST run in a unit test with an in-memory substitute for each such dependency, without a database, a network or an application instance, and each adapter MUST be replaceable in an HTTP feature test without changing a handler or a use case. Every bounded context MUST access its persistence through repository ports.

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

`be/AGENTS.md` SHALL describe the architecture for whoever works on the backend next. It MUST contain exactly these second-level headings, in this order: `## Project Layout`, `## Commands`, `## Conventions`, `## Bounded Contexts`, `## Glossary`, `## Skills`. "Conventions" MUST state the four layers, the dependency rule and the command that checks it, the port/adapter and error conventions and the per-layer test conventions. "Bounded Contexts" MUST list the eight contexts (identity, shop, inventory, marketplace, reservation, feedback, forecast, admin) with each context's responsibility and allowed dependencies. "Glossary" MUST map English code identifiers to the Vietnamese UI terms of the design, one identifier per row. "Skills" MUST contain the sentence "Where a skill conflicts with the Conventions above (repositories, policies, `fills`, model-bound authorization), the Conventions win." The file MUST NOT contain any of these phrases of the previous version: "no speculative repositories", "keep a model's factory and policy in the same file", "authorization hooks", "`#[policy]` structs, and permission checks".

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

- **WHEN** a later change adds the `inventory` context
- **THEN** `be/AGENTS.md` names the directories to create, the reference slice to copy from and the commands to verify with
