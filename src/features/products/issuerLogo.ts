// The image of an issuer or a product: the files are in `src/assets/issuers/` (rule PD-07). Vite gives each a URL that follows the base of the build, so a sub-path hosting works.
const jpg = import.meta.glob('../../assets/issuers/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const svg = import.meta.glob('../../assets/issuers/bonds/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const slug = (p: string): string => p.split('/').pop()!.replace(/\.(jpg|svg)$/, '');
const BY_SLUG = new Map<string, string>([...Object.entries(jpg), ...Object.entries(svg)].map(([p, u]) => [slug(p), u]));
/** The illustration of a government bond series (the products have their own picture); every other product shows its issuer. */
const ART: Readonly<Record<string, string>> = { 'ORI-D01': 'img-bonds-ori', 'SR-D01': 'img-bonds-sukuk', 'FR-D01': 'img-bonds-sun' };
export const issuerLogo = (issuerSlug: string): string | undefined => BY_SLUG.get(issuerSlug);
export const productLogo = (code: string, issuerSlug: string): string | undefined => BY_SLUG.get(ART[code] ?? '') ?? BY_SLUG.get(issuerSlug);
