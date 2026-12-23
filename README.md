# Flick FC

Turn-based flick table football for two phones.

Play: https://flick-fc-32fi.onrender.com

- **Aim:** touch a player, pull back, let go.
- **The ring:** if the ball is inside a player's ring, he kicks it along the yellow line. If not, the flick moves him, and the ring shows where he'll end up.
- **Turns:** 3 flicks each. A player can move once and kick once per turn. You have 45 seconds for each flick online.
- **Your keeper:** drag him along the goal line whenever the ball is still, on either player's turn. He dives from where you leave him. The defender sees who is lining up a shot, but not where it's going.
- **Out of play:** kick-ins, corners and goal kicks go to whoever didn't touch the ball last.
- **Fouls:** moving into an opponent before touching the ball gives away a free kick.
- **Match:** 24 turns with half time in the middle. If it's level, the next goal wins, for up to 6 more turns.

## Run it

    npm install
    npm start

`npm run check` plays whole matches between computer players and reports scores and problems.
The server replays every flick itself, so both phones always agree. Matches live in its memory; each phone also keeps a copy and restores it if the server restarts.
