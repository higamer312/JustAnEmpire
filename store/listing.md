# Chrome Web Store listing

Paste these fields into the **Store listing** tab in the
[Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).
The English listing is the only locale.

## Product details

| Field | Value |
| --- | --- |
| Item name | JustAnEmpire |
| Item summary | A calm study command center for Canvas, Google Calendar, Anki, Quizlet, and Knowt flashcards, with Pip. |
| Primary category | Education (alternate: Workflow & Planning) |
| Language | English |
| Homepage URL | https://github.com/higamer312/JustAnEmpire |
| Support URL | https://github.com/higamer312/JustAnEmpire/issues |
| Privacy policy URL | https://github.com/higamer312/JustAnEmpire/blob/main/store/privacy-policy.md |
| Mature content | No |

The item summary is not edited on this tab. The dashboard shows the
`description` from `manifest.json` (103 of the 132 allowed characters). To
change it, edit `public/manifest.json`, then run `bun run build` and
`bun run package` again. The manifest `name` ("JustAnEmpire", 12 characters)
and `short_name` are also within the store limits. `bun run package` fails if
the name is over 75 characters, the description is over 132 characters, or the
manifest version does not match `package.json`.

## Detailed description

Copy the text below into **Detailed description**.

```text
JustAnEmpire is a study command center for Chrome. It keeps your coursework, calendar, tasks, and flashcards in one calm place, with Pip the crowned eagle beside you.

Open the side panel from the toolbar icon to see what is due today, what is coming up, and what needs a first step. Chrome's new tab opens a quiet JustAnEmpire check-in with your next deadlines and a two-minute review. Everything is stored on your computer. There is no JustAnEmpire account, server, or analytics.

STUDY PANEL
- Smart views for Today, Upcoming, Inbox, Starred, and Completed, plus course lists that come from Canvas.
- Add tasks from the top of the panel. Use #tags for context and !high, !med, or !low for priority.
- Due dates, subtasks, notes, repeats, drag-and-drop ordering, a command palette (Ctrl K or Cmd K), and Undo toasts.
- The side panel and the new-tab page stay in sync on this computer.

NEW-TAB CHECK-IN
- Replaces Chrome's new tab with the next deadlines, a quick task recall, and up to two due flashcards.
- Shows a two-minute review so you can recall something before you browse.

FLASHCARDS
- Import decks from desktop Anki through the AnkiConnect add-on on this computer.
- Paste a Quizlet export to turn it into a deck.
- Read a Knowt PDF export on this device, or paste text from Knowt or another app. PDFs are never uploaded.
- Review with simple spacing boxes: Got it moves a card to 1, 3, 7, 16, then 35 days. Again brings it back in 10 minutes.
- Two sample decks let you try it before you import anything.

CANVAS AND GOOGLE CALENDAR (OPTIONAL)
- Canvas: enter your Canvas address and a personal access token to bring in active courses and assignments for the next 90 days, plus recent overdue work. Each assignment links back to Canvas.
- Google Calendar: connect with your own Google OAuth client ID to see upcoming events, and add any dated task to Google Calendar from its detail drawer.

PRIVACY
- No account, no server, no ads, and no analytics.
- Tasks, flashcards, and settings stay in Chrome's local storage on this computer.
- Canvas and Google tokens are stored only on this computer and are sent only to the Canvas server or Google API you connected.
- Removing the extension removes its local data. Export your tasks and decks first from Settings, Data.

GETTING STARTED
1. Pin JustAnEmpire to the toolbar and click the icon to open the study panel.
2. Open a new tab to see the check-in page.
3. Try the sample tasks and decks, or connect Canvas, Google Calendar, or Anki when you are ready.
4. To restore Chrome's default new tab, disable or remove JustAnEmpire from chrome://extensions.

Permissions: JustAnEmpire asks for storage, unlimited storage, identity (to open Google's sign-in window), and the side panel. It contacts only Google APIs, a local AnkiConnect address, and the one Canvas address you approve. It has no content scripts and does not read or change the pages you visit.

JustAnEmpire needs Chrome 116 or newer.
```

## Graphic assets

Upload these on the same **Store listing** tab. All screenshots show the built
extension with its own sample data.

| Asset | File | Size | What it shows |
| --- | --- | --- | --- |
| Store icon (in the ZIP) | `icons/icon128.png` from `dist/` | 128x128 PNG | Pip, the crowned eagle. The dashboard takes the icon from the package. |
| Screenshot 1 | `store/screenshots/01-study-panel.png` | 1280x800 PNG | The study panel with Today, Upcoming, courses, the next deadline, and the check-in card. |
| Screenshot 2 | `store/screenshots/02-flashcards.png` | 1280x800 PNG | The Flashcards drawer with the two sample decks and due counts. |
| Screenshot 3 | `store/screenshots/03-new-tab.png` | 1280x800 PNG | The new-tab check-in: next deadlines and a two-minute review. |
| Small promo tile | `store/promo/small-promo-440x280.png` | 440x280 PNG | Pip and the JustAnEmpire wordmark on the charcoal brand background. |

Screenshots 1-3 are optional in number (one is required, five is the maximum);
the small promo tile is optional but gives the listing more prominence. The
marquee image (1400x560) and a promo video are not provided. The store icon
inside the ZIP has no transparent padding, so the store adds its rounded frame.

## Other listing fields

- **Official URL**: leave empty unless a site is verified in Search Console
  for the publisher.
- **Content rating**: leave "Mature content" off.
- **Distribution**: free, public, all regions (see [README.md](README.md)).
