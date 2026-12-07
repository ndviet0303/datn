## Purpose

Shop profile covers what a shop owner manages about their own shop ("Hồ sơ quán"): the profile fields buyers will later see, and the food-safety certificate ("Giấy chứng nhận an toàn thực phẩm") that the platform checks before the shop may sell. It ends where an admin's decision begins; that workflow is the `shop-verification` capability.

## ADDED Requirements

### Requirement: Shop submission by a shop owner

The system SHALL let an authenticated `shop_owner` account that has no shop yet create its shop through `POST /api/shop` as `multipart/form-data` with `name`, `address`, `latitude`, `longitude`, `opens_at`, `closes_at`, optional `phone`, `certificate_number`, `certificate_expires_on` and the file `certificate`. On success it MUST respond `201` with the shop resource, the shop MUST have verification status `pending`, and `submitted_at` MUST be the time of the request. An account MUST NOT own more than one shop, also when two submissions of one account are processed at the same time. When the request is refused (any `4xx` answer), the system MUST NOT keep a shop or a certificate file. After an internal failure (`500`) an uploaded file MAY remain in private storage until a clean-up removes it; it is never served.

The field rules are:

- `name`: required, 1 to 120 characters after trimming; the trimmed value is what is stored and returned.
- `address`: required, 1 to 255 characters after trimming; the trimmed value is what is stored and returned.
- `latitude`: required finite number from -90 to 90. `longitude`: required finite number from -180 to 180.
- `opens_at`, `closes_at`: required, exactly `HH:MM` on a 24-hour clock (two digits each, "00:00" to "23:59"); `opens_at` MUST be earlier than `closes_at`.
- `phone`: optional; a missing or empty (after trimming) value is stored and returned as null; otherwise an optional leading `+` followed by 8 to 15 digits.
- `certificate_number`: required, 1 to 100 characters after trimming.
- `certificate_expires_on`: required calendar date `YYYY-MM-DD`, today or later in the `Asia/Ho_Chi_Minh` time zone (UTC+07:00).
- `certificate`: required file of at most 5 242 880 bytes (5120 KiB) whose content type is one of `application/pdf`, `image/jpeg` and `image/png`. The content type MUST be determined from the file's bytes, never from the uploaded file name or the type the client declared.

"Characters" are counted as defined in capability `api-error-responses` ("Field-level validation errors"). Which of these rules belong to which step of the order of checks (capability `api-error-responses`, "Order of checks"):

- Step 2, transport validation: the presence and type of every field; a coarse length cap per text field (`name` 255, `address` 500, `opens_at` and `closes_at` 5, `phone` 30, `certificate_number` 255 characters); `certificate_expires_on` being a calendar date; the size and the byte-determined type of `certificate`.
- Step 5, business rules: every other rule of the list above (exact lengths after trimming, finiteness and ranges of the coordinates, the `HH:MM` format and the order of the two times, the phone format, the expiry date not lying in the past).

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

- **WHEN** a shop owner submits a PNG `certificate` file of 5 242 881 bytes
- **THEN** the response status is `422` and `errors.certificate` is a non-empty array

#### Scenario: A file of exactly the maximum size is accepted

- **WHEN** a shop owner submits a PNG `certificate` file of exactly 5 242 880 bytes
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

#### Scenario: A name of 120 accented characters is accepted

- **WHEN** a shop owner submits a `name` made of the letter "ế" repeated 120 times
- **THEN** the response status is `201` and the returned `name` is that same text

#### Scenario: Surrounding spaces are removed

- **WHEN** a shop owner submits `name` "  Bánh mì Cô Ba  "
- **THEN** the response status is `201` and `name` is "Bánh mì Cô Ba"

#### Scenario: An empty phone is stored as null

- **WHEN** a shop owner submits a valid shop with `phone` set to the empty string
- **THEN** the response status is `201` and `phone` is null

#### Scenario: A coordinate that is not a finite number is refused

- **WHEN** a shop owner submits `latitude` "NaN", and in another request `latitude` "inf"
- **THEN** each response status is `422` and `errors.latitude` is a non-empty array

#### Scenario: Equal opening and closing times are refused

- **WHEN** a shop owner submits `opens_at` "08:00" and `closes_at` "08:00"
- **THEN** the response status is `422` and `errors.closes_at` is a non-empty array

#### Scenario: A time without a leading zero is refused

- **WHEN** a shop owner submits `opens_at` "6:30"
- **THEN** the response status is `422` and `errors.opens_at` is a non-empty array

#### Scenario: A closing time of 24:00 is refused

- **WHEN** a shop owner submits `closes_at` "24:00"
- **THEN** the response status is `422` and `errors.closes_at` is a non-empty array

### Requirement: View own shop

