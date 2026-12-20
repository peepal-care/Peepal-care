# Peepal Service Desk — Security Specification

## 1. Data Invariants
1. **Verified Team Identity**: All database reads and writes require `request.auth != null` and `request.auth.token.email_verified == true`.
2. **Role Hierarchy (RBAC)**:
   - `admin` (Owner/Admin): Bootstrapped verified email `info@peepalelevators.com` or `users/{uid}.role == 'admin'`. Full access including editing `/settings/shaftCalculator` and changing other users' roles.
   - `member` (Team member): Can read all desk collections and create/update tickets, ticket comments/history, projects, project updates, and counters. Cannot edit `/settings/shaftCalculator` or user roles.
   - `viewer` (Viewer): Strictly read-only access to tickets, projects, subcollections, and calculator settings. Blocked from all writes at the database rule layer.
3. **No Self-Assigned Privilege**: On `/users/{uid}` creation, only the bootstrapped verified admin email may create a document with `role == 'admin'`. All other accounts may only self-register with `role == 'viewer'`. Users cannot change their own `role`.
4. **Authorship & Temporal Integrity**: `createdByUid` / `authorUid` must equal `request.auth.uid`, and `createdAt` / `updatedAt` must equal `request.time`. Author UID and creation timestamp are immutable on update.
5. **Strict Schema & Bounds**: Every collection enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, exact regex validation for document IDs, `ticketNo`, and `projectCode`, and bounded string lengths / array sizes.
6. **Master Gate on Subcollections**: `/tickets/{ticketId}/comments`, `/tickets/{ticketId}/history`, and `/projects/{projectId}/updates` require the parent document to exist and the caller to hold the appropriate team role.
7. **PII Isolation**: `/users/{uid}` (containing user email) is readable only by the profile owner or an admin; `list` on `/users` is restricted to admins only.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Self-assigned Admin**: Non-admin user creates `/users/{myUid}` with `{ "role": "admin" }`.
2. **Role Escalation Update**: Member updates `/users/{myUid}` to `{ "role": "admin" }`.
3. **Viewer Ticket Create**: User with `role == 'viewer'` creates `/tickets/{id}`.
4. **Shadow Field Injection**: Member creates ticket with extra field `{ "isVerified": true }`.
5. **Spoofed Author UID**: Member creates comment with `authorUid: "someone-else"`.
6. **Forged Timestamp**: Member creates ticket with client timestamp `createdAt: "2020-01-01T00:00:00Z"`.
7. **Member Modifying Calculator Settings**: Member updates `/settings/shaftCalculator`.
8. **Invalid Ticket Number Format**: Member creates ticket with `ticketNo: "BAD-123"`.
9. **Oversized String Poisoning**: Member posts comment with 50,000-character `text`.
10. **Non-Admin Listing Users**: Member runs `list` on `/users` to harvest team emails.
11. **ID Poisoning**: Creating document at `/tickets/invalid!@#id$%` or 200-char ID.
12. **Unverified Admin Email Spoof**: Request with `email: "info@peepalelevators.com"` and `email_verified: false`.
