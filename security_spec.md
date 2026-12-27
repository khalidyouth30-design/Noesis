# Security Specification — Noesis v2.0 Firestore Rules

## 1. Data Invariants

1. **Identity Isolation**: Every user profile (`/users/{userId}`), preference document (`/users/{userId}/settings/preferences`), memory (`/users/{userId}/memories/{memoryId}`), chat (`/chats/{chatId}`), and message (`/chats/{chatId}/messages/{messageId}`) is strictly owned by a single verified Firebase Auth UID (`request.auth.uid` with `request.auth.token.email_verified == true`).
2. **PII Isolation**: User email addresses exist exclusively under `/users/{userId}`. Collection `list` on `/users` is denied.
3. **Master Gate Relational Sync**: A message under `/chats/{chatId}/messages/{messageId}` can only be read, listed, created, updated, or deleted if the parent `/chats/{chatId}` document exists and its `ownerId == request.auth.uid`.
4. **Immutable Ownership & Timestamps**: `ownerId`, `uid`, `id`, `chatId`, and `createdAt` can never be mutated after creation. All `createdAt` / `updatedAt` fields must equal `request.time`.
5. **No Shadow Fields or Unbounded Payloads**: Every `create` verifies exact required + allowed keys via `hasAll` and `hasOnly`. Every `update` specifies exact action keys via `affectedKeys().hasOnly(...)` AND re-validates via `isValid[Entity]`. Every string and array is strictly size-bounded (memories max 500 chars, valid category allowlist).

## 2. The "Dirty Dozen" Attack Payloads (Must All Return PERMISSION_DENIED)

1. **Unauthenticated read of chats or memories**: `GET /chats/chat_1` or `GET /users/alice/memories/mem_1` with `auth: null`.
2. **Cross-user profile PII read**: `GET /users/alice` authenticated as `bob`.
3. **Collection scrape on users**: `LIST /users` authenticated as `alice`.
4. **Identity spoofing on chat create**: `CREATE /chats/chat_spoof` as `bob` with `{ ownerId: "alice", ... }`.
5. **Cross-user memory injection**: `CREATE /users/alice/memories/mem_1` as `bob` with `{ ownerId: "bob", ... }`.
6. **Unverified email write**: `CREATE /users/alice/memories/mem_unv` as `alice` with `email_verified: false`.
7. **Shadow/ghost field injection on create**: `CREATE /chats/chat_ghost` as `alice` with extra field `isAdmin: true`.
8. **Shadow field on memory update**: `UPDATE /users/alice/memories/mem_1` as `alice` adding `role: "superadmin"`.
9. **ID poisoning**: `CREATE /users/alice/memories/bad id!` or 150-char ID.
10. **Client-forged timestamp**: `CREATE /users/alice/memories/mem_ts` with `createdAt: "2020-01-01T00:00:00Z"` instead of server `request.time`.
11. **Value poisoning on memory/chat update**: `UPDATE /users/alice/memories/mem_1` as `alice` setting `content` to a 900-char string or invalid `category`.
12. **Unbounded array injection on message create**: `CREATE /chats/alice_chat/messages/msg_arr` with 50 items in `sources` or `attachmentNames`.
