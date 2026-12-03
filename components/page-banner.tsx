import Link from "next/link";

export function PageBanner({
  title,
  parent,
  breadcrumbOnly = false,
}: {
  title: string;
  parent?: { href: string; label: string };
  breadcrumbOnly?: boolean;
}) {
  return (
    <div className="storefront-banner">
      <div className="storefront-page-inner">
        <nav aria-label="Breadcrumb" className="storefront-breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          {parent && (
            <>
              <Link href={parent.href}>{parent.label}</Link>
              <span aria-hidden="true">/</span>
            </>
          )}
          <span aria-current="page">{title}</span>
        </nav>
        {!breadcrumbOnly && <p className="storefront-banner-title">{title}</p>}
      </div>
    </div>
  );
}
