# Lantern Sky Range

A family target shooting game for Meta Quest. Blast a window open in your own room, then shoot through it into a bigger world. Four themes: Carnival, Reef, Space and Spooky.

**Play:** https://travisca4.github.io/target-shooter-VR/

- On the headset, open the link in Browser and choose **Play in my room**.
- On a computer, open the same link and click to shoot.

## Controls

| Control | What it does |
| --- | --- |
| Trigger (either hand) | Shoot |
| A or X | Put the window in front of you |
| Thumbstick forward or back | Move the window further or nearer |

## Points

Every theme has the same five targets in its own shapes, with the same sizes, speeds and points.

| Target | Carnival | Reef | Space | Spooky | Points |
| --- | --- | --- | --- | --- | --- |
| Rings | Bullseye | Bullseye | Bullseye | Bullseye | 50, 25 or 10 |
| Floaters | Balloon | Jellyfish | Planet | Ghost | 15 |
| Fast flyers | Saucer | Submarine | Saucer | Witch's hat | 40 |
| Rare gold | Star | Starfish | Star | Moon | 100 |
| Spiky grump | | | | | lose 30 |

Hits in a row multiply points: x2 at 5, x3 at 10, x4 at 20.

## High scores

Each level keeps its top five. When a score makes the table, shoot three letters and then END, or shoot a name used lately and then END. Shoot **High scores** on the menu to see the table. Scores are saved in the browser of the headset that played, and are not sent anywhere.

## Files

`game.js` is the game, with the settings that are easy to change at the top. `themes.js` holds the themes, and `shapes.js` the helpers that build them. There is no build step.
`three.module.js` and `three.core.js` are [three.js](https://threejs.org) 0.187.0 (MIT). `lilita.woff2` is Lilita One (SIL Open Font License).
