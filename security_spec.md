# Trues Steels ERP — Security Specification (Phase 0)

## 1. Data Invariants
1. **Verified Identity**: Only authenticated users with verified email (`request.auth.token.email_verified == true`) can interact with the ERP.
2. **RBAC & Module Isolation**:
   - Bootstrapped Admin (`pocketportalacademy@gmail.com` with verified email) and users with `role == 'admin'` and `active == true` have full access.
   - Active Staff (`role == 'staff'`, `active == true`) can only access collections belonging to modules explicitly listed in their `permissions` array (`dashboard`, `customers_sales`, `suppliers_purchase`, `inventory`, `production`, `dispatch`).
   - Deactivated users (`active == false`) have zero access.
3. **No Self-Privilege Escalation**: Users registering their own `/users/{uid}` document cannot set `role: 'admin'` (unless they are the bootstrapped admin) and cannot update their own `role`, `active`, or `permissions`.
4. **PII Isolation**: `/users/{uid}` contains email addresses; `get` is restricted to `isOwner(uid) || isAdmin()`, and `list` is restricted to `isAdmin()`.
5. **Relational Integrity**:
   - `sales_orders` must reference an existing `customerId` in `/customers` and `productId` in `/products`.
   - `purchase_orders` must reference an existing `supplierId` in `/suppliers` and `materialId` in `/products`.
   - `production_jobs` must reference an existing `salesOrderId` in `/sales_orders` and `productId` in `/products`.
   - `dispatches` must reference an existing `salesOrderId` in `/sales_orders` and `productId` in `/products`.
6. **Temporal & Audit Integrity**: `createdAt == request.time` and `createdBy == request.auth.uid` on create; `createdAt`, `createdBy` are immutable on update, and `updatedAt == request.time`, `updatedBy == request.auth.uid`.
7. **Terminal State Locking**: Dispatched sales orders, Received/Cancelled purchase orders, Completed production jobs, and Delivered dispatches cannot be mutated by non-admin staff.
8. **Strict Key & Size Bounds**: Every document enforces `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update, with `.size()` checks on every string and list.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated List**: Anonymous user attempts `list` on `/sales_orders`.
2. **Unverified Email Spoof**: User with `email: 'pocketportalacademy@gmail.com'` and `email_verified: false` attempts admin write on `/users/u1`.
3. **Self-Admin Registration**: New user signs in and creates `/users/{uid}` with `role: 'admin'`.
4. **Staff Self-Permission Escalation**: Staff updates `/users/{uid}` changing `permissions` to include unauthorized modules or `role: 'admin'`.
5. **PII Cross-Read**: Staff user A attempts `get` on `/users/staffB` or `list` on `/users`.
6. **Ghost Field Shadow Write**: Staff creates a customer with extra field `isVerified: true`.
7. **ID Poisoning**: Staff attempts `setDoc` on `/customers/` with a 200-char invalid ID containing `$` or `/`.
8. **Orphaned Sales Order**: Staff creates a sales order with non-existent `customerId: 'fake_cust_999'`.
9. **Spoofed Creator**: Staff creates a purchase order with `createdBy: 'other_user_uid'`.
10. **Client Timestamp Forgery**: Staff creates a production job with backdated `createdAt: new Date('2020-01-01')`.
11. **Terminal State Bypass**: Non-admin staff updates a `Completed` production job's `actualQty`.
12. **Module Permission Bypass**: Staff without `'dispatch'` in `permissions` attempts to create a `/dispatches` document.
