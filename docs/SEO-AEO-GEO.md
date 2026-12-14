# SEO, AEO and GEO implementation notes

**Scope:** GitHub Pages project site at `https://skabdulahmed8.github.io/SignStudio/`  
**Reviewed:** 14 December 2026

## What this repository controls

SignStudio is hosted as a GitHub Pages project site under the shared origin `skabdulahmed8.github.io`. The canonical pages in this repository are:

- Home and Signature Maker: `/`
- Image to PNG: `/photo-tools.html`
- PDF Editor: `/pdf-editor.html`
- Project information: `/about.html`

All canonical values include the `/SignStudio/` base path. Do not remove or lowercase that path without migrating the GitHub Pages project site and updating every asset, canonical, link and sitemap URL.

## Implemented on-page improvements

- The home page answers what SignStudio does in the opening copy and includes an HTML comparison table with supported inputs, limits and tool boundaries.
- The About page identifies the public maintainer, links the source repository and issue tracker, explains browser-only processing and documents unsupported operations.
- The Image to PNG page now has page-specific title, description, Open Graph and Twitter metadata. Its visible explanation states that removal is based on a flat background connected to the image edge, not AI object segmentation.
- The PDF Editor page has a specific title and description. The hidden workspace label is an H2 while the visible upload-screen heading remains the page H1.
- The home and About pages contain a visible product-facts review date and matching `dateModified` metadata. Update the date only after a real product or documentation review.
- The sitemap lists the About page. The sitemap build step stamps `lastmod` with the actual build date.
- `llms.txt` lists the About page as optional machine-readable product documentation. It is not a Google ranking feature.

## GitHub Pages robots.txt limitation

GitHub Pages project sites are served below a path. A file deployed from `public/robots.txt` is served as `/SignStudio/robots.txt`, not at the origin-level URL `https://skabdulahmed8.github.io/robots.txt` required by the robots.txt protocol. This repository cannot control the shared origin's root robots file by itself.

The current project-level robots file is retained for reference but must not be described as the host's authoritative robots policy. The absence of an origin-level robots file means there are no explicit host-level robots rules to inspect; it does not mean that every crawler has been individually allowlisted. Submit the project sitemap through the verified Search Console property. A root-level robots policy requires control of the origin's user-site or a custom domain.

The same path distinction applies to `llms.txt`: this repository publishes it at `/SignStudio/llms.txt`, not at the origin root. Google states that llms.txt is not needed for Google Search and does not give a ranking benefit. It remains a convenience document for systems that choose to read it.

## Keyword and content direction

Google autocomplete research was performed for India in English. The free keyword endpoint returned suggestion strings without search-volume or competition metrics. These are topic ideas, not measured demand.

| Cluster | Relevant phrases | Content boundary |
|---|---|---|
| Handwritten signature image | signature maker, online signature maker, transparent signature maker, signature maker by photo | Clarify that the result is a handwritten image PNG, not a verified electronic or cryptographic signature. |
| Flat image background removal | remove image background online, transparent PNG, remove image background by color | Explain the edge-connected flat-colour method and its limitations. Do not target AI background removal as a feature. |
| PDF form filling and annotation | online PDF editor free, fill PDF form online, add signature to PDF | Explain supported interactive fields and overlay editing. Do not claim editing of existing PDF text or digital-signature validation. |

Search volume, difficulty, click-through rate and rankings are not available from the autocomplete results. Google Search Console and GA4 are not connected to an SEO reporting project in this workflow, so no traffic or indexing-status claims are made.

## Structured data and AI search

The home page retains `SoftwareApplication` and visible FAQ data and adds a verifiable `Person` entity for the public maintainer. The About page uses `WebPage` and `Person` data that matches visible content. Do not add reviews, ratings, office addresses, prices beyond the actual free offer, or credentials that are not documented.

Google's published guidance says that its generative Search features build on core Search systems and that useful, accurate, accessible content matters. It explicitly says that llms.txt and special AEO/GEO markup are not required for Google visibility. The changes here improve clarity and crawlable product facts; they do not guarantee search rankings, AI mentions or citations.

Reference: [Google Search Central: Optimizing for generative AI features](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).

## Verification

The repository unit tests check:

- one primary H1 per static HTML page;
- canonical URLs, title/description and social metadata;
- valid JSON-LD with visible, matching maintainer facts;
- comparison-table facts and sitemap inclusion;
- links from `llms.txt` to the About page.

After code is merged, run the repository CI workflow. The GitHub Pages deployment remains manual and still requires the explicit `Approve-Release` input. A repository commit does not update the public site until that deployment succeeds.
