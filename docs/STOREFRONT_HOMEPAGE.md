# Storefront homepage redesign

Current hero: a static reference-inspired chocolate cake composition with the burgundy studio background. Animation is disabled, with no hero canvas or motion controls. The headline and CTA buttons remain live HTML elements. Desktop shows the full-width artwork; mobile shows the cake below the headline. The latest configuration uses `presentation: static`, `animation_enabled: false`, an empty `layers` array, and `visual_url` pointing to the business-owned static artwork.

The homepage follows the supplied reference with more space: a full-width burgundy hero, gold actions, category image tiles, featured products, custom cake booking, category collections, a bakery banner, fulfilment/support cards, an introduction and a branded footer. There is no Recently Added section. No app-store links, unsupported contact details, invented categories or fictional stock quantities are added.

The shared header is sticky on desktop and mobile. Search submits to the existing catalogue; My orders is available through desktop navigation and the mobile menu. Product-card actions check for variants before adding an item; products with options open the existing selection page. Account and guest carts retain their existing ownership and backend validation.

## Configuration and data

Brand identity and colours remain centralized. Homepage copy and imagery come from business content configuration; category shelves use configured category IDs, with actual catalogue categories as defaults when shelves are not configured. Product/category previews are bounded backend reads. The AM Bakers content manifest is `branding/am-bakers/storefront.json`; only this business profile holds business-specific wording and asset paths.

Banner `presentation` now accepts `3d-cake`, alongside `static`, `layered` and `video`. The authoritative backend, shared validation, OpenAPI and generated types agree on this value. `animation_enabled: false` selects the static image. Both `poster_url` and `image_url` can point to the fallback cutout. Other businesses can keep their existing banner modes and imagery.

The requested AM Bakers homepage content was applied through the audited configuration service on development PostgreSQL port 55433. A previous-content backup is in ignored `.data/homepage-content-before-*.json`. Catalogue, prices, orders, accounts and cake bookings were retained; no seed/reset was run. Configured delivery, pickup, opening hours and contact details remain authoritative.

## Optional Three.js presentation (inactive on the current homepage)

Three.js 0.187.0 and its matching types remain pinned. The optional animated presentation uses photographic cutouts placed at different depths in a fixed-camera scene (a 2.5D composition), replacing the simplified procedural cake mesh. It is not a freely rotatable 3D food model. Matching plate, sponge/cream, ganache and topping photographs assemble with gentle movement; the assembled components remain visible through the final hold and then repeat the sequence. There is no transition to a separate finished-cake photograph. This preserves photographic crumb, cream, fruit and chocolate details throughout the finished view.

For `3d-cake` banners, `layers` supplies the component image URLs, placement, scale and arrival delays. `poster_url` supplies only the loading, reduced-motion and error fallback; `visual_url` optionally supplies the full-width photographic background. AM Bakers assets and their positions live in its business content manifest, rather than reusable rendering code. Existing static/layered/video banner behavior is preserved.

Motion has a pause/play control and stops offscreen or in background tabs. Reduced-motion, save-data, constrained devices, missing components and failed imagery/WebGL use the poster. Images load before the animated scene becomes visible; pending loads are cancelled on navigation, and rendering resources are released. Identical configuration refreshes do not restart the animation. Decorative halo/ring treatments were removed to keep the photographic studio appearance. Generated matching assets use the imagegen skill; optimized WebP encoding preserves alpha and originals remain in ignored local data. The business imagery provenance lists each asset.

## Manual review

1. Open the homepage and check the reference-inspired layout at desktop, tablet and phone widths.
2. Scroll to verify that navigation stays sticky; try catalogue search and the mobile menu.
3. Verify the reference cake artwork stays still, with no canvas, pause/play controls or automatic image replacement. Check the same static artwork on mobile.
4. Open a category and use a featured product's Add to cart button. Verify quantities and current totals in the cart.
5. Open My orders while signed out, then sign in. Check account and same-browser guest history separately and open a tracking receipt.
6. Verify custom-cake, delivery and pickup links respect the configured enabled features.

Visual/manual acceptance remains pending. This work does not deploy or push the site.

## Technical validation

