// AS-05 (2026-12-01): what the RM schedules is a Task, not an Activity. The signatures of the scenarios (baseline/golden) were recorded from the prototype with the old word; the page is read with the new one.
export const task = (s: string): string => s
  .replace(/\ban activity\b/g, 'a task').replace(/\bAn activity\b/g, 'A task').replace(/\bActivities\b/g, 'Tasks').replace(/\bactivities\b/g, 'tasks').replace(/\bActivity\b/g, 'Task').replace(/\bactivity\b/g, 'task');
