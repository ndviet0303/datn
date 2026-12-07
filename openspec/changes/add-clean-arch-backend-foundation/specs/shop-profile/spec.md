## Purpose

Shop profile covers what a shop owner manages about their own shop ("Hồ sơ quán"): the profile fields buyers will later see, and the food-safety certificate ("Giấy chứng nhận an toàn thực phẩm") that the platform checks before the shop may sell. It ends where an admin's decision begins; that workflow is the `shop-verification` capability.

## ADDED Requirements

### Requirement: Shop submission by a shop owner

The system SHALL let an authenticated `shop_owner` account that has no shop yet create its shop through `POST /api/shop` as `multipart/form-data` with `name`, `address`, `latitude`, `longitude`, `opens_at`, `closes_at`, optional `phone`, `certificate_number`, `certificate_expires_on` and the file `certificate`. On success it MUST respond `201` with the shop resource, the shop MUST have verification status `pending`, and `submitted_at` MUST be the time of the request. An account MUST NOT own more than one shop, also when two submissions of one account are processed at the same time. When the request is refused, the system MUST NOT keep a shop or a certificate file.

The field rules are:

- `name`: required, 1 to 120 characters after trimming.
- `address`: required, 1 to 255 characters after trimming.
- `latitude`: required number from -90 to 90. `longitude`: required number from -180 to 180.
- `opens_at`, `closes_at`: required, `HH:MM` on a 24-hour clock; `opens_at` MUST be earlier than `closes_at`.
- `phone`: optional; when present, an optional leading `+` followed by 8 to 15 digits.
- `certificate_number`: required, 1 to 100 characters after trimming.
- `certificate_expires_on`: required calendar date `YYYY-MM-DD`, today or later in the `Asia/Ho_Chi_Minh` time zone.
- `certificate`: required file of at most 5120 kilobytes whose content type is one of `application/pdf`, `image/jpeg` and `image/png`. The content type MUST be determined from the file's bytes, never from the uploaded file name or the type the client declared.

#### Scenario: A shop owner submits a shop

- **WHEN** a shop owner without a shop posts `name` "Bánh mì Cô Ba", `address` "12 Lê Lợi, Quận 1", `latitude` 10.7769, `longitude` 106.7009, `opens_at` "06:30", `closes_at` "21:30", `phone` "0901234567", `certificate_number` "0412/2025", `certificate_expires_on` "2099-12-31" and a PNG file `certificate` to `POST /api/shop`
- **THEN** the response status is `201`
- **AND** the body contains `name` "Bánh mì Cô Ba", `opens_at` "06:30", `closes_at` "21:30", `verification_status` "pending", `rejection_reason` null, a string `submitted_at`, `reviewed_at` null, and `certificate.number` "0412/2025" with `certificate.expires_on` "2099-12-31" and `certificate.content_type` "image/png"
- **AND** exactly one certificate file is stored

#### Scenario: The phone number is optional

- **WHEN** a shop owner submits a valid shop without `phone`
- **THEN** the response status is `201` and `phone` is null

#### Scenario: A buyer cannot submit a shop

- **WHEN** a `buyer` account posts a valid submission to `POST /api/shop`
- **THEN** the response status is `403` and no shop is created

#### Scenario: An admin cannot submit a shop

- **WHEN** an `admin` account posts a valid submission to `POST /api/shop`
- **THEN** the response status is `403`

#### Scenario: An unauthenticated client cannot submit a shop

- **WHEN** a client without a token posts to `POST /api/shop`
- **THEN** the response status is `401`

#### Scenario: A second shop is refused

- **WHEN** a shop owner who already has a shop posts a valid submission to `POST /api/shop`
- **THEN** the response status is `409`
- **AND** the existing shop is unchanged and no additional certificate file is kept

#### Scenario: Two submissions of one owner race

- **WHEN** a second shop of an owner is written after the check for an existing shop has already passed
- **THEN** the write is refused, the submission is answered with `409`, and the certificate file of the refused submission is not kept
- **AND** the owner has exactly one shop

#### Scenario: The certificate file is missing

