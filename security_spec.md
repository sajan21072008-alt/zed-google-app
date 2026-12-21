# Zed Store Firestore Security Specification

## Data Invariants
1. **Default Deny**: Every unmatched path in Firestore denies all reads and writes.
2. **Products (`/products/{productId}`)**:
   - Anyone (signed in or signed out) may read/list catalog products.
   - Only verified store admins (`isAdmin()`) may create, update, or delete products.
   - Strict key allowlist (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).
   - `price` and `original_price` (when non-null) must be numbers within `[0, 99999999]`.
   - `images` must be a list of 1–8 items with `images[0]` a string (<= 2000 chars).
   - `category` is restricted to `fashion | electronics | home | beauty`; `platform` to `amazon | flipkart | meesho`.
   - `affiliate_url` must start with `http://` or `https://` and stay <= 2000 chars.
   - `created_at` must equal `request.time` on create and remain immutable on update; `updated_at` must equal `request.time` on create and update.
3. **Contact Messages (`/contact_messages/{messageId}`)**:
   - Visitors may create a new contact message with valid bounded fields (`name`, `email`, `message`, `created_at == request.time`).
   - PII Isolation: Nobody except a verified store admin (`isAdmin()`) may `get`, `list`, or `delete` contact messages. Updates are unconditionally forbidden.
4. **Admins (`/admins/{userId}`)**:
   - Bootstrapped owner email `sajan21072008@gmail.com` is recognized ONLY when `request.auth.token.email_verified == true`.
   - Non-admin users cannot read, list, create, update, or delete admin role documents (prevents self-assigned role escalation).

## Dirty Dozen Adversarial Payloads
1. **Unauthenticated product create** — Rejected by `isAdmin()`.
2. **Non-admin authenticated user product update** — Rejected by `isAdmin()`.
3. **Unverified email spoof (`sajan21072008@gmail.com`, `email_verified: false`)** — Rejected by `email_verified == true`.
4. **Shadow field on product create (`isVerified: true`)** — Rejected by `keys().hasOnly(...)`.
5. **Shadow field on contact message create (`isAdmin: true`)** — Rejected by `keys().hasOnly(...)`.
6. **Non-admin reading or listing `/contact_messages`** — Rejected by `isAdmin()`.
7. **Self-promotion write to `/admins/{myUid}`** — Rejected by `isAdmin()`.
8. **Product `affiliate_url` with `javascript:` URI** — Rejected by `matches('^https?://\\S+$')`.
9. **Oversized product ID (>128 chars or invalid chars)** — Rejected by `isValidId(productId)`.
10. **Oversized `name` (>200 chars) or `images` (>8 items)** — Rejected by `isValidProduct(...)`.
11. **Mutating immutable `created_at` on product update** — Rejected by `incoming().created_at == existing().created_at`.
12. **Client-spoofed `created_at` timestamp** — Rejected by `incoming().created_at == request.time`.
