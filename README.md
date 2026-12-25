# JustAnEmpire

A calm study command center that lives in Chrome. JustAnEmpire brings Canvas
assignments, Google Calendar events, your own to-dos, and flashcards from Anki,
Quizlet, and Knowt into one side panel, with Pip the crowned eagle keeping you
company. It uses the JustClick palette:
charcoal `#1E1E1E`, slate `#303033`, ivory `#FAEEDA`, ash `#BDB8AF`, Pip Gold
`#FEC63A`, and Tangerine `#FE8A22`.

No account, server, or analytics. Tasks and integration tokens stay in this
browser.

## What it does

- **Side panel**: click the JustAnEmpire toolbar icon to open the study panel
  next to any page. Smart views (Today, Upcoming, Inbox, Starred, Completed)
  sit beside your Canvas courses and Google Calendar feed.
- **New-tab check-in**: Chrome's new tab opens a quiet JustAnEmpire dashboard
  with the next deadlines and a two-minute recall card. This takes inspiration
  from StudyLib's new-tab extension, which turns a new tab into a short study
  review.
- **Flashcards**: import decks from desktop Anki (AnkiConnect), Quizlet export
  text, and Knowt PDF exports or pasted text. Review due cards in the panel, in
  the two-minute check-in, and on the new-tab page. Two sample decks let you try
  it before you import anything.
- **Pip**: the crowned eagle changes pose for greeting, idle, working, thinking,
  celebrating, confused, and sleeping states. Pip is decorative and has status
  text for assistive technology.
- **Canvas**: connect a Canvas instance URL and a personal access token. Sync
  active courses and assignments from the next 90 days (plus recent overdue
  work) into the panel. Canvas assignments keep a link back to Canvas.
- **Google Calendar**: connect with a Google OAuth Client ID. Sync upcoming
  events into the study list as calendar items, and push any dated task to
  Google Calendar from its detail drawer.
- **Task tools**: quick add with `#tag` and `!high`/`!med`/`!low`, due dates,
  priorities, subtasks, notes, repeats, stars, tags, lists, drag-and-drop,
  command palette, JSON import/export, and Undo toasts. Everything is saved
  locally in `chrome.storage.local` (or `localStorage` in the web preview).

The app starts with sample data so every screen is usable before you connect
anything. Reset or replace it from Settings at any time.

## Build and load the extension

Requirements: Chrome 116 or newer, plus Bun (or npm).

```sh
bun install
bun run build
```

The build writes the complete extension to `dist/`.

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Choose **Load unpacked** and select this project's `dist/` folder.
4. Pin **JustAnEmpire** to the toolbar. Click its icon to open the side panel.
5. Open a new tab to see the JustAnEmpire check-in page.

The manifest includes a stable public key, so the unpacked extension ID is:

```text
ngbddlobacnblidllmfpaioebpgnjdfh
```

Keep using the same `dist/` folder and key when you reload the extension.

### Package for the Chrome Web Store

```sh
bun run build
bun run package
```

`bun run package` checks the built extension and writes
`release/justanempire-<version>.zip` with `manifest.json` at the root of the
zip. The manifest inside the zip has no development `key` field, so the Chrome
Web Store assigns the extension ID on the first upload. See
[`store/README.md`](store/README.md) for the upload checklist, listing text,
permission explanations, privacy policy, and store images.

### Live preview (web)

```sh
bun run dev     # http://127.0.0.1:5173
bun run preview # serve the production build
```

The web preview is useful for UI work and sample data. Canvas may refuse
direct browser requests because of CORS, and Google sign-in needs the installed
extension. Use the extension build for live accounts.

## Connect Canvas

1. In Canvas, open **Account → Settings** and choose **+ New Access Token**.
   Give it a name such as "JustAnEmpire" and create it.
2. Copy the token (Canvas shows it once).
3. In JustAnEmpire, open **Settings → Connections → Canvas**.
4. Enter your Canvas address (for example `school.instructure.com`) and paste
   the token. Choose **Connect Canvas**.
5. Chrome asks for permission to access that Canvas site. Allow it so the side
   panel can call the Canvas API directly. Later syncs run from **Sync Canvas**
   in Settings or **Sync accounts** in the panel.

JustAnEmpire only requests access to the Canvas origin you enter. It reads your
profile name, active student courses, and assignment calendar events. The token
is stored in `chrome.storage.local` on this computer and is never sent anywhere
except your Canvas server.

Canvas endpoints used:

- `GET /api/v1/users/self/profile`
- `GET /api/v1/courses?enrollment_type=student&enrollment_state=active`
- `GET /api/v1/calendar_events?type=assignment&context_codes[]=course_…`
- Fallback: `GET /api/v1/courses/:id/assignments?bucket=upcoming`

