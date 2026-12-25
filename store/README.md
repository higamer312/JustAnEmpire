# Chrome Web Store upload guide

Everything needed for the first upload is in this folder or is made by
`bun run package`. The upload itself is done by the account owner in the
[Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole);
nobody else can submit the item.

Files in this folder:

- [`listing.md`](listing.md): paste-ready store listing text and image list.
- [`permissions.md`](permissions.md): single purpose, permission
  justifications, and the remote code answer.
- [`privacy-policy.md`](privacy-policy.md): the public privacy policy for the
  privacy policy URL field.
- `screenshots/`: three 1280x800 screenshots of the built extension.
- `promo/small-promo-440x280.png`: small promotional tile.

## 1. Build and package

```sh
bun install
bun run build
bun run package
```

`bun run package` checks `dist/` and writes
`release/justanempire-<version>.zip`:

- `manifest.json` is at the root of the ZIP, as the store requires.
- The manifest's files are present: service worker, side panel page, new-tab
  page, and icons.
- `manifest.json` `version` matches `package.json`.
- The manifest name is 75 characters or fewer, the description is 132
  characters or fewer, and `icons["128"]` is a 128x128 PNG (the store
  requirements checked before upload).
- Hidden files and `.map` files are refused.
- The development `key` field is removed from the manifest inside the ZIP.
  The unpacked build in `dist/` keeps it.

`release/` is ignored by git, so only upload the ZIP from your machine.

## 2. Upload the ZIP as a draft

1. Register a Chrome Web Store developer account (one-time fee) and turn on
   2-Step Verification if you have not done so.
2. In the dashboard choose **Add new item** and upload
   `release/justanempire-<version>.zip`. Keep the item as a draft.
3. Open the **Package** tab and note the **Item ID**.

### Extension ID and the Google sign-in redirect URI

The unpacked build pins its ID `ngbddlobacnblidllmfpaioebpgnjdfh` with the
`key` field in `public/manifest.json`. The store ZIP does not include that
field, so the Chrome Web Store assigns the item its own ID on the first upload.

- In the store copy, open **Settings → Connections → Google Calendar**. The
  redirect URI shown there uses the store item ID:
  `https://<item-id>.chromiumapp.org/oauth2`. Add that URI to the Google Cloud
  OAuth client (type **Web application**) that the account uses. Each user
  supplies their own OAuth client ID.
- Optional: to make the unpacked development build use the store's ID, open the
  dashboard **Package** tab, click **View public key**, copy the text between
  the BEGIN and END lines, remove the line breaks, and replace `key` in
  `public/manifest.json` with it. Then reload the unpacked extension and update
  the redirect URI in `README.md`. `bun run package` still removes `key` from
  the store ZIP, so the store package stays valid.

## 3. Store listing tab

Fill the fields from [`listing.md`](listing.md):

- **Detailed description**: copy the text block.
- **Category**: Education (or Workflow & Planning).
- **Language**: English.
- **Homepage URL**: `https://github.com/higamer312/JustAnEmpire`.
- **Support URL**: `https://github.com/higamer312/JustAnEmpire/issues`.
- **Graphics**: upload the three screenshots from `store/screenshots/` and
  the small promo tile `store/promo/small-promo-440x280.png`. The 128x128 store
  icon comes from `icons/icon128.png` inside the uploaded ZIP.

## 4. Privacy practices tab

Use [`permissions.md`](permissions.md) for the single purpose description and
for each permission justification, including the optional `https://*/*` host
permission. For **Remote code**, select **No, I am not using remote code.**

### Data usage

The extension stores data only on the user's computer and sends it only to
services the user connects, but Chrome Web Store policy requires disclosing
data that is handled locally too. Recommended ticks:

- **Personally identifiable information**: Canvas profile name, Google account
  email address, and the Canvas address.
- **Authentication information**: the Canvas personal access token and the
  Google OAuth access token, both stored locally.
