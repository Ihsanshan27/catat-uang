// Lightweight, offline-ready Lottie JSON definitions tuned for the "Quiet Ledger" design system.
// Color arrays are normalized RGBA [r, g, b, a].

export function buildSuccessCheckLottie(accentHex: [number, number, number]) {
  const [r, g, b] = accentHex;
  return {
    v: '5.7.4',
    fr: 60,
    ip: 0,
    op: 72,
    w: 120,
    h: 120,
    nm: 'QuietLedgerSuccessCheck',
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'Check',
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [60, 60, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        ao: 0,
        shapes: [
          {
            ty: 'gr',
            nm: 'CheckGroup',
            it: [
              {
                ind: 0,
                ty: 'sh',
                nm: 'CheckPath',
                ks: {
                  a: 0,
                  k: {
                    i: [[0, 0], [0, 0], [0, 0]],
                    o: [[0, 0], [0, 0], [0, 0]],
                    v: [[-20, 2], [-6, 16], [22, -14]],
                    c: false,
                  },
                },
              },
              {
                ty: 'tm',
                nm: 'Trim',
                s: { a: 0, k: 0 },
                e: {
                  a: 1,
                  k: [
                    { t: 18, s: [0], e: [100], o: { x: [0.22], y: [1] }, i: { x: [0.36], y: [1] } },
                    { t: 42, s: [100] },
                  ],
                },
                o: { a: 0, k: 0 },
                m: 1,
              },
              {
                ty: 'st',
                nm: 'Stroke',
                c: { a: 0, k: [r, g, b, 1] },
                o: { a: 0, k: 100 },
                w: { a: 0, k: 7 },
                lc: 2,
                lj: 2,
              },
              {
                ty: 'tr',
                p: { a: 0, k: [0, 0] },
                a: { a: 0, k: [0, 0] },
                s: { a: 0, k: [100, 100] },
                r: { a: 0, k: 0 },
                o: { a: 0, k: 100 },
              },
            ],
          },
        ],
        ip: 0,
        op: 72,
        st: 0,
      },
      {
        ddd: 0,
        ind: 2,
        ty: 4,
        nm: 'Ring',
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 0, k: -90 },
          p: { a: 0, k: [60, 60, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [85, 85, 100], e: [104, 104, 100], o: { x: [0.22], y: [1] }, i: { x: [0.36], y: [1] } },
              { t: 24, s: [104, 104, 100], e: [100, 100, 100], o: { x: [0.3], y: [0] }, i: { x: [0.4], y: [1] } },
              { t: 40, s: [100, 100, 100] },
            ],
          },
        },
        ao: 0,
        shapes: [
          {
            ty: 'gr',
            nm: 'RingGroup',
            it: [
              {
                ty: 'el',
                nm: 'Ellipse',
                p: { a: 0, k: [0, 0] },
                s: { a: 0, k: [88, 88] },
              },
              {
                ty: 'tm',
                nm: 'Trim',
                s: { a: 0, k: 0 },
                e: {
                  a: 1,
                  k: [
                    { t: 0, s: [0], e: [100], o: { x: [0.22], y: [1] }, i: { x: [0.36], y: [1] } },
                    { t: 26, s: [100] },
                  ],
                },
                o: { a: 0, k: 0 },
                m: 1,
              },
              {
                ty: 'st',
                nm: 'Stroke',
                c: { a: 0, k: [r, g, b, 1] },
                o: { a: 0, k: 100 },
                w: { a: 0, k: 5.5 },
                lc: 2,
                lj: 2,
              },
              {
                ty: 'tr',
                p: { a: 0, k: [0, 0] },
                a: { a: 0, k: [0, 0] },
                s: { a: 0, k: [100, 100] },
                r: { a: 0, k: 0 },
                o: { a: 0, k: 100 },
              },
            ],
          },
        ],
        ip: 0,
        op: 72,
        st: 0,
      },
      {
        ddd: 0,
        ind: 3,
        ty: 4,
        nm: 'Halo',
        sr: 1,
        ks: {
          o: {
            a: 1,
            k: [
              { t: 0, s: [0], e: [16] },
              { t: 22, s: [16], e: [12] },
              { t: 50, s: [12] },
            ],
          },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [60, 60, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [60, 60, 100], e: [100, 100, 100], o: { x: [0.22], y: [1] }, i: { x: [0.36], y: [1] } },
              { t: 28, s: [100, 100, 100] },
            ],
          },
        },
        ao: 0,
        shapes: [
          {
            ty: 'gr',
            nm: 'FillGroup',
            it: [
              {
                ty: 'el',
                nm: 'Ellipse',
                p: { a: 0, k: [0, 0] },
                s: { a: 0, k: [88, 88] },
              },
              {
                ty: 'fl',
                nm: 'Fill',
                c: { a: 0, k: [r, g, b, 1] },
                o: { a: 0, k: 100 },
              },
              {
                ty: 'tr',
                p: { a: 0, k: [0, 0] },
                a: { a: 0, k: [0, 0] },
                s: { a: 0, k: [100, 100] },
                r: { a: 0, k: 0 },
                o: { a: 0, k: 100 },
              },
            ],
          },
        ],
        ip: 0,
        op: 72,
        st: 0,
      },
    ],
  };
}

