# FluxTab: Adaptive Browser Workspace

[![Live Demo](https://img.shields.io/badge/Live_Demo-View_Here-success?style=flat&logo=vercel&logoColor=white)](https://flux-tab.vercel.app/)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat&logo=tailwind-css&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=flat&logo=three.js&logoColor=white)

FluxTab is an open-source, customizable browser start page and personal dashboard built on a freeform responsive canvas. Arrange multi-style widgets anywhere on screen, switch between workspace profiles in a keystroke, adapt your entire UI palette to your wallpaper, and even build or import sandboxed custom widgets.

---

## 📸 Workspace Previews

### Smoked Glass Focus *(Default)*
*Violet Horizon dotted canvas with a smoked-glass pill searchbar, frameless 3D tilt clock with long date, 7-day habit grid, breathing 3D orb, and smoked app dock.*

![FluxTab Smoked Glass Focus Workspace](docs/screenshots/smoked-glass-focus.png)

### Obsidian Rose (`Alt+2`)
*Dark rose-accented smoked-glass layout with a 3D tilt clock, pill searchbar, interactive 3D gyro anchor, Markdown notes, Pomodoro focus ring, World Time strip, 7-day habit tracker, and Lucide app dock.*

![FluxTab Obsidian Rose Workspace](docs/screenshots/obsidian-rose.png)

### Minimal Frameless (`Alt+3`)
*Zero-chrome Aurora Borealis workspace featuring an underline searchbar, minimal hero clock, frameless quick-thought pad, and clean favicon dock.*

![FluxTab Minimal Frameless Profile](docs/screenshots/minimal-frameless.png)

---

## 🆕 Recent Updates

- **Three Built-In Profiles Out of the Box:** Fresh workspaces now launch directly into **Smoked Glass Focus** (featuring a frameless 3D tilt clock with long date format and hidden mode toggle), with **Obsidian Rose** (`Alt+2`) and **Minimal Frameless** (`Alt+3`) preloaded on the workspace.
- **Multi-Style Widget Variants:**
  - **Clock & Focus:** Digital, Minimal Hero, CSS 3D Tilt, Split-Flap, Analog Dial (`classic`, `bauhaus`, `ticks`), Focus Ring Pomodoro timer, and multi-timezone World Strip.
  - **Notepad:** Glass Pad, Sticky Note, live-preview Markdown, and line-numbered Code scratchpad.
  - **Checklist:** Standard List, Compact, 7-day Habit Streak Grid, and Split Todo/Done board.
  - **Smart Searchbar:** Card, Pill, Underline, and Command Bar styles with configurable engine snippets (`yt`, `g`, `b`, `wk`, etc.).
  - **App Dock & Links:** Horizontal/vertical App Dock with hover magnification plus Icon Tile and Minimal Text links supporting Favicons, Lucide icons, and Emoji.
  - **3D Interactive Anchor:** WebGL/Three.js Gyro & Orb widgets with interactive orbit and speed controls.
- **Responsive Anchoring & Magnetic Snapping:** Widgets pin cleanly to viewport edges or centers across screen sizes, with magnetic alignment guides, optional snap grid (`8px` / `16px` / `24px`), per-widget container modes (`smoked`, `glass`, `frameless`, etc.), and `Ctrl+Z` / `Ctrl+Shift+Z` undo/redo history.
- **Dynamic Theme & Wallpaper Engine:** 7 curated gradient presets, custom wallpaper upload with in-browser Canvas palette extraction, zoom/position/dim/blur tuning, dot/grid overlays, 6 typography presets, and IndexedDB blob caching.
- **Quick Command Palette & Shortcuts:** Press `Ctrl+K` / `Cmd+K` to search actions, spawn widgets, switch profiles, or apply starter presets (**Minimal Frameless**, **Smoked Glass Focus**, **Developer Command Center**).
- **Sandboxed Custom / Developer Widgets:** Import `.fluxwidget.json` or standalone HTML bundles (or connect a local dev URL) inside CSP-enforced `sandbox="allow-scripts"` iframes powered by the `window.fluxtab` postMessage SDK and IndexedDB persistence.
- **Portable Workspace Backup:** Export and restore full multi-profile workspaces, search engines, settings, and wallpapers as versioned JSON.

---

## ✨ Core Features

- [x] **Freeform Workspace Engine:** Drag, resize, anchor, snap, and layer widgets freely with persistent `localStorage` and IndexedDB storage.
- [x] **Smart Search Console:** Command-style search bar with instant engine prefixes (e.g., `yt [query]` for YouTube, `g [query]` for Google, `b [query]` for Bing, `wk [query]` for Wikipedia).
- [x] **Dynamic Canvas Theming:** Extracts dominant colors and accent swatches from uploaded wallpapers to drive CSS theme tokens automatically.
- [x] **3D Interactive Anchor:** Lazy-loaded Three.js WebGL centerpiece with orbit controls and customizable motion.
- [x] **Multi-Profile & Preset System:** Create, clone, rename, export, and switch between distinct workspaces instantly.
- [x] **Custom Widget SDK:** Build and test custom widgets via sandboxed iframes and `window.fluxtab` lifecycle hooks.
- [ ] **Game Server Tracker:** Planned modular widget to poll multiplayer game servers (e.g., Terraria, Minecraft) for uptime and player counts.
- [ ] **Local System Bridge (Optional):** Planned localhost companion API for real-time CPU, RAM, and network metrics.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `/` | Focus the searchbar |
| `E` | Toggle Edit Mode & Workspace Inspector |
| `Ctrl+K` / `Cmd+K` | Open Quick Command Palette |
| `Alt+1` – `Alt+9` | Switch between workspace profiles |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / Redo layout changes |
| `Esc` | Close active modal/palette or exit Edit Mode |

---

## 🚀 Getting Started

To run FluxTab locally:

1. Clone the repository:

```bash
git clone https://github.com/amansinghbisht-dev/FluxTab.git
```

2. Navigate into the project directory:

```bash
cd FluxTab
```

3. Install dependencies:

```bash
npm install
```

4. Start the Vite development server:

```bash
npm run dev
```

5. Open your browser at `http://localhost:5173`.

Other helpful scripts:

```bash
npm run build   # Build production bundle
npm run lint    # Run ESLint checks
npm run preview # Preview production build locally
```

---

## 🤝 Contributing

Contributions, issues, and feature requests are always welcome!

1. Fork the project on GitHub.
2. Clone your fork locally.
3. Create a descriptive feature branch:

```bash
git checkout -b feat/add-weather-widget
```

4. Make your changes and test them locally in the browser (`npm run lint` and `npm run build`).
5. Commit your changes using Conventional Commits:

```bash
git commit -m "feat: build weather widget UI"
```

6. Push to your fork and open a Pull Request against `main`.

---

## 📜 License & Author

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.

Author: **Aman Singh Bisht**  
GitHub: [https://github.com/amansinghbisht-dev](https://github.com/amansinghbisht-dev)  
Contact: amansinghbisht.dev@gmail.com
