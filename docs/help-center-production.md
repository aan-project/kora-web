# Help Center and problem reports: what production needs

The prototype keeps the problem reports in the browser (`src/domain/issues`, key `kora.react.issues`). Before Kora goes live:

1. **A database for the reports**, written once and never changed (rule IR-01), with a retention policy and a rule for who may read them. Today a report lives in one browser only, and the numbers `RPT-xxxx` are per browser.
2. **The check for customer data on the server.** `scanSensitive` runs in the browser and can be bypassed. The same check (CIF, customer id, account number) must run where the report is stored. A customer name cannot be detected: the Administrator holds such reports (IR-05).
3. **Sending the reports to the company that fixes Kora** (email or a ticket system). Today the Administrator downloads one CSV (IR-06). The bank decides what may leave it; the CSV columns are fixed (see `ISSUE_HEAD`).
4. **A process for the articles.** The articles are Markdown files (`src/content/help`), written once, checked by the owner and updated with each release; each one says the version it was checked for (HC-05), and a test compares `APP_VERSION` with the newest changelog line. Someone must own that check at every release.
5. **Links to the official bank material** (training, prospectus) from the glossary, where the bank has them.
6. **Tooltip links.** `domain/help/tipLinks.ts` lists ten terms; none is wired into a screen yet. Each wiring changes the markup of a screen that goldens and visual snapshots cover, so it is done one screen at a time.
7. **Numbering and concurrency.** In the demo two tabs that send at the same moment can take the same `RPT-xxxx` and one report is lost, and a reset of the demo data restarts the numbers. A database gives each report a number once (a sequence) and never reuses it (rule IR-02).
8. **Validation of the fields on the server.** `page`, `kind` and `lang` are limited by the form only; the server must check them (the `page` against the routes, `kind` and `lang` against their values) and limit the length of the texts (1000, 1000 and 300 characters).

