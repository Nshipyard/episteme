import { createHash } from "node:crypto";

// These hints choose decorative artwork only. Title matches take precedence.
const subjects = {
  number:
    /\b(number theor\w*|riemann hypothesis|primes?|zeta|diophantine|arithmetic progressions?|modular forms?|goldbach|twin prime)\b/i,
  graph:
    /\b(graphs?|networks?|vertices|adjacency|chromatic|hypergraphs?|combinatorics)\b/i,
  spectral:
    /\b(spectral|spectrums?|spectra|eigen\w*|fourier|harmonic analysis|frequenc\w+|oscillat\w+|waves?)\b/i,
  probability:
    /\b(probabil\w*|random|stochastic|distributions?|gaussian|markov|bayes\w*|martingales?|statistics|variance)\b/i,
  topology:
    /\b(topolog\w*|knots?|homotop\w+|homology|cohomology|braids?|torus)\b/i,
  geometry:
    /\b(geometr\w+|manifolds?|curvature|geodesics?|surfaces?|triangles?|euclidean|riemannian|polytopes?)\b/i,
  algebra:
    /\b(algebra\w*|polynomials?|quadratic\w*|matrices|matrix|rings?|group theory|finite fields?|equations?|square roots?|factorization)\b/i,
};
export function paperArt(body, id) {
  let subject = "general";
  for (const text of [body.title, body.abstract, body.claim]) {
    const match = Object.entries(subjects).find(([, pattern]) =>
      pattern.test(text || ""),
    );
    if (match) {
      subject = match[0];
      break;
    }
  }
  const seed = createHash("sha256")
    .update(String(id || body.id || body.url || body.title))
    .digest("hex");
  return { subject, seed };
}

const tau = Math.PI * 2,
  { sin, cos, exp, sqrt } = Math;
const blue = "#174b79",
  gold = "#ae5d23";
const series = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const point = ([x, y]) => x.toFixed(2) + "," + y.toFixed(2);
const curve = (fn, n = 100, style = "") =>
  "<polyline " +
  style +
  ' points="' +
  series(n + 1, (i) => point(fn(i / n)) + " ") +
  '"/>';
