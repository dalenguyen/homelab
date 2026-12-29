# Contributing

Thank you for your help. Corrections, new lessons and design fixes are all welcome.

For a small fix, open a pull request. For a new lesson or a large change, open an issue first, so that we can agree on the idea before you write code.

## Run it

You need Node 20 or later, and Python 3 for the local server. There is nothing to install.

    git clone https://github.com/dalenguyen/homelab.git
    cd homelab
    npm run dev    # http://localhost:5173
    npm test

## Add or change a lesson

Each chapter has a file in `js/chapters/`, and `js/lessons.js` sets the chapter order. Copy an existing one and change these fields:

| Field | What it holds |
|---|---|
| `id`, `title`, `overview`, `intro` | An id that is unique in the whole course, and the text in the side panel |
| `parts` | Devices: type, 3D position `[x, z]`, diagram position `[x, y]` |
| `cables` | Which parts connect, which ports they use, and the colour |
| `state`, `controls` | What the learner can change |
| `action`, `status` | The main button text and the status line |
| `goals` | Three things to try |
| `hints` | One for each goal, in the same order: the settings that complete it from the start state. The page turns them into steps |
| `run(state)` | Returns the result, the packet path, the message and the finished goals |
| `math` | The calculator on the Numbers tab |

Two naming rules make the network logic work:

- A cable that can be unplugged has a state key with the same name as the cable.
- A device that can be turned off has a state key with its name plus `On`, such as `routerOn`.

A new type of device also needs a name and description in `PARTS` (`js/network.js`) and a 3D model in `js/models.js`.

## Before you open a pull request

1. Run `npm test`. Add a test in `test/` if you change the network logic.
2. Complete the lesson in a browser, and look for console errors.
3. Check it in light theme, dark theme and at phone width.

## Style

- Use short sentences and common words. Explain a technical term the first time it appears.
- Be technically correct. If the model leaves something out, say so in the text.
- Keep it simple: no build step and no new dependencies without an issue first.

Your contribution is covered by the [MIT license](LICENSE).