- **WHEN** a shop owner submits all text fields but no `certificate` file
- **THEN** the response status is `422` and `errors.certificate` is a non-empty array
- **AND** no shop is created

#### Scenario: The certificate file has an unsupported type

- **WHEN** a shop owner submits a `certificate` file whose bytes are not a PDF, JPEG or PNG
- **THEN** the response status is `422` and `errors.certificate` is a non-empty array

#### Scenario: The file type comes from the bytes

- **WHEN** a shop owner submits a PNG image under the file name "gcn.pdf" with the declared type `application/pdf`
- **THEN** the response status is `201` and `certificate.content_type` is "image/png"

#### Scenario: The certificate file is too large

- **WHEN** a shop owner submits a PNG `certificate` file of 5120 kilobytes plus one byte
- **THEN** the response status is `422` and `errors.certificate` is a non-empty array

#### Scenario: A file of exactly 5120 kilobytes is accepted

- **WHEN** a shop owner submits a PNG `certificate` file of exactly 5120 kilobytes
- **THEN** the response status is `201`

#### Scenario: The certificate has already expired

- **WHEN** a shop owner submits `certificate_expires_on` "2000-01-01"
- **THEN** the response status is `422` and `errors.certificate_expires_on` is a non-empty array
- **AND** no shop is created and no certificate file is kept

#### Scenario: A certificate expiring today is accepted

- **WHEN** a shop owner submits `certificate_expires_on` equal to today's date in `Asia/Ho_Chi_Minh`
- **THEN** the response status is `201`

#### Scenario: The latitude is out of range

- **WHEN** a shop owner submits `latitude` 91
- **THEN** the response status is `422` and `errors.latitude` is a non-empty array

#### Scenario: The longitude is out of range

- **WHEN** a shop owner submits `longitude` -181
- **THEN** the response status is `422` and `errors.longitude` is a non-empty array

#### Scenario: The closing time is not after the opening time

- **WHEN** a shop owner submits `opens_at` "21:30" and `closes_at` "06:30"
- **THEN** the response status is `422` and `errors.closes_at` is a non-empty array

#### Scenario: A time is malformed

- **WHEN** a shop owner submits `opens_at` "6h30"
- **THEN** the response status is `422` and `errors.opens_at` is a non-empty array

#### Scenario: The phone number is malformed

- **WHEN** a shop owner submits `phone` "abc"
- **THEN** the response status is `422` and `errors.phone` is a non-empty array

#### Scenario: The name is blank

- **WHEN** a shop owner submits `name` consisting only of spaces
- **THEN** the response status is `422` and `errors.name` is a non-empty array

#### Scenario: A name of 120 characters is accepted

- **WHEN** a shop owner submits a `name` of exactly 120 characters
- **THEN** the response status is `201`

#### Scenario: A name of 121 characters is refused

- **WHEN** a shop owner submits a `name` of 121 characters
- **THEN** the response status is `422` and `errors.name` is a non-empty array

### Requirement: View own shop

The system SHALL return the authenticated shop owner's own shop through `GET /api/shop` as the shop resource: `id`, `name`, `address`, `latitude`, `longitude`, `opens_at`, `closes_at`, `phone`, `verification_status`, `rejection_reason`, `submitted_at`, `reviewed_at`, and `certificate` with `number`, `expires_on` and `content_type`.

#### Scenario: The owner sees their shop

- **WHEN** a shop owner with a pending shop sends `GET /api/shop`
- **THEN** the response status is `200` and the body is the shop resource with `verification_status` "pending"

#### Scenario: The owner has no shop yet

- **WHEN** a shop owner without a shop sends `GET /api/shop`
- **THEN** the response status is `404`

#### Scenario: A buyer has no shop endpoint

- **WHEN** a `buyer` account sends `GET /api/shop`
- **THEN** the response status is `403`

#### Scenario: An admin has no shop endpoint

- **WHEN** an `admin` account sends `GET /api/shop`
- **THEN** the response status is `403`

#### Scenario: An unauthenticated client is refused

- **WHEN** a client without a token sends `GET /api/shop`
- **THEN** the response status is `401`

### Requirement: Update shop profile

