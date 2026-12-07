## Purpose

API error responses define the one response contract every `/api` endpoint of Chợ Dư follows, so the Nuxt client and later backend contexts handle failures and successes the same way: a JSON error envelope, one status per kind of failure, a fixed order in which a request is checked, field-level validation errors, and the shape of success responses.

## ADDED Requirements

### Requirement: JSON error envelope

Every error response of a route under `/api` SHALL be a JSON object with a string `message`, whatever `Accept` header the client sent. This MUST hold for errors raised by use cases, by request validation, by authentication middleware and for unknown routes.

#### Scenario: An unknown route

- **WHEN** a client sends `GET /api/does-not-exist`
- **THEN** the response status is `404`, the `Content-Type` is JSON and the body has a string `message`

#### Scenario: An unauthenticated request

- **WHEN** a client without a token sends `GET /api/auth/me`
- **THEN** the response status is `401` and the body has a string `message`

#### Scenario: A browser-style request still gets JSON

- **WHEN** a client sends `GET /api/does-not-exist` with `Accept: text/html`
- **THEN** the body is a JSON object with a string `message`

### Requirement: Field-level validation errors

A request refused because of its input SHALL receive status `422` with a JSON object holding `message` and `errors`, where `errors` maps each offending field name to a non-empty array of messages. A business rule violated inside the domain or a use case and a transport-level validation failure MUST produce this same shape, keyed by the request field the client has to correct.

Wherever a field rule of any capability counts characters, a character is one Unicode scalar value (the Vietnamese letter "ế" is one character), and text is counted after trimming unless the rule says otherwise.

#### Scenario: Transport validation fails

- **WHEN** a client posts to `POST /api/auth/register` without `name`
- **THEN** the response status is `422`, `errors.name` is a non-empty array of strings and `message` is a string

#### Scenario: A domain rule fails

- **WHEN** a shop owner submits a shop with `opens_at` "21:30" and `closes_at` "06:30"
- **THEN** the response status is `422` and the body is `{ "message": "The closing time must be after the opening time.", "errors": { "closes_at": ["The closing time must be after the opening time."] } }`

#### Scenario: A use-case rule fails

- **WHEN** a client registers with an e-mail address that is already taken
- **THEN** the response status is `422` and `errors.email` is `["The email has already been taken."]`

### Requirement: One status per kind of failure

Every failure of a request under `/api` SHALL be answered with the status of its kind, and for the kinds below the body's `message` MUST be the fixed text of the failure:

- a missing, unknown, revoked or expired token: `401`;
- an action the account's role does not allow: `403` with the message "This action is unauthorized.";
- a resource that does not exist: `404` with a message naming the resource (for a shop: "The shop was not found.");
- a request that conflicts with the current state of a resource: `409` with a message naming the conflict;
- invalid input: `422` as defined under "Field-level validation errors";
- an internal failure: `500` as defined under "Internal failures do not leak details".

Statuses that the framework produces before a handler runs are outside this list and keep the framework's JSON body: `429` from the throttle (with a `Retry-After` header in seconds) and `413` for a request body over the upload limit.

#### Scenario: Forbidden

- **WHEN** a `buyer` account sends `GET /api/admin/shop-reviews`
- **THEN** the response status is `403` and `message` is "This action is unauthorized."

#### Scenario: Not found

- **WHEN** a shop owner without a shop sends `GET /api/shop`
- **THEN** the response status is `404` and `message` is "The shop was not found."

#### Scenario: Conflict with existing data

- **WHEN** a shop owner who already has a shop submits another one
- **THEN** the response status is `409` and `message` is "This account already has a shop."

#### Scenario: Conflict with the current state

- **WHEN** an admin approves a shop that is already verified, sending its current `version`
- **THEN** the response status is `409` and `message` is "The shop has nothing waiting for review."

### Requirement: Order of checks

The system SHALL check every request to a protected route under `/api` in this fixed order and answer with the first failure: (1) authentication, `401`; (2) transport validation of the request body — presence, type and coarse size of each field —, `422`; (3) the role of the account, `403`; (4) existence and state of the addressed resource, `404` or `409`; (5) business rules on the submitted values, `422`. A public route (registration, log in) starts at step 2.

