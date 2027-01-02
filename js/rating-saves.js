(() => {
  const KEY = "manhwa.ratingSlots.v1";
  const scores = (r) => Object.fromEntries(CATS.map((k) => [k, r?.[k] ?? ""]));
  const clear = scores();
  // Saves made before titles had IDs name them by creation time and title.
  function lookupSlot(slot) {
    const found = new Map();
    const byId = new Map(list.map((m) => [m.id, m]));
    for (const saved of slot.titles) {
      let m = byId.get(saved.key);
      if (!m && saved.key.startsWith("[")) {
        const [added, title] = JSON.parse(saved.key);
        m =
          list.find((x) => x.added === added && x.title === title) ||
          byId.get(added ? "a" + added : "t" + title) ||
          byId.get("a" + added + ":" + title);
      }
      if (m && !found.has(m.id)) found.set(m.id, saved);
    }
    return found;
  }
  const read = () => JSON.parse(localStorage.getItem(KEY) || "[]");
  function capture(name) {
    assignIds(list);
    const slots = read();
    const titles = list.map((m) => ({
      key: m.id,
      scores: scores(m),
      draft: m.reviewDraft
        ? { id: m.reviewDraft.id, scores: scores(m.reviewDraft) }
        : null,
      reviews: m.reviews.map((r) => ({
        id: r.id,
        t: r.t,
        ch: r.ch,
        coverage: r.coverage,
        mode: r.mode,
        scores: scores(r),
        only: only(r),
      })),
    }));
    const log = ARENA.export().log.map(
      ({
        id,
        timestamp,
        pillar,
        aId,
        bId,
        scoreA,
        scoreB,
        outcome,
        strength,
      }) => ({
        id,
        timestamp,
        pillar,
        aId,
        bId,
        scoreA,
        scoreB,
        outcome,
        strength,
      }),
    );
    slots.unshift({ name, time: Date.now(), titles, log });
    localStorage.setItem(KEY, JSON.stringify(slots));
  }
  function only(r) {
    return !(
      r.text?.trim() ||
      r.good?.length ||
      r.bad?.length ||
      r.attachments?.length ||
      r.context ||
      r.pinned
    );
  }
  function restore(m, slot) {
    Object.assign(m, slot?.scores || clear);
    if (m.reviewDraft && (!slot || slot.draft?.id === m.reviewDraft.id))
      Object.assign(m.reviewDraft, slot?.draft?.scores || clear);
    const saved = new Map(slot?.reviews.map((r) => [r.id, r]));
    for (const r of m.reviews) {
      const prev = saved.get(r.id);
      if (prev) {
        Object.assign(r, prev.scores);
        saved.delete(r.id);
      } else if (!slot) Object.assign(r, clear);
    }
    if (!slot) m.reviews = m.reviews.filter((r) => !only(r));
    else
      for (const r of saved.values())
        if (r.only)
          m.reviews.push({
            id: r.id,
            t: r.t,
            ch: r.ch,
            coverage: r.coverage,
            mode: r.mode,
            ...r.scores,
            text: "",
            context: "",
            good: [],
            bad: [],
            attachments: [],
          });
    m.reviews.sort((a, b) => b.t - a.t);
    const latest = m.reviews.find((r) => avg(r) !== null);
    if (latest) Object.assign(m, scores(latest));
  }
  const dialog = document.createElement("dialog");
  dialog.id = "rating-saves";
  dialog.style.cssText =
    "width:min(94vw,490px);max-height:80svh;overflow:auto;padding:20px;background:var(--surf);color:var(--tx);border:1px solid var(--ln);border-radius:16px";
  document.body.append(dialog);
  function show() {
    dialog.innerHTML =
      '<h3>Rating saves</h3><p class="mut">Local to this browser. Each save includes all four scores, review scores and Clash history. Load either part separately. Loading still finds titles you have renamed, and keeps newer reviews.</p><div class="ar_row"><button class="main" data-action="save">New save</button><button data-action="reset">Reset ratings</button><button data-action="clash">Reset rankings</button></div><p role="status"></p><div class="slots"></div><div class="ar_row"><button data-action="close">Done</button></div>';
    dialog.querySelector('[data-action="clash"]').disabled =
      !ARENA.export().log.length;
    for (const s of read()) {
      const row = document.createElement("div");
      row.style.cssText =
        "border-top:1px solid var(--ln);padding:12px 0;overflow-wrap:anywhere";
      row.innerHTML =
        '<b></b><p class="mut"></p><div class="ar_row"><button data-action="load">Load ratings</button><button data-action="duels">Load Clash</button><button data-action="delete">Delete</button></div>';
      row.dataset.time = s.time;
      row.querySelector("b").textContent = s.name;
      row.querySelector("p").textContent =
        new Date(s.time).toLocaleString() +
        " · " +
        s.titles.length +
        " titles · " +
        s.log.length +
        " match records";
      dialog.querySelector(".slots").append(row);
    }
    if (!dialog.open) dialog.showModal();
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-rating-saves]")) show();
    if (e.target.closest("#ar_top [data-reset-rankings]"))
      handleAction("clash", e.target, true);
  });
  let busy = false;
  dialog.onclick = (e) =>
    handleAction(e.target.closest("button")?.dataset.action, e.target);
  async function handleAction(action, target, direct = false) {
    if (!action || busy) return;
    if (action === "close") return dialog.close();
    const report = (message) => {
      if (direct) warn(message);
      else dialog.querySelector("[role=status]").textContent = message;
    };

    if (!ready || writing || pending || SYNC.pe) {
      report("Wait for library changes to finish saving first.");
      return;
    }
    busy = true;
    try {
      const slots = read();
      const slot = slots.find(
        (s) => s.time === Number(target.closest("[data-time]")?.dataset.time),
      );
      if (action === "clash" && !ARENA.export().log.length) return;
      if (action === "delete") {
        if (!confirm("Delete this save only?")) return;
        localStorage.setItem(
          KEY,
          JSON.stringify(slots.filter((s) => s !== slot)),
        );
      } else if (action === "save") {
        const name = prompt("Name this save", "Season " + (slots.length + 1));
        if (!name?.trim()) return;
        capture(name.trim().slice(0, 80));
      } else {
        const clash = action === "clash" || action === "duels";
        const lookup = slot && lookupSlot(slot);
        const count = slot ? lookup.size : list.length;
        if (!clash && !count) throw Error("No matching titles in this save.");
        if (
          !confirm(
            (clash
              ? slot
                ? "Replace Clash history with this save?"
                : "Reset rankings for all titles? This clears Clash history and returns every title to 1,500 points. Rankings unlock again after 15 duels. Your personal ratings, reviews and progress stay unchanged."
              : slot
                ? "Restore scores for " + count + " matched titles?"
                : "Clear all four ratings on " +
                  count +
                  " titles, including review and draft scores? Score-only reviews move to the recovery save. Notes, tags, progress and Clash history stay.") +
              " A recovery save will be made first.",
          )
        )
          return;
        capture(
          "Before " +
            (slot
              ? "loading " + slot.name
              : clash
                ? "rankings reset"
                : "ratings reset"),
        );
        if (clash) {
          ARENA.import({
            eloVersion: 2,
            series: {},
            log: slot?.log || [],
            unlockedOnce: false,
          });
        } else {
          const next = structuredClone(list);
          for (const m of next)
            if (!slot || lookup.has(m.id)) restore(m, lookup?.get(m.id));
          const rows = next.map((m) => JSON.stringify(m));
          if (ref) await ref.write(rows);
          else if (canSave)
            localStorage.setItem("manhwaShelf.v1", "[" + rows.join(",") + "]");
          else throw Error("Storage unavailable.");
          list = next;
          draft = null;
          statsCache = null;
        }
        draw();
      }
      if (!direct) show();
      report(
        action === "clash"
          ? "Rankings reset. Restore from Settings → Rating saves → Load Clash."
          : "Saved on this device.",
      );
    } catch (error) {
      report(
        error.name === "QuotaExceededError"
          ? "Storage full. Export a full backup and free space first."
          : error.message || "Could not save changes.",
      );
    } finally {
      busy = false;
    }
  }
})();