- Frozen offline pnpm installation passed with the updated lockfile.
- TypeScript passed for all nine workspace packages; backend mypy passed for all 34 source files.
- Relevant ESLint, Ruff, formatting and generated API contract checks passed.
- 34 focused frontend/shared-client tests passed, including animation lifecycle/fallback and guest/account order navigation.
- Seven guest/order-history integration tests passed with `--require-postgres` on disposable PostgreSQL port 55432; none were skipped.
- One final website production build passed with Webpack, including `/orders` and protected guest receipt pages. The dashboard was not rebuilt for this website-only design change.
- A local HTTP homepage check confirmed the new configured copy, catalogue links and My orders link, with no Recently Added section. This does not verify browser rendering or manual acceptance.

### Realistic hero revision validation

The realistic hero changes are confined to website rendering and business-owned visual assets/configuration. No API schema or database migration is required. Only the current hero’s component/background configuration is updated on development PostgreSQL 55433; its previous value is backed up in ignored `.data/hero-before-realistic-*.json`. Business identity, feature settings, catalogue and other homepage sections are retained. Browser appearance and animation acceptance remain for manual review.

Revision checks passed: website TypeScript, relevant ESLint/formatting, six focused animation lifecycle tests, one final website production build, and local HTTP checks for the configured layers/background. No browser visual acceptance was claimed.

The topping crown retains its original scale 0.80 and is shifted slightly upward in the fixed camera composition (configured y: -34 rather than -30) to sit farther back on the cake. The animated renderer no longer loads or renders the poster; it keeps the assembled component meshes visible during the hold. The plate stays visible during loop resets.

### Static reference hero revision

The requested animation removal is applied only to the active homepage hero. Its previous configuration is backed up in ignored `.data/hero-before-static-reference-*.json`. The replacement artwork is based on the supplied reference, with screenshot text/UI removed and typography/buttons rendered by the website. Identity, feature settings, other homepage sections, products and orders are retained.

Static-hero checks passed: website TypeScript, relevant ESLint/formatting, one website production build, and local HTTP assertions confirming the static artwork/title and absence of a hero canvas or motion controls. Visual acceptance remains pending manual review.

The static hero background fills the full band with `cover` and stays anchored to the right edge at wide desktop widths. The previous content-container offset was removed because it exposed a red strip to the right of the artwork.

## Shop navigation dropdown

Shop opens a three-column mega menu on desktop hover, with outline category icons, links beneath each category, category View all actions, an all-products link and configured custom-cake/featured-product footer cards. The mobile drawer uses a tap disclosure. Ordinary navigation links remain keyboard accessible; Arrow Down opens the panel, Escape closes it and returns focus, leaving focus/outside clicks dismiss it, and a short hover delay lets the pointer cross into the panel.

The menu reads public `/categories` and `/subcategories`, grouping real subcategory names beneath their parent headings. Each subcategory links to `/shop?category_id=…&subcategory_id=…`; the Shop page forwards both filters to the products API and preserves them in pagination. Category and subcategory selectors stay in sync, clearing the subcategory when its category changes. A bounded featured-product read supplies the promotional image. Failed subcategory reads retain each category's View all destination, and failed category reads retain the all-products link. No customer/private data enters menu content.

The custom-cake footer card respects its feature flag and configured imagery. Customer favourites opens the existing backend featured-product filter; the shop page now preserves `featured` when filtering and paginating. The footer retains a plain Shop link.

Manual review: hover Shop, move into the panel and follow a product/category link; use the chevron with keyboard and press Escape; on a phone open the mobile menu and tap the Shop chevron. Confirm category names/products reflect the current catalogue. Subcategory management remains a later backend change.

Shop dropdown validation passed: seven focused component/data-adapter tests, website TypeScript, relevant ESLint/formatting, one final website production build and local HTTP checks for collapsed menus, real category/product destinations and the preserved featured filter. Backend schemas/data were unchanged; browser visual acceptance remains pending.

## Fresh Bakery and Everyday Essentials reference update

Fresh Bakery uses a single continuous photographic beige background, with a live heading, description and Shop Bakery Items action over the clear left side. Mobile places the imagery below the copy. The business-owned artwork and copy remain in content configuration; the action opens the actual Bakery items category.

Everyday Essentials follows immediately beneath it and reads the existing General grocery category. Five bounded catalogue previews supply real names, images, current prices and existing guest/account cart actions. Grocery images use contain framing and category labels appear before prices. View All Grocery opens that actual category. No grocery brands, prices, products or stock records were invented from the screenshot.

