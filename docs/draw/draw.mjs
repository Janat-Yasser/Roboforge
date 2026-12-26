// Copyright (c) 2026 Janat Yasser. All rights reserved.
/*
 * Draws the pictures of the README (docs/pictures/*.svg), each for wide screens and for phones.
 *
 *     pnpm exec tsx docs/draw/data/run.ts          (runs the simulator, the generators and the checks)
 *     cd docs/draw && npm install && node draw.mjs
 */
import fs from 'fs';
import { Picture, font, g, rect, circle, path, line, width, n } from './kit.mjs';

font('h', 'big-shoulders-stencil', 900);
font('m', 'big-shoulders-stencil', 800);
font('b', 'archivo', 700);
font('t', 'archivo', 500);

const run = JSON.parse(fs.readFileSync(new URL('./data/run.json', import.meta.url), 'utf8'));
const YELLOW = '#ffd400',
  INK = '#141414',
  WHITE = '#ffffff',
  RED = '#e4190f',
  GREEN = '#0c8a43';

/** The quartered disc that crash-test dummies wear. */
const marker = (r, a = INK, b = WHITE) =>
  circle(0, 0, r, b, { stroke: a, strokeWidth: r * 0.16 }) +
  path(`M0 0V${-r}A${r} ${r} 0 0 1 ${r} 0ZM0 0V${r}A${r} ${r} 0 0 1 ${-r} 0Z`, a);

// ---------- crash it here first ----------

const LOOP = 23,
  DRIVE = [17, 96]; // seconds, and the part of the loop the rover drives in (percent)

