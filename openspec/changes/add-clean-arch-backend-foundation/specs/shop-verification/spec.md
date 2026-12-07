## Purpose

Shop verification covers the platform's side of trust: the verification status every shop carries ("Chờ duyệt", "Đã xác minh", "Bị từ chối"), the rule that only a verified shop may sell, and the admin workflow "Duyệt quán" that moves a submitted shop to verified or rejected after checking its food-safety certificate.

## ADDED Requirements

### Requirement: Verification status lifecycle

Every shop SHALL have exactly one verification status: `pending` (UI label "Chờ duyệt"), `verified` (UI label "Đã xác minh") or `rejected` (UI label "Bị từ chối"). A newly submitted shop MUST be `pending`. A shop MUST NOT become `verified` or `rejected` through anything other than an admin decision, and an admin decision MUST NOT be applied to a shop that is not `pending`. How an owner returns a shop to `pending` is defined in `shop-profile` ("Update shop profile", "Replace the food-safety certificate").

#### Scenario: A new shop is pending

- **WHEN** a shop owner submits a shop
- **THEN** its `verification_status` is "pending"

#### Scenario: Approval verifies the shop

- **WHEN** an admin approves a pending shop
- **THEN** its `verification_status` is "verified"

#### Scenario: Rejection rejects the shop

- **WHEN** an admin rejects a pending shop with a reason
- **THEN** its `verification_status` is "rejected"

#### Scenario: A resubmitted shop is reviewable again

- **WHEN** the owner of a rejected shop replaces the certificate
- **THEN** its `verification_status` is "pending" and it appears in the review queue again

#### Scenario: An owner cannot verify their own shop

- **WHEN** a shop owner sends `POST /api/admin/shop-reviews/{shop}/approval` with the current `version` for their own pending shop
- **THEN** the response status is `403` and the shop stays `pending`

### Requirement: Only a verified shop may sell

The system SHALL treat a shop as allowed to sell only when its verification status is `verified` (docs/de-cuong.md §9.1). The `verified` status is necessary, not sufficient: a later capability MAY add conditions of its own. A shop that returned to `pending` MUST NOT count as verified until an admin approves it again. Every later capability that lets a shop sell MUST apply this rule before any selling condition of its own, at step 4 of the order of checks (capability `api-error-responses`).

Recorded decision for this change: the passing of a certificate's expiry date MUST NOT change a shop's verification status by itself; a `verified` shop whose certificate has expired stays `verified`. The marketplace change MUST additionally check the certificate's expiry date when a listing is posted.

#### Scenario: Only the verified status allows selling

- **WHEN** the selling rule is evaluated for a `pending`, a `verified` and a `rejected` shop
- **THEN** it answers yes only for the `verified` shop

#### Scenario: A shop returned to pending is not verified until approved again

- **WHEN** the owner of a verified shop replaces the certificate
- **THEN** `GET /api/shop` returns `verification_status` "pending"
- **AND** it returns "verified" again only after an admin has approved the shop with its new `version`

#### Scenario: An expired certificate does not change the status

- **WHEN** the certificate of a verified shop expired yesterday and its owner sends `GET /api/shop`
- **THEN** `verification_status` is still "verified"

### Requirement: Admin review queue

The system SHALL return the shops awaiting review to an `admin` account through `GET /api/admin/shop-reviews` as `{ "data": [...] }`. The list MUST contain only `pending` shops, ordered by `submitted_at` ascending (oldest first, ties broken by ascending shop id), limited to the 100 oldest. Each entry MUST contain `shop` (the shop resource), `owner` with `name` and `email`, the integer `version` of the shop, and the boolean `certificate_expired`, which is true exactly when the certificate's expiry date is before today in `Asia/Ho_Chi_Minh`.

#### Scenario: Pending shops are listed oldest first

- **WHEN** shop X was submitted yesterday and shop Y today, both pending, and an admin sends `GET /api/admin/shop-reviews`
- **THEN** the response status is `200`, `data` has 2 entries, `data.0.shop.id` is X's id and `data.1.shop.id` is Y's id

#### Scenario: Each entry carries what the approval card shows

- **WHEN** an admin lists a queue containing the pending shop "Bánh mì Cô Ba" owned by "Ba" (`ba@example.com`)
- **THEN** its entry contains `shop.name`, `shop.address`, `shop.opens_at`, `shop.closes_at`, `shop.submitted_at`, `shop.verification_status` "pending", `shop.certificate.number`, `shop.certificate.expires_on`, `owner.name` "Ba", `owner.email` "ba@example.com", an integer `version` and `certificate_expired` false

#### Scenario: Decided shops are not listed

- **WHEN** one shop is pending, one is verified and one is rejected
- **THEN** `data` has exactly 1 entry and it is the pending shop

#### Scenario: The queue is empty

- **WHEN** no shop is pending and an admin sends `GET /api/admin/shop-reviews`
- **THEN** the response status is `200` and the body is `{ "data": [] }`

#### Scenario: An expired certificate is flagged

- **WHEN** a pending shop's certificate expired yesterday
- **THEN** its entry has `certificate_expired` true

