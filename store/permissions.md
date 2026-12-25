# Permission explanations

Paste these answers into the **Privacy practices** tab in the Chrome Web Store
Developer Dashboard. They match `public/manifest.json` for version 0.2.0.
If the manifest changes, update this file and upload the new version.

## Single purpose description

JustAnEmpire is a study command center for students. It brings coursework from
Canvas, events from Google Calendar, personal tasks, and flashcards from Anki,
Quizlet, and Knowt into one Chrome side panel and a new-tab check-in, so a
student can see what is due and review study material in one place. All data
stays on the student's device.

## Permission justifications

Each paragraph below goes in the matching field of the Permissions
justification section.

### storage

Saves the user's tasks, lists, tags, preferences, flashcard decks, review
progress, and integration settings in `chrome.storage.local`. The side panel
and the new-tab page share this local store so both show the same data, and
the data survives closing Chrome. Nothing is sent to the developer.

### unlimitedStorage

Imported flashcard decks can hold up to 1,500 cards each, and a student may
keep several decks. This permission removes the 10 MB local storage quota so
large decks and task data are not dropped. It does not collect any extra data.

### identity

Used only when the user clicks "Connect Google Calendar" in Settings.
`chrome.identity.launchWebAuthFlow` opens Google's own sign-in window for the
Google OAuth client ID that the user supplies, and returns the access token to
the side panel. The extension does not read the user's Chrome profile, email
address, or Chrome sync data through this permission.

### sidePanel

The main feature is the study panel that opens beside the current tab when the
user clicks the toolbar icon. `chrome.sidePanel` shows the extension's
`index.html` page in that panel.

### https://www.googleapis.com/\*

Calls the Google Calendar API with the user's OAuth access token to list
calendars, read events from today through the next 45 days, and create an
event when the user chooses "Add to Google Calendar". It also calls the OAuth
userinfo endpoint once to show the connected account's email address in
Settings. These requests return data only; no remote code is loaded.

### http://127.0.0.1/\* and http://localhost/\*

Talks to AnkiConnect, an add-on that runs inside desktop Anki on the user's own
computer. It is used only when the user chooses "Find decks", imports a deck,
or syncs a deck: `deckNames` lists decks, and `findCards` and `cardsInfo` read
card text. AnkiConnect serves plain HTTP on a local port, so HTTPS is not
available. The extension refuses non-local addresses for AnkiConnect, and this
traffic stays on the computer.

### https://\*/\* (optional host permission)

Not granted at install. When the user enters a Canvas address in
**Settings → Connections → Canvas** and clicks "Connect Canvas", the extension
calls `chrome.permissions.request` for that one origin only, for example
`https://school.instructure.com/*`. Chrome shows its standard prompt for that
site. The access is used to call the Canvas REST API for the user's profile
name, active courses, assignments, and calendar events with the personal
access token the user pasted. Without that click, the extension has no access
to Canvas or any other website.

## Remote code

Select **No, I am not using remote code.**

All JavaScript, the PDF.js worker, fonts, and images are bundled in the
uploaded package. The extension makes network requests for data only (Canvas
API, Google Calendar API, and the local AnkiConnect add-on). It never loads or
runs scripts from a remote location.

## Permissions the extension does not request

The manifest has no `tabs`, `history`, `bookmarks`, `cookies`, `webRequest`,
`downloads`, `management`, `scripting`, or `activeTab` permission. It has no
content scripts, no `externally_connectable` entry, and no
`web_accessible_resources`. It does not read or change the pages the user
visits.

Canvas, Google Calendar, and AnkiConnect stay off until the user connects
them. The built-in sample data works with only the four core permissions.