The system SHALL return the authenticated shop owner's own shop through `GET /api/shop` as the shop resource: `id`, `name`, `address`, `latitude`, `longitude`, `opens_at`, `closes_at`, `phone`, `verification_status`, `rejection_reason`, `submitted_at`, `reviewed_at`, `certificate` with `number`, `expires_on` and `content_type`, and `pending_certificate`, which is null unless a replacement certificate of a verified shop is waiting for review and then has the same three keys as `certificate`.

#### Scenario: The owner sees their shop

- **WHEN** a shop owner with a pending shop sends `GET /api/shop`
- **THEN** the response status is `200` and the body is the shop resource with `verification_status` "pending" and `pending_certificate` null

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

The system SHALL let a shop owner replace the profile fields of their own shop through `PUT /api/shop` with a JSON body holding `name`, `address`, `latitude`, `longitude`, `opens_at`, `closes_at` and optional `phone`, under the same field rules as submission, and respond `200` with the updated shop resource. What the update does to the verification status depends on the status before it:

- A `pending` shop MUST keep its status and its `submitted_at` (it keeps its place in the review queue).
- A `rejected` shop MUST return to `pending`, with `rejection_reason` and `reviewed_at` cleared and `submitted_at` set to the time of the request, whatever values the request carries.
- A `verified` shop whose update changes `name`, `address`, `latitude` or `longitude` MUST return to `pending`, with `rejection_reason`, `reviewed_at` and the recorded reviewer cleared and `submitted_at` set to the time of the request (it joins the back of the review queue). A `verified` shop whose update changes none of these four fields (only `phone`, `opens_at`, `closes_at`, or nothing at all) MUST keep its status, `submitted_at` and `reviewed_at`. The four fields are compared after normalisation (trimmed text, numeric coordinates), so resending the stored values changes nothing.
- A `verified` shop that returns to `pending` while a replacement certificate is waiting for review (`pending_certificate`) MUST be reviewed as a whole with that replacement: the replacement becomes the shop's `certificate`, `pending_certificate` becomes null, and the previously approved certificate and its file are removed.

The endpoint MUST only ever affect the shop of the authenticated account.

#### Scenario: A pending shop is edited

- **WHEN** the owner of a pending shop sends `PUT /api/shop` with `name` "Bánh mì Cô Ba 2" and otherwise valid fields
- **THEN** the response status is `200`, `name` is "Bánh mì Cô Ba 2" and `verification_status` is "pending"

#### Scenario: Editing a pending shop keeps its place in the queue

- **WHEN** the owner of a shop that has been pending since yesterday sends a valid `PUT /api/shop` today
- **THEN** `submitted_at` in the response equals the value it had before the edit

#### Scenario: A verified shop keeps its status when only contact details change

- **WHEN** the owner of a verified shop sends a valid `PUT /api/shop` that changes only `phone`, `opens_at` and `closes_at`
- **THEN** the response status is `200`, `verification_status` is "verified" and `submitted_at` equals the value it had before

#### Scenario: Renaming a verified shop returns it to review

- **WHEN** the owner of a verified shop sends a valid `PUT /api/shop` with a different `name`
- **THEN** the response status is `200`, `verification_status` is "pending", `reviewed_at` is null and `submitted_at` differs from the value it had before
- **AND** the shop appears in the admin review queue

#### Scenario: Moving a verified shop returns it to review

- **WHEN** the owner of a verified shop sends a valid `PUT /api/shop` that changes `address`, and the owners of two other verified shops send one that changes only `latitude` and one that changes only `longitude`
- **THEN** each response has `verification_status` "pending"

#### Scenario: Resending identical values changes nothing

- **WHEN** the owner of a verified shop sends `PUT /api/shop` with the stored values, the `name` surrounded by spaces
- **THEN** the response status is `200`, `verification_status` is "verified", and `submitted_at` and `reviewed_at` equal the values they had before

#### Scenario: Renaming during a renewal puts the replacement certificate under review

- **WHEN** the owner of a verified shop with certificate "0412/2025" and a waiting replacement "0999/2026" sends a valid `PUT /api/shop` with a different `name`
- **THEN** `verification_status` is "pending", `certificate.number` is "0999/2026" and `pending_certificate` is null
- **AND** the file of certificate "0412/2025" no longer exists and the file of "0999/2026" does

#### Scenario: A rejected shop is resubmitted by editing

- **WHEN** the owner of a rejected shop with `rejection_reason` "Ảnh giấy chứng nhận bị mờ" sends `PUT /api/shop` with the values the shop already has, one day after it was submitted
- **THEN** the response status is `200`, `verification_status` is "pending", `rejection_reason` is null and `reviewed_at` is null
- **AND** `submitted_at` differs from the value it had before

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

