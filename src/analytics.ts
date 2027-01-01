// Anonymous counts using GoatCounter's documented /count endpoint.
// https://www.goatcounter.com/help/pixel
const ENDPOINT = "https://barnaby-forest.goatcounter.com/count";

const LEVEL_NAMES = {
  1: "Hour Hand",
  2: "On the Way",
  3: "Minute Hand",
  4: "Both Hands",
  5: "How Long?",
} as const;

let pageviewSent = false;

function send(path: string, title: string, event: boolean): void {
  try {
    if (window.location.hostname !== "tantanshow.github.io") return;
    if (navigator.onLine === false) return;
    const params = new URLSearchParams({ p: path, t: title });
    if (event) {
      params.set("e", "true");
      // Count every play, including replays within the same eight-hour session.
      params.set("ns", "true");
    }
    void fetch(ENDPOINT + "?" + params.toString(), {
      method: "GET",
      keepalive: true,
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    }).catch(() => {
      // Analytics is optional; blocked requests and network failures are ignored.
    });
  } catch {
    // The game continues if analytics is unavailable.
  }
}

export function trackPageview(): void {
  if (pageviewSent) return;
  pageviewSent = true;
  send("/barnaby-day-in-the-forest/", "Barnaby's Day in the Forest", false);
}

export function trackLevel(action: "start" | "complete", level: 1 | 2 | 3 | 4 | 5): void {
  send("level-" + level + "-" + action, LEVEL_NAMES[level], true);
}
