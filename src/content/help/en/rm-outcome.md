---
id: rm-outcome
title: Record the result of a task
roles: [rm]
topic: flow
order: 40
related: [rm-execution, rm-take-action]
checked: 2.201.0
---
After you contact the customer, open **My Tasks**, choose the task and **Complete Task**. Pick the outcome:

| Outcome | Use it when |
|---|---|
| Interested | The customer wants to know more or to go ahead. |
| Not Interested | The customer declines this offer. |
| Need More Information | The customer asks for details before deciding. |
| No Response | The customer could not be reached. |
| Customer agreed | The customer agreed to an order (a purchase, a sale or another request). An execution request follows. |
| Follow-up Required | A next step is needed on a set date. |

For **Follow-up Required** you must give the date; you can also pick the time the customer asked for, and Kora creates the follow-up task for that day and time (09:00 when you give no time).

When the customer does not agree yet (Not Interested, Need More Information, No Response, Follow-up Required) you can pick the **reason** they gave, for example "Not a good time (busy)" or "No need yet". It is optional and takes one tap. Pick only what the customer said; never write personal circumstances.

Record every outcome: Analytics counts completed tasks, so an unrecorded contact makes your numbers wrong.

After you save, the task shows its outcome in the **Outcome** column of My Tasks, and **View outcome** (in place of Complete) opens what you recorded without leaving the list. The same outcomes are on the opportunity.

**The quiet period.** For some days after an outcome Kora leaves the customer alone and does not make a new opportunity of the same type (for example 90 days after Not Interested, 14 after No Response). The drawer View outcome shows **Quiet until**. The days come from a default the Administrator sets on the page Quiet period, or from the Signal rule that made the opportunity when that rule has its own days; the opportunity shows which one under Quiet period.
