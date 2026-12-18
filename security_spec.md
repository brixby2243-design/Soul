# Security Specification — Ashlit Bridge

## 1. Data Invariants
1. A `PlayerSave` document at `/players/{userId}` can ONLY be read, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. `userId` in the document body must strictly equal both the path wildcard `{userId}` and `request.auth.uid`, and is immutable on update.
3. `createdAt` is immutable and must equal `request.time` on creation; `updatedAt` must equal `request.time` on both create and update.
4. No arbitrary/shadow fields are permitted (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).
5. All numeric progression fields are bounded (`souls`, `level`, stats, `estusCount`, coordinates, `deaths`).
6. `litBonfires` array is bounded to at most 10 entries and validated to contain allowed bonfire IDs only.
7. Blanket `list` queries on `/players` are forbidden (`allow list: if false;`) to isolate player data.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read/write** of `/players/uid123` → DENIED.
2. **Cross-user read** (`uidB` reading `/players/uidA`) → DENIED.
3. **Owner spoofing** (`uidA` creating `/players/uidA` with `userId: "uidB"`) → DENIED.
4. **Shadow field injection** (adding `isAdmin: true` or `godMode: true` on create/update) → DENIED.
5. **Unverified email write** (`email_verified: false`) → DENIED.
6. **Malformed document ID** (`/players/../../admin` or >128 chars) → DENIED.
7. **Forged client timestamp** (`updatedAt` set to past/future client Date instead of `serverTimestamp()`) → DENIED.
8. **Mutating immutable fields** (`userId` or `createdAt` altered on update) → DENIED.
9. **Value poisoning** (`souls: "99999999"` string or negative `-500`) → DENIED.
10. **Array bloat / Denial of Wallet** (`litBonfires` with 100 strings or unknown IDs) → DENIED.
11. **Oversized `displayName`** (1000-character string) → DENIED.
12. **Blanket collection listing** (`getDocs(collection(db, 'players'))`) → DENIED.
