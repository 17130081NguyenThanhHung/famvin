# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **Default-Deny Safety Net**: Any unspecified collection or document path is strictly denied (`allow read, write: if false`).
2. **CMS Integrity (Legacy + Chunked Collections)**: Documents in `/cms_bundles/{bundleId}`, `/liturgy_config/{configId}`, `/prayers_categories/{docId}`, `/saints_records/{saintId}`, and `/prayers_items/{prayerId}` are publicly readable (`get`, and `list` scoped to `visibility == 'PUBLIC'` for `saints_records`/`prayers_items`) so offline-first liturgy readers can sync without signing in. Creating, updating, or deleting requires a verified Admin (`isAdmin()`), validated via bootstrapped Super Admin email, active `/admins/{uid}`, or active `/admin_invites/{email}`.
3. **Admin Bootstrapping & Spoof Protection**: All email-based checks (bootstrapped owner and `/admin_invites/{emailKey}`) strictly mandate BOTH `request.auth.token.email_verified == true` AND lowercase normalized email equality.
4. **Email Invite Auto-Linking Integrity**: A verified collaborator whose lowercase email matches an active `/admin_invites/{emailKey}` may ONLY self-link `linkedUid == request.auth.uid` (and timestamps `linkedAt`, `updatedAt`) and materialize `/admins/{request.auth.uid}` with the EXACT `role` declared on their server-stored invite—never escalating their own role or modifying `active`/`email`/`createdAt`.
5. **PII Isolation**: `/admin_invites/{emailKey}` and `/admins/{adminUid}` are strictly private—only the matching verified owner (`get`) or a `SUPER_ADMIN` (`get`/`list`) may read them.
6. **Bookmark Ownership & PII Isolation**: `/user_bookmarks/{userId}/items/{itemId}` can only be read, listed, created, updated, or deleted by `request.auth.uid == userId` (verified user) or `isAdmin()`. `ownerId` and `createdAt` are immutable after creation.
7. **Temporal Integrity**: All `createdAt`, `updatedAt`, and `linkedAt` timestamps must match `request.time`.
8. **Strict Keys & Boundary Limits**: Every document create/update validates allowed keys (`hasAll` + `hasOnly` / `affectedKeys().hasOnly`), string sizes, ID/email regexes, and numeric bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Unauthenticated CMS Write**: Anonymous write to `/liturgy_config/main`, `/saints_records/st-vincent`, `/prayers_categories/main`, `/prayers_items/p1`, or `/cms_bundles/saints`.
2. **Non-Admin CMS Write**: Verified non-admin user trying to overwrite `/liturgy_config/main` or `/saints_records/st-vincent`.
3. **Unverified Admin Email Spoof**: Token claiming an invited or owner admin email with `email_verified: false`.
4. **Shadow Ghost Field on CMS Bundle / Chunked Record / Admin Invite**: Sending extra `isRoot: true` field on `/liturgy_config/main`, `/saints_records/st-vincent`, `/prayers_items/p1`, `/cms_bundles/saints`, or `/admin_invites/editor@gmail.com`.
5. **Poisoned Document ID**: Path ID exceeding 128 chars or containing invalid symbols (`../evil` or malformed email key).
6. **Client-Forged Timestamp**: Setting `updatedAt` or `linkedAt` to a past/future timestamp instead of `request.time`.
7. **Cross-User Bookmark Read**: User A attempting `get` or `list` on `/user_bookmarks/userB/items/book1`.
8. **Cross-User Admin Invite PII Scrape**: Non-super-admin attempting `get` on another user's `/admin_invites/other@gmail.com` or `list` on `/admin_invites`.
9. **Self-Link Role Escalation**: Invited `LITURGY_EDITOR` attempting to self-link `/admins/{uid}` with `role: "SUPER_ADMIN"` or mutate `role` on `/admin_invites/{email}`.
10. **Self-Link UID Spoofing**: Invited user trying to set `linkedUid: "victimUid"` instead of `request.auth.uid`.
11. **Suspended Invite Self-Activation**: User whose `/admin_invites/{email}` has `active: false` trying to flip `active: true` or create `/admins/{uid}`.
12. **Out-of-Range Scroll / Oversized Field Exhaustion**: Bookmark `scrollPercentage: 999`, `orderIndex < 0`, or `displayName` exceeding 100 characters.