## Connect Google Calendar

Google sign-in uses a Google OAuth **Web application** client. The client ID is
a public identifier, not a secret.

1. In [Google Cloud Console](https://console.cloud.google.com/), create or pick
   a project.
2. Under **APIs & Services → Library**, enable **Google Calendar API**.
3. Configure the **OAuth consent screen**. For personal use, choose External
   and add your own Google account under **Test users**.
4. Under **APIs & Services → Credentials**, create an OAuth client ID of type
   **Web application**.
5. Add this exact **Authorized redirect URI**:

   ```text
   https://ngbddlobacnblidllmfpaioebpgnjdfh.chromiumapp.org/oauth2
   ```

6. Copy the **Client ID**.
7. In JustAnEmpire, open **Settings → Connections → Google Calendar**, paste
   the Client ID, and choose **Connect Google Calendar**. Approve the Google
   consent screen. Your primary calendar syncs right away; pick another
   calendar in Settings and choose **Sync calendar** to switch.

The redirect URI above belongs to the unpacked build, whose ID is pinned by the
`key` field in the manifest. A copy installed from the Chrome Web Store has the
store's item ID instead. Open **Settings → Connections → Google Calendar** in
that copy to see and copy its redirect URI
(`https://<item-id>.chromiumapp.org/oauth2`), and add it to the same Google
Cloud OAuth client.

The extension asks for `openid email`,
`https://www.googleapis.com/auth/calendar.events`, and
`https://www.googleapis.com/auth/calendar.calendarlist.readonly`. Access tokens
expire after about an hour; reconnect when prompted. If the OAuth app is in
Testing mode, tokens also follow Google's testing-user limits.

Calendar events sync from today through the next 45 days into a
**Google Calendar** list, marked with a Calendar badge. Ticking one only changes
your local copy; it does not edit Google Calendar. To add a dated task or Canvas
assignment to Google Calendar, open the task's detail drawer and choose
**Add to Google Calendar**.

## Flashcards: Anki, Quizlet, and Knowt

Open **Flashcards** in the sidebar, the right rail, or the command palette to
see due counts, study a deck, and import decks. Due cards join the three-card
check-in: up to two due flashcards and one task-recall card. The check-in does
not reshuffle midway when you grade a card.

- **Got it** moves a new card to the next spacing box: 1 day, 3 days, 7 days,
  16 days, then 35 days.
- **Again** brings a card back in 10 minutes, resets its box to the start, and
  counts a lapse.

Review progress is saved in `chrome.storage.local`, and Anki sync keeps the
progress of cards whose Anki card id did not change.

### Anki (desktop + AnkiConnect)

1. In Anki, open **Tools → Add-ons → Get Add-ons**, enter `2055492159`, and
   restart Anki. This installs [AnkiConnect](https://ankiweb.net/shared/info/2055492159).
2. Keep desktop Anki open. In JustAnEmpire, open **Flashcards → Anki** and
   choose **Find decks**. The default address is `http://127.0.0.1:8765`.
3. Pick a deck and choose **Import deck**. A parent deck includes its subdecks.
   Card HTML is turned into plain text.
4. After you change cards in Anki, choose the sync button on the deck card.
   Sync refreshes card text, adds new cards, removes missing cards, and keeps
   review progress for cards with the same Anki card id.

AnkiConnect must be on a local `http://127.0.0.1` or `http://localhost`
address. HTTPS and remote addresses are refused because AnkiConnect runs on
this computer. Imports are capped at 1,500 cards per deck.

### Quizlet (export text)

Quizlet has no public API. JustAnEmpire reads the text from Quizlet's export.

1. Open the set in Quizlet and choose **Export** (or the three-dot menu →
   Export).
2. Copy the text. Tab-separated rows (`term<TAB>definition`) work best. Comma
   (CSV), semicolon rows, `term - definition`, `term | definition`, blank-line
   blocks, and two-line pairs also work.
3. In **Flashcards → Quizlet**, paste the text, check the preview, name the
   deck, and choose **Import**.

### Knowt (PDF export or text)

Knowt has no public API. The Knowt tab reads a PDF export on this device with
PDF.js; the file is not uploaded. It can also read pasted text or a `.txt` /
`.csv` file.

1. In Knowt, open the set and choose the three-dot menu → **Export as PDF**.
2. In **Flashcards → Knowt**, choose the PDF. JustAnEmpire reads a two-column
   card table, uses the first single-column row as the deck name, and shows a
   preview before import. PDFs are capped at 80 pages and 1,500 cards. The
   reader expects one card per table row; if a cell wraps onto several lines,
   use the pasted-text option instead.
3. If the PDF is not a two-column table, copy the cards from the PDF and paste
   them into the text box instead.

## Permissions

| Permission | Why JustAnEmpire uses it |
| --- | --- |
| `storage` | Save tasks, lists, tags, flashcards, and integration settings locally in `chrome.storage.local`. |
| `unlimitedStorage` | Keep large imported decks in `chrome.storage.local` without the 10 MB quota. |
| `identity` | Open Google's sign-in window and receive the Calendar token. |
| `sidePanel` | Show the main study panel beside the current tab. |
| `https://www.googleapis.com/*` | Read and create Google Calendar events with the user's token. |
| `http://127.0.0.1/*`, `http://localhost/*` | Talk to the AnkiConnect add-on on this computer. |
| Optional `https://*/*` | Requested at runtime only for the Canvas address you enter. |

The extension overrides Chrome's new tab with `newtab.html`. Remove or disable
the extension to restore Chrome's default new tab. Paste-ready permission
justifications for the Chrome Web Store are in
[`store/permissions.md`](store/permissions.md).

## Keyboard shortcuts

- `⌘K` / `Ctrl K`: command palette
- `N`: new task
- `/`: search
- `[`: show or hide the sidebar
- `Space` on a focused task: complete it
- `Alt ↑` / `Alt ↓`: move a focused task
- `Esc`: close the top sheet, menu, or dialog

In any task field, type `#tag` to add a tag and `!high`, `!med`, or `!low` to
set priority.

## Privacy and data

- Everything runs locally. There is no JustAnEmpire backend and no analytics.
- Canvas tokens, Google tokens, your AnkiConnect address, and your task and
  flashcard data live in `chrome.storage.local` (web preview: `localStorage`).
  JSON exports include tasks, lists, tags, preferences, and decks, but never
  integration tokens.
- The installed extension calls only Canvas origins you explicitly approve,
  Google API endpoints, and the local AnkiConnect address you enter. PDF
  exports are read in the browser and are never uploaded. Pip artwork and fonts
  are bundled for offline use.
- Removing the extension removes its local storage. Export your data first from
  **Settings → Data**.
- The public privacy policy for the store listing is in
  [`store/privacy-policy.md`](store/privacy-policy.md).

## Project layout

- `src/App.tsx`: side-panel shell, sync flow, and Pip state wiring.
- `src/newtab.tsx`, `src/newtab.css`: new-tab check-in page.
- `src/app/`: sidebar, task views, rows, drawer, quick review, and settings.
- `src/components/`: shared buttons, overlays, inputs, Pip, and brand marks.
- `src/lib/integrations.ts`: Canvas REST and Google Calendar API clients.
- `src/lib/flashcards.ts`: deck types, text parser, spaced review, and sync merge.
- `src/lib/flashcardClients.ts`: AnkiConnect client and Knowt PDF reader.
- `src/app/DecksSheet.tsx`, `src/app/DeckImporters.tsx`: flashcard drawer, study
  round, and Anki / Quizlet / Knowt import tabs.
- `src/lib/platform.ts`: Chrome extension APIs with web-preview fallbacks.
- `src/data.ts`, `src/app/store.ts`: types, seed data, reducer, and storage.
- `scripts/package.mjs`: checks `dist/` and writes the Chrome Web Store zip to
  `release/`.
- `store/`: Chrome Web Store listing, permission explanations, privacy policy,
  upload checklist, screenshots, and small promo tile.
- `public/manifest.json`, `public/background.js`: extension manifest and service
  worker.
- `public/brand/`, `public/pip/`, `public/icons/`: brand art, Pip expressions,
  and extension icons.

## Known limits

- Live Canvas sync and Google OAuth were not verified against a real account in
  this build; the network and UI paths are implemented but need your credentials
  to test end to end.
- Anki import and sync were verified with a local AnkiConnect stand-in, not a
  live Anki install. Quizlet and Knowt import were verified with export-format
  text and a sample Knowt-style PDF, not live sets. Quizlet and Knowt have no
  public API, so both rely on export files you provide.
- Anki card text is imported once as plain text. Anki review scheduling is not
  copied; JustAnEmpire keeps its own simple spacing boxes.
- Canvas CORS can block the web preview; the installed extension uses host
  permissions and does not depend on Canvas CORS headers.
- Google OAuth in Testing mode needs your Google account listed as a test user.
- Calendar sync is one-way for events (import) and one-way for pushes (create);
  edits and deletes in Google Calendar are not mirrored back.
- The Chrome Web Store package and listing files are ready, but the item has
  not been uploaded or reviewed by Google. Follow `store/README.md` to upload
  it.
