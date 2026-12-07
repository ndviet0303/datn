## Purpose

Account access covers how a person becomes a known account of Chợ Dư and proves who they are on later requests: registration, log in, log out, bearer-token authentication, the current-account endpoint, and the three roles (buyer, shop owner, admin) that every other capability authorizes against.

## ADDED Requirements

### Requirement: Account registration

The system SHALL let anyone create an account through `POST /api/auth/register` with `name`, `email`, `password`, `password_confirmation` and `role`, where `role` is `buyer` or `shop_owner`. On success it MUST respond `201` with the account (`id`, `name`, `email`, `role`) under `user` and a newly issued access token under `token`.

The field rules are:

- `name`: required, 1 to 255 characters after trimming; the trimmed value is what is stored and returned.
- `email`: required; it is trimmed and lowercased before any other check, MUST then be a well-formed e-mail address, MUST be stored in that lowercase form and MUST be unique across accounts. Well-formed means: at most 255 characters, no whitespace, exactly one `@`, a non-empty part before the `@`, and a part after it that contains a `.` and neither starts nor ends with `.`.
- `password`: required, at least 8 characters and at most 72 bytes, equal to `password_confirmation`. It MUST never appear in any response.
- `role`: required, `buyer` or `shop_owner`.

"Characters" are counted as defined in capability `api-error-responses` ("Field-level validation errors"). Registration is a public route, so every rule above is answered with `422` whichever step of the order of checks finds it.

When two registrations with the same e-mail address are processed at the same time, the system MUST create exactly one account and MUST answer the other request like any registration with a taken e-mail address.

#### Scenario: A buyer registers

- **WHEN** a client posts `name` "Lan", `email` "lan@example.com", `password` "matkhau123", `password_confirmation` "matkhau123" and `role` "buyer" to `POST /api/auth/register`
- **THEN** the response status is `201`
- **AND** the body contains `user.name` "Lan", `user.email` "lan@example.com", `user.role` "buyer", a numeric `user.id` and a non-empty string `token`
- **AND** the body contains no `password` key at any level

#### Scenario: A shop owner registers

- **WHEN** a client registers with `role` "shop_owner"
- **THEN** the response status is `201` and `user.role` is "shop_owner"

#### Scenario: The e-mail address is normalised

- **WHEN** a client registers with `email` "Lan@Example.COM"
- **THEN** the response status is `201` and `user.email` is "lan@example.com"

#### Scenario: The e-mail address is already taken

- **WHEN** an account with `email` "lan@example.com" exists and a client registers with `email` "LAN@example.com"
- **THEN** the response status is `422` and `errors.email` is `["The email has already been taken."]`
- **AND** no second account is created

#### Scenario: Two registrations race for one e-mail address

- **WHEN** a second account with an e-mail address is written after the availability check of that address has already passed
- **THEN** the write is refused, the registration is answered with `422` and `errors.email` `["The email has already been taken."]`
- **AND** exactly one account with that address exists

#### Scenario: Registering as an admin is refused

- **WHEN** a client registers with `role` "admin"
- **THEN** the response status is `422` and `errors.role` is a non-empty array

#### Scenario: The role is missing

- **WHEN** a client registers without a `role` field
- **THEN** the response status is `422` and `errors.role` is a non-empty array

#### Scenario: The name is missing

- **WHEN** a client registers without a `name` field
- **THEN** the response status is `422` and `errors.name` is a non-empty array

#### Scenario: The name is blank

- **WHEN** a client registers with `name` consisting only of spaces
- **THEN** the response status is `422` and `errors.name` is a non-empty array

#### Scenario: The name is too long

- **WHEN** a client registers with a `name` of 256 characters
- **THEN** the response status is `422` and `errors.name` is a non-empty array

#### Scenario: The password confirmation does not match

- **WHEN** a client registers with `password` "matkhau123" and `password_confirmation` "matkhau124"
- **THEN** the response status is `422` and `errors.password` is a non-empty array

#### Scenario: The password is too short

- **WHEN** a client registers with `password` and `password_confirmation` "1234567"
- **THEN** the response status is `422` and `errors.password` is a non-empty array

#### Scenario: A password of exactly 8 characters is accepted

- **WHEN** a client registers with `password` and `password_confirmation` "12345678"
- **THEN** the response status is `201`

#### Scenario: A password longer than 72 bytes is refused

- **WHEN** a client registers with a `password` and `password_confirmation` of 73 ASCII characters
- **THEN** the response status is `422` and `errors.password` is a non-empty array

#### Scenario: The e-mail address is malformed

- **WHEN** a client registers with `email` "not-an-email"
- **THEN** the response status is `422` and `errors.email` is a non-empty array

### Requirement: Log in with e-mail and password