function hero(phone) {
  const room = phone ? run.phone : run.wide,
    { arena, scale: S, path: rows, bumps, seconds } = room,
    wall = phone ? 16 : 14;
  const [w, h] = [Math.round(arena.width * S) + 2 * wall, Math.round(arena.height * S) + 2 * wall],
    X = (x) => wall + x * S,
    Y = (y) => h - wall - y * S;
  const box = arena.obstacles[0],
    bx = X(box.x),
    by = Y(box.y + box.h),
    bw = box.w * S;
  const p = new Picture(phone ? 'hero-phone' : 'hero', w, h, {
    bg: INK,
    radius: phone ? 34 : 26,
    title: `Crash it here first. A yellow test track seen from above, with black and yellow striped walls. The big black words are the obstacle: a small round robot drives a full lap around them, measuring the way ahead with a red beam and turning before it hits a wall. The lap is ${room.metres} metres long${bumps.length ? `, with ${bumps.length} bumps` : ''}. RoboForge: design a robot, test it, get its code.`,
  });
  p.extra = `<pattern id="tape" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${rect(0, 0, 34, 34, INK)}${rect(0, 0, 17, 34, YELLOW)}</pattern>`;
  const body = [
    rect(0, 0, w, h, 'url(#tape)'),
    rect(wall, wall, w - 2 * wall, h - 2 * wall, YELLOW, { rx: phone ? 20 : 14 }),
  ];
  // where both wheels go, and how far along they are at every step
  const steps = [],
    half = 0.09;
  rows.forEach((r, i) => {
    if (!i) return steps.push({ t: r[0], at: r, key: true });
    const q = rows[i - 1],
      k = Math.max(1, Math.ceil(Math.abs(r[3] - q[3]) / 0.2));
    for (let j = 1; j <= k; j++)
      steps.push({ t: q[0] + ((r[0] - q[0]) * j) / k, at: q.map((v, c) => v + ((r[c] - v) * j) / k), key: j === k });
  });
  const wheel = (side) =>
    steps.map(({ at }) => [X(at[1] - Math.sin(at[3]) * half * side), Y(at[2] + Math.cos(at[3]) * half * side)]);
  const tracks = [1, -1].map((side) => {
    const pts = wheel(side),
      len = [0];
    pts.forEach((q, i) => i && len.push(len[i - 1] + Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1])));
    return {
      d: pts.map((q, i) => `${i ? 'L' : 'M'}${n(q[0])} ${n(q[1])}`).join(''),
      done: len.map((v) => v / len.at(-1)),
    };
  });
  const pct = (t) => n(DRIVE[0] + ((DRIVE[1] - DRIVE[0]) * t) / seconds),
    keys = steps.map((s, i) => ({ ...s, i })).filter((s) => s.key);
  const frames = (name, f, hide = true) => {
    const end = f(keys.at(-1)),
      start = f(keys[0]),
      o = (v) => (hide ? `opacity:${v};` : '');
    return `@keyframes ${name}{0%,${DRIVE[0] - 4}%{${o(1)}${end}}${DRIVE[0] - 2.5}%{${o(0)}${end}}${DRIVE[0] - 2.4}%{${o(0)}${start}}${DRIVE[0] - 1}%{${o(1)}${start}}${keys.map((k) => `${pct(k.t)}%{${f(k)}}`).join('')}100%{${o(1)}${end}}}.${name}{animation:${name} ${LOOP}s linear infinite}`;
  };
  const eye = 0.12;
  p.css =
    frames(
      'rover',
      (k) => `transform:translate(${n(X(k.at[1]))}px,${n(Y(k.at[2]))}px) rotate(${n((-k.at[3] * 180) / Math.PI)}deg)`,
    ) +
    frames('ray', (k) => `transform:scaleX(${n(k.at[4] * S)})`, false) +
    frames('hit', (k) => `transform:translateX(${n(k.at[4] * S)}px)`, false) +
    tracks
      .map(
        (t, i) =>
          `.w${i}{stroke-dasharray:1}` + frames(`w${i}`, (k) => `stroke-dashoffset:${+(1 - t.done[k.i]).toFixed(4)}`),
      )
      .join('') +
    bumps
      .map(
        (b, i) =>
          `@keyframes b${i}{0%,${DRIVE[0] - 4}%{opacity:1}${DRIVE[0] - 2.5}%,${pct(b[0])}%{opacity:0;transform:scale(.3)}${n(+pct(b[0]) + 0.8)}%{opacity:1;transform:scale(1.35)}${n(+pct(b[0]) + 1.8)}%,100%{opacity:1;transform:none}}.b${i}{animation:b${i} ${LOOP}s ease-out infinite}`,
      )
      .join('');
  body.push(
    g(
      tracks.map((t, i) => line(t.d, INK, phone ? 6 : 5, { pathLength: 1, class: `w${i}`, strokeLinecap: 'butt' })),
      { opacity: 0.17 },
    ),
  );
  // the words
  const name = (x, y, s) =>
    g(marker(s * 0.62), { transform: `translate(${n(x + s * 0.62)} ${n(y - s * 0.34)})` }) +
    p.text('RoboForge', x + s * 1.65, y, s, 'b', INK);
  if (phone) {
    body.push(name(bx + 38, by + 28, 28));
    ['Crash', 'it here', 'first.'].forEach((s, i) =>
      body.push(p.text(s, bx - 2, by + 190 + i * 154, 172, 'h', INK, { ls: -0.012 })),
    );
    body.push(
      p.lines(['Design a robot, test it', 'on screen, get its code.'], bx + 5, by + 562, 29, 't', INK, 41),
      p.text(`One lap: ${room.metres} m, ${bumps.length} bumps`, bx + 5, by + 662, 25, 'b', INK),
    );
  } else {
    body.push(p.lines(['Crash it', 'here first.'], bx - 3, by + 122, 150, 'h', INK, 132, { ls: -0.012 }));
    body.push(
      name(bx + 462, by + 54, 20),
      p.lines([`one lap: ${room.metres} m,`, `${bumps.length} bumps`], bx + 462, by + 88, 17, 't', INK, 23),
    );
    body.push(
      p.text('Design a robot, test it on screen, and get its code.', bx + bw / 2, by + 284, 20, 't', INK, {
        anchor: 'middle',
      }),
    );
  }
  // the bumps, and the rover on top of everything
  const star = (r) => {
    let d = '';
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9,
        q = i % 2 ? r * 0.56 : r;
      d += `${i ? 'L' : 'M'}${n(q * Math.cos(a))} ${n(q * Math.sin(a))}`;
    }
    return d + 'Z';
  };
  bumps.forEach((b, i) =>
    body.push(
      g(
        g(path(star(phone ? 26 : 21), RED, { stroke: WHITE, strokeWidth: 2.5, strokeLinejoin: 'round' }), {
          class: `b${i}`,
        }),
        {
          transform: `translate(${n(X(b[1]) - Math.cos(b[3]) * (phone ? 13 : 9))} ${n(Y(b[2]) + Math.sin(b[3]) * (phone ? 13 : 9))})`,
        },
      ),
    ),
  );
  const R = room.radius * S,
    last = rows.at(-1);
  const rover = [
    g(
      rect(0, -1.5, 1, 3, RED, { class: 'ray', transform: `scale(${n(last[4] * S)} 1)` }) +
        g(circle(0, 0, phone ? 6.5 : 5, RED), { class: 'hit', transform: `translate(${n(last[4] * S)} 0)` }),
      { transform: `translate(${n(eye * S)} 0)` },
    ),
    rect(-R * 0.42, -R * 1.06, R * 0.84, R * 0.36, INK, { rx: 3 }),
    rect(-R * 0.42, R * 0.7, R * 0.84, R * 0.36, INK, { rx: 3 }),
    circle(0, 0, R * 0.86, WHITE, { stroke: INK, strokeWidth: R * 0.15 }),
    marker(R * 0.5),
    rect(R * 0.68, -R * 0.24, R * 0.34, R * 0.48, RED, { rx: 3, stroke: INK, strokeWidth: 1.6 }),
  ];
  body.push(
    g(rover, {
      class: 'rover',
      transform: `translate(${n(X(last[1]))} ${n(Y(last[2]))}) rotate(${n((-last[3] * 180) / Math.PI)})`,
    }),
  );
  p.save(body);
}