The system SHALL let a shop owner replace the profile fields of their own shop through `PUT /api/shop` with a JSON body holding `name`, `address`, `latitude`, `longitude`, `opens_at`, `closes_at` and optional `phone`, under the same field rules as submission, and respond `200` with the updated shop resource. A `pending` or `verified` shop MUST keep its verification status and its `submitted_at` (a pending shop keeps its place in the review queue). A `rejected` shop MUST return to `pending`, with `rejection_reason` and `reviewed_at` cleared and `submitted_at` set to the time of the request. The endpoint MUST only ever affect the shop of the authenticated account.

#### Scenario: A pending shop is edited

- **WHEN** the owner of a pending shop sends `PUT /api/shop` with `name` "Bánh mì Cô Ba 2" and otherwise valid fields
- **THEN** the response status is `200`, `name` is "Bánh mì Cô Ba 2" and `verification_status` is "pending"

#### Scenario: Editing a pending shop keeps its place in the queue

- **WHEN** the owner of a shop that has been pending since yesterday sends a valid `PUT /api/shop` today
- **THEN** `submitted_at` in the response equals the value it had before the edit

#### Scenario: A verified shop keeps its status

- **WHEN** the owner of a verified shop sends a valid `PUT /api/shop`
- **THEN** the response status is `200` and `verification_status` is "verified"

#### Scenario: A rejected shop is resubmitted by editing

- **WHEN** the owner of a rejected shop with `rejection_reason` "Ảnh giấy chứng nhận bị mờ" sends a valid `PUT /api/shop`
- **THEN** the response status is `200`, `verification_status` is "pending", `rejection_reason` is null and `reviewed_at` is null

#### Scenario: Omitting the phone clears it

- **WHEN** the owner of a shop with `phone` "0901234567" sends a valid `PUT /api/shop` without `phone`
- **THEN** the response status is `200` and `phone` is null

#### Scenario: Invalid input leaves the shop unchanged

- **WHEN** the owner sends `PUT /api/shop` with `closes_at` earlier than `opens_at`
- **THEN** the response status is `422`, `errors.closes_at` is a non-empty array
- **AND** a following `GET /api/shop` returns the previous values

#### Scenario: There is no shop to update

- **WHEN** a shop owner without a shop sends a valid `PUT /api/shop`
- **THEN** the response status is `404`

#### Scenario: Another owner's shop is never touched

- **WHEN** owners A and B each have a shop and A sends a valid `PUT /api/shop` with `name` "Quán A mới"
- **THEN** B's `GET /api/shop` still returns B's original `name`

#### Scenario: A buyer cannot update a shop

- **WHEN** a `buyer` account sends a valid `PUT /api/shop`
- **THEN** the response status is `403`

#### Scenario: An admin cannot update a shop

- **WHEN** an `admin` account sends a valid `PUT /api/shop`
- **THEN** the response status is `403`

#### Scenario: An unauthenticated client cannot update a shop

- **WHEN** a client without a token sends `PUT /api/shop`
- **THEN** the response status is `401`

### Requirement: Replace the food-safety certificate

The system SHALL let a shop owner replace the certificate of their own shop through `POST /api/shop/certificate` as `multipart/form-data` with `certificate_number`, `certificate_expires_on` and the file `certificate`, under the same field rules as submission, and respond `200` with the updated shop resource. Replacing the certificate MUST return the shop to `pending` whatever its previous status, clear `rejection_reason` and `reviewed_at`, set `submitted_at` to the time of the request (a new document goes to the back of the review queue, also when the shop was already pending), and remove the previous certificate file. When the request is refused, the previous certificate and its file MUST remain.

#### Scenario: A verified shop replaces its certificate

- **WHEN** the owner of a verified shop posts `certificate_number` "0999/2026", `certificate_expires_on` "2099-12-31" and a PNG file to `POST /api/shop/certificate`
- **THEN** the response status is `200`, `certificate.number` is "0999/2026" and `verification_status` is "pending"
- **AND** the previous certificate file no longer exists and the new one does

#### Scenario: A rejected shop replaces its certificate

- **WHEN** the owner of a rejected shop posts a valid replacement
- **THEN** the response status is `200`, `verification_status` is "pending" and `rejection_reason` is null

