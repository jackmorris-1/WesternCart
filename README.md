# Dust Devil Derby

A Western horse racing party game. The laptop is the big screen. Phones are the reins.

## Play

```bash
npm install
npm start
```

Open http://localhost:3000 on the laptop.

- **Ride solo:** you against bots, on the keyboard.
- **Host a party:** shows a room code and a QR code. Up to 8 riders, any mix of phones, keyboard and bots.

Phones must be on the same Wi-Fi as the laptop. Scan the QR code, or go to the address on screen and type the code.

### Tilt steering (optional)

Thumb steering needs no setup. To tilt instead, open Controls on the phone and choose Tilt to steer.

Browsers only share tilt data with secure pages, so the phone page switches to a secure address served by your own laptop. The phone doesn't recognise that certificate and warns once:

- **iPhone:** Show Details, then "visit this website".
- **Android:** Advanced, then "Proceed".

Then tap Allow when it asks about motion. 

To avoid the warning, or to play with people on other networks, install `cloudflared` and run `npm run online`. This gives the game a temporary public web address while it runs, and anyone with that link and the room code can join.

## How to ride

| | Phone | Keyboard, rider 1 |
|---|---|---|
| Steer | Left thumb slider (or tilt) | A / D |
| Slide / jump | Bottom right | Space |
| Item | Top right | E |

- **Slide:** hold Slide through a corner, let go to burst out. Longer slides burst harder: blue, orange, gold.
- **Hug the barrel** at the inside of a corner while sliding to charge faster. Touch it and you slow down.
- **Hop:** tap Slide to clear logs. Clip one and you stumble.
- **Trick:** tap Slide in the air off a ramp for a boost on landing.
- **Slipstream:** tuck in behind another rider for a second or so.
- **Fast start:** press and hold Slide just before GO. Too early and your horse bucks.
- **Shield:** hold the item button to keep a horseshoe, tumbleweed, snake or dynamite behind you. Let go to throw it.
- **Shortcuts:** scrub is slow unless you're boosting, so save a carrot.

## Testing

- http://localhost:3000/lab shows the big screen and several phones in one window.
- `npm run fake-phones -- CODE 6` fills a room with six pretend phones.
- `npm test` runs races, rules and a seven-player network test.

## If phones can't connect

- Check both devices are on the same Wi-Fi. Guest networks often block devices from seeing each other.
- If macOS asks whether to let `node` accept incoming connections, or Chrome find devices on your local network, allow it.
- Port busy: `PORT=3100 TLS_PORT=3543 npm start`

## How it fits together

The race runs on the big screen's page (`public/js/host/session.js` and `public/js/shared/world.js`). Phones send steering 60 times a second straight to the laptop over WebRTC, and through the server if a direct link isn't possible. When the race is shown on a phone, the phone predicts its own horse so steering answers instantly. `CONTRACT.md` describes each module.

## Code map

`graphify-out/graph.html` is an interactive map of how the code fits together (open it in a browser). `graphify-out/GRAPH_REPORT.md` is the summary. Made with [Graphify](https://github.com/Graphify-Labs/graphify); refresh it with `graphify update .`.

## Credits

Horse model: ["Bay Horse" by vinish.dev](https://vinish.dev/free-3d-models/), CC BY 4.0, modified. Everything else is listed in `public/assets/CREDITS.md`.

Working on the code? Start with `HANDOFF.md`.
