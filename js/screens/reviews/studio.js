// Mounted in the tracker's data navigation. The tracker remains the only writer.
const reviewStudio = (() => {
  const route = "#data/reviews",
    dialog = document.createElement("dialog");
  dialog.id = "review-editor";
  dialog.setAttribute("aria-labelledby", "review-heading");
  document.body.append(dialog);
  let host,
    book,
    scope,
    pending,
    tab = "all",
    query = "",
    filter = "",
    sort = "recent",
    limit = 30;
  const on = (type, fn) =>
    document.addEventListener(type, (e) => {
      if (e.target.closest("#reviews,#review-editor")) fn(e);
    });
  const index = () => list.indexOf(book);
  function finish() {
    dialog.close();
    dialog.replaceChildren();
    draft = book = null;
    armD = false;
  }
  // The window manager can close a dialog via a backdrop tap.
  function preserveChanges() {
    if (
      book &&
      draft &&
      JSON.stringify(draft) !== dialog.initial &&
      list.includes(book)
    )
      saveReviewDraft(book);
  }
  dialog.onclose = () => {
    if (!dialog.open && book) {
      preserveChanges();
      finish();
    }
  };
  function dismiss() {
    if (
      book &&
      draft &&
      JSON.stringify(draft) !== dialog.initial &&
      !confirm("Close without saving these changes?")
    )
      return;
    finish();
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    dismiss();
  };
  function paint() {
    if (!book || !draft) return;
    const expanded = dialog.querySelector("details")?.open;
    dialog.innerHTML = `<header><h2 id="review-heading">${esc(book.title)}</h2>
      <button data-close-review aria-label="Close review">×</button></header>
      ${composeReview(book)}`;
    const compare = document.createElement("details");
    compare.innerHTML = "<summary>Compare with my ratings</summary><div></div>";
    compare.ontoggle = () => {
      if (!compare.open || !draft) return;
      compare.lastElementChild.innerHTML = CATS.map((k) => {
        const closest = list
          .filter((m) => m !== book && m[k] !== "")
          .sort(
            (a, b) => Math.abs(a[k] - draft[k]) - Math.abs(b[k] - draft[k]),
          )[0];
        return `<p>${CN[k]} · ${draft[k] === "" ? "Choose a score" : closest ? esc(closest.title) + " (" + f1(closest[k]) + ")" : "No other ratings yet"}</p>`;
      }).join("");
    };
    dialog.querySelector(".rs").after(compare);
    compare.open = !!expanded;
    dialog.querySelector(".rs").onchange = () =>
      queueMicrotask(() => compare.ontoggle());
  }
  function open(m, review) {
    if (!m || !list.includes(m)) return;
    if (review && m.reviewDraft && m.reviewDraft.id !== review.id) {
      alert(
        "Finish or discard the saved draft for this title before editing a different review.",
      );
      return;
    }
    book = m;
    const source =
      review && m.reviewDraft?.id !== review.id ? review : m.reviewDraft;
    draft = { ...blank(index()), ...normalDraft(source), i: index() };
    dialog.initial = JSON.stringify(draft);
    paint();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function choose() {
    dialog.innerHTML = `<header><h2 id="review-heading">New review</h2><button data-close-review aria-label="Close review">×</button></header>
      <input type="search" placeholder="Find a title…" aria-label="Find a title" autofocus><div class="book-options"></div>`;
    const input = dialog.querySelector("input");
    input.oninput = () => {
      dialog.querySelector(".book-options").innerHTML =
        list
          .map((m, i) => ({ m, i }))
          .filter(({ m }) =>
            m.title.toLowerCase().includes(input.value.toLowerCase()),
          )
          .sort((a, b) => a.m.title.localeCompare(b.m.title))
          .map(
            ({ m, i }) =>
              `<button data-write="${i}">${esc(m.title)}${m.reviewDraft ? " · Resume draft" : ""}</button>`,
          )
          .join("") ||
        (list.length
          ? "No matching titles."
          : "Add a title to your library first.");
    };
    input.oninput();
    dialog.showModal();
  }
  function entries() {
    const items = [];
    list.forEach((m, i) => {
      if (
        (scope && scope !== m) ||
        !m.title.toLowerCase().includes(query.trim().toLowerCase())
      )
        return;
      if (tab === "all") {
        for (const r of m.reviews) {
          if (
            filter === "done"
              ? !(r.mode === "Finished" || (+m.total > 0 && +r.ch >= +m.total))
              : filter === "pinned"
                ? !r.pinned
                : filter && recommendation(avg(r)) !== filter
          )
            continue;
          items.push({ m, i, r, t: r.t });
        }
      } else if (tab === "drafts") {
        if (m.reviewDraft) items.push({ m, i, r: m.reviewDraft, t: m.updated });
      } else {
        const r = m.reviews
          .filter((x) => avg(x) !== null)
          .sort((a, b) => b.t - a.t)[0];
        if (!r || m.reviewDraft) return;
        const gap = r.ch !== "" ? Math.floor(m.read - r.ch) : 0;
        const age = r.t ? Math.floor((Date.now() - r.t) / 86400000) : 0;
        const reason =
          gap >= 20
            ? `${gap} chapters since your last rating`
            : age >= 90
              ? `Last rated ${age} days ago`
              : "";
        if (reason) items.push({ m, i, r, t: r.t, reason });
      }
    });
    return items.sort(
      (a, b) =>
        (tab === "all" && Number(!!b.r.pinned) - Number(!!a.r.pinned)) ||
        (sort === "title"
          ? a.m.title.localeCompare(b.m.title)
          : sort === "old"
            ? a.t - b.t
            : b.t - a.t),
    );
  }
  function refresh() {
    const cntEl = host.querySelector(".studio-count");
    if (cntEl) cntEl.textContent = list.reduce((n, m) => n + revs(m).length, 0);
    const items = entries();
    host.querySelector(".studio-list").innerHTML =
      items
        .slice(0, limit)
        .map(({ m, i, r, reason }) => {
          const cover = hasCover(m.cover);
          const content =
            tab === "all"
              ? reviewRow(m, r, i)
              : `<div><strong>${esc(m.title)}</strong><p>${esc(reason || r.text || r.coverage || "Saved draft")}</p>
        <button data-write="${i}">${reason ? "Reassess" : "Resume draft"}</button></div>`;
          return `<div class="studio-item">${cover ? `<img alt="" data-cover="${esc(m.cover)}">` : `<span>${esc(m.title.slice(0, 1))}</span>`}${content}</div>`;
        })
        .join("") +
        (items.length > limit
          ? "<button data-more-reviews>Show more</button>"
          : "") ||
      `<p class="studio-empty">${query || filter ? 'No matching reviews. <button type="button" data-reset-reviews>Reset</button>' : tab === "drafts" ? "No saved drafts." : tab === "reassess" ? "Nothing due for reassessment." : "No reviews yet. Choose New review to get started."}</p>`;
  }
  function render(node) {
    host = node;
    if (scope && !list.includes(scope)) scope = null;
    if (!host.querySelector(".studio-list")) {
      host.innerHTML = `<div class="studio-head"><h2>Reviews <small class="studio-count"></small></h2><button data-new-review>＋ New review</button></div>
        <div class="studio-tabs">${["All reviews", "Drafts", "Reassess"].map((name, i) => `<button data-review-tab="${["all", "drafts", "reassess"][i]}">${name}</button>`).join("")}</div>
        <div class="studio-tools"><input type="search" aria-label="Search titles" placeholder="Search titles…">
        <select aria-label="Filter reviews"><option value="">All reviews</option><option value="pinned">Pinned</option><option value="yes">Recommended</option><option value="mixed">Mixed</option><option value="no">Not recommended</option><option value="done">Completed only</option></select>
        <select aria-label="Sort reviews"><option value="recent">Newest first</option><option value="old">Oldest first</option><option value="title">Title A–Z</option></select></div>
        <div class="studio-context"></div><div class="studio-list"></div>`;
      host.querySelector("input").oninput = (e) => {
        query = e.target.value;
        limit = 30;
        refresh();
      };
      host.querySelector('[aria-label="Filter reviews"]').onchange = (e) => {
        filter = e.target.value;
        refresh();
      };
      host.querySelector('[aria-label="Sort reviews"]').onchange = (e) => {
        sort = e.target.value;
        refresh();
      };
    }
    host
      .querySelectorAll("[data-review-tab]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", b.dataset.reviewTab === tab),
      );
    host.querySelector("input").value = query;
    host.querySelector('[aria-label="Sort reviews"]').value = sort;
    const pick = host.querySelector('[aria-label="Filter reviews"]');
    pick.hidden = tab !== "all";
    pick.value = filter;
    host.querySelector(".studio-context").innerHTML =
      (scope ? `<button data-clear-title>${esc(scope.title)} ×</button>` : "") +
      (tab === "reassess"
        ? "<p>Review again after 20 more chapters or 90 days. Your previous scores stay in your history.</p>"
        : "") +
      (scope && tab === "all"
        ? `<details><summary>Review history & verdict</summary>${revBox(scope)}${verdictUI(scope, reviewStats(scope.reviews))}</details>`
        : "");
    refresh();
    // Let navigation finish dismissing windows from the previous route.
    if (pending) {
      const target = pending;
      pending = null;
      requestAnimationFrame(() => {
        if (location.hash === route && scope === target && !dialog.open)
          open(target);
      });
    }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (b.closest("#page") && (d.studio || d.jump === "verdict")) {
      scope = list[cur()];
      tab = "all";
      query = filter = "";
      limit = 30;
      pending = d.studio === "write" ? scope : null;
      location.hash = route;
      scrollTo(0, 0);
      return;
    }
    if (!b.closest("#reviews,#review-editor")) return;
    if ("closeReview" in d || d.rv === "cancel") return dismiss();
    if ("newReview" in d) return scope ? open(scope) : choose();
    if ("write" in d) return open(list[d.write]);
    if ("moreReviews" in d) {
      limit += 30;
      return refresh();
    }
    if ("resetReviews" in d) {
      query = filter = "";
      limit = 30;
      const search = host.querySelector(".studio-tools input");
      search.value = "";
      host.querySelector('[aria-label="Filter reviews"]').value = "";
      refresh();
      search.focus();
      return;
    }
    if (d.reviewTab) {
      tab = d.reviewTab;
      filter = "";
    } else if ("clearTitle" in d) scope = null;
    else if ("titleIndex" in d) scope = list[d.titleIndex];
    else if (d.jump) {
      query = filter = "";
      limit = Infinity;
      render(host);
      const target =
        d.jump === "all"
          ? host.querySelector(".studio-list")
          : host.querySelector(`[data-review="${d.jump.slice(7)}"]`);
      const full = target?.querySelector(".full-review");
      if (full && d.jump !== "all") full.open = true;
      target?.scrollIntoView({ block: "center" });
      return;
    } else return;
    host.querySelector(".studio-result")?.remove();
    limit = 30;
    render(host);
  });
  addEventListener("hashchange", () => {
    if (location.hash !== route) {
      if (dialog.open) {
        preserveChanges();
        finish();
      }
      scope = pending = null;
      host?.replaceChildren();
    }
  });
  function posted(review) {
    // Only compare like-for-like categories once a fresh score has been posted.
    const prev = book.reviews
      .filter((r) => r !== review && avg(r) !== null)
      .sort((a, b) => b.t - a.t)[0];
    const changes =
      prev && !draft.id
        ? CATS.filter((k) => prev[k] !== "" && review[k] !== "").map(
            (k) => CN[k] + " " + f1(prev[k]) + " → " + f1(review[k]),
          )
        : [];
    const title = book.title;
    finish();
    tab = "all";
    query = filter = "";
    sort = "recent";
    limit = 30;
    host.querySelector(".studio-result")?.remove();
    if (changes.length) {
      const result = document.createElement("div");
      result.className = "studio-result";
      result.setAttribute("role", "status");
      result.innerHTML =
        '<button aria-label="Dismiss comparison">×</button><strong>' +
        esc(title) +
        " · Previous and new ratings</strong><p>" +
        changes.join(" · ") +
        "</p>";
      result.querySelector("button").onclick = () => result.remove();
      host.querySelector(".studio-list").before(result);
    }
  }
  return { on, index, open, paint, finish, render, posted };
})();
