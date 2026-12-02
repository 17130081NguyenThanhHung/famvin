# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **Default-Deny Safety Net**: Any unspecified collection or document path is strictly denied (`allow read, write: if false`).
2. **CMS Integrity**: Documents in `/cms_bundles/{bundleId}` are publicly readable (`get`, `list`) so offline-first liturgy readers can sync without signing in, but creating, updating, or deleting requires a verified Admin (`isAdmin()`).
3. **Admin Bootstrapping & Spoof Protection**: Bootstrapped super-admin access checks BOTH `request.auth.token.email == 'nguyenthanhhungb6@gmail.com'` AND `request.auth.token.email_verified == true`.
4. **Bookmark Ownership & PII Isolation**: `/user_bookmarks/{userId}/items/{itemId}` can only be read, listed, created, updated, or deleted by `request.auth.uid == userId` (verified user) or `isAdmin()`. `ownerId` and `createdAt` are immutable after creation.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`.
6. **Strict Keys & Boundary Limits**: Every document create/update validates allowed keys (`hasAll` + `hasOnly` / `affectedKeys().hasOnly`), string sizes, ID regex (`^[a-zA-Z0-9_\-]+$`), and numeric bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Unauthenticated CMS Write**: Anonymous write to `/cms_bundles/saints`.
2. **Non-Admin CMS Write**: Verified non-admin user trying to overwrite `/cms_bundles/overrides`.
3. **Unverified Admin Email Spoof**: Token claiming admin email with `email_verified: false`.
4. **Shadow Ghost Field on CMS Bundle**: Admin sending extra `isRoot: true` field on `/cms_bundles/saints`.
5. **Poisoned Document ID**: Path ID exceeding 128 chars or containing invalid symbols (`../evil`).
6. **Client-Forged Timestamp**: Setting `updatedAt` to a past/future timestamp instead of `request.time`.
7. **Cross-User Bookmark Read**: User A attempting `get` or `list` on `/user_bookmarks/userB/items/book1`.
8. **Bookmark Identity Spoofing**: User A creating `/user_bookmarks/userA/items/x` with `ownerId: "userB"`.
9. **Immutable Field Tampering**: Updating `createdAt` or `ownerId` on an existing bookmark.
10. **Oversized Note Exhaustion**: Bookmark `note` exceeding 500 characters.
11. **Self-Assigned Admin Escalation**: Regular user creating `/admins/{theirUid}` with `role: "SUPER_ADMIN"`.
12. **Out-of-Range Scroll Value**: Bookmark `scrollPercentage: 999` (outside 0..100).
