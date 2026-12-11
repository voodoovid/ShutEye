# ShutEye

The house only moves when you're not looking. So stop looking.

A papercraft puzzle game. This is Chapter 1, the ground floor, as a web prototype: five rooms, about fifteen minutes. Current version: v1.7 (shown on the title screen and in the pause menu; bump `VERSION` in `game.js` on every release).

Play: https://voodoovid.github.io/ShutEye/

One shift in three phases: **Day** (Front Desk, Kitchen: calm, you meet the Lodger, a paper crane), **Night** (Parlour, Dining Room: the Lodger is the Tenant and the House stops being straight with you ), **Dawn** (Long Hall: calm again, with small things wrong). The **Gentle** setting on the title screen and in the pause menu softens the frights: no stings, nothing creeps up while your eyes are shut, and at dawn the Lodger is itself again.

Two puzzles use the phone itself. At night, a card on the mantel is written to be read edge-on: it stays blank until the phone lies flat, and only reads when you sight along the screen (elsewhere, a slider tilts the card). At dawn there are two doors, and with headphones you can hear which one something is breathing behind, whatever the House tells you (a little light under that door is the clue without stereo).

Drag to look, press and hold to walk the way your finger points (let go to stop), tap a thing to use it. While walking, the view swings toward your finger, so holding it off to one side steers; a second finger can look around. The Kitchen and Dining Room share one puzzle idea: a door latched to a loose floorboard that only something heavy holds down, and things come straight at where you stand. What the House says in the dark is shown again when your eyes reopen and kept in the Ledger, with a chime when it has finished speaking, so the game can be played face-down. The House also fidgets: from the third blink in each room, things that no puzzle needs come and go while your eyes are shut, a little by day, a lot at night, and some only ever show in the corner of your eye. Everything else goes quiet while the House speaks.

Made for iPhone first, held upright in one hand: open the link in Safari, tap Share, then "Add to Home Screen" to play full screen. Lay the phone face-down to shut your eyes. iPad and desktop also work.

Plain static files, no build step: `index.html`, `game.js` (engine, rooms, sound, voice), `art.js` (canvas-drawn paper textures), `three.min.js` (three.js r128).

## Updates

Open copies of the game update themselves. Every push to `main` runs `.github/workflows/stamp.yml`, which runs `tools/stamp.js` to write `version.json` (a fingerprint of every shipped file). `update.js` fetches that file every 15 seconds while the game is visible, and whenever it comes back to the front. When the fingerprint changes it downloads the new files, checks them against the stamp, and reloads at a safe moment: at once on the title or end screen, otherwise in the dark between rooms, with progress saved. Mid-room, the pause menu also offers an Update button. The pause menu shows the running build.

Do not edit `version.json` by hand. If you add a shipped file, add it to `FILES` in `tools/stamp.js`.
