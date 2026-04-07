# 🌱 Rootbound

> **A cozy survival roguelite for iPhone.** Grow your roots deep into the earth. Survive the seasons.

![Rootbound App Icon](public/icon.png)

---

## About

Rootbound is a hand-crafted mobile survival roguelite built with **Phaser 3** and packaged for native iPhone via **Capacitor**. Guide a plant's root network through four seasons of environmental challenges — drought, frost, grubs, and more.

- 🌱 **Tap to grow** roots through layered soil biomes
- 💧 **Collect resources** — Water, Nitrogen, Phosphorus
- 🌿 **3 root types** — Tap Root, Fibrous, Lateral (each with unique traits)
- ❄️ **Seasonal hazards** — Frost (Winter), Drought (Summer), Grubs (all year)
- 🏆 **Seeds meta-progression** — Spend Sunlight between runs to upgrade permanently
- 🔊 **Procedural audio** — All 9 game sounds synthesized via Web Audio API (no files)
- 📳 **Native haptics** — Paired to every game event via `@capacitor/haptics`

---

## Tech Stack

| Layer | Technology |
|---|---|
| Game Engine | [Phaser 3](https://phaser.io/) (WebGL canvas) |
| Bundler | [Vite](https://vitejs.dev/) |
| Native iOS wrapper | [Capacitor](https://capacitorjs.com/) |
| Audio | Web Audio API (synthesized) |
| Haptics | `@capacitor/haptics` |
| Persistence | `localStorage` via `ProgressionSystem` |
| Rendering | Phaser Graphics API (vector, no sprites) |

---

## Project Structure

```
rootbound/
├── src/
│   ├── constants.js          # All game tuning values & data
│   ├── main.js               # Phaser game config + scene list
│   ├── scenes/
│   │   ├── BootScene.js      # Preloader
│   │   ├── MainMenuScene.js  # Animated main menu (HTML overlay buttons)
│   │   ├── GameScene.js      # Core gameplay loop
│   │   ├── UIScene.js        # HUD overlay (runs alongside GameScene)
│   │   ├── GameOverScene.js  # End-of-run stats + sunlight bank
│   │   └── UpgradeScene.js   # Seeds meta-progression shop
│   ├── systems/
│   │   ├── SoilSystem.js     # 12×80 procedural grid, fog of war
│   │   ├── RootSystem.js     # Root network graph (grow/prune)
│   │   ├── ResourceSystem.js # Water/Nitrogen/Phosphorus/Health
│   │   ├── SeasonSystem.js   # 4-season cycle with modifiers
│   │   ├── HazardSystem.js   # Grubs + Frost + Drought
│   │   ├── SoundSystem.js    # Web Audio synthesis + haptics
│   │   ├── RootTypeSystem.js # Tap/Fibrous/Lateral root modifiers
│   │   └── ProgressionSystem.js # localStorage seeds/sunlight
│   └── ui/
│       └── RootTypeBar.js    # HTML overlay root type selector
├── public/
│   └── icon.png              # 1024×1024 App Store icon
├── capacitor.config.json     # iOS build config
├── vite.config.js            # Build config
└── index.html                # iOS-optimized entry point
```

---

## Development

```bash
# Install dependencies
npm install

# Run dev server (http://localhost:8080)
npm run dev

# Production build
npm run build

# Sync to iOS Xcode project
npx cap sync ios

# Open Xcode
npx cap open ios
```

### First-time iOS setup

```bash
npx cap add ios   # Creates ios/ Xcode project
npx cap sync ios  # Copies dist/ into Xcode
npx cap open ios  # Opens Xcode
# Then: select iPhone 16 simulator, press ⌘R
```

---

## Game Systems

### Root Types
| Type | Cost | Absorption | Reveal | Special |
|---|---|---|---|---|
| 🌱 Tap Root | −30% | +20% Nitrogen | 1 cell | Cheapest growth |
| 🌿 Fibrous | base | +50% Water | 2 cells | Wide fog reveal |
| 🍃 Lateral | −15% | base | 1 cell | Skips hazard cells |

### Seasons
| Season | Hazard | Effect |
|---|---|---|
| 🌸 Spring | Grubs spawn | Baseline |
| ☀️ Summer | Drought zones | Water suppressed in heat cells |
| 🍂 Autumn | Grubs intensify | Faster spawn rate |
| ❄️ Winter | Frost spreads | Root nodes freeze, blocking growth |

### Seeds Shop (Meta-Progression)
10 upgradeable seeds (3 levels each) purchased with ☀️ Sunlight earned each run. Bonuses apply at run start and persist across sessions.

---

## Roadmap

- [x] Phase 1 — Core systems (soil, roots, resources, seasons, grubs)
- [x] Phase 2 — Hazards (frost, drought), root types, seeds shop, audio
- [x] Phase 3 — iOS build, safe areas, haptics, app icon, Xcode project
- [ ] Phase 4 — Game Center (achievements + leaderboards)
- [ ] Phase 4 — Game Controller support (MFi/Xbox/PlayStation)
- [ ] Phase 4 — Apple Arcade submission

---

## License

MIT — see [LICENSE](LICENSE)

---

*Built with ❤️ and lots of root vegetables.*
