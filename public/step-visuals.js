// Static templates and bounded numeric input only. Illustrations never update review records.
const primes = [2, 3, 5, 7, 11, 13];
const prime = () =>
  `<label>Prime p <select>${primes.map((p) => `<option ${p === 5 ? "selected" : ""}>${p}</option>`).join("")}</select></label>`;
const range = (name, min, max, value) =>
  `<label>${name} <input type="range" min="${min}" max="${max}" value="${value}"><output></output></label>`;
const choose = (names) =>
  `<div class="vxChoices">${names.map((n, i) => `<button type="button" aria-pressed="${i === 0}">${n}</button>`).join("")}</div>`;
const cell = (name, value, foot, active = false) =>
  `<div class="vxCell ${active ? "vxActive" : ""}"><small>${name}</small><b>${value}</b><small>${foot}</small></div>`;
const arrow = '<span aria-hidden="true">→</span>';
const matrix = (n) =>
  `<span class="vxMatrix"><span>1</span><span>0</span><span>0</span><em>${n}</em></span>`;
const examples = {
  navier: {
    title: "Approaching time one",
    controls: range("Time t", 0, 99, 90),
    draw(v) {
      const t = v / 100,
        x = 34 + 360 * t,
        y = 150 - 125 / Math.sqrt(100 - v);
      const points = Array.from({ length: 100 }, (_, i) =>
        [34 + 3.6 * i, 150 - 125 / Math.sqrt(100 - i)].join(","),
      );
      return [
        `<svg viewBox="0 0 430 184" role="img" aria-label="Illustrative curve one over the square root of one minus t, rising without bound as t approaches one">
 <g stroke="#c6d4e4" stroke-dasharray="4 4"><path d="M34 25H394M34 87.5H394M34 150H394"/></g>
 <g font-size="12" fill="#425673"><text x="9" y="30">10</text><text x="15" y="92">5</text><text x="30" y="170">0</text><text x="200" y="170">0.5</text><text x="380" y="170">t = 1</text></g>
 <path d="M394 10V150" stroke="#b04c22" stroke-dasharray="5 3"/>
 <polyline points="${points.join(" ")}" fill="none" stroke="#9ab4d4" stroke-width="3"/>
 <polyline points="${points.slice(0, v + 1).join(" ")}" fill="none" stroke="currentColor" stroke-width="3"/>
 <path d="M${x} ${y}V150" stroke="currentColor"/><circle cx="${x}" cy="${y}" r="5" fill="currentColor"/>
 <text x="44" y="51" font-size="16" fill="currentColor">1 / √(1 − t) = ${(1 / Math.sqrt(1 - t)).toFixed(2)}</text></svg>`,
        "This curve illustrates unbounded growth. A smooth extension would keep velocity bounded on the fixed compact support through time one. Even a sequence of unbounded peaks contradicts that bound.",
        t.toFixed(2),
      ];
    },
  },
  hodge: {
    title: "Reduce a matrix modulo p",
    controls: prime(),
    draw(p) {
      return [
        cell("Over ℚ", matrix(p), "Rank 2") +
          arrow +
          cell("Modulo " + p, matrix(0), "Rank 1", true),
        `Since ${p} is divisible by itself, its remainder is zero. The second column disappears while the first stays nonzero. This example shows how reduction can lower rank.`,
      ];
    },
  },
  bsd: {
    title: "Test both implications",
    controls:
      choose(["Rank → vanishing", "Vanishing → rank"]) +
      range("Threshold m", 0, 6, 3),
    draw(m, i) {
      const r = cell("Independent points", "r ≥ " + m, "Rank threshold", !!i),
        s = cell(
          "Taylor coefficients",
          "s ≥ " + m,
          m === 0 ? "Empty condition" : "First " + m + " vanish",
          !i,
        );
      return [
        i ? s + arrow + r : r + arrow + s,
        (m === 0 ? "Both thresholds hold automatically. " : "") +
          (i
            ? "Assume the reverse implication for every m. Taking m = s gives r ≥ s."
            : "Assume the forward implication for every m. Taking m = r gives s ≥ r.") +
          " Together the two inequalities give r = s. The implications themselves still need justification.",
        m,
      ];
    },
  },
  beal: {
    title: "Follow a common prime",
    controls: prime() + choose(["x and y", "x and z", "y and z"]),
    draw(p, i) {
      const terms = ["xⁱ", "yʲ", "zᵏ"],
        missing = 2 - i;
      return [
        terms
          .map(
            (n, j) =>
              (j === 1 ? "<span>+</span>" : j === 2 ? "<span>=</span>" : "") +
              cell(n, "0", j === missing ? "Forced" : "Given", j === missing),
          )
          .join(""),
        `Modulo ${p}, the two selected terms vanish. The equation forces ${terms[missing]} to vanish too. Since ${p} is prime, it divides ${"xyz"[missing]}. That contradicts the assumption that no prime divides all three bases.`,
      ];
    },
  },
};
export function stepVisual(key) {
  if (!Object.hasOwn(examples, key)) return null;
  const { title, controls, draw } = examples[key];
  const root = document.createElement("div");
  root.className = "stepVisual vx" + key;
  root.innerHTML = `<div class="vxLabel">Interactive illustration</div><h3>${title}</h3><div class="vxControls">${controls}</div><div class="vxStage"></div><div class="vxNote" aria-live="polite"></div>`;
  const buttons = [...root.querySelectorAll("button")];
  function update() {
    const [body, note, value] = draw(
      Number(root.querySelector("select,input").value),
      buttons.findIndex((b) => b.getAttribute("aria-pressed") === "true"),
    );
    root.querySelector(".vxStage").innerHTML = body;
    root.querySelector(".vxNote").textContent = note;
    if (value !== undefined) root.querySelector("output").value = value;
  }
  for (const button of buttons)
    button.onclick = () => {
      for (const b of buttons)
        b.setAttribute("aria-pressed", String(b === button));
      update();
    };
  root.oninput = update;
  update();
  return root;
}