#### Scenario: A certificate expiring today is not flagged

- **WHEN** a pending shop's certificate expires today in `Asia/Ho_Chi_Minh`
- **THEN** its entry has `certificate_expired` false

#### Scenario: More than 100 shops are pending

- **WHEN** 101 shops are pending and an admin sends `GET /api/admin/shop-reviews`
- **THEN** `data` has exactly 100 entries, the first is the oldest shop and the newest shop is not listed

#### Scenario: A shop owner cannot see the queue

- **WHEN** a `shop_owner` account sends `GET /api/admin/shop-reviews`
- **THEN** the response status is `403`

#### Scenario: A buyer cannot see the queue

- **WHEN** a `buyer` account sends `GET /api/admin/shop-reviews`
- **THEN** the response status is `403`

#### Scenario: An unauthenticated client cannot see the queue

- **WHEN** a client without a token sends `GET /api/admin/shop-reviews`
- **THEN** the response status is `401`

### Requirement: Certificate download for admins

The system SHALL let an `admin` account read the certificate file of any shop through `GET /api/admin/shop-reviews/{shop}/certificate`, responding `200` with the stored bytes. The response MUST carry the `Content-Type` recorded when the file was uploaded, `Content-Disposition: attachment; filename="certificate-<shop id>.<ext>"` (where `<ext>` is `pdf`, `jpg` or `png` according to the content type), `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`. Accounts that are not admins are refused as defined in `shop-profile` ("Certificate file confidentiality").

#### Scenario: An admin opens a certificate

- **WHEN** an admin sends `GET /api/admin/shop-reviews/{shop}/certificate` for a shop whose certificate is a PNG
- **THEN** the response status is `200`, the body is the stored bytes and the `Content-Type` header is "image/png"

#### Scenario: The download is a private attachment

- **WHEN** an admin downloads the PNG certificate of the shop with id N
- **THEN** the `Content-Disposition` header is `attachment; filename="certificate-N.png"`, `X-Content-Type-Options` is "nosniff" and `Cache-Control` is "private, no-store"

#### Scenario: The shop does not exist

- **WHEN** an admin requests the certificate of an id that belongs to no shop
- **THEN** the response status is `404`

#### Scenario: The shop id is not a number

- **WHEN** an admin sends `GET /api/admin/shop-reviews/abc/certificate`
- **THEN** the response status is `404`

#### Scenario: Another shop owner cannot download

- **WHEN** a `shop_owner` account that does not own the shop sends `GET /api/admin/shop-reviews/{shop}/certificate`
- **THEN** the response status is `403`

#### Scenario: An unauthenticated client is refused

- **WHEN** a client without a token requests a certificate
- **THEN** the response status is `401`

### Requirement: Decisions are bound to the reviewed version

Every shop SHALL carry an integer `version` that changes whenever the shop is changed. Approval and rejection MUST carry the `version` the admin reviewed (required, a non-negative integer). When that `version` differs from the shop's current version, the system MUST respond `409` with the message "The shop was changed by another request. Reload it and try again." and MUST NOT change the shop. Of two decisions that carry the same `version` of one shop, at most one MUST succeed.

#### Scenario: The owner changed the shop after the admin loaded the queue

- **WHEN** an admin loads the review queue, the shop's owner then replaces the certificate, and the admin sends the approval with the `version` from the queue entry loaded before
- **THEN** the response status is `409` with the message "The shop was changed by another request. Reload it and try again."
- **AND** the shop stays "pending" with the owner's new certificate

#### Scenario: The second decision on one version is refused

- **WHEN** one admin approves a pending shop with `version` V and another admin then sends a rejection with the same `version` V
- **THEN** the second response status is `409` and the shop stays "verified" without a rejection reason

#### Scenario: A decision with the current version succeeds after reloading

- **WHEN** an admin whose decision was refused with `409` reloads the queue and sends the approval with the entry's new `version`
- **THEN** the response status is `200`

#### Scenario: The version is missing on approval

- **WHEN** an admin posts to the approval endpoint without `version`
- **THEN** the response status is `422`, `errors.version` is a non-empty array and the shop stays "pending"

#### Scenario: The version is missing on rejection

- **WHEN** an admin posts a `reason` but no `version` to the rejection endpoint
- **THEN** the response status is `422`, `errors.version` is a non-empty array and the shop stays "pending"

#### Scenario: A rejection with an outdated version is refused

- **WHEN** an admin posts a rejection whose `version` is not the shop's current version
- **THEN** the response status is `409` and the shop stays "pending"

### Requirement: Approve a pending shop

The system SHALL let an `admin` account approve a pending shop through `POST /api/admin/shop-reviews/{shop}/approval` with a JSON body holding `version`, responding `200` with the shop resource. Approval MUST set the status to `verified`, set `reviewed_at` to the time of the request and record the approving admin. The system MUST refuse with `409` when the shop is not `pending`, and MUST refuse with `409` when the shop's certificate expiry date is before today in `Asia/Ho_Chi_Minh`; a certificate that expires today MUST still be approvable.

#### Scenario: A pending shop is approved

