# Account history and saved addresses

Overview (`/account`), Personal details (`/account/profile`), My orders
(`/account/orders`) Saved addresses (`/account/addresses`) and Cake requests (`/account/cakes`) share the account
identity card, sidebar, breadcrumbs and sign-out control. Sidebar links use Next.js
navigation. The selected section is marked with `aria-current="page"`.

`/orders` remains a public entry point: customers get the account shell; guests
get browser-scoped order history without the account sidebar. `/account/orders`
requires a customer account. Signed-in customers see account orders directly, without an account/browser
history switch. Guests retain browser-scoped history. Both retain pagination,
refresh and optional 15-second polling. Receipts use their
existing account/guest routes and historical currency and total snapshots.

Saved addresses open the existing native address dialog from the panel heading.
Save and delete operations disable their controls while pending, guard duplicate
requests synchronously, display errors and invalidate the address query after
success. Empty address lists still provide the Add address action.

The header and mobile navigation retain public Custom cakes, cart and account
access; order and cake-request history are available through account navigation,
with footer order access retained. Receipts and individual cake request detail pages keep their existing
layouts. This change adds no backend, database or shared-contract changes.

## Verification

- Frozen-lockfile dependency installation passed.
- Website Vitest: 115 tests passed, including historical currency, signed-in and guest
  histories, pagination, expired guest access, loading, errors/retry, receipt links,
  address dialog save/delete, failures and duplicate requests.
- Repository TypeScript/mypy, ESLint/Ruff and Prettier checks passed.
- Isolated production build passed using webpack (`WEBSITE_DIST_DIR`); Turbopack
  failed to bind a worker port in this environment, including after escalation.
- PostgreSQL acceptance ran with `--require-postgres` against disposable port
  55432: 66 passed, 2 failed, no skipped PostgreSQL checks. Existing backend
  failures are `test_admin_order_detail_is_exact_fresh_and_permission_scoped`
  (customer response includes `phone` and `is_guest`) and
  `test_migration_metadata_has_no_schema_drift` (`admin_activity_logs.actor_id`
  nullability differs). Both relate to backend changes already present before
  this frontend work.

Real Chromium checks on a dedicated webpack development server passed at 1440,
900, 600 and 320 pixels: content beside/below the sidebar, no horizontal overflow,
active sections, both history URLs, client navigation and browser back/forward,
keyboard dialog opening, mocked address save/delete, header/mobile link removal,
footer order access, guest receipt links, expired guest history and account-only
access. Browser account data and mutations were mocked; no business records were
changed. Screenshots were inspected locally in `.cache/account-*.png`.

An expired guest history returns 401 independently of account authentication.
The store's query error handler now leaves that history query intact so its
expiry message can render and a signed-in customer can return to account orders.

Orders and cake requests render as separate bordered cards. The three list panels
(orders, addresses and cake requests) match the sidebar's natural height above
900px. Their lists scroll independently with keyboard-focusable regions; headings,
actions and order pagination remain visible. Below 901px, navigation stacks above
content and panels use a bounded responsive height for internal scrolling.

Updated Chromium checks with 10 orders, 20 addresses and 20 cake requests passed
at 1440, 1024, 900, 600 and 320 pixels. Desktop panel/sidebar heights matched exactly,
all three lists scrolled with the keyboard, and no horizontal overflow occurred.

Help & support has been removed from the account sidebar. My orders now groups
its title, explanatory text and count on the left, with Refresh orders on the
right, aligned to the list cards. Narrow screens wrap the action without overflow.

During initial session loading, the account shell shows neutral identity and card
placeholders; private content stays behind the customer guard. A signed-out result
replaces the placeholders with sign-in access. Account route transitions and pending
order/address/cake lists also use card placeholders. Tests cover delayed sessions
for Overview, My orders, Saved addresses, Cake requests and Personal details, plus
signed-out completion.

Cake request details now follow the order detail page: a cream banner with
breadcrumbs, flavour/size, submission date and status, shared white receipt cards,
a two-column desktop layout and stacked cards at 900px and below. Design and
private reference images appear on the left; quotation, contact/fulfilment and
original estimate appear on the right. The submission-success screen remains
separate. Quotation acceptance preserves amount/revision checking and refresh on
failure, adds a synchronous duplicate guard and supports zero-valued quotes.
Historical quotation and estimate currencies are retained. Session/detail loading
uses neutral placeholders; unavailable requests and retryable errors are distinct.

Validation: frozen-lockfile installation, 127 website tests, repository lint,
formatting/type checks and an isolated webpack production build passed. Fixture
Chromium checks at 1440, 1200, 1024, 900, 600 and 320px confirmed the shared layout,
keyboard link focus and no horizontal overflow. PostgreSQL acceptance on disposable
55432 with `--require-postgres` finished with 66 passing and the same two existing
backend failures documented above; it is not a fully passing acceptance gate.
