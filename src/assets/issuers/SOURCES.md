# Issuer logos

- Source: `Logo Issuer Products.zip` of the owner (`UI:UX Design/Assets/Images/`), copied on 2026-11-09. 134 JPG files, 200 x 200, white background, named `<issuer-slug>.jpg`; `bonds/` holds the SVG illustrations of ORI, Sukuk and SUN.
- These are trademarks of third parties. Owner decision 2026-11-09: they may be used in this demo. They are demo material, not an endorsement; the products shown with them are demo products.
- The slug of an issuer is the name of its file; `src/domain/products/directory.ts` (`ISSUERS`) maps a slug to a name. An issuer without a file shows the initials (the component `ProductLogo`).
- The zip is kept outside the repository.