- **WHEN** an admin sends `POST /api/admin/shop-reviews/{shop}/approval` with the current `version` for a pending shop with a certificate valid until "2099-12-31"
- **THEN** the response status is `200`, `verification_status` is "verified" and `reviewed_at` is a string
- **AND** the approving admin is recorded as the reviewer of the shop

#### Scenario: The owner sees the approval

- **WHEN** a shop was approved and its owner sends `GET /api/shop`
- **THEN** `verification_status` is "verified"

#### Scenario: A shop that is already verified cannot be approved again

- **WHEN** an admin approves a shop whose status is "verified", sending its current `version`
- **THEN** the response status is `409` and the shop is unchanged

#### Scenario: A rejected shop cannot be approved directly

- **WHEN** an admin approves a shop whose status is "rejected", sending its current `version`
- **THEN** the response status is `409` and the status stays "rejected"

#### Scenario: A shop with an expired certificate cannot be approved

- **WHEN** an admin approves a pending shop whose certificate expired yesterday, sending its current `version`
- **THEN** the response status is `409` and the status stays "pending"

#### Scenario: A certificate expiring today can be approved

- **WHEN** an admin approves a pending shop whose certificate expires today in `Asia/Ho_Chi_Minh`, sending its current `version`
- **THEN** the response status is `200` and `verification_status` is "verified"

#### Scenario: The shop does not exist

- **WHEN** an admin approves an id that belongs to no shop
- **THEN** the response status is `404`

#### Scenario: The shop id is not a number

- **WHEN** an admin sends `POST /api/admin/shop-reviews/abc/approval`
- **THEN** the response status is `404`

#### Scenario: A buyer cannot approve

- **WHEN** a `buyer` account sends `POST /api/admin/shop-reviews/{shop}/approval` with the current `version`
- **THEN** the response status is `403` and the shop stays "pending"

#### Scenario: An unauthenticated client cannot approve

- **WHEN** a client without a token sends `POST /api/admin/shop-reviews/{shop}/approval`
- **THEN** the response status is `401`

### Requirement: Reject a pending shop with a reason

The system SHALL let an `admin` account reject a pending shop through `POST /api/admin/shop-reviews/{shop}/rejection` with a JSON body holding `reason` and `version`, responding `200` with the shop resource. The reason is required, 1 to 500 characters after trimming. Rejection MUST set the status to `rejected`, store the trimmed reason in `rejection_reason`, set `reviewed_at` and record the rejecting admin. The owner MUST be able to read the reason through `GET /api/shop`. The system MUST refuse with `409` when the shop is not `pending`. A pending shop whose certificate has expired MUST still be rejectable.

#### Scenario: A pending shop is rejected

- **WHEN** an admin posts `reason` "Ảnh giấy chứng nhận bị mờ" and the current `version` to `POST /api/admin/shop-reviews/{shop}/rejection` for a pending shop
- **THEN** the response status is `200`, `verification_status` is "rejected", `rejection_reason` is "Ảnh giấy chứng nhận bị mờ" and `reviewed_at` is a string

#### Scenario: The owner reads the reason

- **WHEN** a shop was rejected with `reason` "Ảnh giấy chứng nhận bị mờ" and its owner sends `GET /api/shop`
- **THEN** `verification_status` is "rejected" and `rejection_reason` is "Ảnh giấy chứng nhận bị mờ"

#### Scenario: The reason is missing

- **WHEN** an admin posts the current `version` without `reason` to the rejection endpoint
- **THEN** the response status is `422`, `errors.reason` is a non-empty array and the shop stays "pending"

#### Scenario: The reason is blank

- **WHEN** an admin posts `reason` consisting only of spaces
- **THEN** the response status is `422`, `errors.reason` is a non-empty array and the shop stays "pending"

#### Scenario: The reason is too long

- **WHEN** an admin posts a `reason` of 501 characters with the current `version`
- **THEN** the response status is `422` and `errors.reason` is a non-empty array

#### Scenario: A reason of exactly 500 characters is accepted

- **WHEN** an admin posts a `reason` of 500 characters with the current `version` for a pending shop
- **THEN** the response status is `200`

#### Scenario: A shop that is not pending cannot be rejected

- **WHEN** an admin rejects a shop whose status is "verified", sending its current `version`
- **THEN** the response status is `409` and the status stays "verified"

#### Scenario: A pending shop with an expired certificate can be rejected

- **WHEN** an admin rejects a pending shop whose certificate expired yesterday, sending a reason and its current `version`
- **THEN** the response status is `200` and `verification_status` is "rejected"

#### Scenario: The shop does not exist

- **WHEN** an admin rejects an id that belongs to no shop
- **THEN** the response status is `404`

#### Scenario: The shop id is not a number

- **WHEN** an admin sends `POST /api/admin/shop-reviews/abc/rejection` with a reason and a `version`
- **THEN** the response status is `404`

#### Scenario: A shop owner cannot reject

- **WHEN** a `shop_owner` account posts a valid rejection
- **THEN** the response status is `403`

#### Scenario: An unauthenticated client cannot reject

- **WHEN** a client without a token posts to the rejection endpoint
- **THEN** the response status is `401`