// Each model describes a single implication from the first curated step.
function model(key, title, label, min, max, start, render, options = []) {
  examples[key] = {
    title,
    controls:
      (options.length ? choose(options) : "") + range(label, min, max, start),
    draw(n, i) {
      const [left, right, note, diagram = ""] = render(n, i);
      return [
        '<div class="vxModel">' +
          diagram +
          '<div class="vxPair">' +
          cell(...left) +
          arrow +
          cell(...right, true) +
          "</div></div>",
        note,
        n,
      ];
    },
  };
}
const series = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const round = (x) => Number(x.toFixed(3));
function chart(body) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 320 82" fill="currentColor">' +
    body +
    "</svg>"
  );
}
function dots(xs) {
  return chart(
    '<path d="M12 41H308" stroke="currentColor" opacity=".4"/>' +
      xs
        .map((x) => '<circle cy="41" r="4" cx="' + (16 + x * 288) + '"/>')
        .join(""),
  );
}
function bars(values) {
  const w = 290 / values.length,
    peak = Math.max(1, ...values);
  return chart(
    values
      .map((v, j) => {
        const h = (v / peak) * 65;
        return (
          '<rect x="' +
          (15 + j * w) +
          '" y="' +
          (74 - h) +
          '" width="' +
          w * 0.78 +
          '" height="' +
          h +
          '" rx="2" opacity="' +
          (j === values.length - 1 ? 1 : 0.4) +
          '"/>'
        );
      })
      .join(""),
  );
}
model(
  "sha",
  "How many images survive?",
  "Sample size",
  1,
  60,
  24,
  (n, i) => {
    const k = [2, 4, 8][i];
    return [
      ["Kernel size", "≤ " + k, "Assumed bound"],
      ["Distinct images", "≥ " + Math.ceil(n / k), "In this sample"],
      "Each fiber contains at most " +
        k +
        " elements in this example. A finite kernel cannot compress an infinite group into a finite image.",
      bars(series(Math.ceil(n / k), (j) => Math.min(k, n - j * k))),
    ];
  },
  ["Kernel ≤ 2", "Kernel ≤ 4", "Kernel ≤ 8"],
);
model("symmetric", "Shift the critical line", "Power m", 1, 8, 1, (n) => [
  ["Original line", "½", "Re(s − m/2)"],
  ["Shifted line", (n + 1) / 2, "Re(s)"],
  "Add m/2 to both sides. For the first symmetric power the shifted line lies at real part 1. This only tracks the change of variables.",
  dots([0.1, (n + 1) / 10]),
]);
model(
  "tate",
  "Which order gives a finite nonzero limit?",
  "Rank r",
  0,
  6,
  2,
  (n, i) => {
    const k = i === 0 ? 0 : i === 1 ? n : n + 1;
    return [
      ["Numerator order", k, "Power of s − 1"],
      [
        "Quotient limit",
        k === n ? "≠ 0" : k < n ? "Pole" : "0",
        "After division",
      ],
      "The remaining power is " +
        (k - n) +
        ". Only a zero exponent preserves the finite, nonzero leading coefficient.",
    ];
  },
  ["Order 0", "Order r", "Order r + 1"],
);
model(
  "powerful",
  "Find consecutive powerful numbers",
  "Start n",
  2,
  36,
  8,
  (n) => {
    function factors(x) {
      const a = [];
      for (let p = 2; p <= x; p++) {
        let k = 0;
        while (x % p === 0) {
          k++;
          x /= p;
        }
        if (k) a.push([p, k]);
      }
      return [
        a.map(([p, k]) => p + "^" + k).join(" × "),
        a.every(([, k]) => k >= 2),
      ];
    }
    const pair = [n, n + 1].map((x) => {
      const [f, ok] = factors(x);
      return [String(x), f, ok ? "Powerful" : "Exponent 1"];
    });
    return [
      ...pair,
      "Every prime factor must occur at least twice. Try starting at 8 to see a pair. A finite search alone cannot rule out longer runs.",
    ];
  },
);
model(
  "adelic",
  "Keep the same place while rescaling",
  "Scale λ",
  1,
  10,
  3,
  (n) => [
    ["Input 6", "6 / " + n, "Evaluate P"],
    ["Scaled output", 12, "λ × P(6/λ)"],
    "For the example P(x) = 2x, the scale cancels. Using the same sampled place at every scale keeps its distribution fixed.",
  ],
);
model("heights", "Split a unit of mass", "Orbit size", 1, 12, 2, (n) => [
  ["Orbit", n, "Conjugates"],
  ["One share", round(100 / n) + "%", "Equal weights"],
  n === 1
    ? "A rational point can carry the entire mass. The nonrational assumption excludes this case."
    : "A nonrational orbit has at least two points. With equal weights each receives at most half.",
  bars(series(n, () => 1)),
]);
model("abc", "Compare the two bounds", "Radical R", 1, 20, 4, (n) => [
  ["Example ceiling", round(Math.max(10, n ** 1.5)), "max(10, R¹·⁵)"],
  ["Normalized", round(Math.max(10 / n ** 1.5, 1)), "Divide by R¹·⁵"],
  "Here ε = ½ and the fixed constant is 10. Since R ≥ 1, the normalized ceiling never exceeds 10.",
  bars(series(n, (i) => Math.max(10 / (i + 1) ** 1.5, 1))),
]);
model(
  "vojta",
  "Count marked points on the projective line",
  "Marked points",
  0,
  6,
  3,
  (n) => [
    ["Canonical degree", "−2", "Projective line"],
    ["Log degree", n - 2, "−2 + " + n],
    "Each distinct marked point adds one. The paper uses zero, one and infinity, giving degree one.",
    dots(series(n, (i) => (i + 1) / (n + 1))),
  ],
);
model(
  "schanuel",
  "Extract a rational basis",
  "Tuple length",
  1,
  8,
  4,
  (n, i) => [
    ["Coordinates", n, i ? "All zero" : "Multiples of x"],
    ["Basis size", i ? 0 : 1, i ? "Empty basis" : "Keep x"],
    i
      ? "The zero tuple has rank zero. The lower bound is automatic."
      : "Take x nonzero and the tuple x, 2x, …, nx. The full field contains x and its exponential, so any lower bound for that subfield carries over.",
    bars(series(n, (j) => (i ? 0 : j + 1))),
  ],
  ["Multiples", "Zero tuple"],
);
model(
  "dedekind",
  "Match ideals with positive integers",
  "Terms",
  1,
  18,
  6,
  (n) => {
    const terms = series(n, (i) => 1 / (i + 1) ** 2),
      sum = round(terms.reduce((a, b) => a + b, 0));
    return [
      ["Ideal sum", sum, "Norm ≤ " + n],
      ["Integer sum", sum, "At s = 2"],
      "Each ideal (k) has norm k. The bars show the matching terms 1/k². Passing beyond the convergence region requires analytic continuation.",
      bars(terms),
    ];
  },
);
model("tensors", "Measure the cost per copy", "Copies n", 1, 100, 25, (n) => [
  ["Log₂ overhead", round(Math.sqrt(n)), "Example √n"],
  ["Per copy", round(1 / Math.sqrt(n)), "√n / n"],
  "The bars show the overhead per copy from 1 to n. Any sublinear logarithmic overhead vanishes after division by n.",
  bars(series(n, (i) => 1 / Math.sqrt(i + 1))),
]);
model(
  "periods",
  "Which scales inherit a bound?",
  "Exponent k",
  1,
  10,
  5,
  (n, i) => [
    ["Selected scale", 2 ** n, "2ᵏ"],
    [
      "Bound applies",
      i ? "Unknown" : n >= 4 ? "Yes" : "Unknown",
      i ? "Odd scales only" : "All scales ≥ 16",
    ],
    i
      ? "An unbounded set of odd scales misses every positive power of two shown here."
      : "Once every sufficiently large scale is covered, the same bound holds along the tail of the selected sequence.",
  ],
  ["All large scales", "Odd scales"],
);
model(
  "mumford",
  "Does dimension force equality?",
  "Components",
  1,
  5,
  1,
  (n) => [
    ["Ambient group", n, "Copies of ℂ*"],
    ["Identity component", 1, "Dimension one"],
    n === 1
      ? "The ambient group is connected. A closed subgroup of equal dimension fills it."
      : "In the product of ℂ* with a cyclic group of order " +
        n +
        ", the identity component is proper despite having the same dimension.",
    dots(series(n, (j) => (j + 1) / (n + 1))),
  ],
);
model(
  "oddzeta",
  "Partition words by first symbol",
  "Weight w",
  0,
  12,
  6,
  (n) => {
    const counts = [1];
    for (let j = 1; j <= n; j++)
      counts.push((counts[j - 2] || 0) + (counts[j - 3] || 0));
    return [
      ["First weight 2", counts[n - 2] || 0, "Remaining words"],
      ["First weight 3", counts[n - 3] || 0, "Remaining words"],
      "Toy alphabet with weights 2 and 3. " +
        (n
          ? "Total words at this weight: " +
            counts[n] +
            ". Remove the first symbol to count each branch."
          : "Only the empty word has weight zero.") +
        " The bars start at weight zero.",
      bars(counts),
    ];
  },
);
model(
  "leopoldt",
  "Eliminate a dependent variable",
  "Coefficient a",
  1,
  8,
  2,
  (n) => [
    ["Linear relation", "y = " + n + "x", "Substitute for y"],
    ["Polynomial", "0", "y² − " + n * n + "x²"],
    "This polynomial factors as (y − " +
      n +
      "x)(y + " +
      n +
      "x). The linear relation already makes it vanish.",
  ],
);
model(
  "padic",
  "Stay inside a convergence disk",
  "Exponent k",
  1,
  6,
  2,
  (n, i) => [
    ["Input", "3^" + n, "Inside the disk"],
    ["Selected value", i ? "1" : "3^" + n, i ? "Outside" : "Inside"],
    i
      ? "Dividing by 3ᵏ gives 1. Its 3-adic norm exceeds the exponential convergence radius 1/√3."
      : "Selecting the original coordinate preserves its norm 3⁻ᵏ, below the radius 1/√3.",
  ],
  ["Keep coordinate", "Rescale"],
);
model(
  "zilber",
  "Spend a degree budget",
  "Degree budget",
  1,
  30,
  12,
  (n, i) => [
    ["Minimum degree", i + 1, "Per component"],
    ["Count bound", Math.floor(n / (i + 1)), "At most"],
    "Each component contributes at least " +
      (i + 1) +
      ". A fixed total budget bounds every finite subcollection, ruling out an infinite collection.",
    bars(series(Math.floor(n / (i + 1)), () => i + 1)),
  ],
  ["Degree ≥ 1", "Degree ≥ 2", "Degree ≥ 3"],
);
model(
  "abcformal",
  "Choose a discrete exponent",
  "ε in hundredths",
  1,
  100,
  25,
  (n) => {
    const k = Math.ceil(100 / n);
    return [
      ["Target ε", n / 100, "Positive tolerance"],
      ["Choose n", k - 1, "εₙ = 1/" + k],
      "The selected exponent increment is no larger than ε. For R ≥ 1 this keeps R raised to 1 + εₙ below or equal to R raised to 1 + ε. The constant may depend on n.",
    ];
  },
);
model(
  "valiant",
  "Check the separation witness",
  "Polynomial degree",
  1,
  8,
  3,
  (n, i) => [
    ["Grid family", "In VNP", "Assumed"],
    [
      "Excludes VP?",
      i ? "Yes" : "Unknown",
      i ? "All degrees" : "Only degree " + n,
    ],
    i
      ? "A family in VNP exceeding every polynomial bound lies outside VP. Combined with VP ⊆ VNP, this gives strict inclusion."
      : "Beating degree " +
        n +
        " alone leaves higher polynomial bounds possible. The premise needs every fixed degree.",
  ],
  ["One degree", "Every degree"],
);
model("matrix", "Compare two growth rates", "Size n = 2ᵏ", 1, 24, 8, (n) => [
  ["Trial cost", "n²", "Exponent 2"],
  ["Cost ratio", round(0.5 * 2 ** (n / 4)) + "×", "Lower bound / n²"],
  "For size " +
    (2 ** n).toLocaleString("en-US") +
    ", compare ½n⁹⁄⁴ with n². The ratio grows without bound. The same argument works for any fixed exponent below 9/4.",
  bars(series(n, (i) => 2 ** ((i + 1) / 4))),
]);
model(
  "alpoge",
  "Locate a candidate zero",
  "Real part in tenths",
  -20,
  15,
  5,
  (n) => [
    ["Real part", n / 10, "Candidate point"],
    ["Open strip", n > 0 && n < 10 ? "Inside" : "Outside", "0 < Re(s) < 1"],
    n > 0 && n < 10
      ? "The strip excludes both the pole at 1 and negative even integers. The marker represents a candidate, with no claim that it is a zero."
      : "The strict strip condition fails. The shaded interval excludes both endpoints.",
    chart(
      '<rect x="180" y="10" width="80" height="60" opacity=".15"/><path d="M20 40H300M180 10V70M260 10V70" stroke="currentColor"/><circle cy="40" cx="' +
        (180 + 8 * n) +
        '" r="6"/>',
    ),
  ],
);
model(
  "jacobian",
  "Lift two colliding points",
  "New coordinates",
  1,
  6,
  2,
  (n, i) => [
    ["New dimension", 3 + n, "Identity block"],
    [
      "Same image?",
      i ? "No" : "Yes",
      i ? "Different tails" : "Identical tails",
    ],
    "The block determinant stays unchanged because the extra block is the identity. " +
      (i
        ? "Different extra coordinates distinguish the images."
        : "Appending the same coordinates preserves the original collision."),
  ],
  ["Same tail", "Different tails"],
);
model(
  "eth",
  "Test the width quantifier",
  "Width k",
  1,
  10,
  3,
  (n, i) => [
    ["Clause width", i ? "k = n" : n, i ? "Growing" : "Fixed"],
    ["Covered?", !i && n >= 2 ? "Yes" : "No", "Fixed k ≥ 2"],
    i
      ? "Growing width is outside this quantifier. Constants depending on k may change with the input."
      : "The stated range covers every fixed integer from two onward. Try three to check that specialization.",
  ],
  ["Fixed", "Growing"],
);
model(
  "geometric",
  "Shrink a geometric sequence",
  "Ratio in tenths",
  1,
  9,
  5,
  (n) => [
    ["Ratio", n / 10, "Between 0 and 1"],
    ["Fourth term", Number((n / 10) ** 4).toFixed(4), "r⁴"],
    "The points mark the first eight powers, starting with r. At 0.5 they give the dyadic sequence. The restrictions on translated and scaled copies still apply.",
    dots(series(8, (i) => (n / 10) ** (i + 1))),
  ],
);
model(
  "dyadic",
  "Fit a sequence inside an interval",
  "Interval length",
  1,
  12,
  6,
  (n) => [
    ["Open interval", "(0, " + n + ")", "Positive length"],
    ["First term", n / 2, "Scale by " + n],
    "Every term is positive and at most half the interval length. A set avoiding all such copies cannot contain an interval. The first eight terms are shown on a fixed 0–12 scale.",
    dots(series(8, (i) => n / 12 / 2 ** (i + 1))),
  ],
);
model(
  "distances",
  "Count squared distances on a grid",
  "Points per axis",
  2,
  12,
  4,
  (n, i) => {
    const d = 3 + i;
    let sums = new Set([0]);
    for (let j = 0; j < d; j++)
      sums = new Set([...sums].flatMap((s) => series(n, (k) => s + k * k)));
    const max = d * (n - 1) ** 2;
    return [
      ["Grid points", n ** d, d + " dimensions"],
      ["Distances", sums.size - 1, "Upper limit " + max],
      "Each mark shows an attainable positive squared distance. The upper limit is the sum of the largest squared gaps on all axes. This checks one grid family.",
      dots([...sums].filter(Boolean).map((x) => x / max)),
    ];
  },
  ["3D", "4D"],
);
model("erdossos", "Build two disjoint cliques", "Tree size t", 2, 8, 5, (n) => {
  const pts = series(n - 1, (j) => [
    33 * Math.cos((j * 2 * Math.PI) / (n - 1)),
    40 + 33 * Math.sin((j * 2 * Math.PI) / (n - 1)),
  ]);
  return [
    ["Average degree", n - 2, "Exactly t − 2"],
    ["Largest component", n - 1, "Vertices"],
    "A connected tree on " +
      n +
      " vertices cannot fit in either component. Equality at the threshold is insufficient.",
    chart(
      [85, 235]
        .map((x) =>
          pts
            .map(
              ([a, b], j) =>
                pts
                  .slice(j + 1)
                  .map(
                    ([c, d]) =>
                      '<path stroke="currentColor" d="M' +
                      (x + a) +
                      " " +
                      b +
                      "L" +
                      (x + c) +
                      " " +
                      d +
                      '"/>',
                  )
                  .join("") +
                '<circle cx="' +
                (x + a) +
                '" cy="' +
                b +
                '" r="4"/>',
            )
            .join(""),
        )
        .join(""),
    ),
  ];
});
model(
  "sphere",
  "Apply the same root to both sets",
  "Root degree",
  2,
  8,
  3,
  (n) => [
    ["Matching quotients", 16, "Both witnesses"],
    ["Matching roots", round(16 ** (1 / n)), "Both images"],
    "For this positive example each witness gives the same root. Mapping equal sets through the same defined function preserves equality in both directions.",
  ],
);
model(
  "spectral",
  "Trace the contact points",
  "Polynomial degree",
  1,
  8,
  3,
  (n) => {
    const y = (j) => 40 - 32 * Math.cos(n * Math.acos(j / 150 - 1));
    return [
      ["Degree", n, "Chebyshev Tₙ"],
      ["Contacts", n + 1, "At ±1"],
      "On the normalized interval [−1, 1], the marked extrema are candidates for support when the integral bounds are tight. The remaining moment conditions still matter.",
      chart(
        '<polyline fill="none" stroke="currentColor" stroke-width="2" points="' +
          series(301, (j) => 10 + j + "," + y(j)).join(" ") +
          '"/>' +
          series(
            n + 1,
            (j) =>
              '<circle cx="' +
              (160 + 150 * Math.cos((Math.PI * j) / n)) +
              '" cy="' +
              (j % 2 ? 72 : 8) +
              '" r="4"/>',
          ).join(""),
      ),
    ];
  },
);
model(
  "riemann",
  "Choose the cap before the target",
  "Target R",
  1,
  20,
  12,
  (n, i) => {
    const b = [5, 10, 15][i];
    return [
      ["Fixed cap", b, "Gain ≤ B(C)"],
      ["Target", n, n > b ? "Incompatible" : "Overlap possible"],
      "These are illustrative thresholds. " +
        (n > b
          ? "No gain can reach R and stay below or equal to the cap."
          : "Try a target above the fixed cap.") +
        " The argument requires the same admissible example and normalization for both bounds.",
      bars([b, n]),
    ];
  },
  ["Cap 5", "Cap 10", "Cap 15"],
);
