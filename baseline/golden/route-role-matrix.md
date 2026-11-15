| route | rm | sup | mkt | adm | apr | aud |
|---|---|---|---|---|---|---|
| `#/home` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `#/opportunities` | ✅ | ✅ | ✅ | ⛔ | ⛔ | ⛔ |
| `#/opportunities/OPP-0001` | ✅ | ✅ | ✅ | ⛔ | ⛔ | ⛔ |
| `#/opportunities/OPP-9999` | ✅ | ✅ | ✅ | ⛔ | ⛔ | ⛔ |
| `#/customers` | ✅ | ✅ | ✅ | ⛔ | ⛔ | ⛔ |
| `#/customers/CUS-0001` | ✅ | ✅ | ✅ | ⛔ | ⛔ | ⛔ |
| `#/customers/CUS-9999` | ✅ | ✅ | ✅ | ⛔ | ⛔ | ⛔ |
| `#/activities` | ✅ | ✅ | ⛔ | ⛔ | ⛔ | ⛔ |
| `#/analytics` | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| `#/users` | ⛔ | ⛔ | ⛔ | ✅ | ⛔ | ⛔ |
| `#/branding` | ⛔ | ⛔ | ⛔ | ✅ | ⛔ | ⛔ |
| `#/administration` | ↪ #/branding | ↪ #/branding | ↪ #/branding | ↪ #/branding | ↪ #/branding | ↪ #/branding |
| `#/integration` | ⛔ | ⛔ | ⛔ | ✅ | ⛔ | ⛔ |
| `#/rules` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `#/rules/new` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `#/rules/SRL-001` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `#/rules/SRL-001/edit` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `#/rules/SRL-999` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `#/marketing` | ⛔ | ⛔ | ✅ | ⛔ | ⛔ | ⛔ |
| `#/reports` | ✅ | ✅ | ✅ | ✅ | ⛔ | ⛔ |
| `#/design` | ⛔ | ⛔ | ⛔ | ✅ | ⛔ | ⛔ |
| `#/audit` | ⛔ | ⛔ | ⛔ | ✅ | ⛔ | ⛔ |
| `#/mylog` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `#/scoring` | ⛔ | ⛔ | ⛔ | ✅ | ⛔ | ⛔ |
| `#/catalog` | ⛔ | ⛔ | ⛔ | ✅ | ⛔ | ⛔ |
| `#/detection` | ⛔ | ⛔ | ⛔ | ✅ | ⛔ | ⛔ |
| `#/logpolicy` | ⛔ | ⛔ | ⛔ | ✅ | ⛔ | ⛔ |
| `#/login` | ↪ #/home | ↪ #/home | ↪ #/home | ↪ #/home | ↪ #/home | ↪ #/home |
| `#/no-such-route` | ↪ #/home | ↪ #/home | ↪ #/home | ↪ #/home | ↪ #/home | ↪ #/home |

Notes: page-level only. In-page denials confirmed: `apr` and `aud` render `#/rules/new` and `#/rules/:id/edit` but show "This rule is not available — Your role cannot edit this rule" with no form fields. Unknown ids (`OPP-9999`, `CUS-9999`, `SRL-999`) are allowed at page level and render an in-page state. Captured with no negative scenario active.
