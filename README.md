# Musical Mud Map

**Explore music, don't memorise it.**

Aisjam's visual approach to practical music theory: choose a tonic, establish a seven-note musical territory, identify a five-note melodic spine, and stack offset scale layers to construct chords. Compare maps to discover shared notes and pitch-class sets that might help you move between tonal centres or modes.

## Open the web app

[Musical Mud Map on GitHub Pages](https://aisjam.github.io/musical-mud-map/)

A dependency-free static web app with local storage, Web Audio note and chord audition, and a service worker for offline use. No sign-in, server or tracking. Maps are stored in the current browser; clearing site data will remove them.

To deploy, enable **Settings → Pages → Build and deployment → Deploy from a branch → main → / (root)** in this repository. The app uses relative paths so it also works on a project subpath. GitHub Pages serves the app over HTTPS, required for service workers outside localhost.

On Android, open the app in Chrome and choose Install app/Add to Home screen. On iPhone or iPad, open in Safari and choose Share → Add to Home Screen. Installation availability varies by browser. The app also runs directly in a browser. Load it successfully once while online to prepare the offline cache.

## Concept

- **Tonic:** the note that feels like home.
- **Scale:** seven notes making up your musical territory.
- **Pentatonic spine:** five familiar notes; choose two non-tonic notes as colours. Conventional major/minor pentatonic sets are preferred where available; otherwise the default is a heuristic, not a musical rule.
- **Chord layers:** layer 0 is the root; offsets are scale degrees (not semitones). Layers 0, +2, +4, +6 yield a stack of thirds. Notes above the root wrap into the next octave.
- **Bridges:** compare maps based on absolute pitch classes. Shared chords are matching pitch-class sets, regardless of voicing or root; a shared chord can connect musical contexts, but does not alone establish a new key.
- **Brightness:** the seven diatonic modes, ordered by relative interval pattern for a fixed tonic. Mood depends on musical context.
- **Notation:** tracker-style sharps for note display; chord names use conventional quality suffixes. Unknown chord structures are shown as semitone intervals relative to their root rather than assigned misleading names.

## Local development

No build step. From this directory:

```sh
python -m http.server 8000
# Open http://localhost:8000/
node --test tests/theory.test.js
# Open http://localhost:8000/tests/landscape.html for phone-sized layout checks.
```

Edit `theory.js` for scale/chord logic, `app.js` for controls, and `style.css` for the interface. When changing cached files, update the cache version in `sw.js` and the CSS/JS version queries in both `index.html` and the service worker precache list. This lets older installed clients fetch consistent new assets.

## One-screen interface

The chord grid is the central workspace. Row arrows shift scale-degree offsets (the root row transposes the map in semitones). Column arrows brighten/darken a single chord by choosing the nearest parallel diatonic chord shape in the requested direction, keeping its root fixed and adjusting only non-root tones. Dimmed arrows indicate that no further candidate exists; they still reveal the chord’s position on the spectrum. After any brightness arrow press, a compact temporary vertical brightness overlay beside the selected chord marks matching diatonic modes, with Lydian/bright at the top and Locrian/dark at the bottom. Multiple modes may yield the same chord at the chosen offsets; an unmatched custom chord shows the nearest shapes, marked as approximate. Individual chord alterations are persistent and isolated to their columns; changing the scale or layer structure resets them. The piano keyboard highlights the selected chord and uses the same tonic/core/colour/altered colours as the grid. Open Bridge or Settings to access secondary features without crowding the main view.

## Harmonic pull and tonal navigation

Amber colour notes carry left/right melodic pull hints pointing to the nearest lower/higher core note. Equal-distance options show both directions unless one destination is a member of the selected chord. These are proximity-based suggestions, not functional-harmony rules. The piano repeats the same hints. The circle-of-fifths tonic picker calculates exact shared pitch classes and chord pitch sets for each destination while preserving the selected mode, offsets and chord variants; this works for exotic scales as well as diatonic ones. Use a destination as your current tonic or create a new map connected to the old one. Outer arrows cycle saved maps, wrapping at either end. A compact landscape layout keeps the keyboard and chord matrix in view even on a short phone screen.

## Visual design and assets

The interface uses a flat layout, locally hosted **Manrope** (400 and 700, SIL Open Font License 1.1), and a locally hosted SVG sprite containing the [Tabler Icons](https://github.com/tabler/tabler-icons) outline icons (MIT). The font files retain their original family metadata and are packaged as WOFF. Both are included in the service-worker precache so the application does not require font or icon CDNs. License notices are in `assets/fonts/OFL.txt` and `icons/TABLER-LICENSE.txt`.

## Project status

Current version: compact grid, individual chord brightness controls and keyboard, map comparison, configurable two colour notes and up to seven independent layers, saved maps, 13 scale/mode options, audio preview, and PWA installation support. Future possibilities: user-defined scales, exporting/importing maps, fretboard and keyboard overlays, chord progression sequencing, and expanding the original zine into a guide.
