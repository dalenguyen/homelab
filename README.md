# Homelab, Hands On

Interactive 3D lessons on how a homelab works. Static site, no build step.

Live site: https://how-to-homelab.vercel.app/

    npm run dev    # http://localhost:5173
    npm test       # checks the network logic

- `js/chapters/` - one file per chapter: lesson text, layout and logic. Add a lesson here.
- `js/lessons.js` - the order of the chapters
- `js/network.js` - shared parts and network logic
- `js/models.js` - 3D devices
- `js/scene.js` - camera, cables, labels, packets
- `js/main.js` - side panel, diagram, progress

To help, read [CONTRIBUTING.md](CONTRIBUTING.md). The code has an [MIT license](LICENSE).

If this project helps you, you can [buy me a coffee](https://www.buymeacoffee.com/dalef).
