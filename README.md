# Flick FC

Turn-based flick table football for two phones.

Play: https://flick-fc-32fi.onrender.com

- **Aim:** touch a player, pull back, let go. The line shows where the player and the ball will go, including the bounce off the first thing it hits.
- **Turns:** flick up to 3 different players, then it's your friend's turn. You have 45 seconds for each flick online.
- **Out of play:** kick-ins, corners and goal kicks go to whoever didn't touch the ball last.
- **Fouls:** hitting an opponent before the ball gives away a free kick.
- **Keepers** move by themselves, so the line shows the shot but doesn't promise a goal.
- **Match:** 24 turns with half time in the middle. If it's level, the next goal wins, for up to 6 more turns.

## Run it

    npm install
    npm start

`npm run check` plays whole matches between computer players and reports scores and problems.
The server replays every flick itself, so both phones always agree. Matches live in its memory; each phone also keeps a copy and restores it if the server restarts.