const dot = ([x, y], r, color) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="none"/>`;

// Normalized paper coordinates, centered on the illustration. All SVG attributes
// derive from bounded numbers and fixed colors, never manuscript strings.
export function drawArt({ subject, seed }) {
  const values = Buffer.from(seed, "hex");
  const u = (i) => values.readUInt16BE(i * 2) / 65536;
  const phase = tau * u(0),
    a = u(1),
    b = u(2),
    c = u(3);
  let art;
  switch (subject) {
    case "number": {
      // Sacks spiral. Each dot is a prime, with one turn per unit of sqrt(n).
      const limit = 1050 + Math.floor(900 * a);
      const composite = new Uint8Array(limit);
      art = "";
      for (let i = 2; i < limit; i++) {
        if (composite[i]) continue;
        for (let j = i * i; j < limit; j += i) composite[j] = 1;
        const r = sqrt(i / limit),
          t = tau * sqrt(i) + phase;
        art += dot(
          [r * (102 + 18 * c) * cos(t), r * 100 * sin(t)],
          i % 7 === Math.floor(6 * b) + 1 ? 3.9 : 2.65,
          i % 7 === Math.floor(6 * b) + 1 ? gold : blue,
        );
      }
      break;
    }
    case "spectral": {
      const frequency = 1.3 + 1.9 * a;
      art = series(26, (i) =>
        curve(
          (t) => {
            const x = 2 * t - 1,
              z = i / 25;
            return [
              151 * x,
              (z - 0.5) * 52 +
                sin(frequency * tau * x + phase + z * (2 + 4 * b)) *
                  exp(-x * x * (2 + c)) *
                  72,
            ];
          },
          140,
          i === 13 ? 'stroke="' + gold + '" stroke-width="3.6"' : "",
        ),
      );
      break;
    }
    case "geometry": {
      const mesh = (x, y) => [
        81 * x + 65 * y,
        31 * y - 25 * x + 46 * cos(x * (2 + a) + phase) * sin(y * (2 + b) + c),
      ];
      art = series(
        19,
        (i) =>
          curve((t) => mesh(i / 9 - 1, 2 * t - 1), 60) +
          curve(
            (t) => mesh(2 * t - 1, i / 9 - 1),
            60,
            i === 9 ? 'stroke="' + gold + '" stroke-width="3"' : "",
          ),
      );
      break;
    }
    case "graph": {
      const n = 9 + Math.floor(a * 7);
      const nodes = Array.from({ length: n }, (_, i) => {
        const t = (tau * i) / n + phase,
          r = 0.74 + 0.26 * u(i);
        return [146 * r * cos(t), 98 * r * sin(t)];
      });
      art =
        series(n, (i) =>
          series(3, (j) =>
            curve(
              (t) =>
                nodes[
                  (i +
                    t * [1, 2 + Math.floor(b * 2), 4 + Math.floor(c * 2)][j]) %
                    n
                ],
              1,
              'opacity=".77"',
            ),
          ),
        ) +
        series(
          n,
          (i) =>
            dot(nodes[i], 10, "white") + dot(nodes[i], 7, i % 4 ? blue : gold),
        );
      break;
    }
    case "probability": {
      art = series(15, (i) =>
        curve(
          (t) => {
            const z = i / 14,
              x = t * 2 - 1,
              mean = (z - 0.5) * (1 + a * 0.42),
              sigma = 0.13 + 0.22 * b + 0.12 * z;
            return [
              153 * x,
              83 -
                165 *
                  exp(-0.5 * ((x - mean) / sigma) ** 2) *
                  (0.76 + 0.24 * cos(phase + z * 3)),
            ];
          },
          120,
          i === 7 ? 'stroke="' + gold + '" stroke-width="3.5"' : "",
        ),
      );
      break;
    }
    case "topology": {
      // Paint a torus knot from back to front to preserve crossings.
      const q = a < 0.5 ? 3 : 5;
      const knot = (t) => {
        const r = 72 + (26 + 6 * b) * cos(q * t + phase);
        return [1.28 * r * cos(2 * t + c), r * sin(2 * t + c)];
      };
      // Draw each rear arc first, then bridge crossings with the front arcs.
      art = curve((t) => knot(t * tau), 360, 'stroke-width="13"');
      art += series(q, (i) => {
        const front = (v) => knot((tau * i + Math.PI * v - phase) / q);
        return (
          curve(
            front,
            64,
            'stroke="white" stroke-width="21" stroke-linecap="butt"',
          ) +
          curve(front, 64, 'stroke-width="13"') +
          curve(
            (v) => front(0.33 + 0.34 * v),
            28,
            'stroke="' + gold + '" stroke-width="13"',
          )
        );
      });
      break;
    }
    case "algebra": {
      // A family of Chebyshev curves, parameterized by cos(mt), cos(nt).
      const m = 2 + Math.floor(a * 3),
        n = m + 1;
      art = series(8, (i) =>
        curve(
          (t) => [
            (144 - i * 4) * cos(m * Math.PI * t),
            (91 - i * 3) * cos(n * Math.PI * t) * (1 - 0.16 * b) +
              i * (c - 0.5),
          ],
          180,
          i === 0 ? 'stroke="' + gold + '" stroke-width="3"' : "",
        ),
      );
      break;
    }
    default: {
      const petals = 3 + Math.floor(a * 7);
      art = series(18, (i) =>
        curve((t) => {
          const angle = t * tau,
            r =
              67 +
              32 * cos(angle * petals + phase + i * (0.07 + 0.13 * b)) +
              i * 0.74;
          return [(1.2 + 0.13 * c) * r * cos(angle), 0.91 * r * sin(angle)];
        }, 200),
      );
    }
  }
  return `<g fill="none" stroke="${blue}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${art}</g>`;
}