The system SHALL let an account holder obtain a new access token through `POST /api/auth/login` with `email` and `password`. The `email` MUST be trimmed and lowercased before the account is looked up, exactly as at registration. On success it MUST respond `200` with the same body shape as registration (`user`, `token`). When the e-mail address is unknown or the password is wrong it MUST respond `422` with the message "These credentials do not match our records." under `errors.email`, and the two cases MUST produce the same status and the same body.

#### Scenario: Correct credentials

- **WHEN** an account exists with `email` "lan@example.com" and password "matkhau123", and a client posts those credentials to `POST /api/auth/login`
- **THEN** the response status is `200`
- **AND** the body contains `user.email` "lan@example.com" and a non-empty string `token`

#### Scenario: The e-mail address is matched without regard to letter case

- **WHEN** an account exists with `email` "lan@example.com" and a client logs in with `email` "LAN@Example.com" and the right password
- **THEN** the response status is `200` and `user.email` is "lan@example.com"

#### Scenario: Wrong password

- **WHEN** a client posts the right `email` with a wrong `password`
- **THEN** the response status is `422` and `errors.email` contains "These credentials do not match our records."
- **AND** the body contains no `token`

#### Scenario: Unknown e-mail address

- **WHEN** a client posts an `email` that belongs to no account
- **THEN** the response status is `422` and `errors.email` contains "These credentials do not match our records."

#### Scenario: The two failures are indistinguishable

- **WHEN** one client logs in with an unknown `email` and another logs in with a known `email` and a wrong `password`
- **THEN** both responses have status `422` and their JSON bodies are equal

#### Scenario: Each log in issues its own token

- **WHEN** the same account logs in twice
- **THEN** the two responses carry different `token` values and both tokens authenticate

#### Scenario: A required field is missing

- **WHEN** a client posts to `POST /api/auth/login` without `password`
- **THEN** the response status is `422` and `errors.password` is a non-empty array

### Requirement: Bearer token authentication

The system SHALL authenticate a request by the access token sent as `Authorization: Bearer <token>`. A token MUST be accepted while less than 30 days have passed since it was issued and MUST be refused from exactly 30 days on. The system MUST NOT store the token itself; it stores only the token's SHA-256 digest. Every protected endpoint MUST respond `401` when the token is missing, unknown, revoked or expired.

#### Scenario: A valid token authenticates

- **WHEN** a client sends `GET /api/auth/me` with the token returned by registration
- **THEN** the response status is `200`

#### Scenario: The token is missing

- **WHEN** a client sends `GET /api/auth/me` without an `Authorization` header
- **THEN** the response status is `401` and the body is a JSON object with a string `message`

#### Scenario: The token is unknown

- **WHEN** a client sends `GET /api/auth/me` with `Authorization: Bearer not-a-real-token`
- **THEN** the response status is `401`

#### Scenario: The token has expired

- **WHEN** a token was issued 31 days ago and a client sends it with `GET /api/auth/me`
- **THEN** the response status is `401`

#### Scenario: The token expires at exactly 30 days

- **WHEN** a token was issued exactly 30 days ago and a client sends it with `GET /api/auth/me`
- **THEN** the response status is `401`

#### Scenario: The token is still valid on day 29

- **WHEN** a token was issued 29 days ago and a client sends it with `GET /api/auth/me`
- **THEN** the response status is `200`

#### Scenario: The plain token is never stored

- **WHEN** a token is issued
- **THEN** the stored token record holds the lowercase hexadecimal SHA-256 digest of the token
- **AND** no stored value equals the token itself

### Requirement: Log out

The system SHALL revoke the access token used for the request through `POST /api/auth/logout` and respond `204` with an empty body. Other tokens of the same account MUST stay valid.

#### Scenario: Logging out revokes the current token

- **WHEN** a client sends `POST /api/auth/logout` with a valid token
- **THEN** the response status is `204`
- **AND** a later `GET /api/auth/me` with the same token responds `401`

#### Scenario: Other tokens stay valid

- **WHEN** an account holds tokens A and B and logs out with token A
- **THEN** `GET /api/auth/me` with token B responds `200`

#### Scenario: Logging out without a token

- **WHEN** a client sends `POST /api/auth/logout` without an `Authorization` header
- **THEN** the response status is `401`

### Requirement: Current account

The system SHALL return the authenticated account through `GET /api/auth/me` as a JSON object with exactly the keys `id`, `name`, `email` and `role`.

#### Scenario: The current account is returned

- **WHEN** the shop owner "Ba" with `email` "ba@example.com" sends `GET /api/auth/me`
- **THEN** the response status is `200` and the body is `{ "id": <their id>, "name": "Ba", "email": "ba@example.com", "role": "shop_owner" }`

#### Scenario: No credential fields are exposed

- **WHEN** any authenticated account sends `GET /api/auth/me`
- **THEN** the body has no `password`, `remember_token` or `token` key

### Requirement: Account roles

