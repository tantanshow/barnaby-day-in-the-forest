# Barnaby's Day in the Forest

A clock-learning storybook for children ages 4–6 who are still learning to read. A grown-up sits with the child and reads the story and questions aloud; the child taps the answers.

Barnaby the bear goes through his day in the forest. Children learn to read a clock one hand at a time, then get a feel for how long a few minutes last.

## How to play

1. Open the cover and choose a level. Start with Level 1.
2. Levels 1–4 begin with a short lesson. The grown-up reads it aloud. The lesson can be skipped.
3. Each practice page shows a clock or an activity. Read the question aloud. The child taps an answer.
4. A correct answer turns green and shows a check mark. A wrong answer shows a gentle hint, and the child can try again.
5. Before an answer, the quiet **Skip** button moves on. After a correct answer, **Next** continues. On the last page, **Finish** opens the end page.
6. The end page shows today's stars and leads to the next level.

| Level | What it teaches |
| --- | --- |
| 1 · Hour Hand | The short red hour hand points exactly at an hour. The child picks the matching time, such as 7:00. |
| 2 · On the Way | The hour hand is between two hours: just after, halfway to, or almost. |
| 3 · Minute Hand | The long blue minute hand points up for o'clock and down for half past. |
| 4 · Both Hands | Both hands together. A watch button shows one hour going by, and the clock stays on the new time. |
| 5 · How Long? | Four activities of 1, 2, 5, and 15 minutes, with a countdown of the time left. |

Questions in Levels 1–4 are shuffled each time a level starts. Each scene appears only once in a run.

## Level 5 time

Level 5 takes about 23 minutes in total: 1 + 2 + 5 + 15. It can be split across sessions. Activities a grown-up does with the child are marked **Grown-up sings** (2 minutes) or **Grown-up reads** (15 minutes). An optional chime can play when a timer ends. It is off unless you turn it on, and it is made in the browser.

If some Level 5 activities are finished and others are not, the end page says how many are done today and offers a button to finish the next unfinished activity.

## Daily progress

Stars for the day are saved in the browser. They reset at local midnight, when the date on the device changes. Progress stays on the device.

## Privacy

This site counts anonymous page views and level plays with GoatCounter (no cookies, no personal data). Progress stays in your browser.

Analytics is only sent from the published site at tantanshow.github.io. The site records one page view per page load and when each level starts and finishes. It does not send query strings, referring pages, or a visitor identifier, and it loads no third-party scripts. If analytics is blocked or the device is offline, the game still works.

A level start is recorded when a player starts or replays a level. A completion is recorded once when the player presses the button on the last practice page to open the end page. Questions can be skipped in Levels 1–4, as in the game itself. Level 5 is recorded as complete only when all four activities have been finished, including activities finished across sessions on the same day. Resuming Level 5 and viewing saved progress do not send start or completion events. Replays are counted as separate level events.

## For developers

The source is a React and Vite app. The production build is a static site with relative asset paths, so it can be served from a subpath such as `/barnaby-time/`.

### Install

```sh
npm ci
```

### Develop

```sh
npm run dev
```

### Build

```sh
npm run build
```

This writes the static site to `dist/`. The same build is also committed in `docs/`, ready to serve.

To serve the committed site under a subpath:

```sh
python3 tests/serve_subpath.py 4188 barnaby-time docs
```

Then open <http://127.0.0.1:4188/barnaby-time/>.

### Test

The browser checks need Playwright and Chrome or Chromium. They are not installed by `npm ci`.

```sh
python3 tests/serve_subpath.py 4188 barnaby-time docs
npm test -- http://127.0.0.1:4188/barnaby-time/
```

Set `PLAYWRIGHT_CORE` to the path of a `playwright-core` package if it is not installed next to the test, and `CHROME_PATH` if Chrome is not at `/usr/bin/google-chrome`.

### Deploy

Hosting has not been chosen, and nothing in this repository publishes the site. Later, `docs/` can be copied to any static host, or served locally with the command above. Publishing needs the owner's consent first.

## License

© 2026. All rights reserved.

Third-party components keep their own licenses. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
