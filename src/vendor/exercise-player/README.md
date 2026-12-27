# TalktoFit exercise player

The web player from https://github.com/cihataykas/talktofit-3d-exercises (`web/src/player`, MIT, see `LICENSE`),
commit `bb23e63eb1ffb52d192842584e12abadb783ffe4`. The exercise files themselves are streamed from that same commit
(`src/lib/animations.ts`), so the player and the data always match. Its gym machines come from
https://github.com/devteamdrew/gym3d (MIT); they're streamed, not shipped.

Changed here, marked `Move:` in the code:

- `asset.ts`: files are read from the browser's cache whenever they're there. A pinned commit never changes, and GitHub
  only asks for five minutes of caching.
- `index.ts`: a sideways drag turns the body, an up-and-down one still scrolls the page.
