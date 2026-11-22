# Notifications (Phase C, rules NT-01 to NT-10)

The bell in the sidebar footer shows what concerns the signed-in account. In the prototype there is no push and no real-time channel: the list is **derived on render** (and on every change of the app state) from records the app already keeps. In production the same notifications would come from a notification service (events published by the rule engine, the daily run, the integration monitor and the opportunity service, delivered per user); the screen, the texts and the read state would stay as they are.

## Where each notification comes from
| Kind | Role | Derived from | Opens |
|---|---|---|---|
| Rule proposal waiting | Administrator | rules with status `proposed`, or an open revision that is proposed | the rule |
| Rule held for confirmation | Administrator | `held` of the last daily run | the rule |
| Source system needs attention | Administrator | the state of the source systems (not connected, or data not fresh; the sixth source only while the entity pack is on) | Source systems |
| Daily run finished | Administrator | the last run record (rules, opportunities created, held) | the Library |
| Rule needs review | Administrator | a rule version in review (`seen` of the run state, the `flagged` event of the rule) | the rule |
| Your proposal was rejected | RM, Branch Manager, Marketing | own rule with status `rejected`, with the reason | the rule |
| Your rule was published / paused | RM, Branch Manager, Marketing | `activated` / `published` / `paused` events of own rules in the last 14 days | the rule |
| Your rule was deleted | RM, Branch Manager, Marketing | `srdelete` entries of the activity log written by the account | the Library |
| New opportunity assigned | RM | own opportunities `new` or `assigned`, created in the last 14 days (5 at most) | the opportunity |
| Activities due today / overdue | RM | own activities not done | Activities |
| Opportunity about to expire | RM | own active opportunities that expire within 3 days (5 at most) | the opportunity |
| Team activities overdue | Branch Manager | activities of the team not done and past their date | Activities |

Nothing is added to the seed, and building the list never changes a rule, a run, an event or an evaluation. An account only gets what concerns it. The texts carry business values only (rule names, opportunity ids, products, counts, the name of the proposer or the source); never a customer name or id, a contact, or a personal or medical detail.

## The screens
- The bell (sidebar footer) opens a **dropdown** to the right of the sidebar: title, "Mark all as read" (a link), the category tabs (All, Rules, Data, Work), the five newest unread notifications of the selected tab, and "View all notifications".
- "View all notifications" opens a **drawer** with every notification (read and unread), the same tabs and "Mark all as read".
- Categories: Rules (proposal, held, review, published, rejected, paused, deleted), Data (source, run), Work (assigned, overdue, due today, expiring, team late).

## Time and read state
- "Today", "Yesterday", "N days ago" are counted from the demo clock (`TODAY`, rule RN-12), never from the system clock.
- The read ids are kept in the browser under `kora.react.notifread`, per account (role and email), at most 200 ids, ids that are gone are dropped. Nothing is written until a notification is read.
- The id of a notification includes what makes it a new fact (the rule version, the date, the run, the count), so a changed situation is unread again.

## Known limits
- The bell is in the sidebar footer only. On a phone it is in the menu opened from More; the topbar (SB-33) and the bottom bar do not show a count (a change of those would need a decision on SB-33).
- A rule deleted by its maker is no longer in the list; its notification comes from the activity log, which keeps 500 entries.
