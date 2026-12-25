# Poolside Phases 1–3 on Laravel and Filament

Goal — use /poolside/dashboard for ongoing development. Keep prototype/ as a reference. Exclude Phase 4 files, demo passwords, browser account import, commits and pushes. Preserve existing Laravel IDs and money records.

Use Laravel 13, Filament 5, Livewire, Blade and existing public assets. Execute each checkbox with a failing Pest case first, minimal implementation, then rerun the focused test and full suite. Use SQLite in memory for tests. Back up persistent data before applying migrations.

## 1. Accounts and shell
- [ ] Extend tests/Feature/PoolsideAuthTest.php and PoolsideProfileTest.php for unique handles, optional phone, avatar validation, inactive sessions, settings and password confirmation. Extend app/Poolside/Auth/{Register,Login,EditProfile}.php and app/Models/User.php. Add a migration with nullable profile fields and active by default. Keep Laravel sessions, hashed passwords and recovery. No demo bypass.
- [ ] Test direct member denial in tests/Feature/PoolsideUsersTest.php. Gate app/Poolside/Pages/Users.php and every mutation. Implement filters, pagination, detail, edit, audited deactivation and self/owner protection in resources/views/poolside/users.blade.php. Keep student administration separate.
- [ ] Compare resources/views/poolside.blade.php and shared partials with Phase 1. Update public/poolside.css and public/poolside.js for Poppins, collapsed/mobile sidebar, theme, account menu, logout confirmation, notifications, loading, empty and keyboard states. Verify desktop and phone in Edge.

## 2. Group membership and money boundaries
- [ ] Create tests/Feature/PoolsideGroupsTest.php with two groups and overlapping users. Add a database/migrations extension for pool_groups metadata, limits, picture, privacy, code expiry and archive time. Extend pool_members with joined/left dates and treasurer flag. Derive Owner only from pool_groups.owner. Verify existing memberships and ledger totals before and after upgrade.
- [ ] Add app/Services/GroupAccess.php for active membership, manager and owner checks. In app/Services/Poolside.php validate actor, selected group and archive state on each write. In app/Poolside/PoolPage.php restrict records before sending to Livewire. Preserve Poolside::debt and lender-only approvals. Test stale tabs, switching, private records and unchanged totals.
- [ ] Implement group cards, filters, paging, details tabs, create/edit and switcher in resources/views/poolside/groups.blade.php and shared partials. Persist last group per user and revalidate on login. Verify no-group and archived views.
- [ ] Add app/Services/GroupMembership.php for transactional role changes, transfer, leave, removal, archive and restore. Lock group before checking eligibility. Block unsettled savings, loans and pending requests with a specific reason. Preserve former membership and event history. Test every role and rejected transfer.

## 3. Invitations and friends
- [ ] In tests/Feature/PoolsideInvitationsTest.php reject duplicate, disabled, expired, full, inactive and invite-only code attempts. Add pool_invitations and app/Services/GroupInvitations.php. Replace direct add in PoolPage::record and Poolside::run. Recheck eligibility under lock on acceptance. Build friend selection, code preview, regeneration, cancellation and incoming actions in group partials.
- [ ] In tests/Feature/PoolsideFriendsTest.php test reciprocal requests, cancellation, acceptance, removal and public field restrictions. Add pool_friend_requests. Preserve mutual pool_friends rows and represent legacy one-way links as pending without fabricating consent. Implement app/Services/Friendships.php and resources/views/poolside/friends.blade.php. Remove the direct friend shortcut. Verify membership and balances survive removal.
- [ ] Extend pool_events for typed group actions. Keep private friendship and admin logs separate. Show Manila timestamps and scoped indicators. Test that unrelated users cannot read events.

## 4. Release checks
- [ ] Run php artisan test --compact and vendor/bin/pint --dirty. Exercise registration through logout, cross-user invitations, roles, archived history, dashboard, deposits, spending, borrowing, repayment and dark/mobile layouts in an isolated database. Compare balances before and after unrelated actions.
- [ ] Update docs/Poolside Progress.md and linked vault records with evidence and limitations. Verify the HTTP entry point and document rollback from backup. No release claim until acceptance passes.

Baseline on 2026-12-21 — 13 tests passed, 103 assertions. No migration applied.
