**Ground rules for every task** (read once, apply to all):

- Work only inside `C:\Users\ziet\Desktop\DATN\be`. Paths below are relative to `be/`. Do not touch `fe/`, `docs/`, `openspec/`, `src/app.rs`, `src/testing.rs`, `src/config/`, `.agents/`, `.env*`. The one exception under `openspec/` is this `tasks.md`: change `- [ ]` to `- [x]` on the line of a task whose Verify passed, and nothing else. Never read `be/.env`. Do not commit.
- Start every PowerShell session with `$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:USERPROFILE\.laravel\bin;$env:PATH"` and run every command from `be/`. The only commands used are `cargo test …`, `cargo clippy --all-targets`, `cargo fmt`, and in task 9.3 alone `laravel route:list` and the read-only `git status --short`.
- `design.md` (same folder as this file) is the source of truth for every name, signature, message text, route, status code, JSON shape, `use` line and file location. "D5", "D6", … refer to its numbered decisions. Copy its code blocks verbatim.
- `<fw-docs>` is `%USERPROFILE%\.cargo\registry\src\index.crates.io-1949cf8c6b5b557f\laravel-rust-0.2.0\docs`. When the compiler rejects a framework call written in `design.md`, open the doc section named under **Follow** and write the call exactly as that section shows it. Names, port signatures, routes, statuses, messages and JSON shapes from `design.md` stay unchanged.
- `tests/architecture.rs` reads every file under `src/domain/`, `src/application/`, `src/http/`, `src/infrastructure/` and `src/models/` as plain text, comments and strings included. In those files write only the `crate::` paths and crate names that the layer's row in design D3 allows; never start a path with `::`. Inside a `#[cfg(test)] mod tests` block, import the file's own items with `use super::*;` and everything else with a `crate::` path.
- The final content of every `mod.rs` is the table "Module files" in design D4. Each task adds the `pub mod` and `pub use` lines of the files it creates.
- Feature tests have the shape `#[laravel::test] async fn name(app: Application) -> laravel::Result<()>` and end with `Ok(())`. Database assertions are methods of `app` and are awaited: `app.assert_database_has("shops", json!({ .. })).await`. The assertions of a fake disk are awaited too: `disk.assert_exists(path).await`, `disk.assert_missing(path).await`; without `.await` they assert nothing. In a task that adds more than ten tests, write the tests in the order listed and run the task's Verify command after every tenth test and after the last one; every test written so far must pass before the next one is written (the stated number of passed tests applies to the last run). Every request that is expected to answer `401` also sends `.header("accept", "application/json")`. Never assert a fixed id.
- Tasks marked "needs PostgreSQL" run feature tests. When such a command fails because the database is unreachable or `DATABASE_URL` is missing, stop and report "BLOCKED: PostgreSQL not available"; do not edit configuration and do not skip the tests.
- A task is finished only when its **Verify** command exits with code 0, prints no compiler error and shows the stated number of passed tests. When a test of this change fails at runtime, the defect is in production code, not in the test: correct the file under `src/` or `database/` that an earlier task of this change created or modified (this is allowed even when the current task's **Files** does not list it), keeping every name, signature, route, status, message and JSON shape of `design.md`; never change, delete or skip a test's expectation. Then re-run the Verify of the task that owns the corrected file, then the current task's Verify. When the same test still fails after three corrections, stop and report "BLOCKED: <test name>" with the failure output.

## 1. Setup and skeleton

- [ ] 1.1 Add the new dependencies to `Cargo.toml`; verify with `cargo clippy --all-targets` exiting 0 and `async-trait` present in `Cargo.lock`
  - **Files**: modify `Cargo.toml`. `Cargo.lock` is rewritten by cargo.
  - **Do**: In `[dependencies]`, insert in alphabetical position `async-trait = "0.1"`, `hex = "0.4"`, `jiff = "1"`, `sha2 = "0.11"`. Change the `tokio` line to `tokio = { version = "1", features = ["fs", "io-util", "macros", "rt"] }`.
  - **Follow**: design D13; existing dependency lines at `Cargo.toml:13-19`.
  - **Constraints**: add no other crate and change no other line; the line `laravel-rust = { version = "0.2", default-features = false, features = ["minijinja", "database-postgres", "redis", "sqs"] }` stays byte for byte (only its line number changes, because three new lines sort above it). Network access to crates.io is required once; when the download fails, stop and report "BLOCKED: crates.io not reachable".
  - **Satisfies**: backend-architecture / Ports and adapters (prerequisite), Inward dependency rule (the dependency list the test classifies).
  - **Verify**: `cargo clippy --all-targets`
  - **Done when**: the command exits 0, `Cargo.lock` contains the line `name = "async-trait"`, and `[dependencies]` lists exactly eleven packages.

- [ ] 1.2 Create the layer module skeleton and register it in `src/lib.rs`; verify with `cargo clippy --all-targets` exiting 0
  - **Files**: create `src/domain/mod.rs`, `src/domain/identity/mod.rs`, `src/domain/shop/mod.rs`, `src/application/mod.rs`, `src/application/shared/mod.rs`, `src/application/identity/mod.rs`, `src/application/shop/mod.rs`, `src/infrastructure/mod.rs`, `src/infrastructure/shared/mod.rs`, `src/infrastructure/identity/mod.rs`, `src/infrastructure/shop/mod.rs`; modify `src/lib.rs`.
  - **Do**: `src/domain/mod.rs` contains `pub mod identity;` and `pub mod shop;`. `src/application/mod.rs` contains `pub mod identity;`, `pub mod shared;`, `pub mod shop;`. `src/infrastructure/mod.rs` contains `pub mod identity;`, `pub mod shared;`, `pub mod shop;`. The eight context-level `mod.rs` files are created empty (later tasks add their lines). In `src/lib.rs` add `pub mod application;` before `pub mod config;`, `pub mod domain;` before `pub mod events;`, and `pub mod infrastructure;` before `pub mod listeners;`.
  - **Follow**: design D4.
  - **Constraints**: keep every existing line of `src/lib.rs`.
  - **Satisfies**: backend-architecture / Four-layer structure (scenario "The reference contexts exist in every layer").
  - **Verify**: `cargo clippy --all-targets`
  - **Done when**: the command exits 0 and the six directories named in that scenario each contain a `mod.rs`.

- [ ] 1.3 Add the dependency-rule test `tests/architecture.rs`; verify with `cargo test --test architecture` reporting 21 passed
  - **Files**: create `tests/architecture.rs`.
  - **Do**: Copy the reference implementation of design D3 verbatim (`Layer`, `DEPENDENCIES`, `CONTEXTS`, `violations`, `is_ident`, `crate_paths`, `skip_whitespace`, `use_tree`, `longest_super_run`, `mentions_crate`, `has_absolute_path`, `unclassified`, `rust_files`, `scan`). Add the 21 `#[test]` functions of the D3 test table with exactly those names, inputs and expected results. The five `scan` tests and `every_dependency_is_classified` assert that the returned list is empty and print it joined by newlines in the assert message. Each of the other fifteen tests compares the whole result with `assert_eq!`: for an expected needle `n` the expected value is `vec![format!("{path}: forbidden reference `{n}`")]` with the test's own path, for "no message" it is an empty `Vec<String>`, and for `an_unclassified_dependency_is_reported` it is `vec!["rand".to_owned()]`.
  - **Follow**: design D3.
  - **Constraints**: use only `std`; plain `#[test]` functions; no `laravel` import in this file. When the compiler rejects a line of the reference implementation, correct that line without changing a function signature, a table or a rule; the fifteen literal-input tests are the acceptance criteria and stay as written.
  - **Satisfies**: backend-architecture / Inward dependency rule (all seventeen scenarios).
  - **Verify**: `cargo test --test architecture`
  - **Done when**: the output shows `21 passed; 0 failed`.

## 2. Domain layer

- [ ] 2.1 Implement the `identity` domain (`AccountId`, `Role`, `AccountName`, `EmailAddress`, `check_password_strength`, `NewAccount`, `Account`, `IdentityRuleViolation`) with unit tests; verify with `cargo test --lib domain::identity` reporting 10 passed
  - **Files**: create `src/domain/identity/error.rs`, `src/domain/identity/account.rs`; modify `src/domain/identity/mod.rs`.
  - **Do**: Write the types, derives, messages and rules exactly as design D5 ("domain/identity/error.rs", "domain/identity/account.rs", the `EmailAddress::parse` rule). `mod.rs`: the two `pub mod` lines and the two `pub use` lines of the D4 table row `domain/identity/mod.rs`. Add `#[cfg(test)] mod tests` at the bottom of `account.rs` with these `#[test]` functions: `roles_parse_from_their_stored_text` ("buyer", "shop_owner", "admin" round-trip through `parse` and `as_str`); `an_unknown_role_is_rejected` ("chef" → `RoleUnknown`); `admin_is_not_self_registrable` (`Admin` → `RoleNotSelfRegistrable`, the other two → `Ok`); `account_names_are_trimmed` ("  Lan  " → "Lan"); `a_blank_account_name_is_rejected` ("   " → `NameRequired`); `an_account_name_has_at_most_255_characters` (255 × "a" → `Ok`, 256 × "a" → `NameTooLong`); `email_addresses_are_normalised` ("  Lan@Example.COM " → "lan@example.com"); `malformed_email_addresses_are_rejected` (each of "not-an-email", "a@b", "@b.co", "a@.co", "a@b.", "a b@c.co", "a@@b.co" → `EmailInvalid`); `passwords_need_at_least_8_characters` (7 × "a" → `PasswordTooShort`, 8 × "a" → `Ok`); `passwords_fit_in_72_bytes` (72 × "a" → `Ok`, 73 × "a" → `PasswordTooLong`).
  - **Follow**: design D5.
  - **Constraints**: imports limited to `std`, `thiserror` and `super`/`crate::domain`. No `async`. No method that changes an account's role.
  - **Satisfies**: account-access / Account registration (field rules), Account roles; backend-architecture / Tests per layer ("Domain tests need no database").
  - **Verify**: `cargo test --lib domain::identity`
  - **Done when**: 10 tests pass, 0 fail.

- [ ] 2.2 Implement the `shop` value objects (`ShopRuleViolation`, `VerificationStatus`, `GeoPoint`, `OpeningHours`, `CertificateDetails`, `FoodSafetyCertificate`, `ShopProfile`) with unit tests; verify with `cargo test --lib domain::shop` reporting 22 passed
  - **Files**: create `src/domain/shop/error.rs`, `verification.rs`, `location.rs`, `opening_hours.rs`, `certificate.rs`, `profile.rs` (all under `src/domain/shop/`); modify `src/domain/shop/mod.rs`.
  - **Do**: Write the types exactly as design D5 ("domain/shop/error.rs", "Value objects", the `HH:MM` rule, the `ShopProfile::new` rule). `mod.rs`: the `pub mod` and `pub use` lines of the D4 table row `domain/shop/mod.rs` for these six files (the `aggregate` lines come in task 2.3). Add a `#[cfg(test)] mod tests` to each file except `error.rs`. Dates in tests are built with `jiff::civil::date(y, m, d)`; "today" is `date(2026, 12, 7)`, "yesterday" `date(2026, 12, 6)`. Tests: in `verification.rs` — `statuses_round_trip_through_text`, `an_unknown_status_is_none`; in `location.rs` — `a_valid_point_is_accepted` (10.7769, 106.7009), `the_latitude_range_is_inclusive` (90.0 and -90.0 `Ok`; 91.0, -91.0, `f64::NAN` → `LatitudeOutOfRange`), `the_longitude_range_is_inclusive` (180.0 and -180.0 `Ok`; 181.0, -181.0 → `LongitudeOutOfRange`); in `opening_hours.rs` — `hours_parse_and_format` (("06:30", "21:30") → texts "06:30" and "21:30"), `a_malformed_opening_time_is_rejected` ("6h30" and "24:00" → `OpensAtMalformed`), `a_malformed_closing_time_is_rejected` ("21:60" → `ClosesAtMalformed`), `closing_must_be_after_opening` (("21:30", "06:30") and ("08:00", "08:00") → `ClosesBeforeOpens`); in `certificate.rs` — `a_certificate_number_is_required` ("  " → `CertificateNumberRequired`), `a_certificate_number_has_at_most_100_characters` (100 `Ok`, 101 → `CertificateNumberTooLong`), `an_expired_certificate_is_rejected` (expires yesterday → `CertificateAlreadyExpired`), `a_certificate_expiring_today_is_accepted`, `expiry_is_checked_against_today` (`restore`d certificate expiring today: `is_expired(today)` false; expiring yesterday: true); in `profile.rs` — `names_and_addresses_are_trimmed`, `a_blank_name_is_rejected`, `a_name_has_at_most_120_characters` (120 `Ok`, 121 → `NameTooLong`), `a_blank_address_is_rejected`, `an_address_has_at_most_255_characters` (255 `Ok`, 256 → `AddressTooLong`), `a_blank_phone_becomes_none` (`Some("  ")` → `phone()` is `None`), `a_phone_may_start_with_plus` (`Some("+84901234567")` kept as written), `a_malformed_phone_is_rejected` ("abc", "1234567", 16 digits → `PhoneInvalid`).
  - **Follow**: design D5.
  - **Constraints**: imports limited to `std`, `jiff`, `thiserror`, `super`/`crate::domain`. Private fields, getters as listed in D5.
  - **Satisfies**: shop-profile / Shop submission by a shop owner (field rules); shop-verification / Verification status lifecycle (status values), Admin review queue (the expiry rule behind `certificate_expired`).
  - **Verify**: `cargo test --lib domain::shop`
  - **Done when**: 22 tests pass, 0 fail.

- [ ] 2.3 Implement the `Shop` aggregate (`ShopId`, `NewShop`, `ShopSnapshot`, `Shop`) with unit tests; verify with `cargo test --lib domain::shop::aggregate` reporting 16 passed
  - **Files**: create `src/domain/shop/aggregate.rs`; modify `src/domain/shop/mod.rs`.
  - **Do**: Write the types (ten fields including `version: u64`), the getters, `snapshot`, `version`, `may_sell` and the five behaviours (`resubmit`, `update_profile`, `replace_certificate`, `approve`, `reject`) exactly as design D5 ("Aggregate" and "Behaviour"). `mod.rs`: add `pub mod aggregate;` and `pub use aggregate::{NewShop, Shop, ShopId, ShopSnapshot};`. In `#[cfg(test)] mod tests`, add a private helper `fn shop(status: VerificationStatus, expires_on: Date) -> Shop` that builds a shop through `Shop::restore` (id 1, owner `AccountId(7)`, name "Bánh mì Cô Ba", address "12 Lê Lợi, Quận 1", point (10.7769, 106.7009), hours "06:30"–"21:30", no phone, certificate number "0412/2025" with file path "shop-certificates/old.png" and content type "image/png", `submitted_at` "2026-12-01T00:00:00Z", version 0, and for `Rejected` a `rejection_reason` "Ảnh giấy chứng nhận bị mờ"; for `Verified` and `Rejected` a `reviewed_at` and `reviewed_by`). `now` is `"2026-12-07T03:00:00Z".parse::<jiff::Timestamp>().unwrap()`, today `date(2026, 12, 7)`, valid expiry `date(2099, 12, 31)`. Tests:
    - `editing_a_pending_shop_keeps_it_pending` (profile replaced, `submitted_at` unchanged)
    - `editing_a_verified_shop_keeps_it_verified`
    - `editing_a_rejected_shop_resubmits_it` (status `Pending`, reason `None`, `reviewed_at` `None`, `reviewed_by` `None`, `submitted_at == now`)
    - `replacing_the_certificate_resubmits_a_verified_shop` (returns the previous certificate with path "shop-certificates/old.png"; status `Pending`; `submitted_at == now`)
    - `replacing_the_certificate_of_a_pending_shop_resets_its_submission_time` (pending shop; afterwards status `Pending` and `submitted_at == now`)
    - `a_pending_shop_can_be_approved` (status `Verified`, `reviewed_at == Some(now)`, `reviewed_by == Some(AccountId(99))`)
    - `only_a_pending_shop_can_be_approved` (`Verified` and `Rejected` → `NotPending`, status unchanged)
    - `a_shop_with_an_expired_certificate_cannot_be_approved` (expiry `date(2026, 12, 6)` → `CertificateExpiredAtReview`, status stays `Pending`)
    - `a_certificate_expiring_today_can_be_approved`
    - `a_pending_shop_can_be_rejected` (reason "  Ảnh bị mờ  " stored as "Ảnh bị mờ"; status `Rejected`; reviewer recorded)
    - `a_pending_shop_with_an_expired_certificate_can_be_rejected` (expiry `date(2026, 12, 6)`; `reject` is `Ok`; status `Rejected`)
    - `a_rejection_needs_a_reason` ("   " → `RejectionReasonRequired`, status stays `Pending`)
    - `a_rejection_reason_has_at_most_500_characters` (500 × "a" `Ok` on one shop, 501 × "a" → `RejectionReasonTooLong` on another)
    - `only_a_pending_shop_can_be_rejected` (`Verified` → `NotPending`)
    - `only_a_verified_shop_may_sell` (`may_sell()` is true for `Verified`, false for `Pending` and for `Rejected`)
    - `changes_keep_the_loaded_version` (a shop restored from `ShopSnapshot { version: 4, ..shop(Pending, valid).snapshot() }`: after `update_profile`, `replace_certificate` and `approve` its `version()` is still 4 and `snapshot().version` is 4)
  - **Follow**: design D5.
  - **Constraints**: `Shop` fields are private; no setter other than the four methods; no method changes `version`. Import `crate::domain::identity::AccountId` for the owner and reviewer.
  - **Satisfies**: shop-verification / Verification status lifecycle, Only a verified shop may sell ("Only the verified status allows selling"), Approve a pending shop, Reject a pending shop with a reason; shop-profile / Update shop profile, Replace the food-safety certificate.
  - **Verify**: `cargo test --lib domain::shop::aggregate` then `cargo test --test architecture`
  - **Done when**: the first command shows 16 passed, 0 failed; the second shows `21 passed`.

## 3. Application layer

- [ ] 3.1 Add the shared application kernel (`ErrorKind`, `ApplicationError`, `PortError`, `InsertError`, `SaveError`, `Actor`, `Clock`); verify with `cargo test --lib application::shared` reporting 4 passed
  - **Files**: create `src/application/shared/error.rs`, `actor.rs`, `clock.rs`; modify `src/application/shared/mod.rs`.
  - **Do**: Copy the three code blocks of design D6 ("Shared — application/shared/"), including `InsertError`, `SaveError` and their `From<PortError>` impls. `mod.rs`: the `pub mod` and `pub use` lines of the D4 table row `application/shared/mod.rs`. Tests (`#[test]`): in `error.rs` — `a_port_error_shows_the_underlying_message` (`PortError::new("database is down").to_string() == "database is down"`), `a_port_error_exposes_its_source` (`std::error::Error::source(&error).is_some()`), `port_errors_convert_into_write_errors` (`InsertError::from(PortError::new("x"))` matches `InsertError::Port(_)` and `SaveError::from(PortError::new("x"))` matches `SaveError::Port(_)`); in `actor.rs` — `an_actor_has_exactly_its_role` (`has_role` true for its own role, false for the two others).
  - **Follow**: design D6.
  - **Constraints**: no `thiserror` derive on `PortError`, `InsertError` or `SaveError` (hand-written as in D6).
  - **Satisfies**: api-error-responses / One status per kind of failure (the kinds); backend-architecture / Ports and adapters.
  - **Verify**: `cargo test --lib application::shared`
  - **Done when**: 4 tests pass, 0 fail.

- [ ] 3.2 Add the `identity` ports, `IdentityError` and in-memory fakes; verify with `cargo test --lib application::identity::error` reporting 6 passed
  - **Files**: create `src/application/identity/ports.rs`, `error.rs`, `fakes.rs`; modify `src/application/identity/mod.rs`.
  - **Do**: `ports.rs`: the three traits of design D6 ("Identity ports") with `use async_trait::async_trait;`; `AccountRepository::insert` returns `Result<Account, InsertError>`. `error.rs`: `IdentityError`, its `From<InsertError>` impl and `impl ApplicationError for IdentityError` with the `kind()` mapping of D6 ("Identity error"). `fakes.rs`: `InMemoryAccounts` (with `hiding_reads` and `count`), `FakeHasher`, `InMemoryTokens` (with `holds`) exactly as specified in design D12 ("Fakes"), each implementing its port with `#[async_trait]`. `mod.rs`: `pub mod error;`, `pub mod ports;`, `#[cfg(test)] pub mod fakes;`, `pub use error::IdentityError;`, `pub use ports::{AccessTokenStore, AccountRepository, PasswordHasher};`. Tests in `error.rs`: `rule_violations_point_at_their_field` (one assertion per `IdentityRuleViolation` variant against the field named in D6); `a_taken_email_is_invalid_on_email`; `invalid_credentials_are_invalid_on_email`; `a_missing_account_is_not_found`; `a_port_failure_is_unexpected`; `a_duplicate_insert_is_a_taken_email` (`IdentityError::from(InsertError::Duplicate)` matches `IdentityError::EmailTaken`, and `IdentityError::from(InsertError::Port(PortError::new("x")))` matches `IdentityError::Port(_)`).
  - **Follow**: design D6, D12; trait-contract form at `<fw-docs>\container.md:165-190` (trait definition only).
  - **Constraints**: `fakes.rs` uses `std::sync::Mutex` and domain types only.
  - **Satisfies**: api-error-responses / Field-level validation errors, One status per kind of failure; backend-architecture / Ports and adapters.
  - **Verify**: `cargo test --lib application::identity::error`
  - **Done when**: 6 tests pass, 0 fail.

- [ ] 3.3 Implement the `identity` use cases (`register_account`, `log_in`, `log_out`, `show_current_account`) with fake-backed tests; verify with `cargo test --lib application::identity` reporting 22 passed
  - **Files**: create `src/application/identity/register_account.rs`, `log_in.rs`, `log_out.rs`, `show_current_account.rs`; modify `src/application/identity/mod.rs`.
  - **Do**: Signatures and step order exactly as design D6 ("Identity use cases"). `log_in.rs` imports `AuthenticatedAccount` with `use super::register_account::AuthenticatedAccount;`. `mod.rs`: add the four `pub mod` lines and the four matching `pub use` lines of the D4 table row `application/identity/mod.rs`. Each file ends with `#[cfg(test)] mod tests` using `#[tokio::test]`, `use super::*;` and `use crate::application::identity::fakes::*;`. A valid registration input is name "Lan", email "Lan@Example.com", password "matkhau123", role "buyer". Match errors with `assert!(matches!(result, Err(IdentityError::…)))`. Tests:
    - `register_account.rs`: `a_buyer_is_registered` (returned account has email "lan@example.com", role `Buyer`, `password_hash` "hashed:matkhau123"; `tokens.holds(&result.token)`; `accounts.count() == 1`); `a_taken_email_is_refused` (second call with "LAN@example.com" → `EmailTaken`, count stays 1); `a_registration_that_lost_a_race_is_a_taken_email` (accounts built with `InMemoryAccounts::default().hiding_reads()`; the first registration succeeds; a second with the same e-mail → `EmailTaken`; count stays 1); `the_admin_role_is_refused` (→ `Rule(RoleNotSelfRegistrable)`, count 0); `an_unknown_role_is_refused` ("chef" → `Rule(RoleUnknown)`); `a_short_password_is_refused` ("1234567" → `Rule(PasswordTooShort)`); `a_blank_name_is_refused` (→ `Rule(NameRequired)`); `a_malformed_email_is_refused` (→ `Rule(EmailInvalid)`).
    - `log_in.rs` (register first through `register_account`): `correct_credentials_issue_a_token`; `a_wrong_password_is_refused` (→ `InvalidCredentials`); `an_unknown_email_is_refused` (→ `InvalidCredentials`); `a_malformed_email_is_refused_as_invalid_credentials`; `each_log_in_issues_a_new_token` (two results, different tokens, both held).
    - `log_out.rs`: `logging_out_revokes_the_token` (`holds` false afterwards).
    - `show_current_account.rs`: `the_actors_account_is_returned`; `a_missing_account_is_not_found` (`Actor { account_id: AccountId(404), role: Role::Buyer }` → `AccountNotFound`).
  - **Follow**: design D6, D12.
  - **Constraints**: use cases are free functions taking `&dyn` ports; no struct holding ports; no generic parameters.
  - **Satisfies**: account-access / Account registration (including "Two registrations race for one e-mail address"), Log in with e-mail and password, Log out, Current account; backend-architecture / Ports and adapters ("A use case runs against in-memory substitutes"), Tests per layer ("Application tests need no database").
  - **Verify**: `cargo test --lib application::identity`
  - **Done when**: 22 tests pass (6 from task 3.2 plus 16), 0 fail.

- [ ] 3.4 Add the `shop` ports, `ShopError` and in-memory fakes; verify with `cargo test --lib application::shop::error` reporting 8 passed
  - **Files**: create `src/application/shop/ports.rs`, `error.rs`, `fakes.rs`; modify `src/application/shop/mod.rs`.
  - **Do**: `ports.rs`: `ShopRepository` (`insert` returns `Result<Shop, InsertError>`, `save` returns `Result<Shop, SaveError>`), `CertificateUpload`, `CertificateFileStore`, `PendingShopReview`, `ShopReviewQueries` exactly as design D6 ("Shop ports"). `error.rs`: `ShopError` with the `Stale` variant, its `From<InsertError>` and `From<SaveError>` impls and its `kind()` table from D6 ("Shop error"). `fakes.rs`: `InMemoryShops` (with `with`, `fail_writes`, `hiding_reads`, `concurrently_modified`, `all`, and the `insert` and `save` behaviour), `InMemoryCertificateFiles`, `FixedClock`, `StubShopReviewQueries` and `sample_shop` exactly as specified in design D12 ("Fakes"). `mod.rs`: `pub mod error;`, `pub mod ports;`, `#[cfg(test)] pub mod fakes;`, `pub use error::ShopError;`, `pub use ports::{CertificateFileStore, CertificateUpload, PendingShopReview, ShopRepository, ShopReviewQueries};`. Tests in `error.rs`: `rule_violations_map_to_their_kind` (one assertion for each of the 17 `ShopRuleViolation` variants against the D6 table); `forbidden_is_forbidden`; `a_missing_shop_is_not_found`; `an_existing_shop_is_a_conflict`; `a_stale_shop_is_a_conflict` (`ShopError::Stale.kind() == ErrorKind::Conflict` and `ShopError::Stale.to_string() == "The shop was changed by another request. Reload it and try again."`); `a_port_failure_is_unexpected`; `a_duplicate_insert_means_the_shop_exists` (`ShopError::from(InsertError::Duplicate)` matches `AlreadyExists`); `a_stale_save_means_the_shop_changed` (`ShopError::from(SaveError::Stale)` matches `Stale`).
  - **Follow**: design D6, D12.
  - **Constraints**: `PendingShopReview` derives `Clone`. Fakes contain no framework type.
  - **Satisfies**: api-error-responses / One status per kind of failure, Field-level validation errors; shop-profile / No lost updates on a shop (the conflict and its message); backend-architecture / Ports and adapters.
  - **Verify**: `cargo test --lib application::shop::error`
  - **Done when**: 8 tests pass, 0 fail.

- [ ] 3.5 Implement the shop-owner use cases (`submit_shop`, `show_own_shop`, `update_shop_profile`, `replace_shop_certificate`) with fake-backed tests; verify with `cargo test --lib application::shop` reporting 37 passed
  - **Files**: create `src/application/shop/submit_shop.rs`, `show_own_shop.rs`, `update_shop_profile.rs`, `replace_shop_certificate.rs`; modify `src/application/shop/mod.rs`.
  - **Do**: Signatures and step order exactly as design D6 ("Shop use cases" and "Steps"). `mod.rs`: add the four `pub mod` lines and the four matching `pub use` lines of the D4 table row `application/shop/mod.rs`. Tests use `#[tokio::test]`, `use super::*;`, `use crate::application::shop::fakes::*;`, `FixedClock::at_test_time()`, owner actor `Actor { account_id: AccountId(7), role: Role::ShopOwner }`, an upload `CertificateUpload { bytes: vec![1, 2, 3], extension: "png".into(), content_type: "image/png".into() }`, valid expiry `date(2099, 12, 31)`. Tests:
    - `submit_shop.rs`: `an_owner_submits_a_shop` (status `Pending`, `submitted_at` equals the clock's `now`, owner `AccountId(7)`, `version() == 0`, `files.paths().len() == 1`, certificate path equals that stored path); `a_buyer_is_forbidden` (→ `Forbidden`, no file, no shop); `an_admin_is_forbidden`; `a_second_shop_is_a_conflict` (`InMemoryShops::with(sample_shop(1, 7, Pending, ..))` → `AlreadyExists`, `files.paths()` empty); `a_submission_that_lost_a_race_is_a_conflict` (`InMemoryShops::with(sample_shop(1, 7, Pending, ..)).hiding_reads()` → `AlreadyExists`, `files.paths()` empty, `shops.all().len() == 1`); `an_expired_certificate_stores_nothing` (expiry `date(2026, 12, 6)` → `Rule(CertificateAlreadyExpired)`, no file, no shop); `a_certificate_expiring_today_is_accepted`; `an_invalid_latitude_stores_nothing` (91.0 → `Rule(LatitudeOutOfRange)`, no file); `closing_before_opening_is_refused` (→ `Rule(ClosesBeforeOpens)`); `a_failed_insert_removes_the_stored_file` (`InMemoryShops::default().fail_writes()` → `Err(ShopError::Port(_))`, `files.paths()` empty).
    - `show_own_shop.rs`: `the_owner_gets_their_shop`; `an_owner_without_a_shop_gets_not_found`; `a_buyer_is_forbidden`.
    - `update_shop_profile.rs`: `a_pending_shop_is_updated` (new name saved in `shops.all()`, status `Pending`, returned `version() == 1`); `a_pending_shop_keeps_its_submission_time` (`submitted_at` still "2026-12-01T00:00:00Z"); `a_verified_shop_stays_verified`; `a_rejected_shop_is_resubmitted` (status `Pending`, reason `None`, `submitted_at` equals the clock's `now`); `invalid_input_saves_nothing` (stored name unchanged); `an_owner_without_a_shop_gets_not_found`; `a_buyer_is_forbidden`; `an_update_that_lost_a_race_is_a_conflict` (`InMemoryShops::with(..).concurrently_modified()` → `Err(ShopError::Stale)`, stored name unchanged); `the_second_of_two_changes_from_one_state_is_refused` (load the shop twice with `shops.find_by_owner(AccountId(7))`, call `update_profile` on the first copy with name "Quán thứ nhất" and on the second with name "Quán thứ hai", `shops.save(&first)` is `Ok` with `version() == 1`, `shops.save(&second)` matches `Err(SaveError::Stale)`, and the stored name is "Quán thứ nhất").
    - `replace_shop_certificate.rs` (files start as `InMemoryCertificateFiles::with("shop-certificates/old.png", b"old")`): `a_verified_shop_gets_a_new_certificate` (number "0999/2026", status `Pending`, `files.paths()` is exactly the one new path); `a_pending_shop_gets_a_new_submission_time` (pending sample; afterwards `submitted_at` equals the clock's `now`); `an_expired_replacement_keeps_the_old_file` (→ `Rule(CertificateAlreadyExpired)`, `files.paths() == ["shop-certificates/old.png"]`, stored status unchanged); `an_owner_without_a_shop_stores_nothing` (→ `NotFound`, paths unchanged); `a_failed_save_removes_the_new_file` (`InMemoryShops::with(..).fail_writes()` → `Port`, paths still exactly the old path); `a_replacement_that_lost_a_race_removes_the_new_file` (`InMemoryShops::with(..).concurrently_modified()` → `Err(ShopError::Stale)`, `files.paths() == ["shop-certificates/old.png"]`, stored certificate number still "0412/2025"); `a_buyer_is_forbidden`.
  - **Follow**: design D6, D12; the identity use cases of task 3.3 for the file shape.
  - **Constraints**: the role check is the first statement of every use case. `submit_shop` and `replace_shop_certificate` call `files.put` only after every domain validation has passed. Every writing use case returns the aggregate that `insert` or `save` returned.
  - **Satisfies**: shop-profile / Shop submission by a shop owner (including "Two submissions of one owner race"), View own shop, Update shop profile, Replace the food-safety certificate, No lost updates on a shop (all three scenarios).
  - **Verify**: `cargo test --lib application::shop`
  - **Done when**: 37 tests pass (8 from task 3.4 plus 29), 0 fail.

- [ ] 3.6 Implement the admin use cases (`list_pending_shop_reviews`, `read_shop_certificate`, `approve_shop`, `reject_shop`) with fake-backed tests; verify with `cargo test --lib application::` reporting 88 passed
  - **Files**: create `src/application/shop/list_pending_shop_reviews.rs`, `read_shop_certificate.rs`, `approve_shop.rs`, `reject_shop.rs`; modify `src/application/shop/mod.rs`.
  - **Do**: Signatures and steps exactly as design D6; `approve_shop` and `reject_shop` take `expected_version: u64` and return `ShopError::Stale` when it differs from `shop.version()`, before calling the domain method. `mod.rs`: add the four `pub mod` lines and the four matching `pub use` lines of the D4 table row `application/shop/mod.rs`. Admin actor: `Actor { account_id: AccountId(99), role: Role::Admin }`. Sample shops have version 0. Tests:
    - `list_pending_shop_reviews.rs`: `an_admin_gets_the_queue_in_port_order` (stub with two rows: shop 1 expiring 2099-12-31, shop 2 expiring 2026-12-06; result ids `[1, 2]`, `certificate_expired` `[false, true]`, owner name and e-mail copied, `seen_limit() == Some(100)`); `a_certificate_expiring_today_is_not_flagged` (expiry 2026-12-07 → `certificate_expired` false); `an_empty_queue_is_an_empty_list`; `a_shop_owner_is_forbidden`; `a_buyer_is_forbidden`.
    - `read_shop_certificate.rs`: `an_admin_reads_the_file` (files seeded at "shop-certificates/old.png" with `b"old"`; result bytes `b"old"`, content type "image/png"); `an_unknown_shop_is_not_found`; `the_owner_is_forbidden`.
    - `approve_shop.rs`: `a_pending_shop_is_approved` (expected version 0; returned and stored status `Verified`, `reviewed_by == Some(AccountId(99))`, returned `version() == 1`); `a_certificate_expiring_today_can_be_approved` (expiry 2026-12-07); `a_verified_shop_is_a_rule_violation` (→ `Rule(NotPending)`); `an_expired_certificate_blocks_approval` (→ `Rule(CertificateExpiredAtReview)`, stored status `Pending`); `an_unknown_shop_is_not_found`; `a_buyer_is_forbidden` (stored status `Pending`); `an_outdated_version_is_refused` (expected version 5 → `Stale`, stored status `Pending`); `a_second_approval_with_the_same_version_is_refused` (first call with 0 is `Ok`; second call with 0 → `Stale`); `an_approval_that_lost_a_race_is_a_conflict` (`InMemoryShops::with(..).concurrently_modified()`, expected version 0 → `Stale`, stored status `Pending`).
    - `reject_shop.rs`: `a_pending_shop_is_rejected` (stored status `Rejected`, reason "Ảnh giấy chứng nhận bị mờ"); `a_pending_shop_with_an_expired_certificate_can_be_rejected` (expiry 2026-12-06 → `Ok`, stored status `Rejected`); `a_blank_reason_is_refused` (→ `Rule(RejectionReasonRequired)`, stored status `Pending`); `a_verified_shop_cannot_be_rejected` (→ `Rule(NotPending)`); `an_unknown_shop_is_not_found`; `a_shop_owner_is_forbidden`; `an_outdated_version_is_refused` (expected version 5 → `Stale`, stored status `Pending`); `a_rejection_after_an_approval_with_the_same_version_is_refused` (`approve_shop` with 0 is `Ok`; `reject_shop` with 0 → `Stale`; stored status `Verified`, stored reason `None`).
  - **Follow**: design D6, D12.
  - **Constraints**: `REVIEW_QUEUE_LIMIT` is the constant `100` declared in `list_pending_shop_reviews.rs`.
  - **Satisfies**: shop-verification / Admin review queue, Certificate download for admins, Decisions are bound to the reviewed version, Approve a pending shop, Reject a pending shop with a reason.
  - **Verify**: `cargo test --lib application::` then `cargo test --test architecture`
  - **Done when**: the first command shows 88 passed (4 + 22 + 37 + 25), 0 failed; the second shows `21 passed`.

## 4. Persistence

- [ ] 4.1 Add the four migrations with their constraints and indexes (needs PostgreSQL); verify with `cargo test --test api` reporting 1 passed
  - **Files**: create `database/migrations/2026_12_07_000001_add_role_to_users_table.rs`, `2026_12_07_000002_create_personal_access_tokens_table.rs`, `2026_12_07_000003_create_shops_table.rs`, `2026_12_07_000004_create_shop_documents_table.rs`.
  - **Do**: Each file has `use laravel::db::AnyTransaction;` and `pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()>`; files 1 and 3 also have `use laravel::db::col;`. File 1 contains the `tx.schema().alter("users", …)` block of design D10 verbatim. Files 2–4 call `tx.schema().create("<table>", |table| { … }).await` with the lines of design D10 ("Migrations") verbatim and in that order, including `table.index(["user_id"]);` in file 2 and, in file 3, `restrict_on_delete()` on `owner_id`, `table.big_integer("version").default(0);`, the three-column index and the five `table.check(..)` calls.
  - **Follow**: design D10; `database/migrations/0001_01_01_000000_create_users_table.rs` for the file shape; `<fw-docs>\migrations.md:43-62`, `<fw-docs>\schema.md:83-97` (alter), `:129-155` (column types), `:322-345` (indexes), `:370-398` (foreign keys and delete actions), `:427-445` (check constraints), `<fw-docs>\queries.md:219-346` (column conditions for `col(..)`).
  - **Constraints**: do not edit the three existing migration files. No `src/app.rs` change is needed: the `migrations!` macro picks the files up. The constraint names are exactly those of D10.
  - **Satisfies**: account-access / Account roles ("An account without an explicit role is a buyer"), Bearer token authentication; shop-profile / Shop submission by a shop owner (one shop per account), No lost updates on a shop (the `version` column); shop-verification / Admin review queue (ordering index).
  - **Verify**: `cargo test --test api`
  - **Done when**: the existing test `the_api_reports_laravels_version` passes (the test database is rebuilt with the new migrations), 1 passed, 0 failed.

- [ ] 4.2 Add the persistence records, the `User.role` field with factory states, and the admin seed outside production (needs PostgreSQL); verify with `cargo test --lib seeders` reporting 1 passed and `cargo test --test api` passing
  - **Files**: modify `src/models/user.rs`, `src/models/mod.rs`, `database/seeders/mod.rs`; create `src/models/personal_access_token.rs`, `src/models/shop.rs`, `src/models/shop_document.rs`.
  - **Do**: In `User`, insert `#[default]` + `pub role: String,` after `email_verified_at`; add the factory states `shop_owner` and `admin` after `unverified` (design D10 "Records"). Create the three record structs exactly as D10 (`ShopRecord` has `#[default] pub version: u64` after `reviewed_by`), importing `laravel::model::model`, `laravel::time::Timestamp`, and `laravel::time::civil::{Date, Time}` where used. `src/models/mod.rs` becomes the D4 table row `models/mod.rs`: four private `mod` lines and the four `pub use` lines. Replace `database/seeders/mod.rs` with the seeder block of design D10 verbatim (`seeds_admin_account` and `use laravel::config::app::Environment;` included) and append `#[cfg(test)] mod tests` with `use super::*;` and one `#[test]` `the_admin_account_is_seeded_only_outside_production`: `seeds_admin_account(&Environment::Production)` is false; it is true for `Environment::Local`, `Environment::Testing` and `Environment::Staging`.
  - **Follow**: design D10; existing model and state at `src/models/user.rs:6-19` and `:34-36`; `<fw-docs>\models.md:104-135` (table override), `:152-200` (field types, `#[default]`); `<fw-docs>\factories.md:139-160` (states), `:220-228` (setters after `create()`); `<fw-docs>\configuration.md:42-66` (`Environment`).
  - **Constraints**: no factory for the three new records. Do not derive `Authenticatable` on them. Keep the existing test-user block of the seeder.
  - **Satisfies**: account-access / Account roles ("The seeder creates no admin in production", and the record behind "The seeder provides an admin outside production").
  - **Verify**: `cargo clippy --all-targets`, then `cargo test --lib seeders`, then `cargo test --test api`
  - **Done when**: clippy exits 0, the second command shows 1 passed, the third shows 1 passed.

## 5. Infrastructure adapters

- [ ] 5.1 Implement the `identity` adapters and the clock (`DbAccountRepository`, `BcryptPasswordHasher`, `DbAccessTokenStore` + `hash_token`, `ApiTokenGuard`, `SystemClock`); verify with `cargo clippy --all-targets` exiting 0 and `cargo test --test architecture` reporting 21 passed
  - **Files**: create `src/infrastructure/identity/account_repository.rs`, `password_hasher.rs`, `access_token_store.rs`, `api_token_guard.rs`, `src/infrastructure/shared/clock.rs`; modify `src/infrastructure/identity/mod.rs`, `src/infrastructure/shared/mod.rs`.
  - **Do**: `account_repository.rs`: the struct, the `#[singleton(as = dyn AccountRepository)]` factory and the reference adapter code of design D10 verbatim (`insert` runs `create!` inside `laravel::db::transaction` and maps a unique violation to `InsertError::Duplicate`). `password_hasher.rs`: unit struct `BcryptPasswordHasher`, factory `password_hasher`, and the `impl` plus `first_72_bytes` of design D10 verbatim. `access_token_store.rs` and `clock.rs`: unit struct + factory function named as in the D10 adapter table + trait impl with the behaviour listed under "Other adapters" in D10; `issue` follows D8 (`laravel::str::random(64)`, expiry `laravel::now().plus(30.days()).timestamp()`). `api_token_guard.rs`: the code block of design D8 verbatim. `identity/mod.rs` and `shared/mod.rs`: the lines of their D4 table rows.
  - **Follow**: design D8, D10; `<fw-docs>\container.md:273-312` (attribute registration), `<fw-docs>\authentication.md:475-528` (request guard), `<fw-docs>\hashing.md:30-106`, `<fw-docs>\models.md:396-470` (find, first_where), `:889-905` (`create!`), `:1420-1440` (query delete), `<fw-docs>\database.md:685-717` (`is_unique_violation`), `<fw-docs>\queries.md:905-921` (transaction), `<fw-docs>\time.md:32-56`, `:88-102` (`plus`, spans).
  - **Constraints**: every framework error is converted with `.map_err(PortError::new)`, except the unique violation of `insert`; adapters return domain types only. `hash_token` is `pub` and is the only place that hashes tokens.
  - **Satisfies**: account-access / Account registration ("Two registrations race for one e-mail address"), Bearer token authentication, Log out; backend-architecture / Ports and adapters.
  - **Verify**: `cargo clippy --all-targets` then `cargo test --test architecture`
  - **Done when**: clippy exits 0 with no warning for files under `src/infrastructure/` and the architecture test shows `21 passed`.

- [ ] 5.2 Implement the `shop` adapters (`to_shop` mapping, `DbShopRepository`, `DbShopReviewQueries`, `DiskCertificateFileStore`); verify with `cargo clippy --all-targets` exiting 0 and `cargo test --test architecture` reporting 21 passed
  - **Files**: create `src/infrastructure/shop/mapping.rs`, `shop_repository.rs`, `shop_review_queries.rs`, `certificate_file_store.rs`; modify `src/infrastructure/shop/mod.rs`.
  - **Do**: `certificate_file_store.rs`: the code block of design D9 verbatim (the disk is resolved inside each of `put`, `read`, `delete`). `shop_repository.rs`: unit struct `DbShopRepository`, factory `shop_repository`, the `insert` and `save` methods of design D10 verbatim, and `find_by_id` / `find_by_owner` as listed under "Other adapters" in D10. `mapping.rs`: `to_shop` as listed there, setting `version: record.version` in the snapshot. `shop_review_queries.rs`: `DbShopReviewQueries::pending` with the three queries of D10, preserving the order of the shop rows. `shop/mod.rs`: `pub mod certificate_file_store;`, `mod mapping;`, `pub mod shop_repository;`, `pub mod shop_review_queries;`.
  - **Follow**: design D9, D10; the adapters of task 5.1 for the file shape; `<fw-docs>\queries.md:905-921` (transaction), `<fw-docs>\models.md:1336-1375` (bulk `update!` over a filtered query and its row count), `:496-540` (typed filters, `is_in`), `:695-706` (`order_by`), `<fw-docs>\database.md:685-717`, `<fw-docs>\filesystem.md:178-300` (disk, get), `:357-374` (put), `:466-476` (delete).
  - **Constraints**: no SQL strings; no query inside a loop; `to_shop` is the only place that turns records into a `Shop` and is called only after a transaction has ended. The transaction closures return `laravel::Result<_>` and contain no `PortError`.
  - **Satisfies**: shop-profile / No lost updates on a shop, Certificate file confidentiality (unpredictable stored name, private storage); shop-verification / Admin review queue (ordering and limit); backend-architecture / Ports and adapters.
  - **Verify**: `cargo clippy --all-targets` then `cargo test --test architecture`
  - **Done when**: clippy exits 0 with no warning for files under `src/infrastructure/` and the architecture test shows `21 passed`.

- [ ] 5.3 Add the test fixtures module and the adapter tests `tests/adapters.rs` (needs PostgreSQL); verify with `cargo test --test adapters` reporting 4 passed
  - **Files**: create `tests/support/mod.rs`, `tests/adapters.rs`.
  - **Do**: `tests/support/mod.rs` starts with `#![allow(dead_code)]` and the imports `use app::models::{ShopDocumentRecord, ShopRecord, User};`, `use jiff::civil::{Date, date, time};`, `use laravel::model::create;`, `use serde_json::{Value, json};`. Define every item of design D12 ("Feature-test fixtures") with the signatures and values listed there. In `shop_for`, compute `let rejection_reason = (status == "rejected").then(|| "Ảnh giấy chứng nhận bị mờ".to_owned());` and `let reviewed_at = (status != "pending").then(|| laravel::now().timestamp());`, pass both to `create!(ShopRecord { .. })` together with `submitted_at: laravel::now().timestamp()`, `opens_at: time(6, 30, 0, 0)` and `closes_at: time(21, 30, 0, 0)`, then create the `ShopDocumentRecord` and return the shop record. `tests/adapters.rs` starts with `mod support;` and `use laravel::testing::prelude::*;`, imports the adapters by their file modules (`app::infrastructure::identity::account_repository::DbAccountRepository`, `app::infrastructure::identity::password_hasher::BcryptPasswordHasher`, `app::infrastructure::shop::shop_repository::DbShopRepository`), the port traits and `app::application::shared::{InsertError, SaveError}`, and calls the unit structs in place (`DbShopRepository.save(&shop).await`). Tests:
    - `a_duplicate_account_insert_is_reported_as_a_duplicate` (build a `NewAccount` with name "Lan", e-mail "lan@example.com", `Role::Buyer`, `password_hash: laravel::hash::make("matkhau123").await?.into_string()`; the first `DbAccountRepository.insert` is `Ok`; a second insert of an equal `NewAccount` matches `Err(InsertError::Duplicate)`; `app.assert_database_count("users", 1).await`)
    - `a_duplicate_shop_insert_is_reported_as_a_duplicate` (owner from `support::shop_owner()`; a `NewShop` built from domain constructors with the fixture values and file path "shop-certificates/a.png"; the first `DbShopRepository.insert` is `Ok` with `version() == 0`; a second insert for the same owner matches `Err(InsertError::Duplicate)`; `app.assert_database_count("shops", 1).await` and `app.assert_database_count("shop_documents", 1).await`)
    - `a_stale_shop_save_is_refused` (fixture `support::shop_for(&owner, "pending", support::valid_until())`; load the shop twice with `DbShopRepository.find_by_id(ShopId(record.id))`; call `update_profile` on the first copy with name "Quán thứ nhất" and on the second with name "Quán thứ hai"; saving the first is `Ok` with `version() == 1`; saving the second matches `Err(SaveError::Stale)`; `app.assert_database_has("shops", json!({ "id": record.id, "name": "Quán thứ nhất", "version": 1 })).await`)
    - `an_over_long_password_never_verifies` (`let hash = BcryptPasswordHasher.hash(&"a".repeat(72)).await?;`; `verify(&"a".repeat(72), Some(&hash))` is true; `verify(&"a".repeat(73), Some(&hash))` is false; `verify(&"a".repeat(73), None)` is false)
  - **Follow**: design D10, D12; existing test shape at `tests/api.rs:1-9`; `<fw-docs>\testing.md:769-777` (each test runs in one transaction), `:841-866` (database assertions), `<fw-docs>\models.md:889-905` (`create!`), `<fw-docs>\factories.md:207-228`.
  - **Constraints**: `shop_for` writes no file. The adapters are constructed directly; no HTTP request in `tests/adapters.rs`. Every test takes `app: Application` (the application provides the database and the hashing configuration).
  - **Satisfies**: account-access / Account registration ("Two registrations race for one e-mail address"); shop-profile / Shop submission by a shop owner ("Two submissions of one owner race"), No lost updates on a shop ("The second of two changes from one state is refused"); backend-architecture / Tests per layer.
  - **Verify**: `cargo test --test adapters`
  - **Done when**: the output shows `4 passed; 0 failed`.

## 6. Identity over HTTP

- [ ] 6.1 Add the HTTP error mapper `api_error` and the `actor` converter with a unit test; verify with `cargo test --lib http::errors` reporting 1 passed
  - **Files**: create `src/http/errors.rs`, `src/http/actor.rs`; modify `src/http/mod.rs`.
  - **Do**: Copy `api_error` from design D7 and `actor` from design D8. `src/http/mod.rs` becomes `pub mod actor;`, `pub mod errors;`, `pub mod handlers;`, `pub mod middleware;`. In `errors.rs` add `#[cfg(test)] mod tests` with a private `struct Sample(ErrorKind)` implementing `Display` ("sample failure"), `Debug`, `std::error::Error` and `ApplicationError`, and one `#[test]` `every_kind_has_its_status` asserting `api_error(Sample(kind)).status().as_u16()` is 422 for `Invalid { field: "name" }`, 401 for `Unauthenticated`, 403 for `Forbidden`, 404 for `NotFound`, 409 for `Conflict`, 500 for `Unexpected`.
  - **Follow**: design D7, D8; `<fw-docs>\errors.md:113-165` (`laravel::Error::new`), `<fw-docs>\validation.md:686-760` (`InvalidInput`).
  - **Constraints**: `api_error` is the only place in `src/http/` that names a status code for an application error.
  - **Satisfies**: api-error-responses / One status per kind of failure, Field-level validation errors, Internal failures do not leak details.
  - **Verify**: `cargo test --lib http::errors`
  - **Done when**: 1 test passes, 0 fail.

- [ ] 6.2 Add the response resources (`AccountResource`, `AuthResource`, `ShopResource`, `CertificateResource`, `ShopOwnerResource`, `ShopReviewResource`, `ShopReviewCollection`) with two serialization tests; verify with `cargo test --lib http::resources` reporting 2 passed
  - **Files**: create `src/http/resources/mod.rs`, `account.rs`, `shop.rs`, `shop_review.rs`; modify `src/http/mod.rs` (add `pub mod resources;` after `pub mod middleware;`).
  - **Do**: Define the structs of design D11 ("Resources") with `#[derive(serde::Serialize)]` and the seven constructors with exactly the signatures listed there; `ShopReviewResource::new` sets `version` to `item.shop.version()`. Apply the formatting rules of D11. `resources/mod.rs`: the lines of its D4 table row. Tests: in `shop.rs` — `a_shop_serializes_in_the_api_format`: build a pending shop through `Shop::restore` (`submitted_at` "2026-12-07T03:00:00Z", certificate number "0412/2025", expiry 2028-03-31, content type "image/png", hours "06:30"–"21:30", no phone, version 0) and assert `serde_json::to_value(ShopResource::new(&shop))` has `submitted_at` "2026-12-07T03:00:00Z", `certificate.expires_on` "2028-03-31", `opens_at` "06:30", `closes_at` "21:30", `verification_status` "pending", the keys `phone`, `rejection_reason`, `reviewed_at` present with value `null`, `certificate` holding exactly the three keys `number`, `expires_on`, `content_type`, and no key `version`. In `shop_review.rs` — `a_review_entry_serializes_with_its_version`: a `ShopReviewItem` whose shop is restored with version 3, `owner_name` "Ba", `owner_email` "ba@example.com", `certificate_expired` false; `serde_json::to_value(ShopReviewCollection::new(&[item]))` is an object with the single key `data`, and `data[0]` has `version` 3, `owner.name` "Ba", `owner.email` "ba@example.com", `certificate_expired` false and an object `shop`.
  - **Follow**: design D11.
  - **Constraints**: no `skip_serializing_if`; no `file_path`, `reviewed_by`, `owner_id` or `password_hash` field in any resource.
  - **Satisfies**: api-error-responses / Success response conventions ("Value formats"); shop-profile / Certificate file confidentiality ("The shop resource hides the file location"); shop-verification / Admin review queue (the entry's `version`); account-access / Current account ("No credential fields are exposed").
  - **Verify**: `cargo test --lib http::resources`
  - **Done when**: 2 tests pass, 0 fail.

- [ ] 6.3 Add the identity handlers (`registrations::store`, `access_tokens::store`, `access_tokens::destroy`, `current_user::show`) and their routes; verify with `cargo clippy --all-targets` exiting 0 and `cargo test --test architecture` reporting 21 passed
  - **Files**: create `src/http/handlers/registrations.rs`, `access_tokens.rs`, `current_user.rs`; modify `src/http/handlers/mod.rs`, `src/routes/api.rs`.
  - **Do**: `registrations.rs`: the reference handler file of design D11 verbatim (imports, `StoreRegistration`, `store`). `access_tokens.rs`: `StoreAccessToken` (D11 input table); `store(accounts, hasher, tokens, Valid(form)) -> laravel::Result<Json<AuthResource>>` calling `log_in`; `destroy` verbatim from D11, with `use laravel::http::NoContent;`. `current_user.rs`: `show(Authenticated(user): Authenticated<User>, accounts: Inject<dyn AccountRepository>) -> laravel::Result<Json<AccountResource>>` calling `show_current_account(&*accounts, &actor(&user)?)`. `handlers/mod.rs`: `pub mod access_tokens;`, `pub mod current_user;`, `pub mod registrations;`. `src/routes/api.rs`: keep `/version` and the fallback; add the throttled `/auth` group with `/register` and `/login`, and the `Authenticate::via::<ApiTokenGuard>()` group containing only `/auth/logout` and `/auth/me` for now, as in the D11 routes block. Add the imports `use laravel::auth::Authenticate;`, `use laravel::http::middleware::Throttle;`, `use crate::http::handlers::{access_tokens, current_user, registrations};`, `use crate::infrastructure::identity::ApiTokenGuard;`.
  - **Follow**: design D8, D11; `<fw-docs>\validation.md:49-110` (input structs, `Valid`), `:219-240` (`transform`), `:1363-1380` (`password`, `confirmed`), `<fw-docs>\responses.md:140-176` (`Created`, `NoContent`), `<fw-docs>\requests.md:30-56` (`Request` last), `<fw-docs>\routing.md:358-390` (groups), `<fw-docs>\rate-limiting.md:29-74`.
  - **Constraints**: every input struct has `#[validate(anyone)]`. Handlers contain no business rule and no status code. `Created` and `NoContent` are imported from `laravel::http`. No `#[laravel::auth::page(login)]` handler is added anywhere. `src/http/` files import nothing from `crate::infrastructure`.
  - **Satisfies**: account-access / Account registration, Log in with e-mail and password, Log out, Current account, Throttled authentication endpoints, Bearer token authentication.
  - **Verify**: `cargo clippy --all-targets` then `cargo test --test architecture`
  - **Done when**: clippy exits 0, the architecture test shows `21 passed`, and `src/routes/api.rs` registers `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`. Behaviour is verified by task 6.4.

- [ ] 6.4 Add the account feature tests `tests/auth.rs` (needs PostgreSQL); verify with `cargo test --test auth` reporting 36 passed
  - **Files**: create `tests/auth.rs`.
  - **Do**: Start with `mod support;` and `use laravel::testing::prelude::*;`. A registration is `app.post("/api/auth/register").json(support::registration("lan@example.com", "buyer"))`. Read a token with `response.json()["token"].as_str().unwrap().to_owned()`. All routes are those of design D11. Tests:
    - `a_buyer_can_register` (201; `user.name` "Lan", `user.email`, `user.role` "buyer"; `user.id` is a number; `token` non-empty; `assert_json_missing_path("user.password")` and `("password")`)
    - `a_shop_owner_can_register` (201, role "shop_owner")
    - `registration_normalises_the_email` ("Lan@Example.COM" → `user.email` "lan@example.com")
    - `registration_rejects_a_taken_email` (second request with "LAN@example.com" → 422, `assert_invalid(&["email"])`, `assert_json_path("errors.email.0", "The email has already been taken.")`, `app.assert_database_count("users", 1).await`)
    - `registration_rejects_the_admin_role` (422, invalid `role`)
    - `registration_requires_a_role` (payload without `role` → 422, invalid `role`)
    - `registration_requires_a_name` (payload without `name` → 422, invalid `name`, `message` is a string)
    - `registration_rejects_a_blank_name` (`name` "   " → 422, invalid `name`)
    - `registration_rejects_a_name_over_255_characters` (`name` `"a".repeat(256)` → 422, invalid `name`)
    - `registration_requires_a_matching_password_confirmation` (`password_confirmation` "matkhau124" → 422, invalid `password`)
    - `registration_rejects_a_short_password` ("1234567" twice → 422, invalid `password`)
    - `registration_accepts_a_password_of_8_characters` ("12345678" twice → 201)
    - `registration_rejects_a_password_over_72_bytes` (`"a".repeat(73)` twice → 422, invalid `password`)
    - `registration_rejects_a_malformed_email` ("not-an-email" → 422, invalid `email`)
    - `users_can_log_in` (register as "shop_owner", then `POST /api/auth/login` with the e-mail and "matkhau123" → 200, `user.email`, `user.role` "shop_owner", non-empty `token`)
    - `log_in_rejects_a_wrong_password` (422, `errors.email.0` "These credentials do not match our records.", `assert_json_missing_path("token")`)
    - `log_in_rejects_an_unknown_email` (same status and message)
    - `log_in_failures_are_indistinguishable` (register "lan@example.com"; response A logs in with "nobody@example.com" and "matkhau123"; response B with "lan@example.com" and "sai-mat-khau"; both statuses are 422 and `a.json() == b.json()`)
    - `each_log_in_issues_its_own_token` (two tokens differ; `GET /api/auth/me` with each → 200)
    - `log_in_requires_a_password` (422, invalid `password`)
    - `a_role_sent_at_log_in_is_ignored` (register as "buyer"; log in with the extra field `"role": "admin"` → 200 and `user.role` "buyer")
    - `a_token_authenticates_requests` (`GET /api/auth/me` with `.token(&token)` → 200)
    - `a_missing_token_is_unauthenticated` (401, `message` is a string)
    - `an_unknown_token_is_unauthenticated` (`.token("not-a-real-token")` → 401)
    - `tokens_expire_after_thirty_days` (`app.travel(31.days())` → 401)
    - `tokens_expire_at_exactly_thirty_days` (first statement `app.freeze_time();`; register; `app.travel(30.days())`; `GET /api/auth/me` with the token → 401)
    - `tokens_are_valid_on_day_twenty_nine` (`app.travel(29.days())` → 200)
    - `tokens_are_stored_hashed` (`app.assert_database_has("personal_access_tokens", json!({ "token_hash": hex::encode(sha2::Sha256::digest(token.as_bytes())) })).await` and `app.assert_database_missing("personal_access_tokens", json!({ "token_hash": token })).await`; import `sha2::Digest`)
    - `logging_out_revokes_the_current_token` (`POST /api/auth/logout` with the token → 204; then `GET /api/auth/me` → 401)
    - `logging_out_keeps_other_tokens` (register, log in again for token B, log out with A; `me` with B → 200)
    - `logging_out_requires_a_token` (401)
    - `the_current_account_is_returned` (user created with `User::factory().shop_owner().create().name("Ba").email("ba@example.com")`; `.acting_as(&user)`; `assert_exact_json(json!({ "id": user.id, "name": "Ba", "email": "ba@example.com", "role": "shop_owner" }))`)
    - `new_users_default_to_the_buyer_role` (`create!(User { name: "A", email: "a@example.com", password: "password" })` → `user.role == "buyer"`)
    - `the_seeder_provides_an_admin` (`app.seed(app::seeders::database).await;` then `app.assert_database_has("users", json!({ "email": "admin@example.com", "role": "admin" })).await`)
    - `authentication_endpoints_are_throttled` (first statement `app.freeze_time();`; 10 × `POST /api/auth/login` with unknown credentials → each 422; the 11th → `assert_status(429)`; `app.travel(2.minutes())`; one more → 422)
    - `registration_and_log_in_share_one_throttle` (first statement `app.freeze_time();`; 5 × register with the e-mails "u0@example.com" … "u4@example.com" → each 201; 5 × `POST /api/auth/login` with unknown credentials → each 422; one more `POST /api/auth/login` → `assert_status(429)`)
  - **Follow**: design D8, D12; existing test shape at `tests/api.rs:1-9`; `<fw-docs>\testing.md:187-205` (`header`, `token`), `:212-232` (`json`), `:332-350` (`acting_as`), `:409-432` (status assertions), `:511-534` (`assert_invalid`), `:551-600` (JSON assertions), `:780-806` (`seed`), `:841-866` (database assertions), `:1011-1038` (`freeze_time`, `travel`); `<fw-docs>\factories.md:207-228`.
  - **Constraints**: one behaviour per test. No request helper that takes `app` as a parameter. Every request that expects 401 sends `.header("accept", "application/json")`.
  - **Satisfies**: every scenario of account-access except the two covered by tasks 3.3, 4.2 and 5.3 ("Two registrations race for one e-mail address", "The seeder creates no admin in production"); api-error-responses / JSON error envelope ("An unauthenticated request"), Field-level validation errors ("Transport validation fails", "A use-case rule fails"), Success response conventions ("No content").
  - **Verify**: `cargo test --test auth`
  - **Done when**: the output shows `36 passed; 0 failed`.

## 7. Shop over HTTP

- [ ] 7.1 Add the shop-owner handlers (`shop::show`, `shop::store`, `shop::update`, `shop_certificate::store`) and their routes; verify with `cargo clippy --all-targets` exiting 0 and `cargo test --test architecture` reporting 21 passed
  - **Files**: create `src/http/handlers/shop.rs`, `src/http/handlers/shop_certificate.rs`; modify `src/http/handlers/mod.rs`, `src/routes/api.rs`.
  - **Do**: `shop.rs`: the import block and `store` of design D11 verbatim; input structs `StoreShop` and `UpdateShop` (D11 input table); `show(Authenticated(user): Authenticated<User>, shops: Inject<dyn ShopRepository>) -> laravel::Result<Json<ShopResource>>` calling `show_own_shop`; `update(Authenticated(user): Authenticated<User>, shops: Inject<dyn ShopRepository>, clock: Inject<dyn Clock>, Valid(form): Valid<UpdateShop>) -> laravel::Result<Json<ShopResource>>` building `UpdateShopProfile` and calling `update_shop_profile`. `shop_certificate.rs`: `StoreShopCertificate`; `store(Authenticated(user): Authenticated<User>, shops: Inject<dyn ShopRepository>, files: Inject<dyn CertificateFileStore>, clock: Inject<dyn Clock>, Valid(form): Valid<StoreShopCertificate>) -> laravel::Result<Json<ShopResource>>` building `CertificateUpload` the same way as `shop::store` and calling `replace_shop_certificate`. `handlers/mod.rs`: add `pub mod shop;`, `pub mod shop_certificate;`. `src/routes/api.rs`: inside the authenticated group add the four shop routes of the D11 routes block and extend the handler import to `use crate::http::handlers::{access_tokens, current_user, registrations, shop, shop_certificate};`.
  - **Follow**: design D9, D11; the handlers of task 6.3 for the file shape; `<fw-docs>\validation.md:1428-1471` (file rules), `:1013-1040` (`civil::Date` fields), `<fw-docs>\requests.md:332-400` (`UploadedFile`: `bytes`, `extension`, `content_type`).
  - **Constraints**: the upload is passed to the use case as bytes; do not call `UploadedFile::store`; never read `client_name()`. The only persistence record imported in these files is `crate::models::User`.
  - **Satisfies**: shop-profile / Shop submission by a shop owner, View own shop, Update shop profile, Replace the food-safety certificate.
  - **Verify**: `cargo clippy --all-targets` then `cargo test --test architecture`
  - **Done when**: clippy exits 0, the architecture test shows `21 passed`, and `src/routes/api.rs` registers `GET /shop`, `POST /shop`, `PUT /shop`, `POST /shop/certificate`. Behaviour is verified by task 7.3.

- [ ] 7.2 Add the admin handlers (`admin::shop_reviews::index`, `admin::shop_review_certificates::show`, `admin::shop_approvals::store`, `admin::shop_rejections::store`) and their routes; verify with `cargo test --lib http::handlers` reporting 1 passed and `cargo test --test architecture` reporting 21 passed
  - **Files**: create `src/http/handlers/admin/mod.rs`, `shop_reviews.rs`, `shop_review_certificates.rs`, `shop_approvals.rs`, `shop_rejections.rs` (under `src/http/handlers/admin/`); modify `src/http/handlers/mod.rs`, `src/routes/api.rs`.
  - **Do**: `shop_reviews.rs`: `index(Authenticated(user): Authenticated<User>, queries: Inject<dyn ShopReviewQueries>, clock: Inject<dyn Clock>) -> laravel::Result<Json<ShopReviewCollection>>` calling `list_pending_shop_reviews` and returning `Json(ShopReviewCollection::new(&items))`. `shop_review_certificates.rs`: the file of design D11 verbatim (`use laravel::http::IntoResponse;`, `show` with the four `with_header` calls, `extension_of`), plus `#[cfg(test)] mod tests` with `use super::*;` and one `#[test]` `extensions_follow_the_content_type` ("application/pdf" → "pdf", "image/jpeg" → "jpg", "image/png" → "png", "text/plain" → "bin"). `shop_approvals.rs`: the file of design D11 verbatim (`StoreShopApproval`, `store`). `shop_rejections.rs`: `StoreShopRejection` (D11 input table) and `store(Authenticated(user): Authenticated<User>, shops: Inject<dyn ShopRepository>, clock: Inject<dyn Clock>, Params(shop): Params<u64>, Valid(form): Valid<StoreShopRejection>) -> laravel::Result<Json<ShopResource>>` calling `reject_shop(&*shops, &*clock, &actor(&user)?, ShopId(shop), form.version, form.reason)`. `admin/mod.rs`: four `pub mod` lines. `handlers/mod.rs`: add `pub mod admin;`. `src/routes/api.rs`: add the `/admin` prefix group of the D11 routes block inside the authenticated group and `admin` to the handler import; the body of the `routes` function now equals that of the D11 routes block, and the `use` lines are the ones the file already had (including `use serde_json::json;`, which the `/version` route needs) plus those of the D11 block.
  - **Follow**: design D11; the handlers of task 7.1 for the file shape; `<fw-docs>\routing.md:193-216` (`Params`; line 216: a segment that does not parse answers `404`), `:358-372` (prefix groups), `<fw-docs>\responses.md:194-225` (`with_header`).
  - **Constraints**: no role check in handlers or routes; the `Admin` check lives in the use cases. Argument order: `Authenticated`, `Inject` ports, `Params`, `Valid`.
  - **Satisfies**: shop-verification / Admin review queue, Certificate download for admins, Decisions are bound to the reviewed version, Approve a pending shop, Reject a pending shop with a reason.
  - **Verify**: `cargo clippy --all-targets`, then `cargo test --lib http::handlers`, then `cargo test --test architecture`
  - **Done when**: clippy exits 0, the second command shows 1 passed, the third shows `21 passed`, and the body of the `routes` function in `src/routes/api.rs` equals that of the routes block of design D11 (existing `use` lines kept). Behaviour is verified by tasks 7.3 and 7.4.

- [ ] 7.3 Add the shop-profile feature tests `tests/shop_profile.rs` (needs PostgreSQL); verify with `cargo test --test shop_profile` reporting 51 passed
  - **Files**: create `tests/shop_profile.rs`.
  - **Do**: Start with `mod support;`, `use laravel::testing::prelude::*;`, `use laravel::http::client::Attachment;` and `use app::models::ShopDocumentRecord;`. Every test that uploads or downloads begins with `let disk = laravel::storage::fake("local")?;`. A valid submission is `app.post("/api/shop").acting_as(&owner).form(support::shop_form()).attach("certificate", Attachment::fake_image("gcn.png", 640, 480))`. A valid replacement is `app.post("/api/shop/certificate").acting_as(&owner).form(support::certificate_form()).attach("certificate", Attachment::fake_image("gcn.png", 640, 480))`. Existing shops come from `support::shop_for`. The stored document of a response is `ShopDocumentRecord::first_where(ShopDocumentRecord::shop_id.eq(id))` with the `id` of the response body. Tests:
    - `a_shop_owner_can_submit_a_shop` (201; `name`, `opens_at` "06:30", `closes_at` "21:30", `verification_status` "pending", `rejection_reason` null, `reviewed_at` null, `certificate.number` "0412/2025", `certificate.expires_on` "2099-12-31", `certificate.content_type` "image/png", `submitted_at` is a string; `app.assert_database_count("shop_documents", 1).await`; `disk.assert_exists(&document.file_path).await`)
    - `the_phone_is_optional` (`shop_form_without("phone")` → 201, `phone` null)
    - `buyers_cannot_submit_a_shop` (403; `app.assert_database_count("shops", 0).await`)
    - `admins_cannot_submit_a_shop` (403)
    - `guests_cannot_submit_a_shop` (no `acting_as` → 401)
    - `a_second_shop_is_refused` (owner with a fixture shop → `assert_status(409)`, `message` "This account already has a shop.", `app.assert_database_count("shops", 1).await`, `app.assert_database_count("shop_documents", 1).await`)
    - `a_submission_requires_the_certificate_file` (no `attach` → 422, invalid `certificate`, `shops` empty)
    - `a_submission_rejects_an_unsupported_file` (`Attachment::fake("gcn.pdf", 10)` → 422, invalid `certificate`)
    - `a_png_under_a_pdf_name_is_stored_as_png` (`Attachment::fake_image("gcn.png", 64, 64).named("gcn.pdf").mime("application/pdf")` → 201, `certificate.content_type` "image/png", and the stored `file_path` ends with ".png")
    - `a_submission_rejects_an_oversized_file` (`Attachment::from_data(support::png_of(5120 * 1024 + 1), "gcn.png")` → 422, invalid `certificate`)
    - `a_file_of_exactly_5120_kilobytes_is_accepted` (`Attachment::from_data(support::png_of(5120 * 1024), "gcn.png")` → 201)
    - `a_submission_rejects_an_expired_certificate` (`certificate_expires_on` "2000-01-01" → 422, invalid `certificate_expires_on`, `shops` and `shop_documents` empty)
    - `a_certificate_expiring_today_is_accepted` (date text `support::today()?.to_string()` → 201)
    - `a_submission_rejects_an_out_of_range_latitude` ("91" → 422, invalid `latitude`)
    - `a_submission_rejects_an_out_of_range_longitude` ("-181" → 422, invalid `longitude`)
    - `a_submission_rejects_closing_before_opening` (`opens_at` "21:30", `closes_at` "06:30" → 422 and `assert_exact_json(json!({ "message": "The closing time must be after the opening time.", "errors": { "closes_at": ["The closing time must be after the opening time."] } }))`)
    - `a_submission_rejects_a_malformed_time` (`opens_at` "6h30" → 422, invalid `opens_at`)
    - `a_submission_rejects_a_malformed_phone` ("abc" → 422, invalid `phone`)
    - `a_submission_rejects_a_blank_name` ("   " → 422, invalid `name`)
    - `a_shop_name_of_120_characters_is_accepted` (`"a".repeat(120)` → 201)
    - `a_shop_name_of_121_characters_is_rejected` (`"a".repeat(121)` → 422, invalid `name`)
    - `an_owner_sees_their_shop` (`GET /api/shop` → 200, `verification_status` "pending", `certificate.number` "0412/2025")
    - `an_owner_without_a_shop_gets_a_404` (404, `message` "The shop was not found.")
    - `buyers_cannot_view_a_shop` (403, `message` "This action is unauthorized.")
    - `admins_cannot_view_a_shop` (403)
    - `guests_cannot_view_a_shop` (401)
    - `a_pending_shop_can_be_edited` (`PUT /api/shop` with `shop_profile_json()` and `name` "Bánh mì Cô Ba 2" → 200, new name, status "pending")
    - `editing_a_pending_shop_keeps_its_submission_time` (pending fixture; read `submitted_at` with `GET /api/shop`; `app.travel(1.days())`; a valid `PUT /api/shop` → 200 and its `submitted_at` equals the value read before)
    - `a_verified_shop_keeps_its_status_when_edited` (status "verified")
    - `editing_a_rejected_shop_resubmits_it` (200, status "pending", `rejection_reason` null, `reviewed_at` null)
    - `omitting_the_phone_clears_it` (first `PUT` with `shop_profile_json()`, which carries `phone` "0901234567" → `phone` "0901234567"; second `PUT` with the same payload after `payload.as_object_mut().unwrap().remove("phone")` → `phone` null)
    - `an_invalid_update_changes_nothing` (`closes_at` "05:00" → 422, invalid `closes_at`; following `GET /api/shop` has the original `name` and `closes_at` "21:30")
    - `updating_without_a_shop_gets_a_404`
    - `an_update_never_touches_another_owners_shop` (owners A and B with fixture shops; A renames to "Quán A mới"; B's `GET /api/shop` still has "Bánh mì Cô Ba")
    - `buyers_cannot_update_a_shop` (valid payload → 403)
    - `admins_cannot_update_a_shop` (valid payload → 403)
    - `guests_cannot_update_a_shop` (valid payload, no `acting_as` → 401)
    - `a_verified_shop_can_replace_its_certificate` (first `disk.put(support::FIXTURE_FILE, b"old".to_vec()).await?`; a valid replacement → 200, `certificate.number` "0999/2026", status "pending"; `disk.assert_missing(support::FIXTURE_FILE).await`; the new `file_path` from `ShopDocumentRecord` exists on the disk)
    - `a_rejected_shop_can_replace_its_certificate` (200, status "pending", `rejection_reason` null)
    - `replacing_the_certificate_of_a_pending_shop_moves_it_to_the_back_of_the_queue` (owner X with a pending fixture shop; `app.travel(1.days())`; owner Y with a pending fixture shop; `app.travel(1.days())`; X's owner sends a valid replacement → 200 with a `submitted_at` different from the one X's `GET /api/shop` returned before; an admin's `GET /api/admin/shop-reviews` has `data.0.shop.id` equal to Y's id and `data.1.shop.id` equal to X's id)
    - `an_expired_replacement_keeps_the_old_certificate` (verified fixture; expiry "2000-01-01" → 422, invalid `certificate_expires_on`; `GET /api/shop` still has number "0412/2025" and status "verified")
    - `an_unsupported_replacement_file_is_rejected` (`Attachment::fake("gcn.pdf", 10)` → 422, invalid `certificate`)
    - `replacing_without_a_shop_gets_a_404`
    - `buyers_cannot_replace_a_certificate` (valid replacement → 403)
    - `admins_cannot_replace_a_certificate` (valid replacement → 403)
    - `guests_cannot_replace_a_certificate` (valid form, no `acting_as` → 401)
    - `the_shop_resource_hides_the_file_location` (`GET /api/shop`: `response.json()["certificate"].as_object().unwrap().len() == 3`, and `assert_json_missing_path("certificate.file_path")`)
    - `stored_certificate_names_ignore_the_uploaded_name` (`Attachment::fake_image("../../evil.png", 64, 64)` → 201; the stored `file_path` starts with "shop-certificates/", ends with ".png", and contains neither "evil" nor "..")
    - `the_same_file_uploaded_twice_gets_two_names` (two shop owners each send a valid submission with `Attachment::fake_image("gcn.png", 64, 64)`; the two stored `file_path` values differ)
    - `owners_cannot_download_their_own_certificate` (owner with a fixture shop sends `GET /api/admin/shop-reviews/{id}/certificate` with the id of that shop → 403)
    - `buyers_cannot_download_a_certificate` (a buyer sends the same request for a fixture shop → 403)
  - **Follow**: design D11, D12; `tests/auth.rs` for the file shape; `<fw-docs>\testing.md:249-280` (`attach`, `Attachment`), `:1011-1038` (`travel`), `<fw-docs>\filesystem.md:497-532` (`storage::fake`).
  - **Constraints**: one behaviour per test. Every request that expects 401 sends `.header("accept", "application/json")`.
  - **Satisfies**: every scenario of shop-profile except the four covered by tasks 3.5 and 5.3 ("Two submissions of one owner race" and the three scenarios of "No lost updates on a shop"); shop-verification / Verification status lifecycle ("A new shop is pending"); api-error-responses / Field-level validation errors ("A domain rule fails"), One status per kind of failure ("Not found", "Conflict with existing data"), Order of checks ("The role is checked before the state"), Success response conventions ("Creation").
  - **Verify**: `cargo test --test shop_profile`
  - **Done when**: the output shows `51 passed; 0 failed`.

- [ ] 7.4 Add the shop-verification feature tests `tests/shop_verification.rs` (needs PostgreSQL); verify with `cargo test --test shop_verification` reporting 47 passed
  - **Files**: create `tests/shop_verification.rs`.
  - **Do**: Start with `mod support;`, `use laravel::testing::prelude::*;` and `use laravel::http::client::Attachment;`. Fixtures: `support::admin()`, `support::shop_owner()`, `support::buyer()`, `support::shop_for(&owner, status, expiry)`; a fixture shop has version 0. `{id}` below is the fixture shop's `id`. An approval is `app.post(format!("/api/admin/shop-reviews/{id}/approval")).acting_as(&admin).json(json!({ "version": 0 }))`; a rejection is the same on `…/rejection` with `json!({ "reason": "Ảnh giấy chứng nhận bị mờ", "version": 0 })`. "Row still X" means `app.assert_database_has("shops", json!({ "id": shop.id, "verification_status": "X" })).await`. The queue version of a shop is `response.json()["data"][0]["version"].as_u64().unwrap()`. A valid replacement is the one defined in task 7.3. Tests:
    - `a_rejected_shop_returns_to_the_queue_after_replacing_its_certificate` (rejected fixture; `storage::fake`; owner sends a valid replacement; admin's `GET /api/admin/shop-reviews` has 1 entry with that shop id)
    - `owners_cannot_approve_their_own_shop` (the owner sends the approval → 403; row still "pending")
    - `the_queue_lists_pending_shops_oldest_first` (two shop owners; create the first owner's pending shop X, `app.travel(1.days())`, create the second owner's pending shop Y; `assert_json_count_at("data", 2)`, `data.0.shop.id` X, `data.1.shop.id` Y)
    - `queue_entries_carry_the_approval_card_fields` (owner created with name "Ba", e-mail "ba@example.com"; entry has `shop.name`, `shop.address`, `shop.opens_at` "06:30", `shop.closes_at` "21:30", `shop.verification_status` "pending", `shop.certificate.number` "0412/2025", `shop.certificate.expires_on` "2099-12-31", `owner.name` "Ba", `owner.email` "ba@example.com", `version` 0, `certificate_expired` false, and `shop.submitted_at` is a string)
    - `decided_shops_are_not_listed` (three owners: pending, verified, rejected → 1 entry, the pending id)
    - `an_empty_queue_returns_an_empty_list` (`assert_exact_json(json!({ "data": [] }))`)
    - `an_expired_certificate_is_flagged` (`support::expired_on()` → `data.0.certificate_expired` true)
    - `a_certificate_expiring_today_is_not_flagged` (`support::today()?` → `data.0.certificate_expired` false)
    - `the_queue_returns_the_100_oldest_shops` (every owner of this test is created with `User::factory().shop_owner().create().email(format!("owner{index}@example.com"))` for `index` 0 to 100; create owner 0's pending shop `first`; `app.travel(1.minutes())`; create a pending shop for each of the owners 1 to 100 and keep the last one as `last`; `assert_json_count_at("data", 100)`, `data.0.shop.id` is `first.id`, and no entry of `response.json()["data"]` has `shop.id` equal to `last.id`)
    - `shop_owners_cannot_see_the_queue` (403)
    - `buyers_cannot_see_the_queue` (403, `message` "This action is unauthorized.")
    - `guests_cannot_see_the_queue` (401)
    - `an_admin_can_open_a_certificate` (`storage::fake("local")`, `disk.put(support::FIXTURE_FILE, b"fixture-bytes".to_vec()).await?`; `GET /api/admin/shop-reviews/{id}/certificate` → 200, `assert_header("content-type", "image/png")`, `response.text()` equals "fixture-bytes")
    - `a_certificate_download_is_sent_as_a_private_attachment` (same setup; `assert_header("content-disposition", &format!("attachment; filename=\"certificate-{}.png\"", shop.id))`, `assert_header("x-content-type-options", "nosniff")`, `assert_header("cache-control", "private, no-store")`)
    - `opening_the_certificate_of_an_unknown_shop_gets_a_404` (id `shop.id + 100000`)
    - `a_non_numeric_shop_id_gets_a_404` (`/api/admin/shop-reviews/abc/certificate`)
    - `other_shop_owners_cannot_open_a_certificate` (a second shop owner without a shop requests the fixture shop's certificate → 403)
    - `guests_cannot_open_a_certificate` (401)
    - `an_admin_can_approve_a_pending_shop` (approval → 200, `verification_status` "verified", `reviewed_at` is a string; `app.assert_database_has("shops", json!({ "id": shop.id, "verification_status": "verified", "reviewed_by": admin.id, "version": 1 })).await`)
    - `the_owner_sees_the_approval` (after approval, owner's `GET /api/shop` → "verified")
    - `a_verified_shop_cannot_be_approved_again` (`assert_status(409)`, `message` "Only a shop that is pending review can be reviewed.")
    - `a_rejected_shop_cannot_be_approved` (409; row still "rejected")
    - `a_shop_with_an_expired_certificate_cannot_be_approved` (`support::expired_on()` → 409; row still "pending")
    - `a_certificate_expiring_today_can_be_approved` (`support::today()?` → 200, "verified")
    - `an_approval_requires_the_version` (`json!({})` → 422, invalid `version`; row still "pending")
    - `an_approval_with_an_outdated_version_is_refused` (`storage::fake`; pending fixture; the admin reads the queue version V; the owner sends a valid replacement → 200; the admin's approval with `json!({ "version": V })` → 409 with `message` "The shop was changed by another request. Reload it and try again."; row still "pending"; `app.assert_database_has("shop_documents", json!({ "shop_id": shop.id, "certificate_number": "0999/2026" })).await`; the admin reads the queue again and sends the approval with the new version → 200)
    - `the_second_decision_on_one_version_is_refused` (admin A's approval with version 0 → 200; a second admin's rejection with version 0 → 409; the owner's `GET /api/shop` has `verification_status` "verified" and `response.json()["rejection_reason"].is_null()`)
    - `approving_an_unknown_shop_gets_a_404`
    - `a_non_numeric_shop_id_cannot_be_approved` (`POST /api/admin/shop-reviews/abc/approval` with `json!({ "version": 0 })` → 404)
    - `buyers_cannot_approve` (403; row still "pending")
    - `guests_cannot_approve` (401)
    - `an_admin_can_reject_a_pending_shop` (rejection → 200, status "rejected", `rejection_reason` "Ảnh giấy chứng nhận bị mờ", `reviewed_at` is a string)
    - `the_owner_reads_the_rejection_reason` (owner's `GET /api/shop` → status "rejected" and the reason)
    - `a_rejection_requires_a_reason` (`json!({ "version": 0 })` → 422, invalid `reason`; row still "pending")
    - `a_rejection_rejects_a_blank_reason` (`reason` "   " → 422, invalid `reason`; row still "pending")
    - `a_rejection_rejects_a_reason_over_500_characters` (`"a".repeat(501)` → 422, invalid `reason`)
    - `a_reason_of_500_characters_is_accepted` (`"a".repeat(500)` → 200)
    - `a_rejection_requires_the_version` (`json!({ "reason": "Ảnh giấy chứng nhận bị mờ" })` → 422, invalid `version`; row still "pending")
    - `a_rejection_with_an_outdated_version_is_refused` (`"version": 7` → 409; row still "pending")
    - `a_verified_shop_cannot_be_rejected` (409; row still "verified")
    - `a_pending_shop_with_an_expired_certificate_can_be_rejected` (`support::expired_on()` → 200, status "rejected")
    - `rejecting_an_unknown_shop_gets_a_404`
    - `a_non_numeric_shop_id_cannot_be_rejected` (`POST /api/admin/shop-reviews/abc/rejection` with a reason and `"version": 0` → 404)
    - `shop_owners_cannot_reject` (valid rejection → 403)
    - `guests_cannot_reject` (401)
    - `a_verified_shop_with_an_expired_certificate_stays_verified` (`support::shop_for(&owner, "verified", support::expired_on())`; owner's `GET /api/shop` → "verified")
    - `a_shop_returned_to_pending_is_not_verified_until_approved_again` (`storage::fake`; verified fixture; the owner sends a valid replacement → 200; owner's `GET /api/shop` → "pending"; the admin reads the queue version and approves with it → 200; owner's `GET /api/shop` → "verified")
  - **Follow**: design D11, D12; `tests/shop_profile.rs` for the file shape; `<fw-docs>\testing.md:465-488` (header assertions), `:543-546` (`text`), `:551-600`, `:841-866`, `:1011-1038`.
  - **Constraints**: all admin requests use `.acting_as(&admin)`. Every request that expects 401 sends `.header("accept", "application/json")`.
  - **Satisfies**: every scenario of shop-verification except "Only the verified status allows selling" (task 2.3) and "A new shop is pending" (task 7.3); api-error-responses / One status per kind of failure ("Forbidden", "Conflict with the current state"), Success response conventions ("List").
  - **Verify**: `cargo test --test shop_verification`
  - **Done when**: the output shows `47 passed; 0 failed`.

## 8. Cross-cutting

- [ ] 8.1 Extend `tests/api.rs` with the error-envelope, order-of-checks and port-swap tests (needs PostgreSQL); verify with `cargo test --test api` reporting 8 passed
  - **Files**: modify `tests/api.rs`.
  - **Do**: Add `mod support;` and the imports `use std::sync::Arc;`, `use async_trait::async_trait;`, `use laravel::http::client::Attachment;`, `use app::application::shared::{InsertError, PortError, SaveError};`, `use app::application::shop::ShopRepository;`, `use app::domain::identity::AccountId;`, `use app::domain::shop::{NewShop, Shop, ShopId};`. Keep the existing test. Declare `FailingShops` and `app_without_debug` exactly as in design D12 ("`be/tests/api.rs`"). Add:
    - `unknown_api_routes_return_a_json_404` (`GET /api/does-not-exist` → 404, `assert_header_contains("content-type", "application/json")`, `assert_json_path_where("message", |message: String| !message.is_empty())`)
    - `html_clients_still_get_json_errors` (same request with `.header("accept", "text/html")` → 404 and the same two assertions)
    - `unauthenticated_requests_get_a_json_401` (`GET /api/auth/me` with `.header("accept", "application/json")` → 401 with a non-empty string `message`)
    - `authentication_runs_before_validation` (`POST /api/shop` with an empty form and `.header("accept", "application/json")`, no `acting_as` → 401)
    - `validation_runs_before_the_role_check` (a buyer posts `support::shop_form_without("name")` with `Attachment::fake_image("gcn.png", 64, 64)` after `laravel::storage::fake("local")?` → 422, `assert_invalid(&["name"])`)
    - `a_state_conflict_is_reported_before_a_business_rule` (a shop owner with a fixture shop posts `support::shop_form_with(&[("opens_at", "21:30"), ("closes_at", "06:30")])` with a fake image after `laravel::storage::fake("local")?` → `assert_status(409)`)
    - `port_failures_become_a_500_without_details` (`#[laravel::test(app = app_without_debug)]`; `app.swap_as(Arc::new(FailingShops) as Arc<dyn ShopRepository>);`; `GET /api/shop` as a shop owner → status 500, `assert_json_path("message", "Server Error")`, and `response.text()` does not contain "database is down")
  - **Follow**: design D7, D12; `<fw-docs>\testing.md:150-168` (`app = …` factories), `:899-1009` (`swap_as`), `:465-488`, `:543-546`, `:580-600`.
  - **Constraints**: `FailingShops` lives only in this test file.
  - **Satisfies**: api-error-responses / JSON error envelope (all three scenarios), Order of checks ("Authentication is checked before the body", "Transport validation is checked before the role", "The state is checked before business rules"), Internal failures do not leak details ("A dependency fails outside debug mode"); backend-architecture / Ports and adapters ("An adapter is replaced in a feature test").
  - **Verify**: `cargo test --test api`
  - **Done when**: the output shows `8 passed; 0 failed`.

- [ ] 8.2 Rewrite `AGENTS.md` (layout, commands, conventions, bounded contexts, glossary, skills); verify by searching the file: the four old phrases have 0 matches and the six headings appear once each in the required order
  - **Files**: modify `AGENTS.md`.
  - **Do**: Apply design D14 exactly: replace the bullet list under `## Project Layout` with the D14 "Project Layout" block; add the D14 command line after the "Run tests" line; replace the bullet list under `## Conventions` with the D14 "Conventions" block; insert `## Bounded Contexts` (the three sentences of D14 followed by the context table of design D2) and `## Glossary` (the glossary table of design D2 followed by the sentence about "Suất") between "Conventions" and "Skills"; apply the three changes of D14 to the Skills section (the inserted paragraph, the new `validation-and-input` line, the new `auth-and-authorization` line).
  - **Follow**: design D2, D14; current file at `AGENTS.md:5-44`.
  - **Constraints**: keep the title, the first paragraph, the remaining command lines and the five other skill lines unchanged. Do not edit `CLAUDE.md` and no file under `.agents/skills/`. Write the Vietnamese terms with their diacritics exactly as in D2.
  - **Satisfies**: backend-architecture / Documented conventions, context map and glossary (all six scenarios).
  - **Verify**: search `AGENTS.md`: (1) the lines starting with `## ` are, in order, `## Project Layout`, `## Commands`, `## Conventions`, `## Bounded Contexts`, `## Glossary`, `## Skills`; (2) each of "no speculative repositories", "keep a model's factory and policy in the same file", "authorization hooks" and "`#[policy]` structs, and permission checks" has 0 matches; (3) the sentence "Where a skill conflicts with the Conventions above (repositories, policies, `fills`, model-bound authorization), the Conventions win." has 1 match; (4) the Bounded Contexts table has the eight rows `identity`, `shop`, `inventory`, `marketplace`, `reservation`, `feedback`, `forecast`, `admin`; (5) the Glossary has one row for each of `Account`, `User`, `Shop`, `VerificationStatus::Pending`, `FoodSafetyCertificate`, `Category`, `Batch`, `DayClosing`, `Listing`, `Portion`, `Reservation`, `PickupCode`, `Review`, `Complaint`, `Forecast`.
  - **Done when**: all five checks hold.

## 9. Final gate

- [ ] 9.1 Format the code and confirm the layer tests run without a database; verify with `cargo fmt`, `cargo test --lib` reporting 141 passed and `cargo test --test architecture` reporting 21 passed
  - **Files**: any file under `src/`, `tests/`, `database/` that `cargo fmt` reformats.
  - **Do**: Run `cargo fmt`, then `cargo test --lib`, then `cargo test --test architecture`.
  - **Follow**: `AGENTS.md` "Commands".
  - **Constraints**: `cargo test --lib` runs only `#[test]` and `#[tokio::test]` functions; none of them boots an application.
  - **Satisfies**: backend-architecture / Tests per layer ("Domain tests need no database", "Application tests need no database"), Inward dependency rule ("The current tree obeys the rule", "The check runs without a database").
  - **Verify**: the three commands above.
  - **Done when**: `cargo test --lib` shows 141 passed, 0 failed (domain 48 + application 88 + http 4 + seeders 1) and the architecture test shows `21 passed`.

- [ ] 9.2 Run the whole suite and the linter (needs PostgreSQL); verify with `cargo test` and `cargo clippy --all-targets` both exiting 0
  - **Files**: none listed (fix only what these commands report, inside files under `src/`, `database/` or `tests/` that a task of this change created or modified; the ground rule on failing tests applies).
  - **Do**: Run `cargo test`, then `cargo clippy --all-targets`. Resolve every clippy warning that points into a file created or modified by this change, without changing any name, signature, route, status or JSON shape fixed in `design.md`.
  - **Follow**: `AGENTS.md` "Commands".
  - **Constraints**: no `#[allow(..)]` attribute other than the `#![allow(dead_code)]` of `tests/support/mod.rs`. Do not delete or weaken a test.
  - **Satisfies**: backend-architecture / Tests per layer ("Every slice endpoint has a feature test"); all capabilities (regression gate).
  - **Verify**: `cargo test` then `cargo clippy --all-targets`
  - **Done when**: `cargo test` reports 0 failed across the 141 lib tests and the six test binaries (`adapters` 4, `api` 8, `architecture` 21, `auth` 36, `shop_profile` 51, `shop_verification` 47) and clippy exits 0 with no warning in files of this change.

- [ ] 9.3 Confirm the route table and the untouched files; verify with `laravel route:list` containing the twelve slice routes of design D11 and `GET api/version`
  - **Files**: none.
  - **Do**: Run `laravel route:list` and compare with the route table of design D11 (twelve slice routes and `GET api/version`). Run `git status --short` from `be/` (git then prints every path relative to `be/`) and confirm that every listed path that starts with `../` is one of `../openspec/`, `../docs/` or `../.claude/` (git prints an untracked directory as one line ending in `/`; they predate this change's code and any of them may be absent), and that the list contains neither `src/app.rs`, `src/testing.rs`, `.env` nor any path under `.agents/`.
  - **Follow**: design D11.
  - **Constraints**: read-only task; do not stage or commit. When `laravel route:list` cannot start for an environment reason (missing `APP_KEY`, unreachable database), copy its error output into the final report and rely on task 9.2, whose feature tests call all twelve routes.
  - **Satisfies**: backend-architecture / Four-layer structure (composition root unchanged); proposal Impact ("Untouched").
  - **Verify**: `laravel route:list`, `git status --short`
  - **Done when**: both comparisons hold.
