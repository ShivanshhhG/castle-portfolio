// Sculpts the statues from distance fields and writes ../statues.js.
// Run all parts in parallel: node tools/sculpt.mjs
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const { abs, min, max, sin, cos, hypot, sqrt, exp, floor, atan2, PI } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const p = hypot(x / a, y / b, z / c), q = hypot(x / a / a, y / b / b, z / c / c); return q < 1e-9 ? -min(a, b, c) : p * (p - 1) / q; };
const box = (x, y, z, a, b, c, r = .01) => { const u = abs(x) - a + r, v = abs(y) - b + r, w = abs(z) - c + r; return hypot(max(u, 0), max(v, 0), max(w, 0)) + min(max(u, v, w), 0) - r; };
const cap = (x, y, z, A, B, ra, rb = ra, lames = 0, lip = .008) => { const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2], h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  let r = mix(ra, rb, h); if (lames) { const t = h * lames, u = t - floor(t); r += lip * (1 - u) * smooth(0, .12, u); } return hypot(px - dx * h, py - dy * h, pz - dz * h) - r; };
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), w = smooth(0, 1, z - k), c = (a, b, d) => hash(i + a, j + b, k + d);
  return mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w); };

const HEAD = [0, 1.75, .09];
function mask(X, Y, Z) {
  let y0 = Y - HEAD[1], z0 = Z - HEAD[2]; const c = cos(.13), s = sin(.13), x = abs(X), y = y0 * c - z0 * s * -1, z = z0 * c - y0 * s;
  const plate = (a, b, d, n) => (x * a + y * b + z * d) / hypot(a, b, d) - n;
  let d = ell(x, y, z, .1, .148, .122);
  d = smax(d, plate(.8, -.22, .55, .092), .006); d = smax(d, plate(.5, -.8, .4, .112), .006); d = smax(d, plate(.25, .5, .85, .121), .008);
  const base = d;
  d = smin(d, cap(x, y, z, [.004, .021, .126], [.085, .072, .07], .0155, .009), .006);
  d = smin(d, cap(x, y, z, [0, .03, .118], [0, -.036, .138], .0075, .0145), .01);
  d = smin(d, cap(x, y, z, [.05, -.012, .103], [.03, -.055, .112], .008, .006), .014);
  d = smax(d, -cap(x, y, (z - .11) * .35, [.021, .0, 0], [.069, .026, 0], .0098, .0075), .003); d = smax(d, -ell(x - .068, y + .05, z - .098, .02, .036, .03), .014);
  d = smax(d, -box(x, y + .076 + x * .12, z - .1, .04, .0125, .05, .004), .003);
  for (const bx of [0, .0145, .029]) d = min(d, cap(x, y, z, [bx, -.096, .108 - bx * .25], [bx, -.056, .118 - bx * .3], .0036));
  for (const [rx, ry] of [[.03, .092], [.062, .078], [.083, -.012], [.071, -.055], [.05, -.1], [.018, -.122]]) if (z > 0) d = smin(d, max(hypot(x - rx, y - ry) - .0052, base - .0042), .002);
  d += .0028 * exp(-((x / .0018) ** 2)) * smooth(.045, .06, y) + .0024 * exp(-(((y - .068 - x * .2) / .0018) ** 2));
  return d + .0016 * (noise(X * 38, Y * 38, Z * 38) - .5) + .0009 * smooth(.62, .8, noise(X * 260, Y * 30, Z * 60));
}
function arm(x, y, z, sh, el, wr, up, big = 1) {
  const sg = Math.sign(sh[0]); let d = 9; for (let i = 0; i < 4; i++) { const a = x - sh[0] - sg * i * .02 * big, b = y - sh[1] - .02 * big + i * .034 * big, c = z - sh[2], R = [.118 + i * .006, .092 - i * .004, .118 + i * .004].map((v) => v * big); const e = ell(a, b, c, ...R); d = min(d, max(e, -(b + .035 * big), -e - .022)); if (i === 3) d = min(d, e + .014); }
  d = min(d, cap(x, y, z, sh, el, .062, .052, 4)); d = min(d, ell(x - el[0], y - el[1], z - el[2], .066, .066, .07)); d = min(d, cap(x, y, z, el, wr, .058, .045, 3, .01));
  d = min(d, cap(x, y, z, [mix(el[0], wr[0], .74), mix(el[1], wr[1], .74), mix(el[2], wr[2], .74)], wr, .05, .063));
  const s = Math.sign(wr[0]);
  if (up) { const w = wr, P = [w[0], w[1] + .085, w[2] + .012]; d = smin(d, ell(x - P[0], y - P[1], z - P[2], .052, .06, .03), .02);
    for (let i = 0; i < 4; i++) { const fx = (i - 1.5) * .027, a = [P[0] + fx, P[1] + .045, P[2]], b = [P[0] + fx * 1.5, P[1] + .098, P[2] + .024], c = [P[0] + fx * 1.55, P[1] + .15, P[2] + .083]; d = min(d, cap(x, y, z, a, b, .0145, .013, 2, .003), cap(x, y, z, b, c, .0125, .0015, 2, .003)); }
    d = min(d, cap(x, y, z, [P[0] - s * .045, P[1] - .02, P[2] + .01], [P[0] - s * .092, P[1] + .035, P[2] + .045], .016, .013), cap(x, y, z, [P[0] - s * .092, P[1] + .035, P[2] + .045], [P[0] - s * .088, P[1] + .075, P[2] + .07], .013, .008));
  } else { const P = [wr[0], wr[1] + .008, wr[2] + .075]; d = smin(d, ell(x - P[0], y - P[1], z - P[2], .053, .03, .064), .02);
    for (let i = 0; i < 4; i++) { const fx = (i - 1.5) * .027, a = [P[0] + fx, P[1] + .006, P[2] + .045], b = [P[0] + fx * 1.15, P[1] - .002, P[2] + .1], c = [P[0] + fx * 1.15, P[1] - .082, P[2] + .118]; d = min(d, cap(x, y, z, a, b, .015, .0135, 2, .003), cap(x, y, z, b, c, .0125, .0015, 2, .003)); }
    d = min(d, cap(x, y, z, [P[0] - s * .045, P[1], P[2]], [P[0] - s * .075, P[1] - .035, P[2] + .055], .016, .01)); }
  return d;
}
const wear = (d, x, y, z) => d + .0022 * (noise(x * 24, y * 24, z * 24) - .5);
function steel(X, y, z) {
  let d = arm(X, y, z, [.27, 1.43, -.01], [.46, 1.14, .02], [.47, 1.045, .33], false, 1.24);
  d = min(d, arm(X, y, z, [-.27, 1.43, -.01], [-.48, 1.13, .1], [-.5, 1.27, .4], true, 1.24));
  const x = abs(X), leg = (n, a) => min(n, a);
  d = leg(d, cap(x, y, z, [.13, .79, .1], [.19, .8, .56], .108, .088, 5, .012)); d = leg(d, ell(x - .19, y - .8, z - .6, .096, .102, .09)); d = leg(d, cap(x, y, z, [.19, .8, .67], [.19, .86, .74], .05, .006)); d = leg(d, cap(x, y, z, [.19, .66, .63], [.21, .4, .635], .088, .098)); d = leg(d, cap(x, y, z, [.21, .4, .635], [.212, .17, .66], .092, .064)); d = leg(d, max(abs(y - .2) - .02, hypot(x - .211, z - .658) - .083));
  d = smin(d, cap(x, y, z, [.19, .7, .69], [.21, .22, .705], .02, .012), .03); d = leg(d, cap(x, y, z, [.21, .14, .66], [.215, .055, .86], .076, .045, 5, .008)); d = leg(d, box(x - .215, y - .035, z - .74, .055, .035, .14, .03));
  for (const [a, b, c, e, f, g] of [[.27, 1.53, .02, .31, 1.74, .0], [.35, 1.5, -.02, .47, 1.69, -.05], [.4, 1.44, .03, .57, 1.55, .04]]) d = smin(d, cap(x, y, z, [a, b, c], [e, f, g], .03, .0015), .02);
  const cz = z - .035, th = atan2(X, cz), el = (hypot(X / .182, cz / .222) - 1) * .19; d = min(d, max(abs(el) - .0085 - .003 * sin(th * 30), abs(y - 1.868 - .012 * cos(th * 2)) - .019));
  const st = 2 * PI / 13, ti = Math.round(th / st), ta = ti * st, H = ti % 2 ? .1 : ti === 0 ? .25 : .19; if (y > 1.7) d = min(d, cap(X, y, z, [sin(ta) * .184, 1.86, .035 + cos(ta) * .224], [sin(ta) * (.2 + H * .16), 1.87 + H, .035 + cos(ta) * (.236 + H * .1)], .0155, .001));
  return wear(d, X, y, z);
}
const crease = (x, y, z) => { const n = noise(x, y, z), m = noise(x * 2.1 + 5, y * 2.1, z * 2.1); return (1 - abs(2 * n - 1)) ** 2 * .7 + (1 - abs(2 * m - 1)) ** 2 * .3; };
function cloth(X, y, z) {
  const x = abs(X), drape = 1.6 * noise(X * 3, y * 2.2, z * 3);
  let hood = smin(ell(x, y - 1.775, z - .005, .172, .215, .195), ell(x, y - 1.55, z + .02, .2, .17, .17), .1);
  hood = smin(hood, ell(x, y - 1.945 + (z - .1) * .22, z - .15, .055, .055, .17), .1) - .024 * crease(X * 9 + drape, y * 4 - z * 5, z * 8) * smooth(2.0, 1.72, y) - .014 * crease(X * 5, y * 13 + x * 9, z * 5) * smooth(1.72, 1.55, y);
  const rag = .007 * (noise(y * 14, X * 6, 3) - .5), gap = y < 1.7 ? hypot(x, (y - 1.7) * .86) - .106 + rag : arch(x, y, .106 - rag, 1.765); hood = smax(abs(hood) - .0125, -max(gap, .06 - z), .012); hood = min(hood, max(abs(gap - .004) - .0085, abs(hood) - .007));
  // a rolled hem round the face opening
  let mantle = ell(x, y - 1.4, z + .035, .39, .15, .2) - .055 * crease(X * 6 + drape, y * 7 + x * 8, z * 7); mantle = smax(mantle, -ell(x, y - 1.72, z - .1, .12, .2, .14), .02);
  // tunic: sags over the belt, gathers below it
  let body = smin(ell(x, y - 1.16, z - .005, .225, .36, .165), ell(x, y - .8, z - .2, .28, .13, .4), .12);
  body -= .058 * crease(X * 6 + y * 2.5 * Math.sign(X), y * 6 - x * 7, z * 6) * smooth(1.42, 1.25, y) * smooth(1.0, 1.06, y) + .05 * crease(X * 15 + drape, y * 2.4, z * 4) * smooth(1.0, .93, y) + .014 * exp(-(((y - 1.035) / .02) ** 2));
  const swing = .11 * (noise(X * 15 + 3 + .4 * sin(y * 5), y * 1.3, 2) - .5) + .022 * sin(X * 50 + 3 * y); body = smin(body, box(x, y - .44, z - .64 - swing * smooth(.8, .56, y), .12 + .035 * smooth(.8, .1, y), .39, .024, .018), .05);
  const q = z + .06 + .075 * (noise(X * 8, y * 1.3, 4) - .5) * smooth(1.4, .8, y);
  let cloak = smin(cap(x, y, q * 1.25, [.31, 1.36, -.06], [.6, .5, .0], .085, .1), cap(x, y, q * 1.1, [.6, .5, 0], [.68, .02, .3], .1, .15), .12);
  cloak = smin(cloak, box(x, y - .75, z + .17 + .04 * (noise(X * 11, y, 1) - .5), .42 + .16 * smooth(1.3, .2, y), .68, .04, .03), .1) - .075 * crease(X * 8 + drape, y * 1.7, z * 7);
  let train = ell(x - .62, y - .0, z - .42, .3, .07, .5) - .05 * crease(X * 8, 3, z * 4 + x * 4); cloak = smin(cloak, max(train, -y), .1);
  let d = smin(hood, mantle, .03); d = smin(d, body, .03); d = smin(d, cloak, .06);
  return d + .004 * (noise(X * 30, y * 30, z * 30) - .5);
}
// ---- The throne, in the lord's own frame ----
const arch = (x, y, w, ys) => { const c = w * .9; return y < ys ? x - w : hypot(x + c, y - ys) - (w + c); };
function skull(X, y, z) {
  const x = abs(X); let d = ell(x, y - .02, z + .015, .075, .08, .092); d = smax(d, -(ell(x - .085, y, z - .035, .02, .035, .035)), .025);
  d = smin(d, ell(x, y + .042, z - .04, .047, .052, .043), .03); d = smin(d, cap(x, y, z, [.03, -.026, .072], [.066, -.018, .018], .0125, .009), .012); d = smin(d, cap(x, y, z, [.006, .006, .079], [.05, .011, .056], .012, .01), .016);
  d = smax(d, -ell(x - .0275, y + .013, z - .083, .0195, .0165, .034), .006); d = smax(d, -max(ell(x, y + .046, z - .088, .0105, .017, .022), -x + .0012 - .4 * max(0, -(y + .05))), .004);
  let jaw = smin(cap(x, y, z, [0, -.112, .068], [.034, -.102, .05], .014, .013), cap(x, y, z, [.034, -.102, .05], [.052, -.052, -.008], .013, .01), .012); d = smin(d, jaw, .008);
  const tooth = abs(x % .0135 - .00675); d = min(d, max(box(x, y + .083, z - .066 + x * x * 9, .031, .0165, .011, .004), .0009 - (.00675 - tooth), .0011 - abs(y + .083)));
  return d + .0035 * (noise(X * 60, y * 60, z * 60) - .5) + .006 * smooth(.7, .95, noise(X * 34 + 4, y * 34, z * 34));
}
function throne(X, y, z) {
  const x = abs(X); let d = box(x, y - .06, z - .08, .97, .07, .84, .025); d = min(d, box(x, y - .165, z - .05, .87, .045, .73, .02), box(x, y - .43, z, .62, .24, .5, .025), box(x, y - .635, z - .01, .66, .035, .54, .02));
  const nx = ((x + .1) % .2) - .1; d = smax(d, -max(arch(abs(nx), y - .22, .062, .19), .455 - z), .008);
  // arms
  d = min(d, box(x - .58, y - .55, z - .02, .085, .36, .46, .02)); const az = ((z + 1.0) % .2) - .1; d = smax(d, -max(arch(abs(az), y - .32, .06, .3), .64 - x, abs(z) - .4), .008);
  d = min(d, cap(x, y, z, [.565, .915, -.4], [.565, .915, .44], .082, .086)); d = min(d, max(hypot(hypot(x - .565, y - .915) - .086, ((z + 1) % .12) - .06) - .012, abs(z) - .4));
  const pr = hypot(x - .57, z - .5); d = min(d, max(pr - .075 - .008 * cos(atan2(x - .57, z - .5) * 8), abs(y - .45) - .4)); for (const ry of [.24, .31, .72, .79]) d = min(d, hypot(pr - .085, y - ry) - .02);
  // the back: slab, recess, rays, two ropes and crockets
  const A = arch(x, y, .78, 2.35), ray = atan2(x, y - 1.8), rr = hypot(x, y - 1.8); let slab = max(A, abs(z + .44) - .18, -y); slab = smax(slab, -max(A + .19, -(z + .36) + .028 * (abs(((ray / .1745) % 1) - .5) * 2) * smooth(.2, .42, rr)), .01); d = min(d, slab);
  const tw = .007 * sin((y * .9 + x * .75) * 75 + atan2(z + .26, A + .045) * 2); d = min(d, hypot(A + .045, z + .26) - .034 - tw, hypot(A + .16, z + .27) - .022 - tw * .6);
  if (y > 2.2) d = smin(d, hypot(A - .035, ((y + .02) % .19) - .095, z + .42) - .052, .03);
  d = min(d, box(x - .87, y - 1.3, z + .46, .15, 1.24, .07, .02)); d = smax(d, -max(arch(abs(x - .885), y - .5, .05, 1.35), -(z + .43), .4 - y), .01);
  // side towers
  const px = x - 1.02, pz = z + .36, r = hypot(px, pz), u = abs(px), v = abs(pz); let col = min(r - .085, hypot(u - .068, v - .068) - .042); col = max(col, y - 3.0, -y); d = min(d, col);
  for (const ry of [.42, 1.22, 2.05, 2.86]) d = min(d, hypot(max(u, v) * .55 + r * .5 - .128, y - ry) - .024, hypot(r - .12, y - ry - .05) - .014); d = min(d, box(px, y - .2, pz, .15, .2, .15, .02), box(px, y - 3.0, pz, .155, .05, .155, .015));
  const t = (y - 3.04) / 1.15; if (t > -.1) { const R = .13 * (1 - t); d = min(d, max((max(u, v, (u + v) * .72) - R) * .96, -t, t - 1)); d = smin(d, max(hypot(max(u, v, (u + v) * .72) - R - .012, ((y + .03) % .15) - .075) - .024, t - .88, -t), .02); d = min(d, hypot(r, y - 4.19) - .036); }
  // horns either side of the crowning skull
  d = smin(d, cap(x, y, z, [.1, 3.62, -.32], [.34, 3.74, -.26], .075, .062, 5, .009), .02); d = min(d, cap(x, y, z, [.34, 3.74, -.26], [.52, 4.02, -.17], .062, .04, 5, .008), cap(x, y, z, [.52, 4.02, -.17], [.5, 4.36, -.06], .04, .004, 5, .005));
  const n = noise(X * 6 + 3, y * 6, z * 6), chip = .03 * smooth(.62, .92, n) + .009 * (noise(X * 22, y * 22, z * 22) - .5), crack = .02 * smooth(.035, 0, abs(noise(X * 2.3 + 9, y * 2.3, z * 2.3) - .5)) * smooth(.45, .6, noise(X * 1.4, y * 1.4 + 6, z));
  return d + chip + crack;
}
function gold(X, y, z) {
  const x = abs(X); let torso = ell(x, y - 1.16, z - .005, .225, .36, .165);
  let d = max(abs(y - .985) - .032, torso - .026, -torso + .012); d = min(d, box(x, y - .985, z - .176, .052, .046, .014, .006)); d = smax(d, -max(box(x, y - .985, z - .195, .036, .031, .012, .004)), .003);
  const disc = max(hypot(x - .165, y - 1.44) - .05, abs(z - .165) - .014); d = min(d, smax(disc, -max(abs(hypot(x - .165, y - 1.44) - .034) - .004, .172 - z), .003), ell(x - .165, y - 1.44, z - .175, .018, .018, .014));
  for (let i = 0; i < 13; i++) { const t = i / 12, lx = mix(0, .165, t), ly = 1.365 + .075 * t * t, lz = .212 - .03 * t; const u = i % 2 ? [.004, .011, .011] : [.013, .009, .004]; d = min(d, abs(ell(x - lx, y - ly, z - lz, u[0] + .006, u[1] + .004, u[2] + .006)) - .0032); }
  return d;
}
// ---- The witches: robe and hat, skin, hair, staff ----
const lean = (y) => .1 * smooth(.95, 1.62, y);
function witchCloth(X, y, z0) {
  const z = z0 - lean(y), x = abs(X), a = atan2(X, z), r = hypot(X, z * 1.18), ca = cos(a), sa = sin(a);
  const R = y < 1.05 ? mix(.37, .165, smooth(.05, 1.05, y) ** .8) : mix(.165, .19, smooth(1.05, 1.35, y));
  const folds = (.13 * smooth(1.25, .2, y) + .03) * crease(ca * 3.6 + 4, sa * 3.6, y * .8) + .03 * crease(X * 9, y * 8, z * 9) + .02 * exp(-(((y - 1.03) / .022) ** 2)) - .034 * exp(-(((y - 1.03) / .016) ** 2));
  let d = max((r - R + folds) * .72, y - 1.4, .06 + .34 * smooth(.42, .7, noise(ca * 10.5, sa * 10.5, 2)) + .24 * noise(ca * 24, sa * 24, 5) - y);
  let cape = ell(x, y - 1.34, z + .01, .27, .15, .185) - .075 * crease(X * 7, y * 5 + x * 6, z * 7); d = min(d, max(cape - .012, 1.0 + .3 * smooth(.35, .7, noise(X * 21, 1, z * 21)) - y));
  let sl = smin(cap(x, y, z0, [.21, 1.36, .09], [.35, 1.12, .17], .07, .066), cap(x, y, z0, [.35, 1.12, .17], [.265, 1.13, .38], .06, .1), .05) - .022 * crease(X * 10, y * 9, z0 * 10); sl = smin(sl, cap(x, y, z0, [.31, 1.06, .24], [.3, .74, .29], .06, .008), .07); sl = min(sl, cap(x, y, z0, [.37, 1.08, .2], [.385, .66, .19], .034, .006), cap(x, y, z0, [.26, 1.05, .3], [.245, .82, .33], .028, .005)); sl = smax(sl, -cap(x, y, z0, [.262, 1.13, .33], [.25, 1.135, .46], .05, .094), .01); d = smin(d, sl, .03);
  // the hat: a wide bent brim and a crooked, crumpled cone
  const hx = X, hz = z0 - .085, hr = hypot(hx, hz), ha = atan2(hx, hz), by = 1.775 + .035 * sin(ha * 2 + .7) + .022 * sin(ha * 5) - .16 * hr * hr - .05 * smooth(.1, .35, hz); d = min(d, max(abs(y - by) - .011, hr - .345 + .035 * noise(cos(ha) * 4, sin(ha) * 4, 5)));
  const k = .022 * crease(X * 5, y * 13, z0 * 6); let cone = smin(cap(X, y, z0, [0, 1.79, .08], [.015, 2.02, .03], .138, .088), cap(X, y, z0, [.015, 2.02, .03], [.07, 2.2, -.06], .086, .05), .03); cone = smin(cone, cap(X, y, z0, [.07, 2.2, -.06], [.03, 2.25, -.25], .05, .006), .025) - .012 + k; d = smin(d, max(cone, 1.77 - y), .012);
  d = min(d, max(abs(hr - .142) - .012, abs(y - 1.83) - .02));
  return smax(d, -ell(X, y - 1.64, z0 - .12, .1, .115, .12), .02);
}
function witchSkin(X, y, z) {
  const x = abs(X), Y = y - 1.655, Z = z - .115;
  const jx = X - .01 * smooth(-.04, -.14, Y);
  let d = ell(x, Y - .012, Z, .072, .1, .086); d = smin(d, ell(x - .05, Y + .018, Z - .052, .019, .013, .024), .016); d = smin(d, cap(x, Y, Z, [.006, .034, .088], [.06, .052, .058], .012, .008), .012);
  // long jaw hung on two thin strips of cheek
  d = smin(d, cap(x, Y, Z, [.056, -.02, .035], [.036, -.13, .056], .012, .011), .016); d = smin(d, cap(jx, Y, Z, [-.03, -.142, .062], [.03, -.142, .062], .0125, .0125), .012); d = smin(d, cap(jx, Y, Z, [0, -.146, .066], [.004, -.178, .098], .015, .005), .014);
  d = smin(d, cap(x, Y, Z, [0, .03, .08], [.002, -.004, .137], .011, .0145), .012); d = smin(d, cap(X, Y, Z, [.002, -.004, .137], [-.004, -.042, .143], .0135, .004), .009); d = smax(d, -ell(x - .008, Y + .026, Z - .118, .0045, .007, .012), .003);
  d = smax(d, -ell(x - .033, Y - .008, Z - .086, .0225, .0205, .044), .006); d = smax(d, -ell(x - .056, Y + .062, Z - .066, .017, .036, .026), .016); d = smax(d, -ell(x - .073, Y - .04, Z - .035, .014, .03, .03), .014);
  d = smax(d, -ell(jx, Y + .092, Z - .088, .029 + .004 * sin(Y * 160), .044, .075), .005);
  // needle teeth, no two alike
  for (let i = 0; i < 7; i++) { const u = (i - 3) * .0078, k = .5 + .5 * sin(i * 5.3 + 1), zt = .078 - u * u * 14; d = min(d, cap(X, Y, Z, [u, -.05, zt], [u + .002 * (k - .5), -.066 - .014 * k, zt + .004], .0036, .0008)); if (i % 3 !== 1) d = min(d, cap(jx, Y, Z, [u, -.134, zt - .002], [u - .001, -.112 - .012 * (1 - k), zt + .002], .0034, .0008)); }
  // skin shrunk to the skull: cracks, brow furrows, tendons
  d += .0075 * crease(X * 26, y * 34, z * 26) + .0035 * exp(-(((sin(Y * 190 + x * 30) - .9) / .3) ** 2)) * smooth(.03, .06, Y) - .004 * (noise(X * 60, y * 120, z * 60) - .5);
  { let n = cap(x, y, z, [0, 1.4, .055], [0, 1.58, .095], .034, .036); for (const q of [.018, .034]) n = smin(n, cap(x, y, z, [q * .7, 1.4, .1], [q * 1.2, 1.56, .125], .0065, .0055), .007); d = smin(d, n, .014); }
  // one hand grips the staff, the other lifts a flame
  const g = X > 0, P = g ? [.262, 1.15, .455] : [-.262, 1.15, .465]; d = min(d, cap(X, y, z, [P[0], 1.13, .3], [P[0], P[1] - .005, P[2] - .03], .024, .019)); d = smin(d, ell(X - P[0], y - P[1], z - P[2], g ? .026 : .038, g ? .04 : .017, .036), .015);
  for (let i = 0; i < 4; i++) { const f = i - 1.5; if (g) { const h = P[1] + f * .021; d = smin(d, cap(X, y, z, [P[0] - .02, h, P[2] + .01], [P[0] + .022, h + .004, P[2] + .047], .0095, .008), .005); d = smin(d, cap(X, y, z, [P[0] + .022, h + .004, P[2] + .047], [P[0] + .036, h - .03, P[2] + .0], .0075, .001), .004); }
    else { const u = P[0] + f * .021; d = smin(d, cap(X, y, z, [u, P[1] + .002, P[2] + .025], [P[0] + f * .038, P[1] + .012, P[2] + .088], .0095, .0085), .006); d = smin(d, cap(X, y, z, [P[0] + f * .038, P[1] + .012, P[2] + .088], [P[0] + f * .05, P[1] + .098 + .012 * sin(i * 3), P[2] + .118], .0082, .001), .004); } }
  if (!g) d = smin(d, cap(X, y, z, [P[0] + .03, P[1], P[2]], [P[0] + .075, P[1] + .05, P[2] + .04], .0105, .002), .006);
  return d;
}
function witchHair(X, y, z) { const x = abs(X), a = atan2(X, z - .07); let d = ell(x, y - 1.56, z - .06, .115, .36, .115); d += .034 * (noise(cos(a) * 13, sin(a) * 13, y * 2.2) - .42) + .011 * sin(a * 31 + 6 * noise(X * 5, y * 4, z * 5)); d = max(d, 1.2 + .3 * noise(cos(a) * 9, sin(a) * 9, 1) - y, y - 1.78); d = smax(d, -ell(x, y - 1.58, z - .2, .064, .3, .13), .012);
  for (const [p, q, e, w] of [[-.05, -.028, 1.47, .0065], [-.022, -.04, 1.59, .0045], [.044, .058, 1.4, .007], [.06, .05, 1.5, .005], [-.066, -.07, 1.34, .008]]) d = min(d, cap(X + .006 * sin(y * 38 + p * 90), y, z, [p, 1.77, .185], [q, e, .222], w, .0012)); return d; }