Every account SHALL have exactly one role out of `buyer`, `shop_owner` and `admin`. The registration endpoint requires `role`; `buyer` is only the storage default, so an account record written without a role value (by a seeder or a test) MUST be a `buyer`. The role MUST NOT change after the account is created: no endpoint of this change accepts a role for an existing account. Admin accounts MUST NOT be creatable through the public API.

The default database seeder MUST create accounts only when the application environment is `local` or `testing`; in every other environment (`staging` and `production` included) it MUST create none. In those two environments it creates the demo account "Test User" (`test@example.com`), and it creates one admin account (`admin@example.com`) only when the environment variable `SEED_ADMIN_PASSWORD` holds a non-empty value, which becomes that account's password. When the variable is unset or empty, no admin account is seeded.

#### Scenario: The role is part of the account

- **WHEN** an account registered as "shop_owner" logs in
- **THEN** `user.role` in the response is "shop_owner"

#### Scenario: An account without an explicit role is a buyer

- **WHEN** an account record is created without a role value
- **THEN** its role is "buyer"

#### Scenario: A role sent at log in is ignored

- **WHEN** an account registered as "buyer" logs in with the additional field `role` "admin"
- **THEN** the response status is `200` and `user.role` is "buyer"

#### Scenario: The seeder provides an admin when its password is configured

- **WHEN** the default database seeder runs on an empty database in the `testing` environment with `SEED_ADMIN_PASSWORD` set to "seed-admin-secret"
- **THEN** an account with `email` "admin@example.com" and `role` "admin" exists
- **AND** `POST /api/auth/login` with `email` "admin@example.com" and `password` "seed-admin-secret" responds `200` with `user.role` "admin"

#### Scenario: The seeder creates no admin without a configured password

- **WHEN** the default database seeder runs on an empty database in the `testing` environment with `SEED_ADMIN_PASSWORD` empty
- **THEN** no account with `role` "admin" exists
- **AND** the account with `email` "test@example.com" exists

#### Scenario: The seeder creates accounts only in local and testing

- **WHEN** the seeder decides for an environment whether to create its demo accounts
- **THEN** the decision is yes for `local` and `testing`, and no for `staging` and `production`

### Requirement: Throttled authentication endpoints

The system SHALL apply two limits to the public authentication endpoints. Requests beyond a limit MUST receive `429`.

- **Per client.** `POST /api/auth/register` and `POST /api/auth/login` together are limited to 60 requests per minute per client, where a client is identified by its IP address. The allowance is a burst of 60 requests that refills gradually over one minute. This limit is checked before the request body is read.
- **Per e-mail address.** `POST /api/auth/login` is additionally limited to 5 attempts per minute per e-mail address, whatever client sends them. The address is compared after trimming and lowercasing; failed and successful attempts count alike; attempts for other addresses are not affected. This limit is checked after transport validation (a request without a usable `email` or `password` is answered `422` and does not count) and before the credentials are looked at.

#### Scenario: The sixty-first request within a minute is refused

- **WHEN** one client sends 60 requests to `POST /api/auth/login`, each for a different e-mail address, at the same moment and then sends a sixty-first
- **THEN** the sixty-first response status is `429`

#### Scenario: Registration and log in share one allowance

- **WHEN** one client sends 5 requests to `POST /api/auth/register` and 55 requests to `POST /api/auth/login`, each for a different e-mail address, at the same moment and then sends one more request to `POST /api/auth/login`
- **THEN** that last response status is `429`

#### Scenario: The limit recovers

- **WHEN** a client was refused with `429` and two minutes pass
- **THEN** its next request to `POST /api/auth/login` is processed normally (not `429`)

#### Scenario: The sixth log in for one e-mail address is refused

- **WHEN** 5 log-in requests with a wrong password are sent for "lan@example.com" at the same moment and a sixth follows with the right password
- **THEN** the first five response statuses are `422` and the sixth is `429`

#### Scenario: Successful log ins count as well

- **WHEN** 5 log-in requests with the right password are sent for one e-mail address at the same moment and a sixth follows
- **THEN** the first five response statuses are `200` and the sixth is `429`

#### Scenario: The e-mail limit ignores letter case

- **WHEN** 3 log-in requests are sent for "lan@example.com" and 2 for "LAN@Example.com" at the same moment, and one more follows for "Lan@example.com"
- **THEN** that last response status is `429`

#### Scenario: Other e-mail addresses are not affected

- **WHEN** the allowance of "lan@example.com" is used up and a log-in request for "ba@example.com" follows from the same client
- **THEN** its response status is not `429`

#### Scenario: A request that fails transport validation does not count

- **WHEN** 6 log-in requests without `password` are sent for one e-mail address at the same moment and a request with the right credentials follows
- **THEN** the six response statuses are `422` and the last one is `200`

#### Scenario: The e-mail limit recovers

- **WHEN** a log in for an e-mail address was refused with `429` and two minutes pass
- **THEN** the next log in for that address with the right password responds `200`