// ---------- 55 files ----------

function kit(phone) {
  const group = (f) => (f.startsWith('firmware/') ? 0 : f.startsWith('ros2_ws/') ? 1 : 2),
    sets = [0, 1, 2].map((i) => run.files.filter(([f]) => group(f) === i));
  const total = run.files.length,
    lines = run.files.reduce((a, [, l]) => a + l, 0).toLocaleString('en');
  const [w, h] = phone ? [640, 1524] : [880, 588];
  const about = [
    ['Firmware', ['C++ for the ESP32,', 'with its own tests']],
    ['ROS 2', ['three packages, with', 'tests and a robot model']],
    ['The rest', ['wiring, pins, parts list,', 'Docker, CI']],
  ];
  const p = new Picture(phone ? 'files-phone' : 'files', w, h, {
    bg: INK,
    radius: phone ? 34 : 26,
    title: `One robot. ${total} files. The files made for the demo rover, drawn as the parts of a model kit still in their plastic frames. The longer the part, the more lines the file has. ${sets.map((s, i) => `${about[i][0]}: ${s.length} files, ${about[i][1].join(' ')}`).join('. ')}. Together ${lines} lines. One part is white: robot.yaml, the description all the others are made from.`,
  });
  const body = [],
    m = phone ? 42 : 40,
    k = phone ? 4.7 : 5,
    half = Math.sqrt(Math.max(...run.files.map((f) => f[1]))) * k + (phone ? 24 : 21);
  body.push(
    p.text('One robot.', m - 2, phone ? 124 : 104, phone ? 112 : 92, 'h', WHITE, { ls: -0.01 }),
    p.text(
      `${total} files.`,
      phone ? m - 2 : m + width('One robot. ', 92, 'h', -0.01) - 4,
      phone ? 230 : 104,
      phone ? 112 : 92,
      'h',
      YELLOW,
      { ls: -0.01 },
    ),
  );
  p.css = `.f{animation:f 15s cubic-bezier(.2,.9,.3,1.25) infinite;transform-box:fill-box}@keyframes f{0%,44%{transform:none;opacity:1}47%{transform:none;opacity:0}47.1%,50%{transform:scaleY(0);opacity:1}55%,100%{transform:none;opacity:1}}`;
  const part = ([file, count], x, y, up, wide, order) => {
    const len = Math.max(phone ? 14 : 11, Math.sqrt(count) * k),
      stub = phone ? 11 : 9,
      yy = up ? y - stub - len : y + stub,
      dot = phone ? 7 : 5.5;
    return g(
      rect(x - (phone ? 3 : 2), up ? y - stub : y, phone ? 6 : 4, stub + 2, YELLOW) +
        rect(x - wide / 2, yy, wide, len, file === 'robot.yaml' ? WHITE : YELLOW, { rx: phone ? 5 : 4 }) +
        circle(x, up ? yy + len - dot : yy + dot, phone ? 2.5 : 1.9, INK),
      { class: 'f', style: `transform-origin:50% ${up ? 100 : 0}%;animation-delay:${n(order * 0.045)}s` },
    );
  };
  let order = 0;
  sets.forEach((set, i) => {
    const cols = Math.ceil(set.length / 2),
      step = phone ? 48 : 25.28,
      pad = phone ? 14 : 11,
      before = sets.slice(0, i).reduce((a, s) => a + Math.ceil(s.length / 2) * step + 2 * pad + 13, 0);
    const x0 = phone ? m : m + before,
      y = phone ? 396 + i * 388 : 286,
      wide = phone ? 31 : 17,
      bw = cols * step + 2 * pad,
      t = phone ? 8 : 6;
    body.push(
      rect(x0 + t / 2, y - half, bw - t, 2 * half, 'none', { rx: phone ? 18 : 14, stroke: YELLOW, strokeWidth: t }),
      rect(x0, y - t * 0.7, bw, t * 1.4, YELLOW),
    );
    [...set]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .forEach((f, j) =>
        body.push(part(f, x0 + pad + step * (Math.floor(j / 2) + 0.5), y, j % 2 === 0, wide, order++)),
      );
    const ty = y + half + (phone ? 56 : 46);
    body.push(
      p.text(about[i][0], x0, ty, phone ? 44 : 34, 'm', WHITE),
      p.text(
        `${set.length} files`,
        x0 + width(about[i][0], phone ? 44 : 34, 'm') + (phone ? 16 : 11),
        ty,
        phone ? 27 : 17,
        'b',
        YELLOW,
      ),
    );
    body.push(
      phone
        ? p.text(about[i][1].join(' '), x0, ty + 40, 27, 't', '#c9c6b8')
        : p.lines(about[i][1], x0, ty + 29, 16, 't', '#c9c6b8', 22),
    );
  });
  const foot = [
    `${lines} lines. A longer part is a longer file.`,
    `White: robot.yaml. ${phone ? 'The rest is' : 'All the others are'} made from it.`,
  ];
  body.push(
    phone ? p.lines(foot, m, 1448, 24, 't', '#a19d8d', 35) : p.text(foot.join(' '), m, 562, 15.5, 't', '#a19d8d'),
  );
  p.save(body);
}