Two outcomes are decided before this order applies. A path that matches no route answers `404` without authentication. A protected route whose `{shop}` segment is not a number addresses nothing: it answers `401` without a token and otherwise `404`, whatever the account's role and whatever the body holds. The throttle of the public authentication endpoints (registration, log in) answers `429` before step 2 (capability `account-access`). The per-e-mail limit of log in needs a validated `email`, so it answers `429` after step 2 and before the credentials are checked.

The boundary between step 2 and step 5 is the same for every endpoint. Step 2 (transport validation) covers only: the presence of a required field; its type (text, number, integer, calendar date, file); a coarse length cap per text field, which is never lower than the field's business limit; and, for an uploaded file, its size and the type determined from its bytes. Every other rule of a field — an exact length after trimming, a format, a numeric range, an order between two fields, a date relative to today — is a business rule of step 5. Each capability lists the caps of its fields next to its field rules. A consequence: an account that fails step 3 or step 4 receives `403`, `404` or `409` even when a submitted value also violates a business rule, but receives `422` when a submitted value fails transport validation.

#### Scenario: Authentication is checked before the body

- **WHEN** a client without a token posts an empty body to `POST /api/shop`
- **THEN** the response status is `401`

#### Scenario: Transport validation is checked before the role

- **WHEN** a `buyer` account posts a shop submission without `name` to `POST /api/shop`
- **THEN** the response status is `422` and `errors.name` is a non-empty array

#### Scenario: The role is checked before the state

- **WHEN** a `buyer` account posts a submission that passes transport validation to `POST /api/shop`
- **THEN** the response status is `403`

#### Scenario: The state is checked before business rules

- **WHEN** a shop owner who already has a shop posts a submission that passes transport validation but has `closes_at` earlier than `opens_at`
- **THEN** the response status is `409`

#### Scenario: The role is checked before a business rule

- **WHEN** a `buyer` account posts a shop submission whose `name` has 121 characters and is otherwise valid to `POST /api/shop`
- **THEN** the response status is `403`

#### Scenario: A file of an unsupported type is a transport failure

- **WHEN** a `buyer` account posts a shop submission whose `certificate` file is plain text to `POST /api/shop`
- **THEN** the response status is `422` and `errors.certificate` is a non-empty array

#### Scenario: The state is checked before an over-long reason

- **WHEN** an admin posts a `reason` of 501 characters and the current `version` to the rejection endpoint of a verified shop that has nothing awaiting review
- **THEN** the response status is `409` and `message` is "The shop has nothing waiting for review."

### Requirement: Internal failures do not leak details

A failure of something the application depends on (the database, the file store) SHALL produce status `500`. Outside debug mode the body's `message` MUST be "Server Error" and MUST NOT contain the underlying error text.

#### Scenario: A dependency fails outside debug mode

- **WHEN** the application runs with `APP_DEBUG=false`, the shop repository is replaced by one whose every call fails with the text "database is down", and a shop owner sends `GET /api/shop`
- **THEN** the response status is `500` and `message` is "Server Error"
- **AND** the body does not contain "database is down"

### Requirement: Success response conventions

Successful responses under `/api` SHALL follow these conventions: creating a resource responds `201` with the created resource; reading or changing a resource responds `200` with the resource as a bare JSON object; the one exception is authentication, where registration (`201`) and log in (`200`) respond with `{ "user": <account>, "token": <string> }` because the token is not part of the account resource; a list responds `200` with `{ "data": [...] }`; an action with nothing to return responds `204` with an empty body. Dates MUST be `YYYY-MM-DD` strings, instants MUST be RFC 3339 UTC strings, times of day MUST be `HH:MM` strings, and absent optional values MUST be JSON `null` (the key stays present).

#### Scenario: Creation

- **WHEN** a shop owner submits a valid shop
- **THEN** the response status is `201` and the body is the shop resource itself, not wrapped in another object

#### Scenario: List

- **WHEN** an admin sends `GET /api/admin/shop-reviews`
- **THEN** the response status is `200` and the body has the single top-level key `data` holding an array

#### Scenario: No content

- **WHEN** a client logs out with a valid token
- **THEN** the response status is `204` and the body is empty

#### Scenario: Value formats

- **WHEN** a shop owner reads a pending shop submitted at 03:00 UTC on 7 December 2026 with a certificate valid until 31 March 2028
- **THEN** `submitted_at` is "2026-12-07T03:00:00Z", `certificate.expires_on` is "2028-03-31", `opens_at` matches `HH:MM`, and `rejection_reason`, `reviewed_at` are present with value null
