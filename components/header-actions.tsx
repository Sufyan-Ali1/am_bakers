import Link from "next/link";
import { StoreIcon } from "./icons";

/** Keep the same control slots while session/cart data is loading or changing. */
export function HeaderActions({
  signedIn,
  checking,
  customerAccounts,
  guestCheckout,
  cartQuantity,
  cartLoading,
}: {
  signedIn: boolean;
  checking: boolean;
  customerAccounts: boolean;
  guestCheckout: boolean;
  cartQuantity: number | null;
  cartLoading: boolean;
}) {
  const unknown = cartQuantity === null;
  const badge = unknown
    ? cartLoading
      ? "…"
      : "—"
    : cartQuantity > 99
      ? "99+"
      : String(cartQuantity);
  const cartLabel = unknown
    ? cartLoading
      ? "Cart (loading)"
      : "Cart (count unavailable)"
    : `Cart (${cartQuantity})`;
  return (
    <div className="header-actions">
      {(customerAccounts || guestCheckout) && (
        <Link
          className="header-cart-link"
          href="/cart"
          aria-label={cartLabel}
          aria-busy={(unknown && cartLoading) || undefined}
        >
          <StoreIcon name="cart" width="23" height="23" />
          <span className="count">{badge}</span>
        </Link>
      )}
      {customerAccounts && (
        <Link
          className="header-account-link"
          href={signedIn ? "/account" : "/login"}
          aria-busy={checking || undefined}
          aria-label={signedIn ? "Profile" : "Sign in"}
          title={signedIn ? "Your profile" : "Sign in"}
        >
          <StoreIcon name="profile" width="23" height="23" />
        </Link>
      )}
    </div>
  );
}
