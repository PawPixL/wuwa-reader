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

## Updating the game database (each new game version)

`db.js` holds names and ids only (Resonators, weapons, Echoes, Sonata sets, Echo stat rules). The recognition engine (`wuwa-scan.js`,
`reader.js`, `vendor/ocr/`) never needs rebuilding for a new game version; only `db.js` changes.

1. In the Studio, update the WuWa game data as usual (Game Data › Update, approved by you) and publish it, so the website has the new
   `content/wuwa/db/` files.
2. Rebuild `db.js` from those published files: `tools/reader_db.py <website>/content/wuwa/db db.js`. It prints the counts and the
   database version (for example `{'resonators': 61, ...} 2026-12-03-r38e`). Checked in Task 16: from today's published database it
   gives the deployed `db.js` byte for byte.
3. Compare: only `db.js` should differ from the deployed folder. If anything else differs, stop.
4. Test on the reference screenshots (`tests/t13a/real_shots.py <this folder> <screenshots> <out>`): no value wrong without a gold box.
5. Upload only `db.js` to the `wuwa-reader` repository (Add file › Upload files, Commit). The footer then shows the new database version.

A new Resonator whose name the screenshots show is recognised as soon as `db.js` has it. A new stat or a new screen layout is not a
database update: that needs a change to `wuwa-scan.js` and a full test.

## What changed in the Task 17 update (prepared, not deployed)
- **Fixing a reading without starting over.** Each screenshot has Replace and Remove. More screenshots can be added at any time. Only new or replaced pictures are read; everything already read, and every value you changed by hand, is kept.
- **Which picture to replace.** Each screenshot says what could not be read on it. A picture the Reader doesn't recognise can be labelled with its screen. Nothing is filled in from a labelled picture; you choose the value yourself.
- **Better Forte and Resonance Chain reading.** A Forte level the first passes can't read gets a close second look. It is accepted only as a complete "Lv.N/10" that two of three brightness settings agree on. A cropped Resonance Chain screenshot without its heading is recognised by its "Activated" button. The lit-node count is still a best guess that you check.
- **Stat nodes, column by column**, as in the Build Lab: none, lower only, or both above each of Normal Attack, Resonance Skill, Resonance Liberation and Intro Skill. They stay highlighted until all four are chosen. The file stores the count and the columns (`nodes.stat` and `nodes.cols`), and older PawPixl versions still read the count.
- **Own tab only.** The Reader runs only when it is opened directly, not inside a frame on another site.
- Still no network call, the same Content-Security-Policy, and the same `db.js`.
