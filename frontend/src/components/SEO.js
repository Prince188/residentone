import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// Canonical origin and fallback social metadata used when a page does not supply explicit overrides.
const BASE_URL = "https://www.residentone.in";
const DEFAULT_IMAGE = `${BASE_URL}/logo512.png`;
const SITE_NAME = "ResidentOne";

/**
 * Declarative SEO metadata component leveraging React 19 native document metadata hoisting.
 * Emits `<title>`, standard meta tags, canonical `<link>`, Open Graph tags, Twitter Card tags,
 * and optional JSON-LD structured data directly from the component tree so React hoists them
 * into `<head>` and updates them automatically across route renders.
 *
 * Layout role:
 * - Renders no visible DOM; safe to place at the top of any layout or page component.
 *
 * Props:
 * - `title` (string): Page-specific title appended with `| ResidentOne`; falls back to default tagline.
 * - `description` (string): Meta description for search snippets and social link previews.
 * - `keywords` (string | string[]): Comma-separated keywords or array joined with `", "`.
 * - `canonicalPath` (string): Explicit path override for the canonical URL; defaults to `location.pathname`.
 * - `ogImage` (string): Social preview image URL (defaults to `/logo512.png`).
 * - `ogType` (string): Open Graph object type (defaults to `"website"`).
 * - `noindex` (boolean): When true, emits `noindex, nofollow` (used for private portal views).
 * - `schema` (object | null): Optional JSON-LD structured data object serialized into a script tag.
 *
 * Consumers: Public marketing pages and `src/components/app/AppLayout.js` (with `noindex={true}`).
 */
export default function SEO({
  title,
  description,
  keywords,
  canonicalPath,
  ogImage = DEFAULT_IMAGE,
  ogType = "website",
  noindex = false,
  schema = null,
}) {
  // Derive the canonical URL from the explicit override or the active router pathname,
  // stripping the trailing slash only for the root route.
  const location = useLocation();
  const currentPath = canonicalPath || location.pathname;
  const canonicalUrl = `${BASE_URL}${currentPath === "/" ? "" : currentPath}`;

  // Remove static fallback tags from public/index.html once React 19 hoists route-specific tags
  // so search crawlers never see conflicting duplicate canonical or robots directives.
  useEffect(() => {
    document.head
      .querySelectorAll('[data-default-seo="true"]')
      .forEach((node) => node.remove());
  }, []);

  // Build normalized document title, description fallback, keyword list, and crawler directive
  // before syncing them into hoisted `<head>` elements below.
  const fullTitle = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} — Residential Society Management Platform`;
  const metaDescription =
    description ||
    "ResidentOne is an all-in-one residential society management platform for automated billing, visitor tracking, complaints, notices, and community management.";

  const keywordsString = Array.isArray(keywords)
    ? keywords.join(", ")
    : keywords || "society management, apartment billing, visitor security, resident portal, society accounting";

  const robotsDirective = noindex
    ? "noindex, nofollow"
    : "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1";

  return (
    <>
      {/* Document Title */}
      <title>{fullTitle}</title>

      {/* Primary Meta Tags */}
      <meta name="title" content={fullTitle} />
      <meta name="description" content={metaDescription} />
      <meta name="keywords" content={keywordsString} />
      <meta name="robots" content={robotsDirective} />
      <link rel="canonical" href={canonicalUrl} />

      {/* Open Graph / Facebook / WhatsApp */}
      <meta property="og:type" content={ogType} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={metaDescription} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:locale" content="en_US" />

      {/* Twitter Cards */}
      <meta property="twitter:card" content="summary_large_image" />
      <meta property="twitter:url" content={canonicalUrl} />
      <meta property="twitter:title" content={fullTitle} />
      <meta property="twitter:description" content={metaDescription} />
      <meta property="twitter:image" content={ogImage} />

      {/* Optional Page-Specific Structured Data */}
      {schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      )}
    </>
  );
}
