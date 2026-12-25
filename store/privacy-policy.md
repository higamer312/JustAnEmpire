# JustAnEmpire Privacy Policy

Last updated: December 25, 2026

JustAnEmpire is a Chrome extension that keeps coursework, calendar events,
tasks, and flashcards in one study panel and a new-tab check-in. This policy
explains what data the extension handles, how it is used, and what it shares.

**In short:** JustAnEmpire has no account, no server, and no analytics. The
developer does not collect, see, sell, or share your data. Everything the
extension stores stays in Chrome's local storage on your computer, except the
requests you ask it to send to Canvas, Google Calendar, or AnkiConnect.

## Data the extension handles

All of the following is stored in `chrome.storage.local` in your Chrome
profile on this computer. It is not sent to the developer.

- **Tasks and study data:** tasks, lists, tags, due dates, notes, subtasks,
  repeats, preferences, imported flashcard decks and cards, and review
  progress.
- **Canvas (optional):** the Canvas address you enter, your personal access
  token, your Canvas profile name, your active courses, and assignment details
  such as title, description, due date, points, and submitted state.
- **Google Calendar (optional):** your Google OAuth client ID, the access
  token from Google, the connected Google account's email address, the
  calendar you pick, and event details such as title, time, location,
  description, and link.
- **Anki (optional):** the local AnkiConnect address you enter and the deck
  and card text you import from desktop Anki.
- **Quizlet and Knowt imports:** the export text or Knowt PDF you choose is
  read in your browser; the PDF is not uploaded anywhere. The imported cards
  are stored locally.

## How the data is used

- To show your tasks, deadlines, calendar events, and flashcards in the side
  panel and the new-tab check-in.
- To sync with Canvas or Google Calendar when you press a connect or sync
  button, and to add an event to Google Calendar when you choose **Add to
  Google Calendar**.
- To import or refresh flashcard decks when you ask for it.

The extension does not use your data for advertising, profiling, or any
purpose other than these features.

## Network requests and sharing

The extension contacts only these places, and only for the features you use:

- **Your Canvas server**, at the address you enter and approve, using your
  Canvas token. Canvas receives the API requests needed for the sync (profile,
  active courses, assignment calendar events, and assignments). Canvas's own
  privacy policy applies to data it holds.
- **Google APIs** (`www.googleapis.com` and `accounts.google.com`), with the
  Google account you connect: to sign in, read your email address for display
  in Settings, list your calendars, read upcoming events, and create an event
  you ask for. Google's Privacy Policy applies to data Google holds.
- **AnkiConnect on your computer** (`127.0.0.1` or `localhost`), to list decks
  and read card text. This traffic stays on your computer.

The extension does not sell, rent, trade, or share your data with anyone
else. It has no content scripts, does not read or change the pages you visit,
and does not collect your browsing history.

## Remote code

All code in JustAnEmpire is bundled in the extension package. The extension
does not load or run remote code.

## Data retention and deletion

Your data stays on your computer until you delete it:

- In the extension, open **Settings → Data** to reset your data or replace it
  from a backup.
- To delete a connection, use **Disconnect** in **Settings → Connections**.
- Removing (uninstalling) the extension deletes its local storage. Disabling
  it keeps the data for when you enable it again.
- JSON exports you create are saved where you choose; delete them like any
  other file.

## Security

Data is kept in Chrome's extension-local storage on your computer. Connections
to Canvas and Google use HTTPS. AnkiConnect uses plain HTTP on `127.0.0.1` or
`localhost` because the add-on serves only local addresses; that traffic does
not leave your computer. The extension does not separately encrypt its local
storage.

## Chrome Web Store and Google API disclosures

JustAnEmpire's use of information received from Google APIs will adhere to the
[Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy),
including the Limited Use requirements.

JustAnEmpire's use of user data complies with the
[Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq),
including the Limited Use requirements. The extension does not use or transfer
user data for purposes unrelated to its single purpose, does not sell or
transfer user data to third parties, and does not use user data to determine
creditworthiness or for lending purposes.

## Children

JustAnEmpire is a study tool that shows no advertising and does not knowingly
collect personal information from anyone, including children under 13.

## Changes to this policy

If this policy changes, the new version will be posted at this address with a
new "Last updated" date.

## Contact

Questions about this policy? Open an issue at
https://github.com/higamer312/JustAnEmpire/issues.