The system SHALL let a shop owner replace the certificate of their own shop through `POST /api/shop/certificate` as `multipart/form-data` with `certificate_number`, `certificate_expires_on` and the file `certificate`, under the same field rules as submission (with the same split between transport validation and business rules), and respond `200` with the updated shop resource. In every case `rejection_reason` is cleared and `submitted_at` is set to the time of the request (a new document goes to the back of the review queue, also when the shop was already awaiting review). Beyond that:

- For a `pending` or `rejected` shop the replacement becomes the shop's `certificate`, the shop is `pending` with `reviewed_at` cleared, and the previous certificate file is removed.
- For a `verified` shop the replacement is a renewal: the shop MUST stay `verified` and keep its approved `certificate` and that certificate's file, and the replacement becomes `pending_certificate`, waiting for an admin's decision (capability `shop-verification`). A further replacement while one is waiting MUST take the place of the waiting one and remove the waiting one's file.

When the request is refused, the stored certificates and their files MUST remain as they were.

#### Scenario: A verified shop submits a renewal

- **WHEN** the owner of a verified shop with certificate "0412/2025" posts `certificate_number` "0999/2026", `certificate_expires_on` "2099-12-31" and a PNG file to `POST /api/shop/certificate`
- **THEN** the response status is `200`, `verification_status` is "verified", `certificate.number` is "0412/2025" and `pending_certificate.number` is "0999/2026"
- **AND** the file of the approved certificate still exists and the file of the replacement exists

#### Scenario: A second renewal replaces the waiting one

- **WHEN** the owner of a verified shop whose replacement "0999/2026" is waiting posts another replacement with `certificate_number` "1000/2026"
- **THEN** `pending_certificate.number` is "1000/2026" and `certificate.number` is still "0412/2025"
- **AND** exactly two certificate documents are stored for the shop and the file of "0999/2026" no longer exists

#### Scenario: A renewal clears the reason of an earlier refused renewal

- **WHEN** the owner of a verified shop whose earlier renewal was refused with a reason posts a valid replacement
- **THEN** the response status is `200`, `verification_status` is "verified" and `rejection_reason` is null

#### Scenario: A rejected shop replaces its certificate

- **WHEN** the owner of a rejected shop posts a valid replacement
- **THEN** the response status is `200`, `verification_status` is "pending", `rejection_reason` is null and `pending_certificate` is null
- **AND** the previous certificate file no longer exists and the new one does

#### Scenario: A pending shop goes to the back of the queue

- **WHEN** shop X has been pending since two days ago, shop Y since yesterday, and X's owner posts a valid replacement today
- **THEN** X's `submitted_at` is the time of the replacement
- **AND** the review queue lists Y before X

#### Scenario: An invalid replacement keeps the old certificate

- **WHEN** the owner posts a replacement with `certificate_expires_on` "2000-01-01"
- **THEN** the response status is `422` and `errors.certificate_expires_on` is a non-empty array
- **AND** a following `GET /api/shop` returns the previous `certificate.number`, the previous verification status and `pending_certificate` null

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

The system SHALL refuse a change to a shop that was prepared from a state of the shop that is no longer the stored one. When two changes to the same shop are prepared from the same stored state, the system MUST apply exactly one of them, MUST answer the other with `409` and the message "The shop was changed by another request. Reload it and try again.", and MUST leave the stored shop exactly as the applied change wrote it. A change refused for this reason MUST NOT leave an uploaded file behind and MUST NOT remove any stored certificate file.

#### Scenario: The second of two changes from one state is refused

- **WHEN** two profile changes are prepared from the same stored state of a shop and the first one is saved
- **THEN** saving the second is refused as stale, the failure that the API answers with `409`
- **AND** the stored shop holds the values of the first change

#### Scenario: A profile update that lost a race answers 409

- **WHEN** a shop is changed by another request between the moment the use case behind `PUT /api/shop` loaded it and the moment it saves
- **THEN** the update fails as stale, which the API answers with `409` and the message "The shop was changed by another request. Reload it and try again.", and the stored shop keeps the other request's values

#### Scenario: A certificate replacement that lost a race cleans up

- **WHEN** a shop is changed by another request between the moment the use case behind `POST /api/shop/certificate` loaded it and the moment it saves
- **THEN** the replacement fails as stale (`409`), the newly uploaded file is removed and the previously stored certificate file remains

### Requirement: Certificate file confidentiality

The system MUST NOT serve a certificate file to any account that is not an `admin`, including the owner of the shop the certificate belongs to. The system SHALL store each certificate file under an unpredictable generated name that contains no part of the uploaded file name, in private storage: the only endpoint that returns a certificate file's bytes is `GET /api/admin/shop-reviews/{shop}/certificate`. The shop resource MUST NOT expose where a file is stored.

#### Scenario: The shop resource hides the file location

- **WHEN** a shop owner sends `GET /api/shop`
- **THEN** `certificate` has exactly the keys `number`, `expires_on` and `content_type`, and no key of the body holds a storage path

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
