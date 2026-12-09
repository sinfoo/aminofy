<p align="center">
  <img src="assets/cover.jpg" alt="Aminofy: Plan, Study, Achieve" width="100%">
</p>

<h1 align="center">Aminofy</h1>

<p align="center">
  A study planner for Windows: timetable, tasks, objectives with milestones, and focus timers in one fast, offline app.
</p>

<p align="center">
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-6A4CF0">
  <img alt="Built with" src="https://img.shields.io/badge/built%20with-Tauri%202%20%C2%B7%20Rust%20%C2%B7%20React-2B1673">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-F5B423">
</p>

---

<p align="center"><img src="docs/today.png" alt="Today page" width="100%"></p>

## What it does

| | |
|---|---|
| **Today** | Your profile overview and one clear suggestion for what to study right now, with a single button to start. |
| **Timetable** | Day, week and month views. Weekly classes, one-off events, click a slot to add. *Plan my day* fills free time with study blocks for your open tasks. |
| **Tasks** | One-line quick add, steps, priorities, due dates, recurring tasks. List, Kanban board and Eisenhower matrix. |
| **Goals** | Exams, projects and goals with a deadline countdown, milestones and a study-hour target. |
| **Focus** | Pomodoro, Deep work, Ultradian, Sprint, Flowtime and custom rhythms. Full-screen focus, keep-on-top, background noise. |
| **Clock tools** | Stopwatch with laps, countdown, and alarms that repeat on chosen days. |
| **Habits** | Daily habits with streaks. |
| **Library** | Flashcards with spaced repetition, notes, a weighted grade tracker, and a library of study methods. |
| **Review** | A weekly review with subject targets and next week's top three, plus a two-line daily check-in. |
| **Progress** | Streak, weekly chart, 16-week heatmap, best hour of the day, time per subject, levels and achievements. |

The full list of 100 features and the daily flow is in [docs/FEATURES.md](docs/FEATURES.md).

<p align="center">
  <img src="docs/timetable.png" alt="Weekly timetable" width="49%">
  <img src="docs/focus.png" alt="Focus timer" width="49%">
</p>
<p align="center">
  <img src="docs/objectives.png" alt="Goals and milestones" width="49%">
  <img src="docs/progress.png" alt="Progress" width="49%">
</p>
<p align="center">
  <img src="docs/tasks.png" alt="Tasks" width="49%">
  <img src="docs/focus-dark.png" alt="Focus timer, dark theme" width="49%">
</p>

## Private by design

Everything is stored on your computer. There is no account, no server and no tracking, and the app works with no internet connection. The only thing it ever fetches is the newest version number from GitHub, to tell you when an update is out; you can turn that off in Settings. Use **Settings → Export backup** to save your data as a JSON file.

## Install

### Download

Get `Aminofy_0.4.0_x64-setup.exe` from the [latest release](https://github.com/sinfoo/aminofy/releases/latest) and run it. The installer is not code-signed yet, so Windows SmartScreen shows a warning: choose **More info → Run anyway**.

### Build from source

You need [Node.js 20+](https://nodejs.org), [Rust](https://rustup.rs) and the [Tauri prerequisites for Windows](https://tauri.app/start/prerequisites/) (Microsoft C++ Build Tools; WebView2 ships with Windows 11).

```powershell
git clone https://github.com/sinfoo/aminofy.git
cd aminofy
npm install
npm run tauri build
```

The installer is written to `src-tauri/target/release/bundle/nsis/`.

### Run in development

```powershell
npm run tauri dev
```

### Run the tests

```powershell
npm test
```

## Quick add

Type a task in one line from anywhere with <kbd>Ctrl</kbd> + <kbd>N</kbd>:

```
Past paper 2024 #math !high @fri ~3 *weekly
```

| Token | Meaning |
|---|---|
| `#math` | Subject (start of its name is enough) |
| `!high` `!med` `!low` | Priority |
| `@today` `@tomorrow` `@fri` `@2027-01-15` | Due date |
| `~3` | Planned focus rounds |
| `*daily` `*weekly` | Repeats |

## Keyboard

| Keys | Action |
|---|---|
| <kbd>Ctrl</kbd> + <kbd>K</kbd> | Search and commands |
| <kbd>Ctrl</kbd> + <kbd>N</kbd> | New task |
| <kbd>Ctrl</kbd> + <kbd>1</kbd> … <kbd>9</kbd> | Jump to a page |
| <kbd>Space</kbd> | Start or pause the focus timer |
| <kbd>Esc</kbd> | Close a dialog, leave full-screen focus |

## Under the hood

- **Shell:** [Tauri 2](https://tauri.app) (Rust). Small installer, low memory use, native Windows notifications.
- **Interface:** React 19 + TypeScript, bundled by Vite. Plain CSS, no UI framework.
- **State:** [Zustand](https://github.com/pmndrs/zustand), saved locally on every change.
- **Timers:** computed from wall-clock timestamps, so they stay exact when the window is minimised and survive a restart.
- **Sound:** chime and background noise are synthesised with the Web Audio API. No audio files are shipped.

```
src/
  lib.ts         pure helpers: dates, quick-add parser, day planner, spaced repetition
  lib.test.ts    tests for the above
  store.ts       data model, persistence, backup import/export
  engine.ts      focus timer, stopwatch, countdown, alarms, sound, notifications
  App.tsx        sidebar, top bar, command palette
  views/         one file per page
src-tauri/       Rust shell and Windows bundle settings
```

## Roadmap

System tray timer and global hotkey, alarms while the app is closed, `.ics` schedule import, attachments in notes, website blocking during focus rounds. See [Ideas for later](docs/FEATURES.md#ideas-for-later).

## License

[MIT](LICENSE)