function witchStaff(X, y, z) { const wx = .262 + .02 * sin(y * 5.2) + .008 * sin(y * 17), wz = .487 + .014 * sin(y * 4 + 2); let d = max(hypot(X - wx, z - wz) - .0165 - .005 * sin(y * 31 + 3 * atan2(X - wx, z - wz)) - .008 * smooth(1.7, 2.1, y), y - 2.12, .06 - y);
  const bx = .262 + .02 * sin(2.1 * 5.2) + .008 * sin(2.1 * 17), bz = .487 + .014 * sin(10.4); for (let i = 0; i < 4; i++) { const t = i * PI / 2 + .5, c = cos(t), s = sin(t); d = smin(d, cap(X, y, z, [bx, 2.08, bz], [bx + c * .075, 2.19, bz + s * .075], .016, .012), .02); d = min(d, cap(X, y, z, [bx + c * .075, 2.19, bz + s * .075], [bx + c * .02, 2.36 + i * .025, bz + s * .02], .012, .002)); } return d + .004 * (noise(X * 50, y * 20, z * 50) - .5); }
const parts = { witchCloth: [witchCloth, [-.46, .04, -.33, .46, 2.34, .52], .0145], witchSkin: [witchSkin, [-.36, 1.08, .0, .33, 1.79, .62], .0046], witchHair: [witchHair, [-.16, 1.18, -.1, .16, 1.8, .24], .0078], witchStaff: [witchStaff, [.14, .04, .38, .39, 2.48, .6], .0088], throne: [throne, [-1.3, -.03, -.68, 1.3, 4.45, .97], .0188], skull: [skull, [-.1, -.14, -.12, .1, .115, .115], .0036], skullSmall: [skull, [-.1, -.14, -.12, .1, .115, .115], .0062], mask: [mask, [-.13, 1.57, -.06, .13, 1.93, .26], .0027], steel: [steel, [-.7, -.02, -.23, .7, 2.15, .98], .0092], cloth: [cloth, [-1.02, -.01, -.36, 1.02, 2.1, 1.0], .0126], gold: [gold, [-.27, .9, -.2, .27, 1.52, .26], .0052] };

