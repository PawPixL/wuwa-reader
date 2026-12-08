# PawPixl WuWa Reader

A static page that reads a player's own Wuthering Waves screenshots on their device and saves a PawPixl WuWa roster file. The file is imported in My Roster on pawpixl.com.

- No server, no login, no tracking, no analytics. The page's Content-Security-Policy stops it from sending anything anywhere except loading its own files.
- Screenshots never leave the device. Text is read in the browser with Tesseract, shipped in `vendor/ocr/` (versions, checksums and licences in `vendor/ocr/VERSIONS.md`).
- English game text only. Single Echoes are not read (the game's Echo screen shows only totals). The player chooses the number of lit stat nodes. Anything that could not be read for sure is shown in a gold box to check before saving.
- Fan-made. Not affiliated with Kuro Games.

## Publish on GitHub Pages (owner only; nothing here publishes itself)

1. On GitHub, create a new **public** repository named `wuwa-reader` under the PawPixL account. No README, licence or .gitignore (the folder brings its own files).
2. Upload every file in this folder to the repository root: Add file › Upload files, drag in the folder's contents (including `.nojekyll` and the whole `vendor` folder), Commit changes.
3. Settings › Pages › Build and deployment › Source: "Deploy from a branch", branch `main`, folder `/ (root)`. Save.
4. After a minute or two the Reader is at `https://pawpixl.github.io/wuwa-reader/`.

All paths are relative, so it also works under any other project address. GitHub Pages on a free account needs the repository to be public. It is separate from the website repository: making `pawpixl-site` private does not affect it.

## Switching on the link in My Roster

The link and walkthrough in My Roster stay hidden until all four are true:

1. the Reader is deployed;
2. the live address works (opens, reads a screenshot, saves a file);
3. the owner has tested it on a real phone;
4. the owner explicitly approves.

Then the address goes into one line, `READER_URL` in the website's `wuwa-roster.js`, and the website is updated as usual.

## Updating the game database

`db.js` holds names and ids only (Resonators, weapons, Echoes, Sonata sets). Rebuild it from the published database when a game version adds any: `tools/reader_db.py <content/wuwa/db> db.js`.
