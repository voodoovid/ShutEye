# ShutEye

The house only moves when you're not looking. So stop looking.

A papercraft puzzle game. This is the Chapter 1 web prototype: three rooms, about ten minutes.

Play: https://voodoovid.github.io/ShutEye/

One shift in three phases, one per room: **Day** (calm, you meet the Lodger, a paper crane), **Night** (the Lodger is the Tenant and the House stops being straight with you), **Dawn** (calm again, with small things wrong). The **Gentle** setting on the title screen and in the pause menu softens the frights: no stings, nothing creeps up while your eyes are shut, and at dawn the Lodger is itself again.

Two puzzles use the phone itself. At night, a card on the mantel is written to be read edge-on: it stays blank until the phone lies flat, and only reads when you sight along the screen (elsewhere, a slider tilts the card). At dawn there are two doors, and with headphones you can hear which one something is breathing behind, whatever the House tells you (a little light under that door is the clue without stereo).

Made for iPhone first, held upright in one hand: open the link in Safari, tap Share, then "Add to Home Screen" to play full screen. Lay the phone face-down to shut your eyes. iPad and desktop also work.

Plain static files, no build step: `index.html`, `game.js` (engine, rooms, sound, voice), `art.js` (canvas-drawn paper textures), `three.min.js` (three.js r128).
