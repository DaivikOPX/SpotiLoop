# SpotiLoop

A-B section looper for Spotify Desktop via Spicetify.

![SpotiLoop Preview](preview.png)

## Features

- **A-B Looping**: Set Point A and Point B to repeat any section of a song.
- **Timeline Pins**: Draggable Point A (Green) and Point B (Red) markers directly on Spotify's progress bar.
- **Popup Controls**: Left-click the bottom bar icon to fine-tune times, nudge by `±0.1s` / `±1.0s`, and track loop counts.
- **Quick Menu**: Right-click the icon for fast 1-click actions.
- **Auto-Save**: Automatically saves and restores loop points for every track.

## Custom transitions (experimental)

SpotiLoop can now skip a marked outro and jump to the next track's saved intro marker using Spotify's local player controls. It follows the existing queue (including shuffle), rather than creating a new playlist.

1. Open the SpotiLoop popup on the Spotify desktop player.
2. Expand **Custom transitions**.
3. On the outgoing song, set **End** to the desired cutoff. On the incoming song, set **Start** to the desired entry point. Use the target buttons to capture the current position, or type seconds or `mm:ss.sss` and press Enter.
4. Go back to the outgoing song, enable **Custom transitions**, and play through the cutoff. Leave either field blank to keep that boundary untrimmed.

Markers are saved locally per track and separately from A-B loops. The mode starts disabled each session. Enabling it stops the active A-B loop; enabling an A-B loop switches it off. A cutoff must be crossed from below while the mode is active; enabling after a cutoff does not immediately skip. An incoming marker is applied once on a new track while playing, including natural/manual track changes, without rewinding if the player has already passed it. Repeat-one suspends early skips; if Spotify does not expose a distinct queue occurrence ID, consecutive copies of the same URI may be treated as one occurrence. Non-track items are ignored.

This is **best-effort**, not guaranteed gapless playback: Spotify owns the audio buffers and the skip and seek commands are separate. A brief pause or snippet of the next track's intro may still be audible. The extension checks progress every 30 ms and does not automatically retry a skip. It does not access, preload, or modify Spotify's audio. Live Spotify latency and compatibility still need verification.

### Tests

Run `node --test spicetify-extension/transition-engine.test.js` from the repository root. The tests exercise the transition logic against a simulated player; they do not measure live audio latency.

## Shortcuts

- `[` : Set Point A
- `]` : Set Point B
- `\` or `Alt + L` : Toggle loop on/off
- `Shift + [` : Jump to Point A
- `Shift + ]` : Jump to Point B

---

## Author

- **Author**: [DaivikOPX](https://github.com/DaivikOPX)
- **GitHub Repository**: [github.com/DaivikOPX/SpotiLoop](https://github.com/DaivikOPX/SpotiLoop)