- **Website content**: course, assignment, calendar event, and flashcard text
  fetched from connected services or read from files the user imports.

Leave unticked: health information, financial and payment information,
personal communications, location, web history, and user activity. JustAnEmpire
handles none of those; it has no analytics, does not record browsing, and does
not read pages.

Some dashboard versions ask a follow-up for each ticked type: "used locally
only" or "transferred off the device". Answer per type:

- **Personally identifiable information:** used locally only. The Canvas
  profile name and Google account email come from the services the user
  connects and stay on the device.
- **Authentication information:** transferred only to the service the user
  connects: the Canvas token to their Canvas server, the Google token to Google
  APIs.
- **Website content:** read from the connected service or imported files and
  stored locally; a task title and note go to Google Calendar only when the
  user chooses "Add to Google Calendar".

Nothing is sent to the developer, and AnkiConnect traffic stays on the user's
computer. If the dashboard's options have different names, pick the one that
matches these facts.

### Certification

Tick every certification box. They confirm that the extension does not sell or
transfer user data to third parties, does not use or transfer user data for
purposes unrelated to its single purpose, and does not use user data to
determine creditworthiness or for lending purposes. All three are true for this
extension.

### Privacy policy URL

```text
https://github.com/higamer312/JustAnEmpire/blob/main/store/privacy-policy.md
```

This link works after this folder is merged into `main`. The policy includes
the Limited Use statements for both the Chrome Web Store and Google API
Services policies. If you prefer a dedicated page, publish
`privacy-policy.md` on any public site you control and use that URL instead.

## 5. Distribution and test instructions

- **Distribution**: free, public visibility, all regions where the Chrome Web
  Store is available. Do not mark it as mature content.
- **Test instructions**: paste the text below in the dashboard's test
  instructions field if the dashboard asks for it (features that need a
  Canvas, Google, or Anki account are optional and use sample data otherwise).

```text
JustAnEmpire works with built-in sample data. No login, account, or credentials are needed to test it.

1. Click the JustAnEmpire toolbar icon to open the side panel. The Today view shows sample tasks, Canvas course lists, and the Quick check-in card. Add a task with the field at the top, complete it with the round check box, and try the command palette with Ctrl K (Cmd K on a Mac).
2. Open a new tab. Chrome shows the JustAnEmpire check-in page with the next deadlines and a 2-minute review. Choose "Reveal answer" and grade the card.
3. In the side panel, click Flashcards. Two sample decks are ready: choose "Study due" to review a card, or open the import tabs for Anki, Quizlet, and Knowt. Quizlet and Knowt accept pasted export text; Anki needs desktop Anki with the AnkiConnect add-on (optional).
4. Canvas and Google Calendar connections are optional and require the user's own Canvas token or Google OAuth client ID. Without them, sample Canvas and Calendar items are shown. Settings → Data can reset the sample data.

Source code: https://github.com/higamer312/JustAnEmpire
```

## 6. Submit

Check that the packaged version is the one you want (0.2.0 for the first upload),
then choose **Submit for review**. Google reviews the item before it appears in
the store.

If the review asks for changes and you change the code, raise `version` in both
`public/manifest.json` and `package.json` to a higher number first, then run
`bun run build && bun run package` and upload the new ZIP. The store rejects an
upload whose version is not higher than the version already uploaded, even when
the earlier package was only a draft or was rejected. If you only change listing
text or privacy answers, edit them in the dashboard and submit again.

## Later updates

1. Raise `version` in both `public/manifest.json` and `package.json` to the same
   higher number (for example `0.2.1`). The store rejects a version that is not
   higher than the published one.
2. If the summary changes, edit `description` in `public/manifest.json` (132
   characters at most) and update `store/listing.md`.
3. Run `bun run build && bun run package`.
4. In the dashboard open the item, go to **Package**, choose **Upload new
   package**, pick the new ZIP, then submit for review.
