# Aminofy: features and flow

## How a day flows

1. **Open the app → Today.** Greeting, today's focus ring, what is next on the timetable, what is due, how far each objective is.
2. **Plan.** Press *Plan my day* in the timetable. Open tasks are placed into the free gaps between classes, most important first.
3. **Focus.** Press play on a task. The timer runs in the top bar on every page; the round is logged to that task and its subject when it ends.
4. **Break.** The app switches to a break, suggests what to do with it, and counts rounds toward a long break.
5. **Review.** Rate the round, tick habits, write two lines in the end-of-day review.
6. **Look back.** Progress shows the streak, weekly hours, best hour of the day, time per subject and unlocked achievements.

Objectives sit above all of this: each has a deadline, milestones and an optional study-hour target that fills up as you focus on its subject.

## The 100 features

All of these are in the app today.

### Focus timers
1. Pomodoro rounds (25 / 5) with a progress ring
2. Deep work preset (50 / 10)
3. Steady preset (52 / 17)
4. Class period preset (45 / 15)
5. Ultradian preset (90 / 20)
6. Sprint preset (15 / 3)
7. Flowtime: count up, stop when focus fades, break is a fifth of the time worked
8. Custom preset with your own focus, short-break and long-break lengths
9. Long break after a configurable number of rounds, with round dots on the dial
10. Optional auto-start of the next phase
11. Skip the current phase; partial focus time over one minute is still logged
12. Add five minutes to a running round
13. Link a round to a task; the task's round counter goes up
14. Link a round to a subject when no task is chosen
15. Distraction counter per round
16. Rate your focus (1 to 5) after each round
17. Break suggestions that rotate each round
18. Full-screen focus: the dial with nothing else on screen, opened whenever a round starts from a task
19. Keep the window on top of other apps
20. Timer pill in the top bar on every page, with start and pause
21. Remaining time in the window title
22. Space bar starts and pauses from anywhere
23. Timer survives closing and reopening the app (timestamps, not ticks)
24. Today's rounds list with delete and undo

### Stopwatch, countdown, alarms
25. Stopwatch with hundredths
26. Laps with split time, total time, fastest and slowest markers
27. Countdown with ten quick lengths from 1 minute to 2 hours
28. Countdown with any custom length up to 10 hours
29. Alarms with label
30. Alarms repeating on chosen weekdays, or ringing once
31. Chime generated in-app (no sound files), with a test button
32. Windows notifications for rounds, countdowns and alarms
33. Background sound: brown, pink, white noise and rain, with volume

### Tasks
34. One-line quick add from any page (Ctrl+N)
35. Quick-add shortcuts: `#subject`, `!high`, `@fri`, `@2027-01-15`, `~3` rounds, `*weekly`
36. Subject, priority, due date and planned focus rounds per task
37. Steps (subtasks) with their own checkboxes
38. Notes per task
39. Recurring tasks, daily or weekly; completing one creates the next
40. Filters: today, upcoming, all open, done, each with a count
41. Filter by title
42. Sort by due date, priority or newest
43. Overdue and due-today highlighting
44. Kanban board: to do, in progress, done, with drag and drop
45. Eisenhower matrix built from priority and due date
46. Start a focus round straight from a task
47. Planned versus done focus rounds on every task
48. Clear all completed tasks, with undo
49. Undo for every delete

### Objectives and milestones
50. Objectives with a deadline and days-left countdown
51. Three kinds: goal, exam, project
52. Milestones with their own dates and checkboxes
53. Progress ring driven by milestones
54. Study-hour target, filled by focus time on the objective's subject
55. "Why it matters" line on each card
56. Overdue and due-soon colouring
57. Mark as reached, with confetti, and a separate "Reached" list
58. Objective progress on the Today page

### Timetable
59. Day view
60. Week view
61. Month view
62. Weekly repeating classes
63. One-off events
64. Event types: class, study block, exam, other
65. Room or place on each event
66. Colour by subject
67. Click any empty slot to create an event at that time, or drag a block to another time or day (with undo)
68. Current-time line
69. Previous, next and Today navigation, and a grid zoom: 1 hour or 30 minutes per row
70. Overlapping events shown side by side, with an overlap warning when saving
71. Task due dates, objective deadlines and milestones on the month grid
72. "Due this day" panel in day view
73. Plan my day: fills free time with study blocks for your open tasks, with undo
74. Reminder notification ten minutes before each event
75. Configurable first and last hour
76. Print the timetable

### Subjects
77. Subjects with colours
78. Weekly hour target per subject, tracked in Progress

### Habits
79. Daily habits with a seven-day grid
80. Streak per habit
81. Tick today's habits from the Today page

### Study tools
82. Flashcards organised in decks
83. Spaced repetition with five Leitner boxes (1, 2, 4, 8, 16 days)
84. Browse and delete cards per deck
85. Notes with subject, search, word count and autosave
86. Grade tracker with weights
87. Weighted average overall and per subject, as a percentage and out of 20
88. Library of ten study methods with steps, some with a one-click timer rhythm
89. Study tip of the day

### Progress
90. Daily focus goal ring
91. Study streak in the top bar
92. Last-seven-days chart
93. Sixteen-week heatmap
94. Best hour of the day
95. Time per subject, all time and this week
96. XP, levels and thirteen achievements
97. Export focus history as CSV

### App
98. Light, dark and system themes with six accent colours
99. Command palette (Ctrl+K), page shortcuts (Ctrl+1 to 9), collapsible sidebar
100. Local-first: no account, works offline, JSON backup export and import, example data on first run, end-of-day review, update check with a download link

## Ideas for later

Not built yet. Roughly in the order they would be worth doing.

- System tray icon with the running timer, and a global hotkey to start and pause
- Start with Windows and ring alarms while the app is closed
- Import a class schedule from an `.ics` file
- Attach PDFs and images to notes and tasks
- Rich-text or Markdown notes
- Block distracting websites during focus rounds
- Calendar sync (CalDAV, Google Calendar)
- Encrypted sync between devices
- Bring your own music: play a local folder during rounds
- Study rooms: focus together with friends over the local network
- Exam simulator: sectioned timer with per-question laps saved to a report
- Weekly summary as an image to share
- macOS, Linux and Android builds
