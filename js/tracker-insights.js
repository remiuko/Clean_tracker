// Send a read-only snapshot only when the dedicated page is requested.
export function snapshot(items) {
  const scores = ({ art, story, characters, world }) => ({
    art,
    story,
    characters,
    world,
  });
  const point = ({ ch, t }) => ({ ch, t });
  return items
    .filter((m) => m.title?.trim())
    .map((m) => ({
      title: m.title,
      genre: m.genre,
      status: m.status,
      read: m.read,
      readAt: m.readAt,
      ...scores(m),
      reviews: (m.reviews || []).map((r) => ({
        ...point(r),
        ...(r.coverage ? { coverage: r.coverage } : {}),
        ...scores(r),
      })),
      journal: (m.journal || []).map(point),
    }));
}

export function openInsights(host, signal) {
  if (host.querySelector("iframe")) return;
  const frame = document.createElement("iframe");
  frame.title = "Tracker Insights";
  frame.referrerPolicy = "no-referrer";
  frame.style.cssText =
    "display:block;width:100%;height:76vh;height:76svh;min-height:450px;border:0;border-radius:16px;background:#0b0f16";
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.textContent = "Opening Tracker Insights…";
  const url = new URL("/Tracker-Insights/?embed=1&v=8", location.origin);
  const channel = new MessageChannel();
  const port = channel.port1;
  function leave() {
    clearTimeout(timer);
    port.close();
    channel.port2.close();
    host.replaceChildren();
    signal?.removeEventListener("abort", leave);
    removeEventListener("hashchange", leave);
  }
  const timer = setTimeout(() => {
    leave();
    status.textContent =
      "Tracker Insights is unavailable. Reopen this tab when online or use the built-in Trends view.";
    host.append(status);
  }, 15000);
  if (signal) signal.addEventListener("abort", leave, { once: true });
  else addEventListener("hashchange", leave);
  port.onmessage = ({ data }) => {
    if (data === "ready") {
      const items = list.filter((m) => m.title?.trim());
      port.postMessage({ library: snapshot(items), clash: ARENA.race(items) });
    }
    if (data === "rendered") {
      clearTimeout(timer);
      status.remove();
      port.close();
    }
  };
  frame.addEventListener(
    "load",
    () => {
      if (frame.isConnected)
        frame.contentWindow.postMessage("tracker-insights:v1", url.origin, [
          channel.port2,
        ]);
    },
    { once: true },
  );
  frame.src = url.href;
  host.replaceChildren(status, frame);
}
