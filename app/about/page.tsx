import Link from "next/link";
import { configuration, metadata } from "../../lib/server";
import { PageBanner } from "../../components/page-banner";

export const generateMetadata = () => metadata("Our story", "/about");
export default async function Page() {
  const c = await configuration();
  const sections = c.content.sections.filter(
    (s) =>
      s.visible &&
      ["introduction", "text"].includes(s.kind) &&
      (s.title?.trim() || s.body?.trim()),
  );
  return (
    <div className="storefront-page about-page">
      <PageBanner title="About us" />
      <section className="about-introduction">
        <div>
          <p className="eyebrow">Our story</p>
          <h1>{c.identity.name}</h1>
        </div>
        <div className="about-introduction-copy">
          {c.identity.description?.trim() && (
            <p className="lead">{c.identity.description}</p>
          )}
          <div className="actions">
            <Link className="button" href="/shop">
              Explore the shop
            </Link>
            <Link className="button outline" href="/#store-contact">
              Get in touch
            </Link>
          </div>
        </div>
      </section>
      {!!sections.length && (
        <section className="about-story" aria-label="About the business">
          {sections.map((s, i) => (
            <article className="about-story-card" key={i}>
              {s.title?.trim() && <h2>{s.title}</h2>}
              {s.body?.trim() && <p>{s.body}</p>}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