export function buildEmptyLedgerLottie(strokeRgb: [number, number, number], accentRgb: [number, number, number]) {
  const [sr, sg, sb] = strokeRgb;
  const [ar, ag, ab] = accentRgb;
  return {
    v: '5.7.4',
    fr: 60,
    ip: 0,
    op: 180,
    w: 120,
    h: 120,
    nm: 'QuietLedgerEmpty',
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'Dot',
        sr: 1,
        ks: {
          o: {
            a: 1,
            k: [
              { t: 0, s: [40], e: [100] },
              { t: 90, s: [100], e: [40] },
              { t: 180, s: [40] },
            ],
          },
          r: { a: 0, k: 0 },
          p: {
            a: 1,
            k: [
              { t: 0, s: [82, 42, 0], e: [82, 37, 0] },
              { t: 90, s: [82, 37, 0], e: [82, 42, 0] },
              { t: 180, s: [82, 42, 0] },
            ],
          },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        ao: 0,
        shapes: [
          {
            ty: 'gr',
            nm: 'DotGroup',
            it: [
              { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [12, 12] } },
              { ty: 'fl', c: { a: 0, k: [ar, ag, ab, 1] }, o: { a: 0, k: 100 } },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
        ],
        ip: 0,
        op: 180,
        st: 0,
      },
      {
        ddd: 0,
        ind: 2,
        ty: 4,
        nm: 'Card',
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 0, k: 0 },
          p: {
            a: 1,
            k: [
              { t: 0, s: [60, 63, 0], e: [60, 58, 0] },
              { t: 90, s: [60, 58, 0], e: [60, 63, 0] },
              { t: 180, s: [60, 63, 0] },
            ],
          },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        ao: 0,
        shapes: [
          {
            ty: 'gr',
            nm: 'Frame',
            it: [
              { ty: 'rc', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [68, 52] }, r: { a: 0, k: 10 } },
              { ty: 'st', c: { a: 0, k: [sr, sg, sb, 1] }, o: { a: 0, k: 85 }, w: { a: 0, k: 3.5 }, lc: 2, lj: 2 },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
          {
            ty: 'gr',
            nm: 'Line1',
            it: [
              { ty: 'rc', p: { a: 0, k: [-6, -9] }, s: { a: 0, k: [34, 4] }, r: { a: 0, k: 2 } },
              { ty: 'fl', c: { a: 0, k: [sr, sg, sb, 1] }, o: { a: 0, k: 50 } },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
          {
            ty: 'gr',
            nm: 'Line2',
            it: [
              { ty: 'rc', p: { a: 0, k: [-11, 3] }, s: { a: 0, k: [24, 4] }, r: { a: 0, k: 2 } },
              { ty: 'fl', c: { a: 0, k: [sr, sg, sb, 1] }, o: { a: 0, k: 35 } },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
          {
            ty: 'gr',
            nm: 'Line3',
            it: [
              { ty: 'rc', p: { a: 0, k: [0, 15] }, s: { a: 0, k: [46, 4] }, r: { a: 0, k: 2 } },
              { ty: 'fl', c: { a: 0, k: [ar, ag, ab, 1] }, o: { a: 0, k: 55 } },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
        ],
        ip: 0,
        op: 180,
        st: 0,
      },
    ],
  };
}

export function buildLoadingBarsLottie(accentRgb: [number, number, number]) {
  const [r, g, b] = accentRgb;
  const makeBar = (ind: number, x: number, delay: number) => ({
    ddd: 0,
    ind,
    ty: 4,
    nm: `Bar${ind}`,
    sr: 1,
    ks: {
      o: { a: 0, k: 100 },
      r: { a: 0, k: 0 },
      p: { a: 0, k: [x, 40, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: {
        a: 1,
        k: [
          { t: delay, s: [100, 38, 100], e: [100, 100, 100], o: { x: [0.3], y: [0] }, i: { x: [0.3], y: [1] } },
          { t: delay + 24, s: [100, 100, 100], e: [100, 38, 100], o: { x: [0.3], y: [0] }, i: { x: [0.3], y: [1] } },
          { t: delay + 48, s: [100, 38, 100] },
        ],
      },
    },
    ao: 0,
    shapes: [
      {
        ty: 'gr',
        nm: 'Rect',
        it: [
          { ty: 'rc', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [9, 36] }, r: { a: 0, k: 4.5 } },
          { ty: 'fl', c: { a: 0, k: [r, g, b, 1] }, o: { a: 0, k: 90 } },
          { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
        ],
      },
    ],
    ip: 0,
    op: 72,
    st: 0,
  });

  return {
    v: '5.7.4',
    fr: 60,
    ip: 0,
    op: 72,
    w: 80,
    h: 80,
    nm: 'QuietLedgerLoading',
    ddd: 0,
    assets: [],
    layers: [makeBar(1, 24, 0), makeBar(2, 40, 12), makeBar(3, 56, 24)],
  };
}
