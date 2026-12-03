# Ikka Fashion Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unspecified paths are denied by a top-level catch-all rule.
2. **Admin Role Integrity**: Users cannot self-assign `role: "admin"` when creating or updating `/users/{userId}`. Admin privileges are verified only via `/admins/{uid}` or verified runtime admin email (`bharatisubrato@gmail.com` with `email_verified == true`).
3. **PII Isolation**: Customer email, phone, and shipping address in `/users/{userId}` and `/orders/{orderId}` are strictly readable only by the owning user (`userId == request.auth.uid`) or an admin. Public order tracking (`/order_tracking/{orderNumber}`) excludes all PII and blocks `list` queries for non-admins.
4. **Order Integrity**: Orders can only be created for `request.auth.uid`, with `status == "Placed"` and server-validated `createdAt == request.time`. Non-admins cannot advance order status or tamper with totals after creation.
5. **Review Ownership**: Reviews must reference an existing product via `exists()` and carry `userId == request.auth.uid`.
6. **Temporal Integrity & Strict Keys**: Every write validates required/allowed keys (`hasAll` + `hasOnly`), string `.size()` bounds, array `.size()` limits, and `request.time` timestamps.

## 2. The "Dirty Dozen" Attack Payloads
1. `{ "uid": "user1", "name": "Attacker", "email": "a@b.com", "role": "admin" }` -> `PERMISSION_DENIED` (self-assigned admin role blocked).
2. `{ "uid": "otherUser", "name": "Spoof", "email": "a@b.com", "role": "customer" }` -> `PERMISSION_DENIED` (identity spoofing blocked).
3. `{ "uid": "user1", "name": "Shadow", "email": "a@b.com", "role": "customer", "isVip": true }` -> `PERMISSION_DENIED` (shadow/ghost field blocked by `hasOnly`).
4. `UPDATE /users/user1 { "role": "admin" }` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(...)` blocks role mutation).
5. `CREATE /orders/ord1` with `{ "userId": "other", "status": "Delivered" }` -> `PERMISSION_DENIED` (owner mismatch + state shortcutting blocked).
6. `UPDATE /orders/ord1` as customer `{ "status": "Delivered", "total": 1 }` -> `PERMISSION_DENIED` (customer cannot mutate order status or total).
7. `LIST /orders` without `where('userId', '==', uid)` -> `PERMISSION_DENIED` (rule checks `resource.data.userId == request.auth.uid`).
8. `GET /users/victimUid` as signed-in non-admin -> `PERMISSION_DENIED` (PII isolation).
9. `CREATE /products/x` as non-admin -> `PERMISSION_DENIED` (admin-only catalog mutation).
10. `CREATE /products/${"a".repeat(200)}` -> `PERMISSION_DENIED` (`isValidId` blocks oversized ID).
11. `CREATE /reviews/rev1` with `{ "productId": "nonexistent", ... }` -> `PERMISSION_DENIED` (`exists()` parent check).
12. Admin check with unverified email token (`email_verified: false`) -> `PERMISSION_DENIED` (email spoofing test).
