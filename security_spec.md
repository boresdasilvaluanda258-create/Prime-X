# Security Specification - Prime X Marketplace

## 1. Data Invariants
- A `Product` cannot be created by a user who is not a `VENDOR` or `ADMIN`.
- A `Product` cannot be active without being approved by a `MODERATOR` or `ADMIN`.
- An `Order` must have a `userId` matching the creator.
- `MarketplaceSettings` can only be modified by `SUPER_ADMIN`.
- User `role` is immutable for the user themselves; only `ADMIN` can change roles.
- `balance` and `transactions` can only be modified by system logic (restricted paths/actions).
- Document IDs must follow strict regex `^[a-zA-Z0-9_\-]+$`.

## 2. The "Dirty Dozen" Payloads (Red Team Tests)

1. **Identity Spoofing**: Create a product with `vendorId` of another user.
2. **Role Escalation**: Self-update `role` to `ADMIN`.
3. **Price Manipulation**: Update `price` of a product owned by someone else.
4. **Shadow Field Injection**: Add `isVerified: true` to a product create payload.
5. **Orphaned Record**: Create a comment for a non-existent product.
6. **Bypass Approval**: Set `status: 'approved'` on initial product creation.
7. **PII Leak**: Read another user's private banking data.
8. **ID Poisoning**: Create a document with a 2KB junk string as ID.
9. **Balance Injection**: Increment own `balance` via profile update.
10. **Query Scrape**: List all users' private transactions without filters.
11. **Action Grafting**: Update `isFeatured` and `price` in the same "move" action.
12. **Status Shortcut**: Update withdrawal status from `pending` to `completed` directly by user.

## 3. Test Runner
(Verifies PERMISSION_DENIED for all the above)
