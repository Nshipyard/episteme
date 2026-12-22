(() => {
  const rows = document.querySelector("#researchRows"),
    time = document.querySelector("#researchTime"),
    more = document.querySelector("#researchMore");
  const num = (n) => n.toLocaleString("en-US");
  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  function tag(name, cls, text = "") {
    const n = element(name, text);
    n.className = cls;
    return n;
  }
  function icon(type) {
    const n = tag("span", "runIcon");
    const paths = {
      powerful: "M4 8h16M4 16h16M10 3 6 21M18 3l-4 18",
      grid: "M12 2 2 7v10l10 5 10-5V7L12 2ZM2 7l10 5 10-5M12 12v10",
      hyper: "M3 3h14v14H3zM7 7h14v14H7zM3 3l4 4m10-4 4 4M3 17l4 4m10-4 4 4",
      clock: "M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
    };
    n.innerHTML =
      '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="' +
      paths[type] +
      '"/></svg>';
    return n;
  }
  function cards(run) {
    const group = tag("div", "runCards");
    group.append(...run.results.map(check));
    return group;
  }
  function check(x) {
    const row = document.createElement("details"),
      summary = document.createElement("summary");
    const pairs = x.kind === "powerful",
      type = pairs ? "powerful" : x.d === 3 ? "grid" : "hyper";
    row.className = type;
    const head = tag("span", "runHead");
    head.append(icon(type), tag("span", "runDone", "✓ Completed"));
    const metric = tag("span", "runMetric");
    const count = pairs ? x.pairs.length : x.count;
    metric.append(
      element("b", num(count)),
      element(
        "span",
        pairs
          ? count === 1
            ? "pair found"
            : "pairs found"
          : "distinct distances",
      ),
    );
    const plot = tag("span", "runPlot");
    plot.setAttribute("aria-hidden", "true");
    let scope, method, evidence, caption;
    if (pairs) {
      scope = num(x.lo) + " – " + num(x.hi);
      for (const n of x.pairs) {
        const dot = tag("i", "pairDot");
        dot.style.left = (100 * (n - x.lo)) / (x.hi - x.lo) + "%";
        plot.append(dot);
      }
      caption =
        (count ? "Pair locations" : "No pairs") +
        " · " +
        (x.triples.length
          ? num(x.triples.length) + " triple starts"
          : "No triples");
      method =
        "A powerful number contains each of its prime factors at least twice. Every such number can be written as a²b³ for positive integers a and b. We generated these products through two past the upper limit to catch runs across batches, removed duplicates and checked adjacent values.";
      evidence =
        "Pair starts — " +
        (x.pairs.map(num).join(" · ") || "none") +
        ". Triple starts — " +
        (x.triples.map(num).join(" · ") || "none") +
        ".";
    } else {
      scope = num(x.m ** x.d) + " points · " + x.m + " per axis";
      const fill = tag("i", "gridFill");
      fill.style.width = (100 * x.count) / x.max + "%";
      plot.append(fill);
      caption =
        ((100 * x.count) / x.max).toFixed(1) +
        "% of squared distances 1–" +
        num(x.max);
      method =
        "Starting with zero, we added each possible squared coordinate difference from 0² through " +
        (x.m - 1) +
        "², one axis at a time. Counting the distinct positive sums gives the exact distance count for this grid.";
      evidence =
        "Largest squared distance — " +
        num(x.max) +
        ". First missing positive squared distances below that limit — " +
        (x.gaps.join(", ") || "none") +
        ".";
    }
    summary.append(
      head,
      element(
        "strong",
        pairs ? "Consecutive powerful numbers" : x.d + "D integer grid",
      ),
      metric,
      element("small", scope),
      plot,
      element("small", caption),
      tag("span", "runInspect", "View evidence"),
    );
    const link = element("a", "View research question →");
    link.href = "/research/" + x.kind + "/";
    row.ontoggle = () => {
      summary.querySelector(".runInspect").textContent = row.open
        ? "Hide evidence"
        : "View evidence";
    };
    row.append(summary, element("p", evidence), element("p", method), link);
    return row;
  }
  let latest, history;
  more.onclick = () => {
    history.hidden = !history.hidden;
    if (!history.hidden) history.scrollIntoView({ block: "nearest" });
    more.textContent = history.hidden
      ? "Show earlier runs"
      : "Hide earlier runs";
  };
  async function refresh() {
    try {
      const response = await fetch("/api/activity", {
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw Error();
      const runs = await response.json();
      if (!runs.length) {
        time.className = "";
        time.textContent = "No completed runs yet";
        rows.replaceChildren();
        more.hidden = true;
        latest = null;
        return;
      }
      const date = (r) =>
        new Date(r.finished).toLocaleString(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        });
      time.className = "connected";
      time.textContent = "Last run · " + date(runs[0]);
      if (latest === runs[0].finished) return;
      history = document.createElement("div");
      history.hidden = true;
      for (const run of runs.slice(1))
        history.append(element("h3", date(run)), cards(run));
      const [range, grid] = runs[0].results;
      const queue = element("div", "");
      queue.className = "researchQueue";
      if (runs[0].batch < 365) {
        queue.append(
          icon("clock"),
          element("strong", "Queued"),
          element(
            "span",
            "Search " +
              num(range.hi + 1) +
              " to " +
              num(range.hi * 2 - range.lo + 1) +
              " · Count distances with " +
              (grid.m + 1) +
              " points per axis in 3D and 4D",
          ),
        );
      } else queue.textContent = "All 365 batches complete";
      rows.replaceChildren(cards(runs[0]), queue, history);
      more.hidden = runs.length < 2;
      more.textContent = "Show earlier runs";
      latest = runs[0].finished;
    } catch {
      time.className = "offline";
      time.textContent = latest
        ? "Showing saved results · refresh failed"
        : "Activity temporarily unavailable";
    }
  }
  refresh();
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 60000);
})();
