# ShutEye

The house only moves when you're not looking. So stop looking.

A papercraft puzzle game, as a web prototype: two floors, eleven rooms, five house rules. Current version: v1.9 (shown on the title screen and in the pause menu; bump `VERSION` in `game.js` on every release).

Play: https://voodoovid.github.io/ShutEye/

One shift in three phases: **Day** (Front Desk, Kitchen: calm, you meet the Lodger, a paper crane), **Night** (Parlour, Dining Room: the Lodger is the Tenant and the House stops being straight with you ), **Dawn** (Long Hall: calm again, with small things wrong). The **Gentle** setting on the title screen and in the pause menu softens the frights: no stings, nothing creeps up while your eyes are shut, and at dawn the Lodger is itself again.

Two puzzles use the phone itself. At night, a card on the mantel is written to be read edge-on: it stays blank until the phone lies flat, and only reads when you sight along the screen (elsewhere, a slider tilts the card). At dawn there are two doors, and with headphones you can hear which one something is breathing behind, whatever the House tells you (a little light under that door is the clue without stereo).

Drag to look, press and hold to walk the way you are facing (let go to stop), tap a thing to use it. While walking, sliding the finger turns the view exactly as it does standing still, so left and right mean one thing; a second finger can look around too. The Kitchen and Dining Room share one puzzle idea: a door latched to a loose floorboard that only something heavy holds down, and things come straight at where you stand. What the House says in the dark is shown again when your eyes reopen and kept in the Ledger, with a chime when it has finished speaking, so the game can be played face-down. The House also fidgets: from the third blink in each room, things that no puzzle needs come and go while your eyes are shut, a little by day, a lot at night, and some only ever show in the corner of your eye. Everything else goes quiet while the House speaks.

## Upstairs (v1.8)

Through the Long Hall the shift goes on upstairs, and each room there runs on a rule the ground floor does not have. The Ledger names each rule once it is proven.

- **Landing** (day), **Neglect**: whatever has not been in view since your eyes last opened goes pale, then is put away, leaving an outline. Have the outline in view when you blink and it comes back. A wardrobe stands across the doorway only while somebody watches it.
- **Linen Room** (day), **Exchange**: the last two things you look at trade places. The key is under a glass dome.
- **Room Nine** (night), Neglect again, with the House lying about it: one Tenant fills the doorway, another is only an outline behind you, and the door goes if nobody watches it either.
- **Stairwell** (night), **Pour**: with your eyes shut the room leans the way the face-down phone leans (prop one edge up), and loose things slide until something stops them. Without a tilt sensor, hold the eye and slide that finger, or hold Space and press an arrow key.
- **Attic** (night), **Duration**: the lock is a clock that runs one hour a tick while your eyes are shut and runs back when you look. It opens at twelve and says five; something behind you steps on every tick. Count seven by ear. With sound off, the dark shows the count.
- **Box Room** (dawn), Exchange again: the door and its key are across a floor that is not there.

## The House's voice

The House's lines are pre-rendered by `tools/voice.js` with a neural voice (Piper, the VCTK British set, speaker p254, a deep southern English man), then roughened ("gravel"), given a little room echo and made loud, into one audio file per room under `voice/`, indexed by `voice/lines.js`. They play through Web Audio with their own gain and limiter so they carry on a phone speaker. Run `node tools/voice.js` after changing any spoken line (needs ffmpeg with libmp3lame and rubberband, `pip install piper-tts`, and the model files in `tools/models/`; the tool's header says where to get them). `GRAVEL=0|1|2` sets how rough it is (1 ships); `VOICE=flite` renders the old v1.8 synthetic voice. A line with no recording, or one that cannot play, falls back to the phone's own speech voice, and the pause menu row "House voice" switches between Natural (recorded) and Phone (the original device voice).

Voice credit: built with Piper from the CSTR VCTK Corpus (University of Edinburgh, CC BY 4.0), modified.

Made for iPhone first, held upright in one hand: open the link in Safari, tap Share, then "Add to Home Screen" to play full screen. Lay the phone face-down to shut your eyes. iPad and desktop also work.

Plain static files, no build step: `index.html`, `game.js` (engine, rooms, sound, voice), `art.js` (canvas-drawn paper textures), `three.min.js` (three.js r128).

## Updates

Open copies of the game update themselves. Every push to `main` runs `.github/workflows/stamp.yml`, which runs `tools/stamp.js` to write `version.json` (a fingerprint of every shipped file). `update.js` fetches that file every 15 seconds while the game is visible, and whenever it comes back to the front. When the fingerprint changes it downloads the new files, checks them against the stamp, and reloads at a safe moment: at once on the title or end screen, otherwise in the dark between rooms, with progress saved. Mid-room, the pause menu also offers an Update button. The pause menu shows the running build.

Do not edit `version.json` by hand. If you add a shipped file, add it to `FILES` in `tools/stamp.js`. The voice audio is the exception: each file is named by its own hash and listed in `voice/lines.js`, which is stamped.
