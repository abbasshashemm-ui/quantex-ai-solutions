"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 15_000);
  return () => window.clearInterval(id);
}

const format = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Beirut",
  hour: "2-digit",
  minute: "2-digit",
});

/** The time in Beirut, where the studio is. Empty in the server's HTML. */
export function Clock({ place }: { place: string }) {
  const time = useSyncExternalStore(
    subscribe,
    () => format.format(Date.now()),
    () => "",
  );
  return (
    <span className="os-clock" title={place}>
      <span className="os-clock__place">{place}</span>
      <time dir="ltr" suppressHydrationWarning>{time}</time>
    </span>
  );
}