// ---------- keep the smoke in ----------

function smoke(phone) {
  const [w, h] = phone ? [640, 1240] : [880, 590],
    bad = run.wrong.find((d) => d.code === 'LOGIC_LEVEL_MISMATCH');
  const p = new Picture(phone ? 'smoke-phone' : 'smoke', w, h, {
    bg: WHITE,
    radius: phone ? 34 : 26,
    title: `Keep the smoke in. A distance sensor gets its power from a 5 volt supply, and a puff of smoke rises from the controller pin it talks to. RoboForge says: ${bad.message} ${bad.hint} Then the wire moves over to 3.3 volts, the smoke is gone, and there are no errors.`,
  });
  const body = [
      rect(0.75, 0.75, w - 1.5, h - 1.5, 'none', { rx: phone ? 33 : 25, stroke: '#dcd9cb', strokeWidth: 1.5 }),
    ],
    m = phone ? 42 : 40;
  body.push(
    phone
      ? p.lines(['Keep the', 'smoke in.'], m - 2, 126, 118, 'h', INK, 108, { ls: -0.01 })
      : p.text('Keep the smoke in.', m - 2, 104, 92, 'h', INK, { ls: -0.01 }),
  );
  const u = phone ? 1.4 : 1,
    f = phone ? 22 : 15.5;
  // the sensor on the left (on phones below), the controller on the right (above), the supply in between
  const S = phone ? { x: 42, y: 800, w: 268, h: 176 } : { x: 40, y: 206, w: 212, h: 172 },
    C = phone ? { x: 352, y: 420, w: 246, h: 330 } : { x: 560, y: 216, w: 280, h: 226 },
    V = phone ? { x: 352, y: 868, w: 246, h: 96 } : { x: 40, y: 432, w: 212, h: 66 };
  const board = (b, c) => rect(b.x, b.y, b.w, b.h, c, { rx: 9 * u }),
    pad = (x, y) => circle(x, y, 6 * u, '#e9c46a', { stroke: '#7d6420', strokeWidth: 1.5 * u });
  const cy = (i) => C.y + (phone ? 52 : 38) + i * (phone ? 74 : 50),
    cx = C.x + 17 * u,
    sx = (i) => (phone ? S.x + 42 + i * 61 : S.x + S.w - 17),
    sy = (i) => (phone ? S.y + 24 : S.y + 26 + i * 40);
  body.push(
    board(C, INK),
    rect(C.x + C.w - (phone ? 92 : 116), C.y + C.h / 2 - 48 * u, phone ? 76 : 92, 96 * u, '#b9bcc2', { rx: 6 }),
    p.text('ESP32', C.x + C.w - (phone ? 54 : 70), C.y + C.h / 2 + 6 * u, phone ? 22 : 19, 'b', INK, {
      anchor: 'middle',
    }),
  );
  ['GPIO21', 'GPIO22', 'GND', '3V3'].forEach((s, i) =>
    body.push(pad(cx, cy(i)), p.text(s, cx + 16 * u, cy(i) + f * 0.36, f, 'b', WHITE)),
  );
  body.push(board(S, '#2b2f8f'));
  ['SDA', 'SCL', 'GND', 'VIN'].forEach((s, i) =>
    body.push(
      pad(sx(i), sy(i)),
      phone
        ? p.text(s, sx(i), sy(i) + 42, 20, 'b', WHITE, { anchor: 'middle' })
        : p.text(s, sx(i) - 16, sy(i) + 5.5, f, 'b', WHITE, { anchor: 'end' }),
    ),
  );
  const lens = phone ? [S.x + 92, S.y + 98] : [S.x + 26, S.y + 66];
  body.push(
    rect(lens[0], lens[1], 60 * u, 36 * u, INK, { rx: 6 }),
    circle(lens[0] + 18 * u, lens[1] + 18 * u, 7 * u, RED),
    circle(lens[0] + 42 * u, lens[1] + 18 * u, 7 * u, '#5a5a5a'),
  );
  body.push(p.text('distance sensor', S.x + 3, S.y + S.h + (phone ? 34 : 24), f, 't', '#5b584c'));
  const vy = V.y + V.h / 2,
    vx = phone ? V.x + 24 : V.x + V.w - 17;
  body.push(
    board(V, RED),
    p.text('5 V', V.x + (phone ? 56 : 18), vy + (phone ? 16 : 12), phone ? 46 : 34, 'm', WHITE),
    p.text('supply', V.x + (phone ? 136 : 74), vy + (phone ? 12 : 10), f, 'b', WHITE),
    pad(vx, vy),
  );
  // wires
  const wire = (i, j, c) =>
    line(
      phone
        ? `M${sx(i)} ${sy(i)}C${sx(i)} ${sy(i) - 150} ${cx - 120} ${cy(j)} ${cx} ${cy(j)}`
        : `M${sx(i)} ${sy(i)}C${sx(i) + 130} ${sy(i)} ${cx - 130} ${cy(j)} ${cx} ${cy(j)}`,
      c,
      6.5 * u,
    );
  body.push(wire(0, 0, '#2f74e0'), wire(1, 1, '#f09a1a'), wire(2, 2, '#8a8778'));
  const hot = phone
    ? `M${sx(3)} ${sy(3)}C${sx(3)} ${sy(3) - 76} ${vx} ${vy - 190} ${vx} ${vy}`
    : `M${sx(3)} ${sy(3)}C${sx(3) + 130} ${sy(3) + 6} ${vx + 130} ${vy} ${vx} ${vy}`;
  body.push(g(line(hot, RED, 7 * u), { class: 'bad' }), g(wire(3, 3, GREEN), { class: 'good' }));
  body.push(
    [0, 1, 2, 3].map((i) => circle(sx(i), sy(i), 3.4 * u, INK) + circle(cx, cy(i), 3.4 * u, INK)).join('') +
      circle(vx, vy, 3.4 * u, INK),
  );
  // smoke
  const puff = [
    [0, -20, 13],
    [-11, -36, 16],
    [9, -46, 18],
    [-8, -68, 22],
    [15, -80, 20],
    [-1, -100, 25],
  ]
    .map(([dx, dy, r], i) =>
      circle(cx + dx * u, cy(0) + dy * u, r * u, i % 2 ? '#a9a69a' : '#c7c4b7', {
        class: 'puff',
        style: `animation-delay:${n(-i * 0.45)}s`,
      }),
    )
    .join('');
  body.push(
    g(g(puff, { opacity: 0.94 }) + circle(cx, cy(0), 14 * u, 'none', { stroke: RED, strokeWidth: 4.5 * u }), {
      class: 'bad',
    }),
  );
  p.css = `.bad{animation:bad 11s ease-in-out infinite}@keyframes bad{0%,55%{opacity:1}59%,94%{opacity:0}98%,100%{opacity:1}}.good{opacity:0;animation:good 11s ease-in-out infinite}@keyframes good{0%,57%{opacity:0}61%,92%{opacity:1}96%,100%{opacity:0}}.puff{animation:puff 2.7s ease-in-out infinite;transform-box:fill-box;transform-origin:center}@keyframes puff{0%,100%{transform:none}50%{transform:translateY(-5px) scale(1.08)}}`;
  // what the checks say
  const y = phone ? 1040 : 512,
    size = phone ? 25 : 17.5,
    lead = phone ? 36 : 25;
  const note = (head, rows, c) =>
    rect(0, y, w, h - y, c) +
    p.text(head, m + 1, y + (phone ? 50 : 33), size, 'b', WHITE) +
    p.lines(rows, phone ? m + 1 : 118, y + (phone ? 50 + lead : 33), size, 't', WHITE, lead);
  const said = phone
    ? [
        'front_tof.SDA drives 5 V into mcu.GPIO21,',
        'which tolerates 3.6 V. Power front_tof.VIN',
        'from 3.3 V or add a level shifter.',
      ]
    : [bad.message, bad.hint];
  if (said.join(' ') !== `${bad.message} ${bad.hint}`)
    throw new Error('the message on the phone picture is out of date');
  p.extra = `<clipPath id="card">${rect(0, 0, w, h, '#000', { rx: phone ? 34 : 26 })}</clipPath>`;
  body.push(
    `<g clip-path="url(#card)">${g(note('Error', said, RED), { class: 'bad' })}${g(note('Fine', ['No errors. Now RoboForge can write the code.'], GREEN), { class: 'good' })}</g>`,
  );
  p.save(body);
}

for (const phone of [false, true]) {
  hero(phone);
  kit(phone);
  smoke(phone);
}
