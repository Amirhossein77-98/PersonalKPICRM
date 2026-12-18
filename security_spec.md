# Madar (مدار) Security Specification

## 1. Data Invariants
1. Every document lives strictly under `/users/{uid}` and carries an immutable `ownerId` matching `request.auth.uid`.
2. Unauthenticated users and other authenticated users cannot read, list, create, update, or delete another user's workspace documents.
3. No email, phone, or PII fields are stored in `/users/{uid}` or any subcollection.
4. All writes require verified identity (`request.auth.token.email_verified == true`), strict key allowlists (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly()` on update), server timestamps (`request.time`), and bounded strings/arrays.
5. `isValidId()` restricts document IDs on single-document operations (`get`, `create`, `update`, `delete`) to `^[a-zA-Z0-9_-]+$` with max length 128.
6. Collection `list` queries enforce `resource.data.ownerId == request.auth.uid` on the server side.

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Cross-tenant read**: User B attempts `GET /users/userA/goals/goal_1` -> `PERMISSION_DENIED`.
2. **Cross-tenant list**: User B attempts `LIST /users/userA/kpis` -> `PERMISSION_DENIED`.
3. **Owner spoofing**: User A creates `/users/userA/goals/g1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
4. **Shadow field injection**: User A creates `/users/userA/kpis/k1` with extra key `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Unverified email write**: Token with `email_verified: false` writes `/users/userA/targets/t1` -> `PERMISSION_DENIED`.
6. **Timestamp spoofing**: Client submits hardcoded `createdAt: "2020-01-01"` instead of `request.time` -> `PERMISSION_DENIED`.
7. **Immutable field mutation**: Update changes `ownerId` or `createdAt` on an existing goal -> `PERMISSION_DENIED`.
8. **ID poisoning**: Create `/users/userA/goals/bad$id!!withSpaces` -> `PERMISSION_DENIED`.
9. **Oversized title/note**: Goal title of 500 characters (> 120) -> `PERMISSION_DENIED`.
10. **Array flooding**: KPI `categoryIds` with 15 items (> 10) or `recentSnapshots` with 50 entries (> 30) -> `PERMISSION_DENIED`.
11. **Invalid enum**: KPI with `direction: "sideways"` or `status: "hacked"` -> `PERMISSION_DENIED`.
12. **Self-referential link or bad date format**: Goal with `startDate: "18/12/2026"` instead of `YYYY-MM-DD` -> `PERMISSION_DENIED`.
