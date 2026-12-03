/** Neutral placeholders shown while account identity or private data is loading. */
export function AccountCardsLoading() {
  return (
    <div
      className="account-loading"
      role="status"
      aria-label="Loading account content"
    >
      <span className="sr-only">Loading…</span>
      <div className="account-loading-cards" aria-hidden="true">
        {[0, 1, 2].map((card) => (
          <div className="account-loading-card" key={card}>
            <span className="account-loading-icon" />
            <div>
              <span className="account-loading-line" />
              <span className="account-loading-line short" />
            </div>
            <span className="account-loading-action" />
          </div>
        ))}
      </div>
    </div>
  );
}