function mesh([f, [x0, y0, z0, x1, y1, z1], s]) {
  const nx = Math.ceil((x1 - x0) / s) + 1, ny = Math.ceil((y1 - y0) / s) + 1, nz = Math.ceil((z1 - z0) / s) + 1, G = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), B = 6;
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    const m = f(x0 + (I + B / 2) * s, y0 + (J + B / 2) * s, z0 + (K + B / 2) * s), far = abs(m) > B * s * 1.6;
    for (let k = K; k < min(nz, K + B); k++) for (let j = J; j < min(ny, J + B); j++) for (let i = I; i < min(nx, I + B); i++) G[id(i, j, k)] = far ? m : f(x0 + i * s, y0 + j * s, z0 + k * s);
  }
  const V = [], AO = [], E = [], T = [], at = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0; const g = (a, b, c) => G[id(i + a, j + b, k + c)];
    for (const [a, b] of [[[0,0,0],[1,0,0]],[[0,1,0],[1,1,0]],[[0,0,1],[1,0,1]],[[0,1,1],[1,1,1]],[[0,0,0],[0,1,0]],[[1,0,0],[1,1,0]],[[0,0,1],[0,1,1]],[[1,0,1],[1,1,1]],[[0,0,0],[0,0,1]],[[1,0,0],[1,0,1]],[[0,1,0],[0,1,1]],[[1,1,0],[1,1,1]]]) {
      const p = g(...a), q = g(...b); if (p < 0 === q < 0) continue; const t = p / (p - q); sx += mix(a[0], b[0], t); sy += mix(a[1], b[1], t); sz += mix(a[2], b[2], t); n++; }
    if (!n) continue; at[id(i, j, k)] = V.length / 3; const x = x0 + (i + sx / n) * s, y = y0 + (j + sy / n) * s, z = z0 + (k + sz / n) * s; V.push(x, y, z);
    const e = s * .7; let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); const l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    let o = 0, w = 1; for (const h of [.008, .02, .045, .09]) { o += w * max(0, h - f(x + gx * h, y + gy * h, z + gz * h)) / h; w *= .8; } AO.push(clamp(1 - o * .5, .06, 1) * 255); let q = 0; for (const h of [s * 1.2, s * 2.6]) q += (h + f(x - gx * h, y - gy * h, z - gz * h)) / h; E.push(clamp(q * .9, 0, 1) * 255);
  }
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; flip ? T.push(a, c, b, a, d, c) : T.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const v = G[id(i, j, k)] < 0;
    if (v !== G[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !v);
    if (v !== G[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !v);
    if (v !== G[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !v); }
  // Differences, split into byte planes, then gzip: about a quarter of the raw size.
  const Q = 1e4, pack = (a, step, bytes) => { const n = a.length, o = new Uint8Array(n * bytes); for (let i = 0; i < n; i++) { const d = a[i] - (i >= step ? a[i - step] : 0), z = d < 0 ? -2 * d - 1 : 2 * d; for (let b = 0; b < bytes; b++) o[b * n + i] = (z / 256 ** b) & 255; } return gzipSync(o, { level: 9 }).toString("base64"); };
  return { n: V.length / 3, t: T.length / 3, v: pack(V.map((v) => Math.round(v * Q)), 3, 3), i: pack(T, 3, 3), o: pack(AO.map((v) => Math.round(v)), 1, 2), e: pack(E.map((v) => Math.round(v)), 1, 2) };
}
if (isMainThread) {
  const t0 = Date.now(), out = {};
  await Promise.all(Object.keys(parts).map((name) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: name }); w.on("message", (m) => { out[name] = m; console.log(name, m.n, "vertices", m.t, "triangles"); ok(); }); w.on("error", no); })));
  writeFileSync(new URL("../statues.js", import.meta.url), "window.STATUES=" + JSON.stringify(out));
  console.log(((Date.now() - t0) / 1000).toFixed(1) + "s");
} else parentPort.postMessage(mesh(parts[workerData]));
