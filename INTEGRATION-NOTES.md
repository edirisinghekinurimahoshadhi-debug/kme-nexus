# KME Ecosystem integration notes

This bundle preserves the supplied NEXUS source as-is. It does not silently overwrite your existing project.

## Project links
- NEXUS: https://edirisinghekinurimahoshadhi-debug.github.io/kme-nexus/
- BizPilot: https://edirisinghekinurimahoshadhi-debug.github.io/kme-bizpilot/
- Game World: publish the `kme-game-world` folder as its own GitHub repository and Pages site first.

## NEXUS Game World card
After publishing Game World, edit the existing `#game-world` section in NEXUS. Replace the two placeholder cards with:
```html
<article class="card">
  <h3>KME Game World</h3>
  <p>Play mini-games, explore challenges and collect browser-local demo achievements.</p>
  <a href="YOUR_GAME_WORLD_PAGES_URL" target="_blank" rel="noopener">Enter Game World →</a>
</article>
```
Replace `YOUR_GAME_WORLD_PAGES_URL` with the real published URL. Do not claim it is live before publishing.

## BizPilot
The current NEXUS source already links to the existing independent BizPilot URL. This bundle does not modify BizPilot's backend, authentication, or database. Those need a separate source-level integration review before changes.