#### Scenario: A pending shop goes to the back of the queue

- **WHEN** shop X has been pending since two days ago, shop Y since yesterday, and X's owner posts a valid replacement today
- **THEN** X's `submitted_at` is the time of the replacement
- **AND** the review queue lists Y before X

#### Scenario: An invalid replacement keeps the old certificate

- **WHEN** the owner posts a replacement with `certificate_expires_on` "2000-01-01"
- **THEN** the response status is `422` and `errors.certificate_expires_on` is a non-empty array
- **AND** a following `GET /api/shop` returns the previous `certificate.number` and the previous verification status

#### Scenario: An unsupported file keeps the old certificate

- **WHEN** the owner posts a replacement whose file bytes are not a PDF, JPEG or PNG
- **THEN** the response status is `422` and `errors.certificate` is a non-empty array

#### Scenario: There is no shop

- **WHEN** a shop owner without a shop posts a valid replacement
- **THEN** the response status is `404` and no certificate file is kept

#### Scenario: A buyer cannot replace a certificate

- **WHEN** a `buyer` account posts a valid replacement to `POST /api/shop/certificate`
- **THEN** the response status is `403`

#### Scenario: An admin cannot replace a certificate

- **WHEN** an `admin` account posts a valid replacement to `POST /api/shop/certificate`
- **THEN** the response status is `403`

#### Scenario: An unauthenticated client cannot replace a certificate

- **WHEN** a client without a token posts to `POST /api/shop/certificate`
- **THEN** the response status is `401`

### Requirement: No lost updates on a shop

The system SHALL refuse a change to a shop that was prepared from a state of the shop that is no longer the stored one. When two changes to the same shop are prepared from the same stored state, the system MUST apply exactly one of them, MUST answer the other with `409` and the message "The shop was changed by another request. Reload it and try again.", and MUST leave the stored shop exactly as the applied change wrote it. A refused certificate replacement MUST NOT leave its uploaded file behind and MUST NOT remove the stored certificate file.

#### Scenario: The second of two changes from one state is refused

- **WHEN** two profile changes are prepared from the same stored state of a shop and the first one is saved
- **THEN** saving the second is refused as a conflict
- **AND** the stored shop holds the values of the first change

#### Scenario: A profile update that lost a race answers 409

- **WHEN** a shop is changed by another request between the moment `PUT /api/shop` loaded it and the moment it saves
- **THEN** the update is answered as a conflict with the message "The shop was changed by another request. Reload it and try again." and the stored shop keeps the other request's values

#### Scenario: A certificate replacement that lost a race cleans up

- **WHEN** a shop is changed by another request between the moment `POST /api/shop/certificate` loaded it and the moment it saves
- **THEN** the replacement is answered as a conflict, the newly uploaded file is removed and the previously stored certificate file remains

### Requirement: Certificate file confidentiality

The system MUST NOT serve a certificate file to any account that is not an `admin`, including the owner of the shop the certificate belongs to. The system SHALL store each certificate file under an unpredictable generated name that contains no part of the uploaded file name, in storage that is not reachable by URL. The shop resource MUST NOT expose where the file is stored.

#### Scenario: The shop resource hides the file location

- **WHEN** a shop owner sends `GET /api/shop`
- **THEN** `certificate` has exactly the keys `number`, `expires_on` and `content_type`

#### Scenario: The stored name ignores the uploaded name

- **WHEN** a shop owner uploads a PNG certificate file named "../../evil.png"
- **THEN** the stored name contains neither "evil" nor ".." and ends with the extension that matches the file's bytes (".png")

#### Scenario: Stored names are not derived from the file

- **WHEN** two shop owners each upload the same PNG file under the same file name
- **THEN** the two stored names differ

#### Scenario: The owner cannot download their own certificate file

- **WHEN** the owner of a shop sends `GET /api/admin/shop-reviews/{shop}/certificate` for their own shop
- **THEN** the response status is `403`

#### Scenario: A buyer cannot download a certificate file

- **WHEN** a `buyer` account sends `GET /api/admin/shop-reviews/{shop}/certificate`
- **THEN** the response status is `403`