Only the targeted homepage sections were updated through the audited configuration service on development PostgreSQL 55433, with a previous-section backup in ignored `.data/bakery-essentials-before-*.json`. Hero configuration, identity, fulfilment settings and business records remain unchanged.

Bakery/essentials checks passed: website TypeScript, relevant ESLint/formatting, one website production build, and local HTTP checks confirming the banner artwork plus five actual grocery product cards in the next section. Manual visual acceptance remains pending.

## Stable navbar and shared alignment

Header account/cart controls reserve the same space during session/cart loading and after results arrive. Unknown cart counts show a loading placeholder rather than a temporary zero; genuine empty carts show zero. Counts above 99 use a fixed-size 99+ badge while the accessible label retains the exact total. Background refreshes retain known counts.

A shared 1440px shell, 1352px inner content width and responsive 44/28/20px gutters align the navbar, homepage collections, feature banners, standard page sections and footer. Focused sign-in/empty states keep their original widths. A stable root scrollbar gutter also prevents horizontal shifts when page height changes.

Manual review: refresh while signed in with a populated cart, then repeat signed out; navigation links should keep their positions as account/count labels update. Check header/logo/cart edges against category/product grids and banner borders at desktop, tablet and phone widths.

Navbar checks passed: eight focused header/menu tests, website TypeScript, relevant ESLint/formatting, one website production build and a local HTTP assertion confirming loading state with reserved account/cart slots. Browser layout acceptance remains for manual review.

## Delivery, Pickup & Support reference update

The service section now follows the supplied reference: a centered heading/subtitle and equal rounded cream cards with burgundy outline icons for Operating Hours, Home Delivery, Store Pickup and Customer Support. Cards use the shared page gutters, become two columns on tablets and one column on narrow phones, and retain keyboard focus styling and working destinations.

Hours come from the configured business-local HH:MM schedule. Matching daily schedules collapse to a Daily range; differing schedules are grouped by recorded days, with a contact-page link for full details. Missing days are not assumed closed and missing hours are not replaced with screenshot sample times. Delivery/pickup respect feature and availability settings. Support displays the configured phone and dial link, otherwise WhatsApp or the contact page; no sample phone number is introduced. No backend schema/configuration or business data changes are required.

Manual review: check all four cards and shared alignment at desktop/mobile widths, follow the hours/support links, and confirm displayed hours/contact and fulfilment availability agree with dashboard settings.

Service-section checks passed: three focused hours/feature/contact tests, website TypeScript, relevant ESLint/formatting, one successful final website production build and a local HTTP check for all four reference cards. Browser visual acceptance remains for manual review.

The homepage contains its outer margins so the existing gap above the footer retains the configured page background. The original desktop/mobile spacing is preserved; the store wrapper also uses the configured page background.

## Dropdown motion and scrollbar removal

The desktop mega menu no longer uses a height-clamped internal scrolling container. Shorter desktop viewports use tighter spacing and a wider category-column arrangement to keep the current catalogue menu visible. Mobile expands within its existing drawer, without a second scrolling panel.

The panel remains mounted for a short opacity/vertical-motion transition on both open and close. Closed content is immediately aria-hidden and inert, preventing focus/clicks during the exit animation. Mobile also animates disclosure height so adjacent links move smoothly. Reduced-motion preferences disable the transitions. Existing hover grace, outside dismissal, Escape and keyboard behavior remain supported.

Dropdown-motion checks passed: six focused menu tests, website TypeScript, relevant ESLint/formatting, one website production build and a local HTTP check for mounted but inert/aria-hidden closed panels. Browser motion/visual acceptance remains for manual review.

## Right-side navbar actions

Header actions now appear in this order: My Orders, cart outline icon/count badge, profile outline icon at the far right. My Orders was removed from the main desktop link group while remaining available in the mobile drawer/footer. Account/cart slots remain fixed during loading; icon-only links retain accessible names, keyboard focus styling and the correct sign-in/account destination. Feature gating and exact accessible cart quantities remain supported.

Navbar checks: four focused header tests, website TypeScript and relevant ESLint passed. The production build produced its final build ID and manifests; the final local HTTP check confirmed My Orders, cart and sign-in/profile links in the requested order with two SVG icons. Visual acceptance remains for manual review.
