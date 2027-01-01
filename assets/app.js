// HardHat Calcs — calculators and ad loader. Plain script, no build step.
{
  // ---- After AdSense approves the site, fill these in (see README) ----
  const CFG = { adClient: "", slots: { top: "", bottom: "" } };

  const units = {
    len: { m: "m", i: "ft" },
    small: { m: "cm", i: "in" },
    fine: { m: "mm", i: "in" },
    area: { m: "m²", i: "ft²" },
    cov: { m: "m²/L", i: "ft²/gal" },
    dens: { m: "t/m³", i: "tons/yd³" },
    vol: { m: "m³", i: "ft³" },
    pct: { m: "%", i: "%" }
  };
  // Round up, ignoring floating-point noise such as 44.00000000000001
  const up = x => Math.ceil(Math.round(x * 1e6) / 1e6);
  const f = (n, d = 2) => Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: d }) : "–";

  // ASTM A615 nominal weights, lb per foot
  const US_BARS = [["#3", 0.376], ["#4", 0.668], ["#5", 1.043], ["#6", 1.502], ["#7", 2.044], ["#8", 2.670], ["#9", 3.400], ["#10", 4.303], ["#11", 5.313]];
  const MM_BARS = ["6", "8", "10", "12", "14", "16", "18", "20", "22", "25", "28", "32"];

  const C = {
    concrete: {
      fields: [
        { id: "shape", label: "Shape", opts: [["slab", "Slab, footing, beam or wall"], ["round", "Round slab"], ["rect", "Square or rectangular column"], ["col", "Round column, pier or Sonotube"], ["steps", "Steps"]], def: { m: "slab", i: "slab" } },
        { id: "L", label: "Length", u: "len", def: { m: 4, i: 12 }, when: v => v.shape === "slab" },
        { id: "W", label: "Width", u: "len", def: { m: 3, i: 10 }, when: v => v.shape === "slab" },
        { id: "D", label: "Thickness", u: "small", def: { m: 10, i: 4 }, when: v => v.shape === "slab" },
        { id: "a", label: "Side A", u: "small", def: { m: 40, i: 16 }, when: v => v.shape === "rect" },
        { id: "b", label: "Side B", u: "small", def: { m: 40, i: 16 }, when: v => v.shape === "rect" },
        { id: "dia", label: "Diameter", u: "small", def: { m: 30, i: 12 }, when: v => v.shape === "col" },
        { id: "rd", label: "Diameter", u: "len", def: { m: 3, i: 10 }, when: v => v.shape === "round" },
        { id: "rt", label: "Thickness", u: "small", def: { m: 10, i: 4 }, when: v => v.shape === "round" },
        { id: "H", label: "Height", u: "len", def: { m: 3, i: 10 }, when: v => v.shape === "rect" || v.shape === "col" },
        { id: "sw", label: "Step width", u: "len", def: { m: 1.2, i: 4 }, when: v => v.shape === "steps" },
        { id: "sr", label: "Rise of each step", u: "small", def: { m: 18, i: 7 }, when: v => v.shape === "steps" },
        { id: "sn", label: "Run of each step", u: "small", def: { m: 28, i: 11 }, when: v => v.shape === "steps" },
        { id: "sc", label: "Number of steps", def: { m: 3, i: 3 }, when: v => v.shape === "steps" },
        { id: "pl", label: "Top platform depth", u: "small", def: { m: 0, i: 0 }, when: v => v.shape === "steps" },
        { id: "op", label: "Openings to deduct, total area", u: "area", def: { m: 0, i: 0 }, when: v => v.shape === "slab" },
        { id: "vd", label: "Other voids to deduct", u: "vol", def: { m: 0, i: 0 } },
        { id: "n", label: "How many", def: { m: 1, i: 1 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 5, i: 5 } }
      ],
      vol(v, s) {
        const k = s === "m" ? 100 : 12;
        const steps = () => {
          const r = v.sr / k, t = v.sn / k, n = Math.round(v.sc);
          return v.sw * (t * r * n * (n + 1) / 2 + (v.pl / k) * r * n);
        };
        const gross = v.shape === "slab" ? v.L * v.W * (v.D / k)
          : v.shape === "round" ? Math.PI * v.rd ** 2 / 4 * (v.rt / k)
          : v.shape === "rect" ? (v.a / k) * (v.b / k) * v.H
          : v.shape === "steps" ? steps()
          : Math.PI * (v.dia / k) ** 2 / 4 * v.H;
        const less = (v.shape === "slab" ? v.op * (v.D / k) : 0) + v.vd;
        const net = Math.max(0, gross - less) * v.n;
        return { net, tot: net * (1 + v.w / 100) };
      },
      // Step-by-step working for the "Show the math" box; uses the same arithmetic as vol()
      math(v, s) {
        const m = s === "m", k = m ? 100 : 12, lu = units.len[s], su = units.small[s], a2 = m ? "m²" : "ft²", v3 = m ? "m³" : "ft³";
        const L = [], n = v.n, { net, tot } = this.vol(v, s);
        let g;
        if (v.shape === "slab") {
          const ar = v.L * v.W;
          L.push(`Area: ${f(v.L, 3)} × ${f(v.W, 3)} ${lu} = ${f(ar, 2)} ${a2}`);
          if (v.op > 0) L.push(`Less openings: ${f(ar, 2)} − ${f(v.op, 2)} = ${f(ar - v.op, 2)} ${a2}`);
          g = (ar - v.op) * v.D / k;
          L.push(`Volume: ${f(ar - v.op, 2)} ${a2} × ${f(v.D, 3)} ${su} ÷ ${k} = ${f(g, 3)} ${v3}`);
        } else if (v.shape === "round") {
          const ar = Math.PI * v.rd ** 2 / 4; g = ar * v.rt / k;
          L.push(`Area: π × ${f(v.rd, 3)}² ÷ 4 = ${f(ar, 2)} ${a2}`, `Volume: ${f(ar, 2)} ${a2} × ${f(v.rt, 3)} ${su} ÷ ${k} = ${f(g, 3)} ${v3}`);
        } else if (v.shape === "rect") {
          const ar = (v.a / k) * (v.b / k); g = ar * v.H;
          L.push(`Section: ${f(v.a, 3)} × ${f(v.b, 3)} ${su} = ${f(ar, 3)} ${a2}`, `Volume: ${f(ar, 3)} ${a2} × ${f(v.H, 3)} ${lu} = ${f(g, 3)} ${v3}`);
        } else if (v.shape === "steps") {
          const r = v.sr / k, t = v.sn / k, c = Math.round(v.sc); g = v.sw * (t * r * c * (c + 1) / 2 + (v.pl / k) * r * c);
          L.push(`Steps: ${f(v.sw, 3)} × ${f(r, 3)} × ${f(t, 3)} × ${c} × ${c + 1} ÷ 2${v.pl > 0 ? ` + platform ${f(v.sw, 3)} × ${f(v.pl / k, 3)} × ${f(r * c, 3)}` : ""} = ${f(g, 3)} ${v3}`);
        } else {
          const ar = Math.PI * (v.dia / k) ** 2 / 4; g = ar * v.H;
          L.push(`Area: π × (${f(v.dia, 3)} ${su} ÷ ${k})² ÷ 4 = ${f(ar, 3)} ${a2}`, `Volume: ${f(ar, 3)} ${a2} × ${f(v.H, 3)} ${lu} = ${f(g, 3)} ${v3}`);
        }
        if (v.vd > 0) L.push(`Less other voids: ${f(g, 3)} − ${f(v.vd, 3)} = ${f(Math.max(0, g - v.vd), 3)} ${v3}`);
        if (n !== 1) L.push(`Times ${f(n, 2)}: ${f(Math.max(0, g - v.vd), 3)} × ${f(n, 2)} = ${f(net, 3)} ${v3}`);
        L.push(`With ${f(v.w, 2)}% waste: ${f(net, 3)} × ${f(1 + v.w / 100, 4)} = ${f(tot, 2)} ${v3}`);
        if (!m) L.push(`Cubic yards: ${f(tot, 2)} ft³ ÷ 27 = ${f(tot / 27, 2)} yd³`);
        return L;
      },
      calc(v, s) {
        const { net, tot } = this.vol(v, s);
        if (s === "m") return [
          ["Concrete needed", f(tot, 2) + " m³", 1],
          ["Without waste", f(net, 3) + " m³"],
          ["25 kg pre-mix bags (about 0.012 m³ each)", f(up(tot / 0.0117), 0)]
        ];
        return [
          ["Concrete needed", f(tot / 27, 2) + " yd³", 1],
          ["In cubic feet", f(tot, 1) + " ft³"],
          ["Without waste", f(net / 27, 2) + " yd³"],
          ["80 lb bags (0.60 ft³ each)", f(up(tot / 0.6), 0)],
          ["60 lb bags (0.45 ft³ each)", f(up(tot / 0.45), 0)],
          ["50 lb bags (0.375 ft³ each)", f(up(tot / 0.375), 0)]
        ];
      },
      // One line for the running list: [description, quantity with waste], plus the list unit
      unit: s => s === "m" ? "m³" : "yd³",
      pr: { m: "per m³", i: "$ per yd³" },
      qty(v, s) { const { tot } = this.vol(v, s); return s === "m" ? tot : tot / 27; },
      item(v, s) {
        const lu = units.len[s], su = units.small[s];
        const t = v.shape === "slab" ? `Slab ${v.L} × ${v.W} ${lu}, ${v.D} ${su} thick`
          : v.shape === "round" ? `Round slab Ø${v.rd} ${lu}, ${v.rt} ${su} thick`
          : v.shape === "rect" ? `Column ${v.a} × ${v.b} ${su}, ${v.H} ${lu} high`
          : v.shape === "steps" ? `${Math.round(v.sc)} steps, ${v.sw} ${lu} wide`
          : `Round column Ø${v.dia} ${su}, ${v.H} ${lu} high`;
        const { tot } = this.vol(v, s);
        return [t + (v.n !== 1 ? ` × ${v.n}` : ""), s === "m" ? tot : tot / 27];
      }
    },

    rebar: {
      fields: [
        { id: "bar", label: "Bar size", opts: s => s === "m" ? MM_BARS.map(d => [d, d + " mm"]) : US_BARS.map(b => [b[0], b[0]]), def: { m: "16", i: "#5" } },
        { id: "len", label: "Length of each bar", u: "len", def: { m: 11.7, i: 20 } },
        { id: "n", label: "Number of bars", def: { m: 50, i: 50 } }
      ],
      pr: { m: "per kg", i: "$ per lb" },
      qty: (v, s) => s === "m" ? (+v.bar) ** 2 / 162 * v.len * v.n : (US_BARS.find(b => b[0] === v.bar) || US_BARS[2])[1] * v.len * v.n,
      calc(v, s) {
        if (s === "m") {
          const d = +v.bar, kgm = d * d / 162, kg = kgm * v.len * v.n;
          return [
            ["Total weight", f(kg, 1) + " kg", 1],
            ["In tonnes", f(kg / 1000, 3) + " t"],
            ["Weight per metre", f(kgm, 3) + " kg/m"],
            ["Total length", f(v.len * v.n, 1) + " m"]
          ];
        }
        const lbft = (US_BARS.find(b => b[0] === v.bar) || US_BARS[2])[1], lb = lbft * v.len * v.n;
        return [
          ["Total weight", f(lb, 0) + " lb", 1],
          ["In short tons", f(lb / 2000, 2) + " tons"],
          ["In kilograms", f(lb * 0.45359, 0) + " kg"],
          ["Weight per foot", lbft + " lb/ft"],
          ["Total length", f(v.len * v.n, 0) + " ft"]
        ];
      }
    },

    brick: {
      fields: [
        { id: "L", label: "Wall length", u: "len", def: { m: 6, i: 20 } },
        { id: "H", label: "Wall height", u: "len", def: { m: 2.7, i: 8 } },
        { id: "o", label: "Doors and windows, total", u: "area", def: { m: 2, i: 20 } },
        { id: "bl", label: "Brick length", u: "fine", def: { m: 215, i: 7.625 } },
        { id: "bh", label: "Brick height", u: "fine", def: { m: 65, i: 2.25 } },
        { id: "j", label: "Mortar joint", u: "fine", def: { m: 10, i: 0.375 } },
        { id: "wy", label: "Wall thickness", opts: [["1", "One brick (single wythe)"], ["2", "Two bricks (double wythe)"]], def: { m: "1", i: "1" } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 5, i: 5 } }
      ],
      calc(v, s) {
        const k = s === "m" ? 1e6 : 144, a = units.area[s];
        const area = Math.max(0, v.L * v.H - v.o);
        const per = k / ((v.bl + v.j) * (v.bh + v.j));
        const net = area * per * +v.wy, tot = up(net * (1 + v.w / 100));
        return [
          ["Bricks to order", f(tot, 0), 1],
          ["Without waste", f(up(net), 0)],
          ["Bricks per " + a + ", one layer", f(per, 2)],
          ["Net wall area", f(area, 2) + " " + a]
        ];
      }
    },

    tile: {
      fields: [
        { id: "L", label: "Floor or wall length", u: "len", def: { m: 4, i: 12 } },
        { id: "W", label: "Floor or wall width", u: "len", def: { m: 3, i: 10 } },
        { id: "tl", label: "Tile length", u: "small", def: { m: 60, i: 12 } },
        { id: "tw", label: "Tile width", u: "small", def: { m: 60, i: 12 } },
        { id: "w", label: "Extra for cuts and breakage", u: "pct", def: { m: 10, i: 10 } },
        { id: "box", label: "Tiles per box", def: { m: 4, i: 10 } }
      ],
      pr: { m: "per m²", i: "$ per ft²" },
      qty(v, s) { const k = s === "m" ? 1e4 : 144, ta = v.tl * v.tw / k; return up(v.L * v.W / ta * (1 + v.w / 100)) * ta; },
      calc(v, s) {
        const k = s === "m" ? 1e4 : 144, a = units.area[s];
        const area = v.L * v.W, net = area / (v.tl * v.tw / k), tot = up(net * (1 + v.w / 100));
        return [
          ["Tiles to buy", f(tot, 0), 1],
          ["Boxes", f(up(tot / v.box), 0)],
          ["Without waste", f(up(net), 0)],
          ["Area to cover", f(area, 2) + " " + a]
        ];
      }
    },

    paint: {
      fields: [
        { id: "L", label: "Room length", u: "len", def: { m: 4, i: 12 } },
        { id: "W", label: "Room width", u: "len", def: { m: 3, i: 10 } },
        { id: "H", label: "Wall height", u: "len", def: { m: 2.7, i: 8 } },
        { id: "dr", label: "Doors", def: { m: 1, i: 1 } },
        { id: "wn", label: "Windows", def: { m: 2, i: 2 } },
        { id: "ce", label: "Paint the ceiling too", opts: [["no", "No"], ["yes", "Yes"]], def: { m: "no", i: "no" } },
        { id: "co", label: "Coats", def: { m: 2, i: 2 } },
        { id: "cv", label: "Coverage on the can", u: "cov", def: { m: 10, i: 350 } }
      ],
      pr: { m: "per litre", i: "$ per gallon" },
      qty(v, s) { const m = s === "m"; return up(Math.max(0, 2 * (v.L + v.W) * v.H - v.dr * (m ? 1.89 : 21) - v.wn * (m ? 1.2 : 15) + (v.ce === "yes" ? v.L * v.W : 0)) * v.co / v.cv); },
      calc(v, s) {
        const m = s === "m", a = units.area[s];
        const area = Math.max(0, 2 * (v.L + v.W) * v.H - v.dr * (m ? 1.89 : 21) - v.wn * (m ? 1.2 : 15) + (v.ce === "yes" ? v.L * v.W : 0));
        const q = area * v.co / v.cv;
        return m ? [
          ["Paint needed", f(q, 1) + " L", 1],
          ["Area to paint, one coat", f(area, 1) + " " + a],
          ["Whole litres to buy", f(up(q), 0) + " L"]
        ] : [
          ["Paint needed", f(q, 2) + " gal", 1],
          ["Area to paint, one coat", f(area, 0) + " " + a],
          ["Whole gallons to buy", f(up(q), 0) + " gal"]
        ];
      }
    }
  };

  // Units shared by masonry walls (brick and block)
  const wallUnits = (v, s, label) => {
    const k = s === "m" ? 1e6 : 144, a = units.area[s];
    const area = Math.max(0, v.L * v.H - v.o);
    const per = k / ((v.bl + v.j) * (v.bh + v.j));
    const net = area * per * (+v.wy || 1), tot = up(net * (1 + v.w / 100));
    return [
      [label + " to order", f(tot, 0), 1],
      ["Without waste", f(up(net), 0)],
      [label + " per " + a, f(per, 3)],
      ["Net wall area", f(area, 2) + " " + a]
    ];
  };
  C.brick.calc = (v, s) => wallUnits(v, s, "Bricks");
  const wallCount = (v, s) => {
    const k = s === "m" ? 1e6 : 144;
    return up(Math.max(0, v.L * v.H - v.o) * k / ((v.bl + v.j) * (v.bh + v.j)) * (+v.wy || 1) * (1 + v.w / 100));
  };
  Object.assign(C.brick, { pr: { m: "per brick", i: "$ per brick" }, qty: wallCount });

  const openings = (v, m) => v.dr * (m ? 1.89 : 21) + v.wn * (m ? 1.2 : 15);

  Object.assign(C, {
    gravel: {
      fields: [
        { id: "L", label: "Length", u: "len", def: { m: 10, i: 30 } },
        { id: "W", label: "Width", u: "len", def: { m: 3, i: 10 } },
        { id: "D", label: "Depth", u: "small", def: { m: 10, i: 4 } },
        { id: "dn", label: "Weight of the stone", u: "dens", def: { m: 1.65, i: 1.4 } },
        { id: "w", label: "Extra for compaction", u: "pct", def: { m: 10, i: 10 } }
      ],
      pr: { m: "per tonne", i: "$ per ton" },
      qty(v, s) { const m = s === "m", vol = v.L * v.W * v.D / (m ? 100 : 12); return (m ? vol : vol / 27) * (1 + v.w / 100) * v.dn; },
      math(v, s) {
        const m = s === "m", k = m ? 100 : 12, ar = v.L * v.W, vol = ar * v.D / k, net = m ? vol : vol / 27, tot = net * (1 + v.w / 100);
        const L = [`Area: ${f(v.L, 3)} × ${f(v.W, 3)} ${units.len[s]} = ${f(ar, 2)} ${units.area[s]}`,
          `Volume: ${f(ar, 2)} ${units.area[s]} × ${f(v.D, 3)} ${units.small[s]} ÷ ${k} = ${f(vol, 3)} ${m ? "m³" : "ft³"}`];
        if (!m) L.push(`Cubic yards: ${f(vol, 3)} ft³ ÷ 27 = ${f(net, 3)} yd³`);
        L.push(`With ${f(v.w, 2)}% extra: ${f(net, 3)} × ${f(1 + v.w / 100, 4)} = ${f(tot, 2)} ${m ? "m³" : "yd³"}`,
          `Weight: ${f(tot, 2)} ${m ? "m³" : "yd³"} × ${f(v.dn, 3)} ${units.dens[s]} = ${f(tot * v.dn, 2)} ${m ? "t" : "tons"}`);
        return L;
      },
      calc(v, s) {
        const m = s === "m", vol = v.L * v.W * v.D / (m ? 100 : 12), a = units.area[s];
        const net = m ? vol : vol / 27, tot = net * (1 + v.w / 100), wt = tot * v.dn;
        return m ? [
          ["Gravel to order", f(wt, 2) + " t", 1],
          ["Volume", f(tot, 2) + " m³"],
          ["Volume without extra", f(net, 2) + " m³"],
          ["Area covered", f(v.L * v.W, 1) + " " + a]
        ] : [
          ["Gravel to order", f(wt, 2) + " tons", 1],
          ["Volume", f(tot, 2) + " yd³"],
          ["Volume without extra", f(net, 2) + " yd³"],
          ["Area covered", f(v.L * v.W, 0) + " " + a]
        ];
      }
    },

    carpet: {
      fields: [
        { id: "L", label: "Room length", u: "len", def: { m: 5, i: 15 } },
        { id: "W", label: "Room width", u: "len", def: { m: 4, i: 13 } },
        { id: "rw", label: "Roll width", opts: s => s === "m" ? [["3.66", "3.66 m (12 ft)"], ["4.11", "4.11 m (13 ft 6 in)"], ["4.57", "4.57 m (15 ft)"]] : [["12", "12 ft"], ["13.5", "13 ft 6 in"], ["15", "15 ft"]], def: { m: "3.66", i: "12" } },
        { id: "dir", label: "Pieces run along the", opts: () => [["len", "Room length"], ["wid", "Room width"]], def: { m: "len", i: "len" } },
        { id: "t", label: "Trim allowance at each wall", u: "fine", def: { m: 75, i: 3 } }
      ],
      // Pieces run the same way (CRI 105 5.2); at least 3 in extra at each wall for trimming (CRI 105 5.3).
      // Pieces across = (cross size + 2 trims) / roll width, rounded up; each piece = run size + 2 trims.
      lay(a, b, R, t) {
        const run = a + 2 * t, cross = b + 2 * t, n = up(cross / R);
        return { run, cross, n, lin: n * run, buy: n * run * R };
      },
      g(v, s) {
        const m = s === "m", R = Number(v.rw), t = v.t / (m ? 1000 : 12), ok = v.L > 0 && v.W > 0 && R > 0 && v.t >= 0;
        const along = v.dir === "wid" ? [v.W, v.L] : [v.L, v.W];
        const p = this.lay(along[0], along[1], R, t), q = this.lay(along[1], along[0], R, t);
        const k = m ? 1 : 9, area = v.L * v.W;
        return { m, R, t, ok, p, q, area, k, buy: p.buy / k, room: area / k, other: q.buy / k };
      },
      calc(v, s) {
        const g = this.g(v, s), lu = units.len[s], au = g.m ? "m²" : "yd²", d = 2;
        if (!g.ok) return [["Check the inputs", "Enter the room length, width and a roll width", 1]];
        const seams = n => n > 1 ? `${n - 1} seam${n > 2 ? "s" : ""}` : "no seams";
        const r = [
          ["Carpet to buy", f(g.buy, d) + " " + au, 1],
          ["Cut from the roll", `${g.p.n} × ${f(g.p.run, 2)} ${lu} = ${f(g.p.lin, 2)} ${lu}`],
          ["Seams", g.p.n > 1 ? f(g.p.n - 1, 0) : "None, one piece"],
          ["Room area", f(g.room, d) + " " + au + (g.m ? "" : " (" + f(g.area, 1) + " ft²)")],
          ["Extra over the room", f(g.buy > 0 ? (g.buy - g.room) / g.buy * 100 : 0, 0) + "%"],
          ["Turned the other way", f(g.other, d) + " " + au + ", " + seams(g.q.n)],
          ["Pad (cushion)", f(g.room, d) + " " + au]
        ];
        return r;
      },
      math(v, s) {
        const g = this.g(v, s), lu = units.len[s], fu = units.fine[s];
        if (!g.ok) return ["Enter the room length, width and a roll width"];
        const [a, b] = v.dir === "wid" ? [v.W, v.L] : [v.L, v.W];
        const L = [`Width to cover: ${f(b, 3)} + 2 × ${f(v.t, 2)} ${fu} = ${f(g.p.cross, 3)} ${lu}`,
          `Pieces: ${f(g.p.cross, 3)} ÷ ${f(g.R, 2)} ${lu} roll = ${f(g.p.cross / g.R, 3)}, rounded up to ${g.p.n}`,
          `Each piece: ${f(a, 3)} + 2 × ${f(v.t, 2)} ${fu} = ${f(g.p.run, 3)} ${lu}`,
          `Cut from the roll: ${g.p.n} × ${f(g.p.run, 3)} = ${f(g.p.lin, 3)} ${lu}`];
        if (g.m) L.push(`To buy: ${f(g.p.lin, 3)} × ${f(g.R, 2)} = ${f(g.buy, 2)} m²`, `Room: ${f(v.L, 3)} × ${f(v.W, 3)} = ${f(g.area, 2)} m²`);
        else L.push(`To buy: ${f(g.p.lin, 3)} × ${f(g.R, 2)} = ${f(g.p.buy, 2)} ft² ÷ 9 = ${f(g.buy, 2)} yd²`, `Room: ${f(v.L, 3)} × ${f(v.W, 3)} = ${f(g.area, 2)} ft² ÷ 9 = ${f(g.room, 2)} yd²`);
        return L;
      },
      qty(v, s) { return this.g(v, s).buy; },
      unit: s => s === "m" ? "m²" : "yd²", tl: "Total carpet",
      item(v, s) { return [`${v.L} × ${v.W} ${units.len[s]} room`, this.g(v, s).buy]; },
      pr: { m: "per m²", i: "$ per yd²" }
    },
    excav: {
      fields: [
        { id: "L", label: "Length at the bottom", u: "len", def: { m: 9, i: 30 } },
        { id: "W", label: "Width at the bottom", u: "len", def: { m: 6, i: 20 } },
        { id: "D", label: "Depth", u: "len", def: { m: 1.8, i: 6 } },
        { id: "sl", label: "Side slope (horizontal : vertical)", opts: s => [["0", s === "m" ? "Vertical sides (shored, or under 1.5 m deep)" : "Vertical sides (shored, or under 5 ft deep)"], ["0.75", "3/4 : 1, OSHA Type A soil"], ["1", "1 : 1, OSHA Type B soil"], ["1.5", "1 1/2 : 1, OSHA Type C soil"]], def: { m: "1", i: "1" } },
        { id: "soil", label: "Soil", opts: () => [["sand", "Sand or gravel"], ["loam", "Loam (common earth)"], ["clay", "Clay"], ["rock", "Blasted rock"]], def: { m: "loam", i: "loam" } },
        { id: "cap", label: "Truck capacity (loose)", ul: { m: "m³", i: "yd³" }, def: { m: 8, i: 10 } }
      ],
      // Bank = in the ground; loose = dug out (swell); compacted = placed back as fill. Factors from the US Army/USMC
      // manual Earthmoving Operations, TM 3-34.62 Table 1-1. Side slopes: OSHA 29 CFR 1926 Subpart P App. B Table B-1.
      // Volume of a pit with equal side slopes k (prismoidal formula, exact): L*W*D + k*D^2*(L+W) + 4/3*k^2*D^3.
      SOILS: { sand: [1.11, 0.95, "sand or gravel"], loam: [1.25, 0.90, "loam"], clay: [1.43, 0.90, "clay"], rock: [1.50, 1.30, "blasted rock"] },
      g(v, s) {
        const m = s === "m", k = parseFloat(v.sl) || 0, sf = this.SOILS[v.soil] || this.SOILS.loam;
        const ok = v.L > 0 && v.W > 0 && v.D > 0 && v.cap > 0;
        const base = v.L * v.W * v.D, sides = k * v.D ** 2 * (v.L + v.W), ends = 4 / 3 * k ** 2 * v.D ** 3;
        const bank = base + sides + ends, bv = m ? bank : bank / 27;
        const loose = bv * sf[0], comp = bv * sf[1];
        return { m, ok, k, sf, base, sides, ends, bank, bv, loose, comp, tl: v.L + 2 * k * v.D, tw: v.W + 2 * k * v.D, loads: up(loose / v.cap) };
      },
      calc(v, s) {
        const g = this.g(v, s), vu = g.m ? "m³" : "yd³";
        if (!g.ok) return [["Check the inputs", "Length, width, depth and truck capacity must be more than zero", 1]];
        return [
          ["Soil to dig out (in the ground)", f(g.bv, 1) + " " + vu, 1],
          ["Loose soil to haul away", f(g.loose, 1) + " " + vu + ", " + f((g.sf[0] - 1) * 100, 0) + "% more than in the ground"],
          ["Truckloads", f(g.loads, 0) + " loads of " + f(v.cap, 1) + " " + vu],
          ["If it goes back as compacted fill", f(g.comp, 1) + " " + vu],
          ["Opening at the top", f(g.tl, 2) + " × " + f(g.tw, 2) + " " + units.len[s]],
          ["Factors used for " + g.sf[2], "× " + f(g.sf[0], 2) + " dug out, × " + f(g.sf[1], 2) + " compacted"]
        ];
      },
      math(v, s) {
        const g = this.g(v, s), vu = g.m ? "m³" : "yd³", c = g.m ? "m³" : "ft³";
        if (!g.ok) return ["Length, width, depth and truck capacity must be more than zero"];
        const out = [`Box: ${f(v.L, 2)} × ${f(v.W, 2)} × ${f(v.D, 2)} = ${f(g.base, 2)} ${c}`];
        if (g.k) out.push(`Sloped sides: ${f(g.k, 2)} × ${f(v.D, 2)}² × (${f(v.L, 2)} + ${f(v.W, 2)}) = ${f(g.sides, 2)} ${c}`,
          `Corners: 4 ÷ 3 × ${f(g.k, 2)}² × ${f(v.D, 2)}³ = ${f(g.ends, 2)} ${c}`,
          `In the ground: ${f(g.base, 2)} + ${f(g.sides, 2)} + ${f(g.ends, 2)} = ${f(g.bank, 2)} ${c}`);
        if (!g.m) out.push(`${f(g.bank, 2)} ft³ ÷ 27 = ${f(g.bv, 2)} yd³`);
        out.push(`Loose: ${f(g.bv, 2)} × ${f(g.sf[0], 2)} = ${f(g.loose, 2)} ${vu}`,
          `Compacted: ${f(g.bv, 2)} × ${f(g.sf[1], 2)} = ${f(g.comp, 2)} ${vu}`,
          `Truckloads: ${f(g.loose, 2)} ÷ ${f(v.cap, 2)} = ${f(g.loose / v.cap, 2)}, rounded up to ${f(g.loads, 0)}`);
        return out;
      },
      qty(v, s) { return this.g(v, s).loads; },
      unit: () => "loads", tl: "Total truckloads",
      item(v, s) { return [`Dig ${v.L} × ${v.W} × ${v.D} ${units.len[s]}, ${(this.SOILS[v.soil] || this.SOILS.loam)[2]}`, this.qty(v, s)]; },
      pr: { m: "per load", i: "$ per load" }
    },
    stucco: {
      fields: [
        { id: "L", label: "Total length of the walls", u: "len", def: { m: 30, i: 100 } },
        { id: "H", label: "Wall height", u: "len", def: { m: 2.7, i: 9 } },
        { id: "op", label: "Doors and windows, total", u: "area", def: { m: 9, i: 100 } },
        { id: "sys", label: "Stucco system", opts: s => s === "m"
            ? [["3", "3 coats over metal lath (22 mm)"], ["2", "2 coats on block or concrete (13 mm)"], ["1", "1-coat fiber stucco over lath (13 mm)"]]
            : [["3", "3 coats over metal lath (7/8 in)"], ["2", "2 coats on block or concrete (1/2 in)"], ["1", "1-coat fiber stucco over lath (1/2 in)"]], def: { m: "3", i: "3" } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 15, i: 15 } }
      ],
      // Coat thickness in inches: 3 coats = 3/8 scratch + 3/8 brown + 1/8 finish (QUIKRETE Stucco Selector Guide, ASTM C926);
      // 2 coats on solid bases and QUIKRETE 1-coat FRS = 3/8 base + 1/8 finish (FRS guide spec: 1/2 in nominal).
      // IRC R703.7: 3 coats over metal or wire lath, at least 2 over masonry or concrete.
      // QUIKRETE data sheets: an 80 lb bag of base coat or finish coat stucco yields about 0.75 ft3 (21 L).
      // Metal lath: 27 x 96 in sheets (18 ft2), plus 10% for laps and cutting.
      SYS: { "3": [0.75, true, "3/4 in base (3/8 scratch + 3/8 brown) + 1/8 in finish = 7/8 in", "19 mm base (9.5 + 9.5) + 3.2 mm finish = 22 mm"],
             "2": [0.375, false, "3/8 in base + 1/8 in finish = 1/2 in", "9.5 mm base + 3.2 mm finish = 13 mm"],
             "1": [0.375, true, "3/8 in fiber base + 1/8 in finish = 1/2 in", "9.5 mm fiber base + 3.2 mm finish = 13 mm"] },
      g(v, s) {
        const m = s === "m", sy = this.SYS[v.sys] || this.SYS["3"];
        const gross = v.L * v.H, net = gross - v.op, ok = v.L > 0 && v.H > 0 && v.op >= 0 && net > 0 && v.w >= 0;
        const tb = m ? sy[0] * 0.0254 : sy[0] / 12, tf = m ? 0.125 * 0.0254 : 0.125 / 12;
        const fac = 1 + v.w / 100, vb = net * tb, vf = net * tf, bag = m ? 0.75 * 0.0283168 : 0.75;
        const sheet = m ? 0.6858 * 2.4384 : 18;
        return { m, ok, sy, gross, net, tb, tf, fac, vb, vf, vbw: vb * fac, vfw: vf * fac, bag, sheet,
          nb: up(vb * fac / bag), nf: up(vf * fac / bag), ns: sy[1] ? up(net * 1.1 / sheet) : 0 };
      },
      calc(v, s) {
        const g = this.g(v, s), a = units.area[s], c = g.m ? "m³" : "ft³", bg = g.m ? "bags of 36 kg (80 lb)" : "bags of 80 lb";
        if (!g.ok) return [["Check the inputs", "Length and height must be more than zero, and the doors and windows less than the wall area", 1]];
        return [
          ["Base coat stucco", f(g.nb, 0) + " " + bg, 1],
          ["Finish coat stucco", f(g.nf, 0) + " " + bg],
          ["Metal lath", g.sy[1] ? f(g.ns, 0) + (g.m ? " sheets of 686 × 2438 mm" : " sheets of 27 × 96 in") : "None: the base coat goes straight onto the block or concrete"],
          ["Wall area to cover", f(g.net, 1) + " " + a],
          ["Mixed stucco, with waste", f(g.vbw + g.vfw, g.m ? 3 : 2) + " " + c],
          ["Thickness used", g.sy[g.m ? 3 : 2]]
        ];
      },
      math(v, s) {
        const g = this.g(v, s), a = units.area[s], c = g.m ? "m³" : "ft³";
        if (!g.ok) return ["Length and height must be more than zero, and the doors and windows less than the wall area"];
        const cv = g.m ? " ÷ 1000" : " ÷ 12";
        const out = [`Wall: ${f(v.L, 2)} × ${f(v.H, 2)} = ${f(g.gross, 2)} ${a}, minus ${f(v.op, 2)} ${a} of openings = ${f(g.net, 2)} ${a}`,
          `Base coat: ${f(g.net, 2)} × ${g.m ? f(g.tb * 1000, 2) : f(g.sy[0], 3)}${cv} = ${f(g.vb, 3)} ${c}; + ${f(v.w, 0)}% = ${f(g.vbw, 3)} ${c}`,
          `Base coat bags: ${f(g.vbw, 3)} ÷ ${f(g.bag, 4)} ${c} per bag = ${f(g.vbw / g.bag, 2)}, rounded up to ${f(g.nb, 0)}`,
          `Finish coat: ${f(g.net, 2)} × ${g.m ? "3.175" : "0.125"}${cv} = ${f(g.vf, 3)} ${c}; + ${f(v.w, 0)}% = ${f(g.vfw, 3)} ${c}`,
          `Finish coat bags: ${f(g.vfw, 3)} ÷ ${f(g.bag, 4)} = ${f(g.vfw / g.bag, 2)}, rounded up to ${f(g.nf, 0)}`];
        if (g.sy[1]) out.push(`Metal lath: ${f(g.net, 2)} × 1.10 ÷ ${f(g.sheet, 3)} ${a} per sheet = ${f(g.net * 1.1 / g.sheet, 2)}, rounded up to ${f(g.ns, 0)}`);
        return out;
      },
      qty(v, s) { const g = this.g(v, s); return g.nb + g.nf; },
      unit: () => "bags", tl: "Total bags of stucco",
      item(v, s) { return [`Stucco ${v.L} × ${v.H} ${units.len[s]}`, this.qty(v, s)]; },
      pr: { m: "per bag", i: "$ per bag" }
    },
    postcon: {
      fields: [
        { id: "n", label: "Number of posts", def: { m: 10, i: 10 } },
        { id: "post", label: "Post", opts: s => s === "m" ? [["s90", "100 × 100 mm timber (90 mm actual)"], ["s140", "150 × 150 mm timber (140 mm actual)"], ["r60", "60 mm round steel"], ["r76", "76 mm round steel"], ["r100", "100 mm round"]] : [["s3.5", "4 × 4 wood (3.5 in actual)"], ["s5.5", "6 × 6 wood (5.5 in actual)"], ["r2.375", "2 3/8 in round steel"], ["r2.875", "2 7/8 in round steel"], ["r4", "4 in round"]], def: { m: "s90", i: "s3.5" } },
        { id: "hd", label: "Hole diameter", u: "small", def: { m: 30, i: 12 } },
        { id: "dep", label: "Hole depth", u: "small", def: { m: 90, i: 36 } },
        { id: "gb", label: "Gravel in the bottom", u: "small", def: { m: 15, i: 6 } },
        { id: "top", label: "Left at the top for soil", u: "small", def: { m: 8, i: 3 } },
        { id: "h", label: "Post height above ground", u: "len", def: { m: 1.8, i: 6 } },
        { id: "w", label: "Extra for oversized holes", u: "pct", def: { m: 10, i: 10 } }
      ],
      // Concrete fills the hole between the gravel base and the soil cap, around the post (QUIKRETE Setting Posts:
      // 6 in gravel, concrete to 3-4 in below grade). Yields: 50 lb fast-setting 0.375 ft3, 80 lb 0.60, 60 lb 0.45,
      // 50 lb all-purpose gravel 0.5 ft3 (QUIKRETE product data). Hole: 3 x post width; depth 1/3-1/2 of the height above ground.
      g(v, s) {
        const m = s === "m", sh = String(v.post)[0], size = parseFloat(String(v.post).slice(1)), ps = m ? size / 10 : size;
        const hole = Math.PI * v.hd ** 2 / 4, postA = sh === "s" ? ps * ps : Math.PI * ps ** 2 / 4, fill = v.dep - v.gb - v.top;
        const ok = v.n > 0 && v.hd > ps && fill > 0 && v.gb >= 0 && v.top >= 0 && v.w >= 0 && v.h >= 0;
        const k = m ? 1e6 : 1728, x = 1 + v.w / 100;            // small units cubed -> m3 or ft3
        const per = (hole - postA) * fill / k, perW = per * x, tot = perW * v.n;
        const grav = hole * v.gb / k * x * v.n, toFt3 = q => m ? q / 0.028316846592 : q;
        const hs = m ? v.h * 100 : v.h * 12;                     // height above ground in cm or in
        return { m, ok, ps, hole, postA, fill, per, perW, tot, grav, ft: toFt3(tot), gft: toFt3(grav), pft: toFt3(perW), hs };
      },
      calc(v, s) {
        const g = this.g(v, s), su = units.small[s];
        if (!g.ok) return [["Check the inputs", "The hole must be wider than the post and deeper than the gravel plus the soil at the top", 1]];
        const vol = (q, ft) => g.m ? f(q, 3) + " m³ (" + f(q * 1000, 0) + " L)" : f(ft, 2) + " ft³ (" + f(ft / 27, 2) + " yd³)";
        return [
          ["50 lb bags of fast-setting mix", f(up(g.ft / 0.375), 0), 1],
          ["Per post", f(g.pft / 0.375, 1) + " bags, " + vol(g.perW, g.pft)],
          ["Concrete for all the posts", vol(g.tot, g.ft)],
          ["Or 80 lb bags of concrete mix", f(up(g.ft / 0.6), 0)],
          ["Or 60 lb bags of concrete mix", f(up(g.ft / 0.45), 0)],
          ["Gravel for the bases", vol(g.grav, g.gft) + ", " + f(up(g.gft / 0.5), 0) + " bags of 50 lb"],
          ["Hole QUIKRETE suggests for this post", f(3 * g.ps, 1) + " " + su + " wide, " + f(g.hs / 3, 0) + " to " + f(g.hs / 2, 0) + " " + su + " of post in the ground, plus the gravel"]
        ];
      },
      math(v, s) {
        const g = this.g(v, s), su = units.small[s], k = g.m ? "1,000,000" : "1,728", vu = g.m ? "m³" : "ft³";
        if (!g.ok) return ["The hole must be wider than the post and deeper than the gravel plus the soil at the top"];
        const sh = String(v.post)[0] === "s";
        return [`Concrete height: ${f(v.dep, 2)} − ${f(v.gb, 2)} gravel − ${f(v.top, 2)} soil = ${f(g.fill, 2)} ${su}`,
          `Hole area: π × ${f(v.hd, 2)}² ÷ 4 = ${f(g.hole, 2)} ${su}²`,
          sh ? `Post area: ${f(g.ps, 2)} × ${f(g.ps, 2)} = ${f(g.postA, 2)} ${su}²` : `Post area: π × ${f(g.ps, 3)}² ÷ 4 = ${f(g.postA, 2)} ${su}²`,
          `Per post: (${f(g.hole, 2)} − ${f(g.postA, 2)}) × ${f(g.fill, 2)} ÷ ${k} = ${f(g.per, 4)} ${vu}`,
          `With ${f(v.w, 0)}% extra: ${f(g.per, 4)} × ${f(1 + v.w / 100, 2)} = ${f(g.perW, 4)} ${vu}`,
          `All posts: ${f(g.perW, 4)} × ${f(v.n, 0)} = ${f(g.tot, 3)} ${vu}`,
          `Fast-setting bags: ${f(g.ft, 2)} ft³ ÷ 0.375 = ${f(g.ft / 0.375, 2)}, rounded up to ${f(up(g.ft / 0.375), 0)}`];
      },
      qty(v, s) { return up(this.g(v, s).ft / 0.375); },
      unit: () => "bags", tl: "Total bags of fast-setting mix",
      item(v, s) { return [`${v.n} posts, Ø${v.hd} ${units.small[s]} × ${v.dep} ${units.small[s]} holes`, this.qty(v, s)]; },
      pr: { m: "per bag", i: "$ per bag" }
    },
    sod: {
      fields: [
        { id: "L", label: "Lawn length", u: "len", def: { m: 15, i: 50 } },
        { id: "W", label: "Lawn width", u: "len", def: { m: 12, i: 40 } },
        { id: "ex", label: "Area to leave out (beds, patio)", u: "area", def: { m: 0, i: 0 } },
        { id: "pc", label: "Piece size", opts: s => s === "m" ? [["40x60", "40 × 60 cm slab"], ["40x250", "40 × 250 cm roll"], ["50x200", "50 × 200 cm roll"]] : [["16x24", "16 × 24 in slab"], ["18x24", "18 × 24 in slab"], ["24x60", "2 × 5 ft roll"]], def: { m: "40x60", i: "16x24" } },
        { id: "pal", label: "Pallet covers, ask your supplier", u: "area", def: { m: 42, i: 450 } },
        { id: "w", label: "Extra for cuts and edges", u: "pct", def: { m: 5, i: 5 } }
      ],
      // Sod to order = (length × width − areas left out) × (1 + extra); pieces and pallets rounded up (MSU and Purdue Extension).
      g(v, s) {
        const m = s === "m", [a, b] = String(v.pc).split("x").map(Number), piece = m ? a * b / 1e4 : a * b / 144;
        const net = Math.max(0, v.L * v.W - v.ex), tot = net * (1 + v.w / 100), ok = net > 0 && piece > 0 && v.pal > 0;
        return { m, a, b, piece, net, tot, ok, pieces: ok ? up(tot / piece) : 0, pallets: ok ? up(tot / v.pal) : 0, exact: ok ? tot / v.pal : 0 };
      },
      calc(v, s) {
        const g = this.g(v, s), au = units.area[s], d = g.m ? 1 : 0;
        if (!g.ok) return [["Check the inputs", "Enter a lawn size larger than the area left out", 1]];
        const pn = g.m ? `${g.a} × ${g.b} cm pieces` : v.pc === "24x60" ? "2 × 5 ft rolls" : `${g.a} × ${g.b} in slabs`;
        const r = [
          ["Sod to order", f(g.tot, d) + " " + au, 1],
          ["Pieces", f(g.pieces, 0) + " × " + pn],
          ["Pallets", f(g.pallets, 0) + " of " + f(v.pal, 1) + " " + au + " (" + f(g.exact, 2) + " exactly)"],
          ["Lawn area", f(g.net, d) + " " + au]
        ];
        if (!g.m) r.splice(3, 0, ["In square yards", f(g.tot / 9, 1) + " yd²"]);
        return r;
      },
      math(v, s) {
        const g = this.g(v, s), au = units.area[s], lu = units.len[s];
        if (!g.ok) return ["Enter a lawn size larger than the area left out"];
        const L = [`Lawn: ${f(v.L, 3)} × ${f(v.W, 3)} ${lu}${v.ex ? ` − ${f(v.ex, 2)} ${au}` : ""} = ${f(g.net, 2)} ${au}`,
          `With ${f(v.w, 2)}% extra: ${f(g.net, 2)} × ${f(1 + v.w / 100, 4)} = ${f(g.tot, 2)} ${au}`,
          `One piece: ${g.a} × ${g.b} ${g.m ? "cm" : "in"} = ${f(g.piece, 3)} ${au}`,
          `Pieces: ${f(g.tot, 2)} ÷ ${f(g.piece, 3)} = ${f(g.tot / g.piece, 2)}, rounded up to ${f(g.pieces, 0)}`,
          `Pallets: ${f(g.tot, 2)} ÷ ${f(v.pal, 2)} = ${f(g.exact, 2)}, rounded up to ${f(g.pallets, 0)}`];
        return L;
      },
      qty(v, s) { return this.g(v, s).tot; },
      unit: s => units.area[s], tl: "Total sod",
      item(v, s) { return [`${v.L} × ${v.W} ${units.len[s]} lawn`, this.g(v, s).tot]; },
      pr: { m: "per m²", i: "$ per ft²" }
    },
    insul: {
      fields: [
        { id: "L", label: "Attic length", u: "len", def: { m: 10, i: 40 } },
        { id: "W", label: "Attic width", u: "len", def: { m: 9, i: 30 } },
        { id: "R", label: "Target R-value for the attic", ul: { m: "RSI (m²·K/W)", i: "R" }, def: { m: 8.6, i: 49 } },
        { id: "ex", label: "Existing insulation depth", u: "fine", def: { m: 0, i: 0 } },
        { id: "mat", label: "Loose-fill material to add", opts: () => [["cel", "Cellulose, R-3.2 per inch"], ["fg", "Fiberglass, R-2.2 per inch"], ["rw", "Rock wool, R-3.0 per inch"]], def: { m: "cel", i: "cel" } },
        { id: "cov", label: "Coverage per bag, from the bag chart", u: "area", def: { m: 0, i: 0 } }
      ],
      // R per inch: low end of the DOE settled ranges (cellulose 3.2-3.8, fiberglass 2.2-2.7, rock wool 3.0-3.3);
      // existing insulation counted at R-3 per inch, as ENERGY STAR's attic check assumes. Settling: cellulose about 20%, fiberglass and rock wool 2-4%.
      MAT: { cel: [3.2, 0.20, "cellulose"], fg: [2.2, 0.04, "fiberglass"], rw: [3.0, 0.04, "rock wool"] },
      g(v, s) {
        const m = s === "m", k = 0.17611 / 25.4, mt = this.MAT[v.mat] || this.MAT.cel;
        const per = m ? mt[0] * k : mt[0], exPer = m ? 3 * k : 3;   // R (or RSI) per inch (or per mm)
        const A = v.L * v.W, have = v.ex * exPer, need = Math.max(0, v.R - have), dep = need / per;
        const vol = A * dep / (m ? 1000 : 12), ok = A > 0 && v.R > 0;
        return { m, mt, per, exPer, A, have, need, dep, blow: dep * (1 + mt[1]), vol, ok, bags: ok && v.cov > 0 && need > 0 ? up(A / v.cov) : 0 };
      },
      calc(v, s) {
        const g = this.g(v, s), du = g.m ? "mm" : "in", ru = g.m ? "RSI " : "R-";
        if (!g.ok) return [["Check the inputs", "Enter the attic size and a target R-value above zero", 1]];
        if (g.need <= 0) return [["Depth to add", "0 " + du, 1], ["R-value you have now", ru + f(g.have, g.m ? 2 : 1)], ["Already at or above the target", "No insulation needed"]];
        return [
          ["Depth to add (settled)", f(g.dep, g.m ? 0 : 1) + " " + du, 1],
          ["Blow it about", f(g.blow, g.m ? 0 : 1) + " " + du + " deep, allowing " + f(g.mt[1] * 100, 0) + "% settling"],
          ["R-value you have now", ru + f(g.have, g.m ? 2 : 1)],
          ["R-value to add", ru + f(g.need, g.m ? 2 : 1)],
          ["Settled volume", g.m ? f(g.vol, 2) + " m³" : f(g.vol / 27, 2) + " yd³ (" + f(g.vol, 0) + " ft³)"],
          ["Bags", g.bags ? f(g.bags, 0) + " at " + f(v.cov, 1) + " " + units.area[s] + " each" : "Enter the coverage from the bag chart"],
          ["Attic floor area", f(g.A, 1) + " " + units.area[s]]
        ];
      },
      math(v, s) {
        const g = this.g(v, s), du = g.m ? "mm" : "in", lu = units.len[s], au = units.area[s], ru = g.m ? "RSI" : "R";
        if (!g.ok) return ["Enter the attic size and a target R-value above zero"];
        const out = [`Area: ${f(v.L, 2)} × ${f(v.W, 2)} ${lu} = ${f(g.A, 2)} ${au}`,
          `R you have now: ${f(v.ex, 2)} ${du} × ${f(g.exPer, g.m ? 4 : 1)} ${ru} per ${g.m ? "mm" : "inch"} = ${f(g.have, 2)}`,
          `R to add: ${f(v.R, 2)} − ${f(g.have, 2)} = ${f(g.need, 2)}`];
        if (g.need <= 0) return out.concat(["Nothing to add"]);
        out.push(`Depth: ${f(g.need, 2)} ÷ ${f(g.per, g.m ? 4 : 1)} ${ru} per ${g.m ? "mm" : "inch"} of ${g.mt[2]} = ${f(g.dep, 2)} ${du}`,
          `Blown depth: ${f(g.dep, 2)} × ${f(1 + g.mt[1], 2)} = ${f(g.blow, 2)} ${du}`,
          `Volume: ${f(g.A, 2)} ${au} × ${f(g.dep, 2)} ${du} ÷ ${g.m ? "1,000" : "12"} = ${f(g.vol, 2)} ${g.m ? "m³" : "ft³"}`);
        if (g.bags) out.push(`Bags: ${f(g.A, 2)} ÷ ${f(v.cov, 2)} = ${f(g.A / v.cov, 2)}, rounded up to ${f(g.bags, 0)}`);
        return out;
      },
      qty(v, s) { return this.g(v, s).bags; },
      unit: () => "bags", tl: "Total bags of insulation",
      item(v, s) { return [`${v.L} × ${v.W} ${units.len[s]} attic`, this.g(v, s).bags]; },
      pr: { m: "per bag", i: "$ per bag" }
    },
    grout: {
      fields: [
        { id: "A", label: "Area to grout", u: "area", def: { m: 10, i: 100 } },
        { id: "L", label: "Tile length", u: "fine", def: { m: 300, i: 12 } },
        { id: "W", label: "Tile width", u: "fine", def: { m: 300, i: 12 } },
        { id: "j", label: "Joint width", opts: s => s === "m" ? [["1.5", "1.5 mm"], ["2", "2 mm"], ["3", "3 mm"], ["5", "5 mm"], ["6", "6 mm"], ["10", "10 mm"], ["12", "12 mm"]] : [["0.0625", "1/16 in"], ["0.125", "1/8 in"], ["0.1875", "3/16 in"], ["0.25", "1/4 in"], ["0.375", "3/8 in"], ["0.5", "1/2 in"]], def: { m: "3", i: "0.125" } },
        { id: "d", label: "Joint depth, usually the tile thickness", opts: s => s === "m" ? [["6", "6 mm"], ["8", "8 mm"], ["10", "10 mm"], ["12", "12 mm"], ["20", "20 mm"]] : [["0.25", "1/4 in"], ["0.3125", "5/16 in"], ["0.375", "3/8 in"], ["0.5", "1/2 in"], ["0.75", "3/4 in"]], def: { m: "10", i: "0.375" } },
        { id: "wt", label: "Dry grout per volume of joint", ul: { m: "kg/m³", i: "lb/ft³" }, def: { m: 1600, i: 100 } },
        { id: "bag", label: "Bag size", ul: { m: "kg", i: "lb" }, def: { m: 5, i: 25 } },
        { id: "w", label: "Extra for mixing and cleanup", u: "pct", def: { m: 10, i: 10 } }
      ],
      // Joint share of the surface = (L + W + J) × J ÷ ((L + J) × (W + J)); grout = area × share × depth × dry grout per volume.
      // At 100 lb/ft³ this lands within about 5% of Custom Building Products' published sanded grout coverage chart.
      g(v, s) {
        const m = s === "m", J = Number(v.j), D = Number(v.d), mod = (v.L + J) * (v.W + J);
        const share = mod > 0 ? (v.L + v.W + J) * J / mod : 0, vol = v.A * share * D / (m ? 1000 : 12);
        const wt = vol * v.wt, buy = wt * (1 + v.w / 100), ok = v.A > 0 && v.L > 0 && v.W > 0 && v.wt > 0 && v.bag > 0;
        return { m, J, D, mod, share, vol, wt, buy, ok, bags: ok ? up(buy / v.bag) : 0, len: ok ? v.A * share / (J / (m ? 1000 : 12)) : 0, per: ok && wt > 0 ? v.A * v.bag / wt : 0 };
      },
      calc(v, s) {
        const g = this.g(v, s), wu = g.m ? "kg" : "lb", au = units.area[s];
        if (!g.ok) return [["Check the inputs", "Enter an area, a tile size, a grout weight and a bag size above zero", 1]];
        const lim = g.m ? 3 : 0.125;  // Custom TDS-369 / TDS-360: non-sanded up to 1/8 in (3 mm), sanded 1/8 to 1/2 in
        const type = g.J < lim ? "Non-sanded" : g.J > lim ? "Sanded" : "Sanded or non-sanded";
        return [
          ["Grout to buy", f(g.buy, 2) + " " + wu, 1],
          ["Bags", f(g.bags, 0) + " × " + f(v.bag, 2) + " " + wu],
          ["Without extra", f(g.wt, 2) + " " + wu],
          ["One bag covers, about", f(g.per, 0) + " " + au],
          ["Usual grout type", type],
          ["Grout lines to fill", f(g.len, 0) + " " + (g.m ? "m" : "ft")]
        ];
      },
      math(v, s) {
        const g = this.g(v, s), lu = g.m ? "mm" : "in", au = units.area[s], vu = g.m ? "m³" : "ft³", wu = g.m ? "kg" : "lb";
        if (!g.ok) return ["Enter an area, a tile size, a grout weight and a bag size above zero"];
        return [`Tile plus one joint: (${f(v.L, 3)} + ${f(g.J, 4)}) × (${f(v.W, 3)} + ${f(g.J, 4)}) = ${f(g.mod, 2)} ${lu}²`,
          `Joint share of the surface: (${f(v.L, 3)} + ${f(v.W, 3)} + ${f(g.J, 4)}) × ${f(g.J, 4)} ÷ ${f(g.mod, 2)} = ${f(g.share, 4)} (${f(g.share * 100, 2)}%)`,
          `Joint volume: ${f(v.A, 2)} ${au} × ${f(g.share, 4)} × ${f(g.D, 4)} ${lu} ÷ ${g.m ? "1,000" : "12"} = ${f(g.vol, g.m ? 6 : 4)} ${vu}`,
          `Grout: ${f(g.vol, g.m ? 6 : 4)} ${vu} × ${f(v.wt, 1)} ${wu}/${vu} = ${f(g.wt, 2)} ${wu}`,
          `With ${f(v.w, 2)}% extra: ${f(g.wt, 2)} × ${f(1 + v.w / 100, 4)} = ${f(g.buy, 2)} ${wu}`,
          `Bags: ${f(g.buy, 2)} ÷ ${f(v.bag, 2)} = ${f(g.buy / v.bag, 2)}, rounded up to ${f(g.bags, 0)}`];
      },
      qty(v, s) { return this.g(v, s).bags; },
      unit: () => "bags", tl: "Total bags of grout",
      item(v, s) { return [`${v.L} × ${v.W} ${s === "m" ? "mm" : "in"} tile, ${v.A} ${units.area[s]}`, this.g(v, s).bags]; },
      pr: { m: "per bag", i: "$ per bag" }
    },
    rwall: {
      fields: [
        { id: "L", label: "Wall length", u: "len", def: { m: 9, i: 30 } },
        { id: "H", label: "Wall height above ground", u: "len", def: { m: 0.9, i: 3 } },
        { id: "bl", label: "Block face length", u: "small", def: { m: 40, i: 16 } },
        { id: "bh", label: "Block face height", u: "small", def: { m: 15, i: 6 } },
        { id: "bur", label: "Buried block depth", u: "small", def: { m: 15, i: 6 } },
        { id: "cap", label: "Cap length", u: "small", def: { m: 40, i: 16 } },
        { id: "tw", label: "Base trench width", u: "small", def: { m: 60, i: 24 } },
        { id: "bd", label: "Base gravel depth, compacted", u: "small", def: { m: 15, i: 6 } },
        { id: "wt", label: "Weight of base gravel", u: "dens", def: { m: 1.65, i: 1.4 } },
        { id: "w", label: "Extra for cuts and breakage", u: "pct", def: { m: 5, i: 5 } }
      ],
      // Rows = (height + buried depth) / block height, rounded up; blocks per row = length / block length, rounded up.
      // Base = trench width x base depth; drainage rock = 12 in (300 mm) behind the wall over the full block height.
      g(v, s) {
        const m = s === "m", k = m ? 100 : 12, Lk = v.L * k, Hk = v.H * k;
        const ok = v.L > 0 && v.H > 0 && v.bl > 0 && v.bh > 0 && v.cap > 0;
        const rows = ok ? up((Hk + v.bur) / v.bh) : 0, per = ok ? up(Lk / v.bl) : 0;
        const blocks = up(rows * per * (1 + v.w / 100)), caps = ok ? up(Lk * (1 + v.w / 100) / v.cap) : 0;
        const base = v.L * (v.tw / k) * (v.bd / k);                       // ft³ or m³
        const drain = v.L * (m ? 0.3 : 1) * ((Hk + v.bur) / k);          // ft³ or m³
        const sug = Math.max(m ? 15 : 6, Hk / 8);                         // 1 in per 8 in of height, at least 6 in
        return { m, k, ok, rows, per, blocks, caps, base, drain, sug, Hk, eng: m ? v.H > 1.219 : v.H > 4 };
      },
      calc(v, s) {
        const g = this.g(v, s), su = units.small[s];
        if (!g.ok) return [["Check the inputs", "Enter a length, height and block size above zero", 1]];
        const yd = x => g.m ? x : x / 27, vu = g.m ? "m³" : "yd³", tu = g.m ? "t" : "tons";
        const r = [
          ["Blocks to buy", f(g.blocks, 0) + " blocks", 1],
          ["Rows of block", f(g.rows, 0) + " rows of " + f(g.per, 0)],
          ["Cap units", f(g.caps, 0) + " caps"],
          ["Base gravel", f(yd(g.base), 2) + " " + vu + ", about " + f(yd(g.base) * v.wt, 2) + " " + tu],
          ["Drainage rock behind the wall", f(yd(g.drain), 2) + " " + vu],
          ["Buried depth, rule of thumb", "at least " + f(g.sug, 1) + " " + su],
          ["Wall face above ground", f(v.L * v.H, 1) + " " + units.area[s]]
        ];
        if (v.bur < g.sug - 1e-9) r.push(["Check", "Buried depth is less than the rule of thumb"]);
        if (g.eng) r.push(["Engineer", g.m ? "Over 1.2 m: engineered design required" : "Over 4 ft: engineered design required"]);
        return r;
      },
      math(v, s) {
        const g = this.g(v, s), su = units.small[s], lu = units.len[s];
        if (!g.ok) return ["Enter a length, height and block size above zero"];
        const v3 = g.m ? "m³" : "ft³";
        const L = [
          `Rows: (${f(g.Hk, 2)} + ${f(v.bur, 2)} ${su}) ÷ ${f(v.bh, 2)} ${su} = ${f((g.Hk + v.bur) / v.bh, 2)}, rounded up to ${f(g.rows, 0)}`,
          `Blocks per row: ${f(v.L * g.k, 2)} ${su} ÷ ${f(v.bl, 2)} ${su} = ${f(v.L * g.k / v.bl, 2)}, rounded up to ${f(g.per, 0)}`,
          `Blocks: ${f(g.rows, 0)} × ${f(g.per, 0)} × ${f(1 + v.w / 100, 4)} = ${f(g.rows * g.per * (1 + v.w / 100), 2)}, rounded up to ${f(g.blocks, 0)}`,
          `Caps: ${f(v.L * g.k, 2)} ${su} × ${f(1 + v.w / 100, 4)} ÷ ${f(v.cap, 2)} ${su}, rounded up to ${f(g.caps, 0)}`,
          `Base: ${f(v.L, 2)} ${lu} × ${f(v.tw, 2)} ${su} × ${f(v.bd, 2)} ${su} = ${f(g.base, 2)} ${v3}` + (g.m ? "" : ` = ${f(g.base / 27, 2)} yd³`),
          `Drainage rock: ${f(v.L, 2)} ${lu} × ${g.m ? "0.3 m" : "1 ft"} × ${f((g.Hk + v.bur) / g.k, 3)} ${lu} = ${f(g.drain, 2)} ${v3}` + (g.m ? "" : ` = ${f(g.drain / 27, 2)} yd³`)
        ];
        return L;
      },
      qty(v, s) { return this.g(v, s).blocks; },
      unit: () => "blocks", tl: "Total blocks",
      item(v, s) { return [`${v.L} ${units.len[s]} wall, ${v.H} ${units.len[s]} high`, this.g(v, s).blocks]; },
      pr: { m: "per block", i: "$ per block" }
    },
    soil: {
      fields: [
        { id: "L", label: "Area length", u: "len", def: { m: 8, i: 25 } },
        { id: "W", label: "Area width", u: "len", def: { m: 9, i: 30 } },
        { id: "D", label: "Depth to spread", u: "small", def: { m: 15, i: 6 } },
        { id: "wt", label: "Weight of soil, ask your supplier", ul: { m: "t/m³", i: "tons/yd³" }, def: { m: 1.3, i: 1.1 } },
        { id: "bag", label: "Bag size, if buying bags", opts: s => s === "m" ? [["40", "40 L"], ["25", "25 L"], ["50", "50 L"]] : [["0.75", "0.75 ft³"], ["1", "1 ft³"], ["1.5", "1.5 ft³"]], def: { m: "40", i: "0.75" } },
        { id: "w", label: "Extra for settling or compaction", u: "pct", def: { m: 0, i: 0 } }
      ],
      // Volume = area × depth (1 yd³ covers 324 ft² at 1 in, UAF Extension). Weight = volume × the supplier's weight per yd³ or m³.
      g(v, s) {
        const m = s === "m", area = v.L * v.W, ok = area > 0 && v.D > 0, bag = +v.bag;
        const vol = ok ? area * v.D / (m ? 100 : 12) * (1 + v.w / 100) : 0;     // m³ or ft³
        return { m, ok, area, vol, yd: m ? vol : vol / 27, bags: ok ? up(m ? vol * 1000 / bag : vol / bag) : 0, t: (m ? vol : vol / 27) * Math.max(0, v.wt) };
      },
      qty(v, s) { return this.g(v, s).yd; },
      math(v, s) {
        const g = this.g(v, s), m = g.m, lu = units.len[s], a2 = m ? "m²" : "ft²";
        if (!g.ok) return ["Enter a length, width and depth above zero"];
        const L = [`Area: ${f(v.L, 3)} × ${f(v.W, 3)} ${lu} = ${f(g.area, 2)} ${a2}`];
        const bagsTxt = (x, n) => Math.abs(x - n) < 1e-6 ? `${f(n, 0)} bags` : `${f(x, 2)}, rounded up to ${f(n, 0)} bags`;
        if (m) {
          L.push(`Volume: ${f(g.area, 2)} m² × ${f(v.D, 3)} cm ÷ 100${v.w ? ` × ${f(1 + v.w / 100, 4)}` : ""} = ${f(g.vol, 2)} m³`,
            `Weight: ${f(g.vol, 2)} m³ × ${f(v.wt, 3)} t/m³ = ${f(g.t, 2)} t`,
            `Bags: ${f(g.vol * 1000, 0)} L ÷ ${v.bag} L = ${bagsTxt(g.vol * 1000 / +v.bag, g.bags)}`);
        } else {
          L.push(`Cubic yards: ${f(g.area, 2)} ft² × ${f(v.D, 3)} in ÷ 324${v.w ? ` × ${f(1 + v.w / 100, 4)}` : ""} = ${f(g.yd, 2)} yd³`,
            `Weight: ${f(g.yd, 2)} yd³ × ${f(v.wt, 3)} tons/yd³ = ${f(g.t, 2)} tons`,
            `Bags: ${f(g.vol, 1)} ft³ ÷ ${v.bag} ft³ = ${bagsTxt(g.vol / +v.bag, g.bags)}`);
        }
        return L;
      },
      calc(v, s) {
        const g = this.g(v, s), a = units.area[s];
        if (!g.ok) return [["Check the inputs", "Enter a length, width and depth above zero", 1]];
        return g.m ? [
          ["Soil to order", f(g.vol, 2) + " m³", 1],
          ["Weight, about", f(g.t, 2) + " t"],
          ["Or in bags", f(g.bags, 0) + " × " + v.bag + " L bags"],
          ["Area", f(g.area, 1) + " " + a]
        ] : [
          ["Soil to order", f(g.yd, 2) + " yd³", 1],
          ["Cubic feet", f(g.vol, 1) + " ft³"],
          ["Weight, about", f(g.t, 2) + " tons"],
          ["Or in bags", f(g.bags, 0) + " × " + v.bag + " ft³ bags"],
          ["Area", f(g.area, 0) + " " + a]
        ];
      },
      unit: s => s === "m" ? "m³" : "yd³", tl: "Total soil",
      item(v, s) { return [`${v.L} × ${v.W} ${units.len[s]} area, ${v.D} ${s === "m" ? "cm" : "in"} deep`, this.g(v, s).yd]; },
      pr: { m: "per m³", i: "$ per yd³" }
    },
    mulch: {
      fields: [
        { id: "L", label: "Bed length", u: "len", def: { m: 6, i: 20 } },
        { id: "W", label: "Bed width", u: "len", def: { m: 3, i: 10 } },
        { id: "D", label: "Mulch depth", u: "small", def: { m: 7.5, i: 3 } },
        { id: "bag", label: "Bag size", opts: s => s === "m" ? [["50", "50 L"], ["60", "60 L"], ["70", "70 L"], ["40", "40 L"]] : [["2", "2 ft³"], ["3", "3 ft³"], ["1.5", "1.5 ft³"]], def: { m: "50", i: "2" } },
        { id: "w", label: "Extra for settling and uneven beds", u: "pct", def: { m: 0, i: 0 } }
      ],
      // Volume = area × depth. 1 yd³ covers 324 ft² at 1 in (UC ANR, Mississippi State Extension).
      g(v, s) {
        const m = s === "m", area = v.L * v.W, ok = area > 0 && v.D > 0, bag = +v.bag;
        const vol = ok ? area * v.D / (m ? 100 : 12) * (1 + v.w / 100) : 0;        // m³ or ft³
        const bags = ok ? up(m ? vol * 1000 / bag : vol / bag) : 0;
        return { m, ok, area, bag, vol, bags, perBag: ok ? (m ? bag / 1000 / (v.D / 100) : bag / (v.D / 12)) : 0, perBulk: ok ? (m ? 1 / (v.D / 100) : 324 / v.D) : 0 };
      },
      qty(v, s) { return this.g(v, s).bags; },
      math(v, s) {
        const g = this.g(v, s), a = units.area[s];
        if (!g.ok) return ["Enter a length, width and depth above zero"];
        const ex = v.w ? ` × ${f(1 + v.w / 100, 4)}` : "", raw = g.m ? g.vol * 1000 / g.bag : g.vol / g.bag;
        const bags = Math.abs(raw - g.bags) < 1e-6 ? `${f(g.bags, 0)} bags` : `${f(raw, 2)}, rounded up to ${f(g.bags, 0)} bags`;
        return g.m ? [
          `Area: ${f(v.L, 3)} × ${f(v.W, 3)} m = ${f(g.area, 2)} ${a}`,
          `Volume: ${f(g.area, 2)} ${a} × ${f(v.D, 3)} cm ÷ 100${ex} = ${f(g.vol, 3)} m³`,
          `Bags: ${f(g.vol * 1000, 1)} L ÷ ${v.bag} L = ${bags}`
        ] : [
          `Area: ${f(v.L, 3)} × ${f(v.W, 3)} ft = ${f(g.area, 2)} ${a}`,
          `Volume: ${f(g.area, 2)} ${a} × ${f(v.D, 3)} in ÷ 12${ex} = ${f(g.vol, 2)} ft³`,
          `Cubic yards: ${f(g.vol, 2)} ft³ ÷ 27 = ${f(g.vol / 27, 2)} yd³`,
          `Bags: ${f(g.vol, 2)} ft³ ÷ ${v.bag} ft³ = ${bags}`
        ];
      },
      calc(v, s) {
        const g = this.g(v, s), a = units.area[s];
        if (!g.ok) return [["Check the inputs", "Enter a length, width and depth above zero", 1]];
        return g.m ? [
          ["Bags of mulch", f(g.bags, 0) + " × " + v.bag + " L bags", 1],
          ["Bulk mulch", f(g.vol, 2) + " m³"],
          ["Area to cover", f(g.area, 1) + " " + a],
          ["One bag covers", f(g.perBag, 2) + " " + a + " at this depth"],
          ["One m³ covers", f(g.perBulk, 1) + " " + a + " at this depth"]
        ] : [
          ["Bags of mulch", f(g.bags, 0) + " × " + v.bag + " ft³ bags", 1],
          ["Bulk mulch", f(g.vol / 27, 2) + " yd³ (" + f(g.vol, 1) + " ft³)"],
          ["Area to cover", f(g.area, 0) + " " + a],
          ["One bag covers", f(g.perBag, 1) + " " + a + " at this depth"],
          ["One cubic yard covers", f(g.perBulk, 0) + " " + a + " at this depth"]
        ];
      },
      unit: () => "bags", tl: "Total bags of mulch",
      item(v, s) { return [`${v.L} × ${v.W} ${units.len[s]} bed, ${v.D} ${s === "m" ? "cm" : "in"} deep`, this.g(v, s).bags]; },
      pr: { m: "per bag", i: "$ per bag" }
    },

    block: {
      fields: [
        { id: "L", label: "Wall length", u: "len", def: { m: 12, i: 40 } },
        { id: "H", label: "Wall height", u: "len", def: { m: 2.4, i: 8 } },
        { id: "o", label: "Doors and windows, total", u: "area", def: { m: 0, i: 0 } },
        { id: "bl", label: "Block length", u: "fine", def: { m: 390, i: 15.625 } },
        { id: "bh", label: "Block height", u: "fine", def: { m: 190, i: 7.625 } },
        { id: "j", label: "Mortar joint", u: "fine", def: { m: 10, i: 0.375 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 5, i: 5 } }
      ],
      calc: (v, s) => wallUnits(v, s, "Blocks"),
      pr: { m: "per block", i: "$ per block" },
      qty: wallCount
    },

    drywall: {
      fields: [
        { id: "L", label: "Room length", u: "len", def: { m: 4, i: 12 } },
        { id: "W", label: "Room width", u: "len", def: { m: 3, i: 10 } },
        { id: "H", label: "Wall height", u: "len", def: { m: 2.7, i: 8 } },
        { id: "dr", label: "Doors", def: { m: 1, i: 1 } },
        { id: "wn", label: "Windows", def: { m: 2, i: 2 } },
        { id: "ce", label: "Include the ceiling", opts: [["yes", "Yes"], ["no", "No"]], def: { m: "yes", i: "yes" } },
        { id: "sh", label: "Sheet size", opts: s => s === "m" ? [["2.88", "1.2 × 2.4 m"], ["3", "1.2 × 2.5 m"], ["3.6", "1.2 × 3.0 m"]] : [["32", "4 × 8 ft"], ["40", "4 × 10 ft"], ["48", "4 × 12 ft"]], def: { m: "2.88", i: "32" } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 10, i: 10 } }
      ],
      pr: { m: "per sheet", i: "$ per sheet" },
      qty(v, s) { const m = s === "m"; return up(Math.max(0, 2 * (v.L + v.W) * v.H - openings(v, m) + (v.ce === "yes" ? v.L * v.W : 0)) / +v.sh * (1 + v.w / 100)); },
      calc(v, s) {
        const m = s === "m", a = units.area[s];
        const area = Math.max(0, 2 * (v.L + v.W) * v.H - openings(v, m) + (v.ce === "yes" ? v.L * v.W : 0));
        const net = area / +v.sh;
        return [
          ["Sheets to buy", f(up(net * (1 + v.w / 100)), 0), 1],
          ["Without waste", f(up(net), 0)],
          ["Area to cover", f(area, m ? 1 : 0) + " " + a]
        ];
      }
    },

    roofing: {
      fields: [
        { id: "L", label: "Roof length, with overhangs", u: "len", def: { m: 12, i: 40 } },
        { id: "W", label: "Roof width, with overhangs", u: "len", def: { m: 9, i: 30 } },
        { id: "p", label: "Roof pitch", opts: s => s === "m" ? ["10", "15", "20", "22.5", "25", "30", "35", "40", "45"].map(d => [d, d + "°"]) : ["2", "3", "4", "5", "6", "7", "8", "9", "10", "12"].map(r => [r, r + "/12"]), def: { m: "25", i: "6" } },
        { id: "bp", label: "Bundles per square", def: { m: 3, i: 3 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 10, i: 10 } }
      ],
      pr: { m: "per bundle", i: "$ per bundle" },
      qty(v, s) {
        const m = s === "m", k = m ? 1 / Math.cos(+v.p * Math.PI / 180) : Math.sqrt(1 + (+v.p / 12) ** 2);
        return up(v.L * v.W * k * (1 + v.w / 100) / (m ? 9.2903 : 100) * v.bp);
      },
      calc(v, s) {
        const m = s === "m", a = units.area[s];
        const k = m ? 1 / Math.cos(+v.p * Math.PI / 180) : Math.sqrt(1 + (+v.p / 12) ** 2);
        const area = v.L * v.W * k, gross = area * (1 + v.w / 100), sq = gross / (m ? 9.2903 : 100);
        return [
          ["Shingle bundles", f(up(sq * v.bp), 0), 1],
          ["Roofing squares, with waste", f(sq, 2)],
          ["Roof surface area", f(area, m ? 1 : 0) + " " + a],
          ["Slope factor", f(k, 3)]
        ];
      }
    },

    stairs: {
      fields: [
        { id: "R", label: "Total rise, floor to floor", u: "fine", def: { m: 2700, i: 108 } },
        { id: "mr", label: "Maximum riser height", u: "fine", def: { m: 180, i: 7.75 } },
        { id: "t", label: "Tread depth", u: "fine", def: { m: 260, i: 10 } }
      ],
      calc(v, s) {
        const m = s === "m", u = m ? " mm" : " in";
        const n = up(v.R / v.mr), r = v.R / n, run = (n - 1) * v.t;
        const str = Math.sqrt(v.R ** 2 + run ** 2), ang = Math.atan2(v.R, run) * 180 / Math.PI;
        const ft = x => m ? "" : " (" + f(x / 12, 2) + " ft)";
        return [
          ["Number of risers", f(n, 0), 1],
          ["Height of each riser", f(r, m ? 0 : 2) + u],
          ["Number of treads", f(n - 1, 0)],
          ["Total run", f(run, m ? 0 : 1) + u + ft(run)],
          ["Stringer length, about", f(str, m ? 0 : 1) + u + ft(str)],
          ["Stair angle", f(ang, 1) + "°"]
        ];
      }
    }
  });

  // Area and volume: exact factors (1 ft = 0.3048 m, NIST SP 811)
  const FT2 = 0.09290304, FT3 = 0.028316846592;
  const isRect = v => v.shape === "rect", isCirc = v => v.shape === "circle";
  Object.assign(C, {
    sqft: {
      fields: [
        { id: "shape", label: "Shape", opts: [["rect", "Rectangle or square"], ["circle", "Circle"], ["tri", "Triangle"]], def: { m: "rect", i: "rect" } },
        { id: "L", label: "Length", u: "len", def: { m: 4, i: 12 }, when: isRect },
        { id: "W", label: "Width", u: "len", def: { m: 3.5, i: 14 }, when: isRect },
        { id: "d", label: "Diameter", u: "len", def: { m: 3, i: 10 }, when: isCirc },
        { id: "b", label: "Base", u: "len", def: { m: 4, i: 12 }, when: v => v.shape === "tri" },
        { id: "h", label: "Height", u: "len", def: { m: 3, i: 10 }, when: v => v.shape === "tri" },
        { id: "n", label: "How many", def: { m: 1, i: 1 } }
      ],
      area(v) {
        const a = isRect(v) ? v.L * v.W : isCirc(v) ? Math.PI * v.d ** 2 / 4 : v.b * v.h / 2;
        return a * v.n;
      },
      math(v, s) {
        const lu = units.len[s], au = units.area[s], one = this.area(v) / (v.n || 1), a = this.area(v);
        const L = [isRect(v) ? `Rectangle: ${f(v.L, 3)} × ${f(v.W, 3)} ${lu} = ${f(one, 2)} ${au}`
          : isCirc(v) ? `Circle: π × ${f(v.d, 3)}² ÷ 4 = ${f(one, 2)} ${au}`
          : `Triangle: ${f(v.b, 3)} × ${f(v.h, 3)} ÷ 2 = ${f(one, 2)} ${au}`];
        if (v.n !== 1) L.push(`Times ${f(v.n, 2)}: ${f(one, 2)} × ${f(v.n, 2)} = ${f(a, 2)} ${au}`);
        L.push(s === "m" ? `In square feet: ${f(a, 2)} m² ÷ 0.092903 = ${f(a / FT2, 1)} ft²` : `In square yards: ${f(a, 2)} ft² ÷ 9 = ${f(a / 9, 2)} yd²`);
        return L;
      },
      calc(v, s) {
        const a = this.area(v);
        return s === "m" ? [
          ["Area", f(a, 2) + " m²", 1],
          ["In square feet", f(a / FT2, 1) + " ft²"],
          ["In hectares", f(a / 1e4, 4) + " ha"]
        ] : [
          ["Area", f(a, 2) + " ft²", 1],
          ["In square yards", f(a / 9, 2) + " yd²"],
          ["In square metres", f(a * FT2, 2) + " m²"],
          ["In acres", f(a / 43560, 4) + " acres"]
        ];
      },
      unit: s => units.area[s], tl: "Total area",
      pr: { m: "per m²", i: "$ per ft²" },
      qty(v) { return this.area(v); },
      item(v, s) {
        const lu = units.len[s];
        const t = isRect(v) ? `Rectangle ${v.L} × ${v.W} ${lu}` : isCirc(v) ? `Circle Ø${v.d} ${lu}` : `Triangle, base ${v.b} ${lu}, height ${v.h} ${lu}`;
        return [t + (v.n !== 1 ? ` × ${v.n}` : ""), this.area(v)];
      }
    },

    cweight: {
      fields: [
        { id: "shape", label: "Shape", opts: [["rect", "Slab, wall or block"], ["circle", "Round column or pier"]], def: { m: "rect", i: "rect" } },
        { id: "L", label: "Length", u: "len", def: { m: 3, i: 10 }, when: isRect },
        { id: "W", label: "Width", u: "len", def: { m: 3, i: 10 }, when: isRect },
        { id: "D", label: "Thickness", u: "small", def: { m: 10, i: 4 }, when: isRect },
        { id: "d", label: "Diameter", u: "small", def: { m: 30, i: 12 }, when: isCirc },
        { id: "h", label: "Height", u: "len", def: { m: 1.2, i: 4 }, when: isCirc },
        { id: "n", label: "How many", def: { m: 1, i: 1 } },
        { id: "den", label: "Concrete type", opts: s => s === "m" ? [["2400", "Normal-weight, 2,400 kg/m³"], ["2240", "Normal-weight, 2,240 kg/m³"], ["1840", "Structural lightweight, 1,840 kg/m³"], ["1440", "Structural lightweight, 1,440 kg/m³"]] : [["150", "Normal-weight, 150 lb/ft³"], ["140", "Normal-weight, 140 lb/ft³"], ["115", "Structural lightweight, 115 lb/ft³"], ["90", "Structural lightweight, 90 lb/ft³"]], def: { m: "2400", i: "150" } }
      ],
      // NRMCA CIP 36: normal-weight 140-150 lb/ft3 (2,240-2,400 kg/m3); structural lightweight about 90-115 lb/ft3 (1,440-1,840 kg/m3)
      g(v, s) {
        const m = s === "m", k = m ? 100 : 12, den = Number(v.den);
        const one = isRect(v) ? v.L * v.W * v.D / k : Math.PI * (v.d / k) ** 2 / 4 * v.h;
        const vol = one * v.n, wt = vol * den;
        return { m, k, den, one, vol, wt, pc: one * den, ok: vol > 0 };
      },
      calc(v, s) {
        const g = this.g(v, s);
        if (!g.ok) return [["Check the inputs", "Enter sizes and a count above zero", 1]];
        if (g.m) return [["Weight", f(g.wt, 0) + " kg", 1], ["In tonnes", f(g.wt / 1000, 2) + " t"], ["Each piece", f(g.pc, 0) + " kg"],
          ["Volume", f(g.vol, 3) + " m³"], ["Weight of 1 m³", f(g.den, 0) + " kg"]];
        return [["Weight", f(g.wt, 0) + " lb", 1], ["In US tons", f(g.wt / 2000, 2) + " tons (2,000 lb)"], ["Each piece", f(g.pc, 0) + " lb"],
          ["Volume", f(g.vol / 27, 2) + " yd³ (" + f(g.vol, 1) + " ft³)"], ["Weight of 1 yd³", f(g.den * 27, 0) + " lb"]];
      },
      math(v, s) {
        const g = this.g(v, s), lu = units.len[s], su = units.small[s], v3 = g.m ? "m³" : "ft³", wu = g.m ? "kg" : "lb";
        if (!g.ok) return ["Enter sizes and a count above zero"];
        const out = [isRect(v) ? `Volume of one: ${f(v.L, 3)} × ${f(v.W, 3)} ${lu} × ${f(v.D, 3)} ${su} ÷ ${g.k} = ${f(g.one, 3)} ${v3}`
          : `Volume of one: π × (${f(v.d, 3)} ${su} ÷ ${g.k})² ÷ 4 × ${f(v.h, 3)} ${lu} = ${f(g.one, 3)} ${v3}`];
        if (v.n !== 1) out.push(`Volume: ${f(g.one, 3)} × ${f(v.n, 0)} = ${f(g.vol, 3)} ${v3}`);
        out.push(`Weight: ${f(g.vol, 3)} ${v3} × ${f(g.den, 0)} ${wu}/${v3} = ${f(g.wt, 0)} ${wu}`,
          g.m ? `Tonnes: ${f(g.wt, 0)} ÷ 1,000 = ${f(g.wt / 1000, 2)} t` : `Tons: ${f(g.wt, 0)} ÷ 2,000 = ${f(g.wt / 2000, 2)} tons`);
        return out;
      },
      qty(v, s) { return this.g(v, s).wt / (s === "m" ? 1000 : 2000); },
      unit: s => s === "m" ? "t" : "tons", tl: "Total weight",
      item(v, s) { return [isRect(v) ? `${v.L} × ${v.W} ${units.len[s]} × ${v.D} ${units.small[s]}` : `${v.d} ${units.small[s]} × ${v.h} ${units.len[s]} round`, this.g(v, s).wt / (s === "m" ? 1000 : 2000)]; }
    },
    cuyd: {
      fields: [
        { id: "shape", label: "Shape", opts: [["rect", "Rectangle or square"], ["circle", "Circle"]], def: { m: "rect", i: "rect" } },
        { id: "L", label: "Length", u: "len", def: { m: 3, i: 10 }, when: isRect },
        { id: "W", label: "Width", u: "len", def: { m: 1.2, i: 4 }, when: isRect },
        { id: "d", label: "Diameter", u: "len", def: { m: 2, i: 6 }, when: isCirc },
        { id: "D", label: "Depth", u: "small", def: { m: 15, i: 6 } },
        { id: "n", label: "How many", def: { m: 1, i: 1 } },
        { id: "bag", label: "Bag size", opts: s => s === "m" ? [["25", "25 L"], ["40", "40 L"], ["50", "50 L"], ["70", "70 L"]] : [["0.75", "0.75 ft³"], ["1", "1 ft³"], ["1.5", "1.5 ft³"], ["2", "2 ft³"], ["3", "3 ft³"]], def: { m: "50", i: "2" } }
      ],
      // m³ in metric, ft³ in US units
      vol(v, s) {
        const a = isRect(v) ? v.L * v.W : Math.PI * v.d ** 2 / 4;
        return a * v.D / (s === "m" ? 100 : 12) * v.n;
      },
      math(v, s) {
        const m = s === "m", k = m ? 100 : 12, lu = units.len[s], au = units.area[s], su = units.small[s], v3 = m ? "m³" : "ft³";
        const ar = isRect(v) ? v.L * v.W : Math.PI * v.d ** 2 / 4, one = ar * v.D / k, x = this.vol(v, s), bag = +v.bag;
        const L = [isRect(v) ? `Area: ${f(v.L, 3)} × ${f(v.W, 3)} ${lu} = ${f(ar, 2)} ${au}` : `Area: π × ${f(v.d, 3)}² ÷ 4 = ${f(ar, 2)} ${au}`,
          `Volume: ${f(ar, 2)} ${au} × ${f(v.D, 3)} ${su} ÷ ${k} = ${f(one, 3)} ${v3}`];
        if (v.n !== 1) L.push(`Times ${f(v.n, 2)}: ${f(one, 3)} × ${f(v.n, 2)} = ${f(x, 3)} ${v3}`);
        if (!m) L.push(`Cubic yards: ${f(x, 2)} ft³ ÷ 27 = ${f(x / 27, 2)} yd³`);
        const raw = m ? x * 1000 / bag : x / bag;
        L.push(`Bags: ${m ? f(x * 1000, 0) + " L ÷ " + bag + " L" : f(x, 2) + " ft³ ÷ " + bag + " ft³"} = ${Math.abs(raw - up(raw)) < 1e-6 ? f(up(raw), 0) + " bags" : f(raw, 2) + ", rounded up to " + f(up(raw), 0) + " bags"}`);
        return L;
      },
      calc(v, s) {
        const x = this.vol(v, s), bag = +v.bag;
        return s === "m" ? [
          ["Volume", f(x, 2) + " m³", 1],
          ["In cubic yards", f(x / FT3 / 27, 2) + " yd³"],
          ["In litres", f(x * 1000, 0) + " L"],
          ["Bags of " + bag + " L", f(up(x * 1000 / bag), 0)]
        ] : [
          ["Volume", f(x / 27, 2) + " yd³", 1],
          ["In cubic feet", f(x, 1) + " ft³"],
          ["In cubic metres", f(x * FT3, 2) + " m³"],
          ["Bags of " + bag + " ft³", f(up(x / bag), 0)]
        ];
      },
      unit: s => s === "m" ? "m³" : "yd³", tl: "Total volume",
      pr: { m: "per m³", i: "$ per yd³" },
      qty(v, s) { const x = this.vol(v, s); return s === "m" ? x : x / 27; },
      item(v, s) {
        const lu = units.len[s], su = units.small[s];
        const t = (isRect(v) ? `${v.L} × ${v.W} ${lu}` : `Circle Ø${v.d} ${lu}`) + `, ${v.D} ${su} deep`;
        const x = this.vol(v, s);
        return [t + (v.n !== 1 ? ` × ${v.n}` : ""), s === "m" ? x : x / 27];
      }
    }
  });

  // Feet and inches, board feet
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  const frac16 = i => { const g = gcd(i, 16); return `${i / g}/${16 / g}`; };
  const SIXT = Array.from({ length: 16 }, (_, i) => [String(i), i ? frac16(i) + " in" : "0"]);
  const ftin = x => {
    if (!Number.isFinite(x)) return "–";
    let n = Math.round(Math.abs(x) * 16);
    const neg = x < 0 && n > 0, ft = Math.floor(n / 192);
    n -= ft * 192;
    const inch = Math.floor(n / 16), r = n % 16;
    return (neg ? "−" : "") + `${ft} ft ${inch}${r ? " " + frac16(r) : ""} in`;
  };
  const BFM3 = 0.002359737216; // one board foot (144 in³) in m³
  const two = v => v.op === "add" || v.op === "sub";
  Object.assign(C, {
    ftin: {
      one: true,
      fields: [
        { id: "aF", label: "First length: feet", def: { m: 10, i: 10 }, when: v => v.op !== "dec" },
        { id: "aI", label: "First length: inches", def: { m: 6, i: 6 }, when: v => v.op !== "dec" },
        { id: "aQ", label: "First length: fraction", opts: SIXT, def: { m: "8", i: "8" }, when: v => v.op !== "dec" },
        { id: "op", label: "Operation", opts: [["add", "Add (+)"], ["sub", "Subtract (−)"], ["mul", "Multiply by a number (×)"], ["div", "Divide by a number (÷)"], ["dec", "Convert a decimal to feet and inches"]], def: { m: "add", i: "add" } },
        { id: "x", label: "Decimal length", def: { m: 5.75, i: 5.75 }, when: v => v.op === "dec" },
        { id: "xu", label: "The decimal is in", opts: [["ft", "Feet"], ["in", "Inches"]], def: { m: "ft", i: "ft" }, when: v => v.op === "dec" },
        { id: "bF", label: "Second length: feet", def: { m: 5, i: 5 }, when: two },
        { id: "bI", label: "Second length: inches", def: { m: 9, i: 9 }, when: two },
        { id: "bQ", label: "Second length: fraction", opts: SIXT, def: { m: "2", i: "2" }, when: two },
        { id: "k", label: "Number", def: { m: 2, i: 2 }, when: v => !two(v) && v.op !== "dec" }
      ],
      calc(v) {
        const A = v.aF * 12 + v.aI + +v.aQ / 16, B = v.bF * 12 + v.bI + +v.bQ / 16;
        const r = v.op === "dec" ? (v.xu === "in" ? v.x : v.x * 12) : v.op === "add" ? A + B : v.op === "sub" ? A - B : v.op === "mul" ? A * v.k : A / v.k;
        return [
          ["Result, to the nearest 1/16 in", ftin(r), 1],
          ["In inches", f(r, 4) + " in"],
          ["In decimal feet", f(r / 12, 4) + " ft"],
          ["In metres", f(r * 0.0254, 4) + " m"],
          ["In millimetres", f(r * 25.4, 1) + " mm"]
        ];
      }
    },

    board: {
      fields: [
        { id: "T", label: "Thickness", u: "fine", def: { m: 50, i: 2 } },
        { id: "W", label: "Width", u: "fine", def: { m: 150, i: 6 } },
        { id: "L", label: "Length", u: "len", def: { m: 2.4, i: 8 } },
        { id: "n", label: "Number of pieces", def: { m: 10, i: 10 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 0, i: 0 } }
      ],
      // one piece: board feet in US units, m³ in metric
      per: (v, s) => s === "m" ? v.T / 1000 * v.W / 1000 * v.L : v.T * v.W * v.L / 12,
      qty(v, s) { return this.per(v, s) * v.n * (1 + v.w / 100); },
      calc(v, s) {
        const per = this.per(v, s), net = per * v.n, tot = this.qty(v, s);
        return s === "m" ? [
          ["Volume", f(tot, 3) + " m³", 1],
          ["In board feet", f(tot / BFM3, 2) + " BF"],
          ["Each piece", f(per, 4) + " m³"],
          ["Without waste", f(net, 3) + " m³"]
        ] : [
          ["Board feet", f(tot, 2) + " BF", 1],
          ["Each piece", f(per, 3) + " BF"],
          ["Without waste", f(net, 2) + " BF"],
          ["In cubic feet", f(tot / 12, 2) + " ft³"],
          ["In cubic metres", f(tot * BFM3, 3) + " m³"]
        ];
      },
      unit: s => s === "m" ? "m³" : "BF", tl: "Total",
      pr: { m: "per m³", i: "$ per BF" },
      item(v, s) {
        const a = units.fine[s], b = units.len[s];
        return [`${v.n} × ${v.T} × ${v.W} ${a}, ${v.L} ${b} long`, this.qty(v, s)];
      }
    }
  });

  // Sand, mortar, block core fill, concrete piers
  const SPACE = s => s === "m" ? [["1", "Every cell (solid)"], ["0.5", "Every 2nd cell (400 mm)"], ["0.3333", "Every 3rd cell (600 mm)"], ["0.25", "Every 4th cell (800 mm)"], ["0.1667", "Every 6th cell (1200 mm)"]]
    : [["1", "Every cell (solid)"], ["0.5", "Every 2nd cell (16 in on centre)"], ["0.3333", "Every 3rd cell (24 in)"], ["0.25", "Every 4th cell (32 in)"], ["0.1667", "Every 6th cell (48 in)"]];
  // Typical fill per 8 × 16 in block, ft³ (8 in: about 100–110 blocks per cubic yard of grout)
  const FILL = { "6": 0.225, "8": 0.27, "10": 0.34, "12": 0.42 };
  // Bag yields: units laid per bag (QUIKRETE product data)
  const MORTAR = { "80": [37, 13], "60": [27, 9], "mc": [144, 46], "30": [40, 12] };
  const BAG_FT3 = { "80": 0.6, "60": 0.45 };
  Object.assign(C, {
    sand: {
      fields: [
        { id: "shape", label: "Shape", opts: [["rect", "Rectangle or square"], ["circle", "Circle"]], def: { m: "rect", i: "rect" } },
        { id: "L", label: "Length", u: "len", def: { m: 4, i: 12 }, when: isRect },
        { id: "W", label: "Width", u: "len", def: { m: 3, i: 10 }, when: isRect },
        { id: "d", label: "Diameter", u: "len", def: { m: 2, i: 6 }, when: isCirc },
        { id: "D", label: "Depth", u: "small", def: { m: 5, i: 2 } },
        { id: "dn", label: "Weight of the sand", u: "dens", def: { m: 1.6, i: 1.35 } },
        { id: "w", label: "Extra for compaction and waste", u: "pct", def: { m: 10, i: 10 } }
      ],
      vol(v, s) { const a = isRect(v) ? v.L * v.W : Math.PI * v.d ** 2 / 4; return a * v.D / (s === "m" ? 100 : 12) * (1 + v.w / 100); },
      qty(v, s) { const x = this.vol(v, s); return (s === "m" ? x : x / 27) * v.dn; },
      calc(v, s) {
        const x = this.vol(v, s), wt = this.qty(v, s);
        return s === "m" ? [
          ["Sand to order", f(wt, 2) + " t", 1],
          ["Volume", f(x, 2) + " m³"],
          ["25 kg bags", f(up(wt * 1000 / 25), 0)]
        ] : [
          ["Sand to order", f(wt, 2) + " tons", 1],
          ["Volume", f(x / 27, 2) + " yd³"],
          ["In cubic feet", f(x, 1) + " ft³"],
          ["50 lb bags", f(up(wt * 2000 / 50), 0)]
        ];
      },
      pr: { m: "per tonne", i: "$ per ton" }
    },

    mortar: {
      fields: [
        { id: "u", label: "Laying", opts: [["b", "Standard bricks"], ["k", "8 × 8 × 16 in blocks"]], def: { m: "b", i: "b" } },
        { id: "n", label: "Number of bricks or blocks", def: { m: 500, i: 500 } },
        { id: "mix", label: "Mortar", opts: s => s === "m" ? [["30", "30 kg bags of mortar mix"]] : [["80", "80 lb bags of mortar mix"], ["60", "60 lb bags of mortar mix"], ["mc", "94 lb masonry cement + sand"]], def: { m: "30", i: "80" } },
        { id: "y", label: "Your bag's yield, optional (units per bag)", def: { m: 0, i: 0 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 10, i: 10 } }
      ],
      per(v) { return v.y > 0 ? v.y : (MORTAR[v.mix] || MORTAR["80"])[v.u === "k" ? 1 : 0]; },
      qty(v) { return up(v.n * (1 + v.w / 100) / this.per(v)); },
      calc(v, s) {
        const bags = this.qty(v), per = this.per(v), unit = v.u === "k" ? "blocks" : "bricks";
        const rows = [[v.mix === "mc" ? "Bags of masonry cement" : "Bags of mortar mix", f(bags, 0), 1], [unit[0].toUpperCase() + unit.slice(1) + " per bag", f(per, 0)]];
        if (v.mix === "mc") rows.push(["Mason sand, 240 lb per bag", f(bags * 240, 0) + " lb (" + f(bags * 240 / 2000, 2) + " tons)"]);
        rows.push(["Units with waste", f(up(v.n * (1 + v.w / 100)), 0)]);
        return rows;
      },
      pr: { m: "per bag", i: "$ per bag" }
    },

    blockfill: {
      fields: [
        { id: "by", label: "Count by", opts: [["wall", "Wall size"], ["n", "Number of blocks"]], def: { m: "wall", i: "wall" } },
        { id: "L", label: "Wall length", u: "len", def: { m: 10, i: 30 }, when: v => v.by === "wall" },
        { id: "H", label: "Wall height", u: "len", def: { m: 2.4, i: 8 }, when: v => v.by === "wall" },
        { id: "n", label: "Number of blocks", def: { m: 300, i: 270 }, when: v => v.by === "n" },
        { id: "bw", label: "Block width", opts: s => s === "m" ? [["6", "150 mm"], ["8", "200 mm"], ["10", "250 mm"], ["12", "300 mm"]] : [["6", "6 in"], ["8", "8 in"], ["10", "10 in"], ["12", "12 in"]], def: { m: "8", i: "8" } },
        { id: "sp", label: "Cells to fill", opts: SPACE, def: { m: "1", i: "1" } },
        { id: "own", label: "Your measured fill per block, optional", ul: { m: "L", i: "ft³" }, def: { m: 0, i: 0 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 10, i: 10 } }
      ],
      blocks(v, s) { return v.by === "n" ? v.n : v.L * v.H * (s === "m" ? 12.5 : 1.125); },
      net(v, s) {
        const per = v.own > 0 ? (s === "m" ? v.own / 1000 : v.own) : (s === "m" ? FILL[v.bw] * FT3 : FILL[v.bw]);
        return this.blocks(v, s) * per * +v.sp; // m³ or ft³
      },
      qty(v, s) { const x = this.net(v, s) * (1 + v.w / 100); return s === "m" ? x : x / 27; },
      calc(v, s) {
        const net = this.net(v, s), x = net * (1 + v.w / 100), b = this.blocks(v, s);
        return s === "m" ? [
          ["Grout to order", f(x, 2) + " m³", 1],
          ["In litres", f(x * 1000, 0) + " L"],
          ["25 kg bags of concrete mix", f(up(x / 0.0117), 0)],
          ["Without waste", f(net, 3) + " m³"],
          ["Blocks in the wall", f(up(b), 0)]
        ] : [
          ["Grout to order", f(x / 27, 2) + " yd³", 1],
          ["In cubic feet", f(x, 1) + " ft³"],
          ["80 lb bags of concrete mix", f(up(x / 0.6), 0)],
          ["Without waste", f(net / 27, 2) + " yd³"],
          ["Blocks in the wall", f(up(b), 0)]
        ];
      },
      pr: { m: "per m³", i: "$ per yd³" }
    },

    pier: {
      fields: [
        { id: "dia", label: "Tube diameter", opts: s => s === "m" ? ["150", "200", "250", "300", "350", "400", "450", "500", "600"].map(d => [d, d + " mm"]) : ["6", "8", "10", "12", "14", "16", "18", "20", "24"].map(d => [d, d + " in"]), def: { m: "300", i: "12" } },
        { id: "H", label: "Height of each pier", u: "len", def: { m: 1.2, i: 4 } },
        { id: "n", label: "Number of piers", def: { m: 6, i: 6 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 5, i: 5 } }
      ],
      each(v, s) { const d = s === "m" ? v.dia / 1000 : v.dia / 12; return Math.PI * d * d / 4 * v.H; }, // m³ or ft³
      tot(v, s) { return this.each(v, s) * v.n * (1 + v.w / 100); },
      qty(v, s) { const x = this.tot(v, s); return s === "m" ? x : x / 27; },
      calc(v, s) {
        const one = this.each(v, s), x = this.tot(v, s);
        return s === "m" ? [
          ["Concrete needed", f(x, 2) + " m³", 1],
          ["25 kg bags (about 0.012 m³ each)", f(up(x / 0.0117), 0)],
          ["Each pier", f(one, 3) + " m³"],
          ["Without waste", f(one * v.n, 2) + " m³"]
        ] : [
          ["Concrete needed", f(x / 27, 2) + " yd³", 1],
          ["In cubic feet", f(x, 1) + " ft³"],
          ["80 lb bags (0.60 ft³ each)", f(up(x / BAG_FT3["80"]), 0)],
          ["60 lb bags (0.45 ft³ each)", f(up(x / BAG_FT3["60"]), 0)],
          ["Each pier", f(one, 2) + " ft³"]
        ];
      },
      unit: s => s === "m" ? "m³" : "yd³", tl: "Total, with waste",
      item(v, s) { return [`${v.n} × Ø${v.dia} ${s === "m" ? "mm" : "in"}, ${v.H} ${units.len[s]} high`, this.qty(v, s)]; },
      pr: { m: "per m³", i: "$ per yd³" }
    }
  });

  // Roof pitch, rafters, siding, flooring
  const shingle = r12 => r12 < 2 ? "Not allowed below 2:12" : r12 < 4 ? "Allowed, with double underlayment" : "Allowed, standard underlayment";
  const nextLen = (x, list) => { const L = list.find(l => l >= x - 1e-9); return L === undefined ? null : L; };
  Object.assign(C, {
    pitch: {
      fields: [
        { id: "R", label: "Rise", u: "small", def: { m: 50, i: 6 } },
        { id: "N", label: "Run", u: "small", def: { m: 100, i: 12 } }
      ],
      calc(v) {
        const r12 = v.R / v.N * 12, ang = Math.atan2(v.R, v.N) * 180 / Math.PI;
        return [
          ["Roof pitch", f(r12, 2) + ":12", 1],
          ["Angle", f(ang, 2) + "°"],
          ["Slope", f(v.R / v.N * 100, 1) + "%"],
          ["Pitch factor (rafter length per unit of run)", f(Math.sqrt(1 + (v.R / v.N) ** 2), 4)],
          ["Asphalt shingles (IRC R905.2.2)", Number.isFinite(r12) ? shingle(r12) : "–"]
        ];
      }
    },

    rafter: {
      fields: [
        { id: "S", label: "Building span, wall to wall", u: "len", def: { m: 7.2, i: 24 } },
        { id: "P", label: "Roof pitch", ul: { m: "degrees", i: "rise in 12" }, def: { m: 25, i: 6 } },
        { id: "rb", label: "Ridge board thickness", u: "fine", def: { m: 38, i: 1.5 } },
        { id: "oh", label: "Overhang, measured level", u: "small", def: { m: 30, i: 12 } },
        { id: "B", label: "Building length", u: "len", def: { m: 12, i: 40 } },
        { id: "sp", label: "Rafter spacing", u: "small", def: { m: 60, i: 16 } }
      ],
      calc(v, s) {
        const m = s === "m";
        // work in inches (US) or metres (metric)
        const fac = m ? 1 / Math.cos(v.P * Math.PI / 180) : Math.sqrt(1 + (v.P / 12) ** 2);
        const slope = m ? Math.tan(v.P * Math.PI / 180) : v.P / 12;
        const run = m ? v.S / 2 - v.rb / 2000 : v.S * 6 - v.rb / 2;
        const main = run * fac, ohl = (m ? v.oh / 100 : v.oh) * fac, tot = main + ohl;
        const rise = (m ? v.S / 2 : v.S * 6) * slope;
        const per = up((m ? v.B * 100 : v.B * 12) / v.sp) + 1;
        const ang = m ? v.P : Math.atan(v.P / 12) * 180 / Math.PI;
        const buy = m ? nextLen(tot, [2.4, 3, 3.6, 4.2, 4.8, 5.4, 6]) : nextLen(tot / 12, [8, 10, 12, 14, 16, 18, 20]);
        const len = x => m ? f(x, 3) + " m" : ftin(x);
        return [
          ["Rafter length, with overhang", len(tot), 1],
          ["Ridge to outside of wall", len(main)],
          ["Overhang, along the rafter", len(ohl)],
          ["Stock length to buy", buy === null ? (m ? "Longer than 6 m" : "Longer than 20 ft") : (m ? buy + " m" : buy + " ft")],
          ["Rafters needed, both sides", f(per * 2, 0)],
          ["Roof angle", f(ang, 2) + "°"],
          ["Rise at the ridge", len(rise)]
        ];
      }
    },

    siding: {
      fields: [
        { id: "L", label: "Total length of walls", u: "len", def: { m: 40, i: 140 } },
        { id: "H", label: "Wall height", u: "len", def: { m: 2.7, i: 9 } },
        { id: "g", label: "Number of gable ends", def: { m: 2, i: 2 } },
        { id: "gw", label: "Gable width", u: "len", def: { m: 9, i: 30 }, when: v => v.g > 0 },
        { id: "gh", label: "Gable height", u: "len", def: { m: 2.3, i: 7.5 }, when: v => v.g > 0 },
        { id: "op", label: "Doors and windows, total area", u: "area", def: { m: 11, i: 120 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 10, i: 10 } }
      ],
      net(v) { return Math.max(0, v.L * v.H + (v.g > 0 ? v.g * v.gw * v.gh / 2 : 0) - v.op); },
      qty(v, s) { const t = this.net(v) * (1 + v.w / 100); return s === "m" ? t : t / 100; },
      calc(v, s) {
        const net = this.net(v), t = net * (1 + v.w / 100), a = units.area[s];
        return s === "m" ? [
          ["Siding to buy", f(t, 1) + " m²", 1],
          ["Without waste", f(net, 1) + " m²"],
          ["Gable area", f(v.g > 0 ? v.g * v.gw * v.gh / 2 : 0, 1) + " m²"]
        ] : [
          ["Siding to buy", f(t / 100, 2) + " squares", 1],
          ["Whole squares", f(up(t / 100), 0)],
          ["In square feet", f(t, 0) + " " + a],
          ["Without waste", f(net, 0) + " " + a],
          ["Gable area", f(v.g > 0 ? v.g * v.gw * v.gh / 2 : 0, 0) + " " + a]
        ];
      },
      pr: { m: "per m²", i: "$ per square" }
    },

    flooring: {
      fields: [
        { id: "L", label: "Room length", u: "len", def: { m: 4, i: 14 } },
        { id: "W", label: "Room width", u: "len", def: { m: 3.5, i: 12 } },
        { id: "box", label: "Coverage per box", ul: { m: "m²", i: "ft²" }, def: { m: 2, i: 20 } },
        { id: "w", label: "Extra for cuts and waste", u: "pct", def: { m: 10, i: 10 } }
      ],
      tot(v) { return v.L * v.W * (1 + v.w / 100); },
      boxes(v) { return up(this.tot(v) / v.box); },
      qty(v) { return this.boxes(v) * v.box; },
      calc(v, s) {
        const a = units.area[s], b = this.boxes(v);
        return [
          ["Boxes to buy", f(b, 0), 1],
          ["Area with waste", f(this.tot(v), 2) + " " + a],
          ["Room area", f(v.L * v.W, 2) + " " + a],
          ["Coverage you buy", f(b * v.box, 2) + " " + a]
        ];
      },
      unit: s => units.area[s], tl: "Total, with waste",
      item(v, s) { return [`Room ${v.L} × ${v.W} ${units.len[s]}`, this.tot(v)]; },
      pr: { m: "per m²", i: "$ per ft²" }
    }
  });

  // Decking, fence, pavers, trim
  const PAVERS = s => s === "m" ? [["100x200", "100 × 200 mm"], ["200x200", "200 × 200 mm"], ["300x300", "300 × 300 mm"], ["400x400", "400 × 400 mm"], ["600x600", "600 × 600 mm"]]
    : [["4x8", "4 × 8 in"], ["6x6", "6 × 6 in"], ["6x9", "6 × 9 in"], ["12x12", "12 × 12 in"], ["16x16", "16 × 16 in"], ["24x24", "24 × 24 in"]];
  const POSTW = { "4": 3.5, "6": 5.5, "100": 90, "150": 140 }; // actual post width: in, or mm
  Object.assign(C, {
    decking: {
      fields: [
        { id: "L", label: "Deck length, along the boards", u: "len", def: { m: 4.8, i: 16 } },
        { id: "W", label: "Deck width, across the boards", u: "len", def: { m: 3.6, i: 12 } },
        { id: "bw", label: "Board width (actual)", u: "fine", def: { m: 140, i: 5.5 } },
        { id: "gap", label: "Gap between boards", u: "fine", def: { m: 5, i: 0.1875 } },
        { id: "bl", label: "Board length", opts: s => s === "m" ? [["3.6", "3.6 m"], ["4.8", "4.8 m"], ["6", "6 m"]] : [["12", "12 ft"], ["16", "16 ft"], ["20", "20 ft"]], def: { m: "4.8", i: "16" } },
        { id: "js", label: "Joist spacing", u: "small", def: { m: 40, i: 16 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 10, i: 10 } }
      ],
      parts(v, s) {
        const m = s === "m", across = m ? v.W * 1000 : v.W * 12;
        const rows = up(across / (v.bw + v.gap));
        const lin = rows * v.L, boards = up(lin * (1 + v.w / 100) / +v.bl);
        const joists = up((m ? v.L * 100 : v.L * 12) / v.js) + 1;
        return { rows, lin, boards, joists, screws: rows * joists * 2 };
      },
      qty(v, s) { return this.parts(v, s).boards; },
      calc(v, s) {
        const x = this.parts(v, s), lu = units.len[s];
        return [
          ["Deck boards to buy", f(x.boards, 0), 1],
          ["Rows of boards", f(x.rows, 0)],
          ["Total board length", f(x.lin, 1) + " " + lu],
          ["Joists", f(x.joists, 0)],
          ["Face screws, 2 per joist crossing", f(x.screws, 0)],
          ["Deck area", f(v.L * v.W, 1) + " " + units.area[s]]
        ];
      },
      pr: { m: "per board", i: "$ per board" }
    },

    fence: {
      fields: [
        { id: "L", label: "Fence length", u: "len", def: { m: 30, i: 100 } },
        { id: "sp", label: "Post spacing", u: "len", def: { m: 2.4, i: 8 } },
        { id: "r", label: "Rails per section", def: { m: 3, i: 3 } },
        { id: "pw", label: "Picket width", u: "fine", def: { m: 140, i: 5.5 } },
        { id: "pg", label: "Gap between pickets", u: "fine", def: { m: 0, i: 0 } },
        { id: "post", label: "Post size", opts: s => s === "m" ? [["100", "100 × 100 mm"], ["150", "150 × 150 mm"]] : [["4", "4 × 4"], ["6", "6 × 6"]], def: { m: "100", i: "4" } },
        { id: "hd", label: "Post hole diameter", u: "small", def: { m: 30, i: 12 } },
        { id: "cd", label: "Concrete depth in each hole", u: "small", def: { m: 60, i: 24 } }
      ],
      parts(v, s) {
        const m = s === "m", sections = up(v.L / v.sp), posts = sections + 1;
        const pickets = up((m ? v.L * 1000 : v.L * 12) / (v.pw + v.pg));
        const pw = POSTW[v.post] ?? 3.5;
        // concrete around the post, per hole: m³ (metric, cm and mm inputs) or ft³ (US, inches)
        const per = m ? (Math.PI * (v.hd / 100) ** 2 / 4 - (pw / 1000) ** 2) * v.cd / 100
          : (Math.PI * v.hd ** 2 / 4 - pw * pw) * v.cd / 1728;
        return { sections, posts, pickets, rails: sections * v.r, per: Math.max(0, per), conc: Math.max(0, per) * posts };
      },
      calc(v, s) {
        const x = this.parts(v, s);
        const conc = s === "m" ? [["Concrete for posts", f(x.conc, 3) + " m³"], ["25 kg bags of post mix (about 0.012 m³ each)", f(up(x.conc / 0.0117), 0)]]
          : [["Concrete for posts", f(x.conc, 2) + " ft³"], ["50 lb bags of fast-setting mix (0.375 ft³ each)", f(up(x.conc / 0.375), 0)]];
        return [
          ["Posts", f(x.posts, 0), 1],
          ["Rails", f(x.rails, 0)],
          ["Pickets", f(x.pickets, 0)],
          ["Sections", f(x.sections, 0)],
          ...conc
        ];
      }
    },

    paver: {
      fields: [
        { id: "L", label: "Patio length", u: "len", def: { m: 4, i: 12 } },
        { id: "W", label: "Patio width", u: "len", def: { m: 3, i: 10 } },
        { id: "ps", label: "Paver size", opts: PAVERS, def: { m: "100x200", i: "4x8" } },
        { id: "w", label: "Extra for cuts and breakage", u: "pct", def: { m: 10, i: 10 } },
        { id: "bd", label: "Gravel base depth", u: "small", def: { m: 10, i: 4 } },
        { id: "sd", label: "Bedding sand depth", u: "small", def: { m: 2.5, i: 1 } },
        { id: "cx", label: "Extra base and sand for compaction", u: "pct", def: { m: 10, i: 10 } }
      ],
      parts(v, s) {
        const m = s === "m", area = v.L * v.W, [a, b] = String(v.ps).split("x").map(Number);
        const one = m ? a * b / 1e6 : a * b / 144;
        const pavers = up(area / one * (1 + v.w / 100));
        const k = m ? 100 : 12, c = 1 + v.cx / 100;
        const base = area * v.bd / k * c, sand = area * v.sd / k * c; // m³ or ft³
        return { area, pavers, base, sand };
      },
      qty(v, s) { return this.parts(v, s).pavers; },
      calc(v, s) {
        const x = this.parts(v, s), a = units.area[s];
        return s === "m" ? [
          ["Pavers to buy", f(x.pavers, 0), 1],
          ["Gravel base", f(x.base, 2) + " m³ (" + f(x.base * 1.65, 2) + " t)"],
          ["Bedding sand", f(x.sand, 2) + " m³ (" + f(x.sand * 1.6, 2) + " t)"],
          ["Patio area", f(x.area, 2) + " " + a]
        ] : [
          ["Pavers to buy", f(x.pavers, 0), 1],
          ["Gravel base", f(x.base / 27, 2) + " yd³ (" + f(x.base / 27 * 1.4, 2) + " tons)"],
          ["Bedding sand", f(x.sand / 27, 2) + " yd³ (" + f(x.sand / 27 * 1.35, 2) + " tons)"],
          ["Patio area", f(x.area, 1) + " " + a]
        ];
      },
      pr: { m: "per paver", i: "$ per paver" }
    },

    trim: {
      fields: [
        { id: "L", label: "Room length", u: "len", def: { m: 4, i: 14 } },
        { id: "W", label: "Room width", u: "len", def: { m: 3.5, i: 12 } },
        { id: "d", label: "Number of doors", def: { m: 1, i: 1 } },
        { id: "dw", label: "Door width", u: "len", def: { m: 0.9, i: 3 } },
        { id: "pl", label: "Length of each piece", opts: s => s === "m" ? [["2.4", "2.4 m"], ["3", "3 m"], ["3.6", "3.6 m"], ["4.2", "4.2 m"], ["4.8", "4.8 m"]] : [["8", "8 ft"], ["10", "10 ft"], ["12", "12 ft"], ["14", "14 ft"], ["16", "16 ft"]], def: { m: "3.6", i: "12" } },
        { id: "w", label: "Extra for cuts and waste", u: "pct", def: { m: 10, i: 10 } }
      ],
      len(v) { return Math.max(0, 2 * (v.L + v.W) - v.d * v.dw) * (1 + v.w / 100); },
      qty(v) { return up(this.len(v) / +v.pl); },
      calc(v, s) {
        const lu = units.len[s], net = Math.max(0, 2 * (v.L + v.W) - v.d * v.dw);
        return [
          ["Pieces to buy", f(this.qty(v), 0), 1],
          ["Length with waste", f(this.len(v), 1) + " " + lu],
          ["Net length", f(net, 1) + " " + lu],
          ["Room perimeter", f(2 * (v.L + v.W), 1) + " " + lu]
        ];
      },
      unit: s => units.len[s], tl: "Total, with waste",
      item(v, s) { return [`Room ${v.L} × ${v.W} ${units.len[s]}`, this.len(v)]; },
      pr: { m: "per piece", i: "$ per piece" }
    }
  });

  // Asphalt, sheathing
  Object.assign(C, {
    asphalt: {
      fields: [
        { id: "L", label: "Length", u: "len", def: { m: 15, i: 50 } },
        { id: "W", label: "Width", u: "len", def: { m: 3.6, i: 12 } },
        { id: "T", label: "Compacted thickness", u: "small", def: { m: 5, i: 2 } },
        { id: "dn", label: "Weight of compacted asphalt", ul: { m: "t/m³", i: "lb/ft³" }, def: { m: 2.34, i: 146 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 5, i: 5 } }
      ],
      vol(v, s) { return v.L * v.W * v.T / (s === "m" ? 100 : 12) * (1 + v.w / 100); }, // m³ or ft³
      qty(v, s) { const x = this.vol(v, s); return s === "m" ? x * v.dn : x * v.dn / 2000; },
      calc(v, s) {
        const x = this.vol(v, s), wt = this.qty(v, s);
        return s === "m" ? [
          ["Asphalt to order", f(wt, 2) + " t", 1],
          ["Volume", f(x, 2) + " m³"],
          ["Area paved", f(v.L * v.W, 1) + " m²"]
        ] : [
          ["Asphalt to order", f(wt, 2) + " tons", 1],
          ["Volume", f(x / 27, 2) + " yd³"],
          ["Area paved", f(v.L * v.W / 9, 1) + " yd² (" + f(v.L * v.W, 0) + " ft²)"],
          ["Pounds per square yard", f(v.dn * v.T * 0.75, 0) + " lb"]
        ];
      },
      pr: { m: "per tonne", i: "$ per ton" }
    },

    sheathing: {
      fields: [
        { id: "L", label: "Length of the surface", u: "len", def: { m: 12, i: 40 } },
        { id: "W", label: "Width or height of the surface", u: "len", def: { m: 9, i: 30 } },
        { id: "p", label: "Roof pitch (0 for walls and floors)", ul: { m: "degrees", i: "rise in 12" }, def: { m: 26.57, i: 6 } },
        { id: "op", label: "Large openings to deduct", u: "area", def: { m: 0, i: 0 } },
        { id: "sh", label: "Sheet size", opts: s => s === "m" ? [["2.88", "1.2 × 2.4 m"], ["2.97", "1.22 × 2.44 m"]] : [["32", "4 × 8 ft"], ["36", "4 × 9 ft"], ["40", "4 × 10 ft"]], def: { m: "2.88", i: "32" } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 10, i: 10 } }
      ],
      fac(v, s) { return s === "m" ? 1 / Math.cos(v.p * Math.PI / 180) : Math.sqrt(1 + (v.p / 12) ** 2); },
      area(v, s) { return Math.max(0, v.L * v.W * this.fac(v, s) - v.op); },
      qty(v, s) { return up(this.area(v, s) * (1 + v.w / 100) / +v.sh); },
      calc(v, s) {
        const a = units.area[s], ar = this.area(v, s);
        return [
          ["Sheets to buy", f(this.qty(v, s), 0), 1],
          ["Area to cover", f(ar, s === "m" ? 2 : 0) + " " + a],
          ["Area with waste", f(ar * (1 + v.w / 100), s === "m" ? 2 : 0) + " " + a],
          ["Slope factor used", f(this.fac(v, s), 3)]
        ];
      },
      unit: () => "sheets", tl: "Total sheets",
      item(v, s) { return [`${v.L} × ${v.W} ${units.len[s]}${v.p > 0 ? ", pitch " + v.p : ""}`, this.qty(v, s)]; },
      pr: { m: "per sheet", i: "$ per sheet" }
    }
  });

  // Ready-mix truck order planner
  Object.assign(C, {
    truck: {
      fields: [
        { id: "V", label: "Concrete needed, from your takeoff", ul: { m: "m³", i: "yd³" }, def: { m: 18, i: 23.5 } },
        { id: "w", label: "Extra for waste and overrun", u: "pct", def: { m: 5, i: 5 } },
        { id: "cap", label: "Truck capacity", ul: { m: "m³", i: "yd³" }, def: { m: 7, i: 10 } },
        { id: "mn", label: "Smallest load without a short-load fee", ul: { m: "m³", i: "yd³" }, def: { m: 2.5, i: 4 } },
        { id: "rate", label: "Placement rate of your pump or crew (0 to skip)", ul: { m: "m³/h", i: "yd³/h" }, def: { m: 20, i: 30 } },
        { id: "rt", label: "Truck round trip: plant to site and back", ul: { m: "min", i: "min" }, def: { m: 60, i: 60 } },
        { id: "pv", label: "Past pour: volume on the drawings, optional", ul: { m: "m³", i: "yd³" }, def: { m: 0, i: 0 } },
        { id: "pu", label: "Past pour: concrete actually placed, optional", ul: { m: "m³", i: "yd³" }, def: { m: 0, i: 0 } }
      ],
      qty(v) { return v.V * (1 + v.w / 100); },
      calc(v, s) {
        const u = s === "m" ? " m³" : " yd³", order = this.qty(v);
        const n = up(order / v.cap), full = Math.floor(Math.round(order / v.cap * 1e6) / 1e6);
        let last = order - full * v.cap; if (last < 1e-6) last = 0;
        const rows = [
          ["Concrete to order", f(order, 2) + u, 1],
          ["Trucks", f(n, 0)],
          ["Full loads", full + " × " + f(v.cap, 2) + u + (last ? " + last load of " + f(last, 2) + u : "")],
          ["Same-size loads instead", n + " × " + f(order / n, 2) + u],
          ["Last load", !last ? "None, all loads full" : last < v.mn ? "Short load: expect a fee, or use same-size loads" : "OK, above the short-load size"]
        ];
        if (v.rate > 0 && v.rt > 0 && n > 0) {
          const gap = v.cap / v.rate * 60, rot = up(v.rt / gap), tm = Math.round(order / v.rate * 60);
          rows.push(["Truck spacing", f(gap, 0) + " min apart"],
            ["Trucks in rotation", rot >= n ? f(n, 0) + ", every load at once" : rot + ", or " + (rot + 1) + " with a spare"],
            ["Pour time at this rate", tm < 60 ? tm + " min" : Math.floor(tm / 60) + " h" + (tm % 60 ? " " + tm % 60 + " min" : "")]);
        }
        if (v.pv > 0 && v.pu > 0) {
          const r = v.pu / v.pv;
          rows.push(["Your measured overrun", f((r - 1) * 100, 1) + "%"], ["Order with your own overrun", f(v.V * r, 2) + u]);
        }
        return rows;
      },
      pr: { m: "per m³", i: "$ per yd³" }
    }
  });

  // Rebar grid for a slab or mat: bars each way, laps, stock bars, weight and ties
  const USD = { "#3": 0.375, "#4": 0.5, "#5": 0.625, "#6": 0.75, "#7": 0.875, "#8": 1, "#9": 1.128, "#10": 1.27, "#11": 1.41 };
  Object.assign(C, {
    grid: {
      fields: [
        { id: "L", label: "Slab length", u: "len", def: { m: 10, i: 30 } },
        { id: "W", label: "Slab width", u: "len", def: { m: 6, i: 20 } },
        { id: "sp", label: "Bar spacing, center to center", u: "fine", def: { m: 300, i: 12 } },
        { id: "c", label: "Edge cover, concrete outside the grid", u: "fine", def: { m: 75, i: 3 } },
        { id: "bar", label: "Bar size", opts: s => s === "m" ? MM_BARS.map(d => [d, d + " mm"]) : US_BARS.map(b => [b[0], b[0]]), def: { m: "12", i: "#4" } },
        { id: "st", label: "Stock bar length", u: "len", def: { m: 11.7, i: 20 } },
        { id: "lap", label: "Lap splice length (from your drawings)", ul: { m: "bar diameters", i: "bar diameters" }, def: { m: 40, i: 40 } },
        { id: "ly", label: "Layers", opts: [["1", "One layer"], ["2", "Two layers, top and bottom"]], def: { m: "1", i: "1" } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 5, i: 5 } }
      ],
      g(v, s) {
        const k = s === "m" ? 1000 : 12, c = v.c / k, sp = v.sp / k, Lc = v.L - 2 * c, Wc = v.W - 2 * c;
        const db = s === "m" ? +v.bar / 1000 : (USD[v.bar] || 0.5) / 12, lap = v.lap * db, ly = +v.ly;
        const ok = Lc > 0 && Wc > 0 && sp > 0 && v.st > lap;
        const run = x => x <= v.st ? 0 : up((x - v.st) / (v.st - lap));
        const nA = ok ? up(Wc / sp) + 1 : 0, nB = ok ? up(Lc / sp) + 1 : 0, sA = ok ? run(Lc) : 0, sB = ok ? run(Wc) : 0;
        const tot = ly * (nA * (Lc + sA * lap) + nB * (Wc + sB * lap));
        const wpl = s === "m" ? (+v.bar) ** 2 / 162 : (US_BARS.find(b => b[0] === v.bar) || US_BARS[1])[1];
        return { ok, Lc, Wc, nA, nB, sA, sB, lap, ly, tot, wpl, ww: tot * (1 + v.w / 100) };
      },
      qty(v, s) { const g = this.g(v, s); return g.ok ? up(g.ww / v.st) : 0; },
      calc(v, s) {
        const g = this.g(v, s), lu = units.len[s], m = s === "m";
        if (!g.ok) return [["Check the inputs", "The slab must be larger than twice the cover, and a stock bar longer than one lap", 1]];
        const wt = g.ww * g.wpl;
        return [
          ["Stock bars to order", f(this.qty(v, s), 0) + " × " + f(v.st, 2) + " " + lu + (m ? " bars, " + v.bar + " mm" : " bars, " + v.bar), 1],
          ["Bars running along the length", f(g.ly * g.nA, 0) + " × " + f(g.Lc, 2) + " " + lu],
          ["Bars running along the width", f(g.ly * g.nB, 0) + " × " + f(g.Wc, 2) + " " + lu],
          ["Lap splices", f(g.ly * (g.nA * g.sA + g.nB * g.sB), 0) + ", each " + f(m ? g.lap * 1000 : g.lap * 12, 0) + (m ? " mm" : " in")],
          ["Total bar length with laps", f(g.tot, 1) + " " + lu],
          ["Length with waste", f(g.ww, 1) + " " + lu],
          ["Weight with waste", m ? f(wt, 0) + " kg" : f(wt, 0) + " lb"],
          m ? ["In tonnes", f(wt / 1000, 3) + " t"] : ["In short tons", f(wt / 2000, 2) + " tons"],
          ["Crossings to tie", f(g.ly * g.nA * g.nB, 0)]
        ];
      },
      unit: () => "bars", tl: "Total stock bars",
      item(v, s) { return [`${v.L} × ${v.W} ${units.len[s]} at ${v.sp} ${units.fine[s]}${v.ly === "2" ? ", 2 layers" : ""}`, this.qty(v, s)]; },
      pr: { m: "per bar", i: "$ per bar" }
    }
  });

  // Wall framing: studs on layout plus corners, T-walls and openings; bottom and top plates
  Object.assign(C, {
    wall: {
      fields: [
        { id: "L", label: "Wall length", u: "len", def: { m: 12, i: 40 } },
        { id: "sp", label: "Stud spacing, on center", opts: s => s === "m" ? [["300", "300 mm"], ["400", "400 mm"], ["600", "600 mm"]] : [["12", "12 in"], ["16", "16 in"], ["19.2", "19.2 in"], ["24", "24 in"]], def: { m: "400", i: "16" } },
        { id: "co", label: "Corners", def: { m: 2, i: 2 } },
        { id: "tee", label: "Wall intersections (T)", def: { m: 0, i: 0 } },
        { id: "op", label: "Door and window openings", def: { m: 2, i: 2 } },
        { id: "xs", label: "Extra studs at each corner, T and opening", def: { m: 2, i: 2 } },
        { id: "tp", label: "Top plate", opts: [["2", "Double top plate"], ["1", "Single top plate"]], def: { m: "2", i: "2" } },
        { id: "st", label: "Plate stock length", u: "len", def: { m: 4.8, i: 16 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 10, i: 10 } }
      ],
      g(v, s) {
        const sp = s === "m" ? +v.sp / 1000 : +v.sp / 12, ok = v.L > 0 && v.st > 0;
        const lay = ok ? up(v.L / sp) + 1 : 0, extra = Math.max(0, v.xs) * (Math.max(0, v.co) + Math.max(0, v.tee) + Math.max(0, v.op));
        const studs = lay + extra, pl = ok ? v.L * (1 + +v.tp) : 0;
        return { ok, lay, extra, studs, order: ok ? up(studs * (1 + v.w / 100)) : 0, pl, plo: ok ? up(pl * (1 + v.w / 100) / v.st) : 0 };
      },
      qty(v, s) { return this.g(v, s).order; },
      calc(v, s) {
        const g = this.g(v, s), lu = units.len[s];
        if (!g.ok) return [["Check the inputs", "Enter a wall length and a plate stock length above zero", 1]];
        return [
          ["Studs to order", f(g.order, 0) + " studs", 1],
          ["Studs on the layout", f(g.lay, 0)],
          ["Extra at corners, T's and openings", f(g.extra, 0)],
          ["Studs before waste", f(g.studs, 0)],
          ["Plate length, bottom and top", f(g.pl, 1) + " " + lu],
          ["Plates to order", f(g.plo, 0) + " × " + f(v.st, 2) + " " + lu + " boards"]
        ];
      },
      unit: () => "studs", tl: "Total studs",
      item(v, s) { return [`${v.L} ${units.len[s]} wall at ${v.sp} ${s === "m" ? "mm" : "in"}`, this.g(v, s).order]; },
      pr: { m: "per stud", i: "$ per stud" }    },
    mix: {
      fields: [
        { id: "V", label: "Concrete needed", ul: { m: "m³", i: "yd³" }, def: { m: 1, i: 1 } },
        { id: "bag", label: "Portland cement bag", opts: s => s === "m" ? [["50", "50 kg"], ["42.5", "42.5 kg"], ["25", "25 kg"]] : [["94", "94 lb"], ["47", "47 lb"]], def: { m: "50", i: "94" } },
        { id: "y", label: "Your yield per bag (0 = use the 1:2:3 figure)", ul: { m: "m³", i: "ft³" }, def: { m: 0, i: 0 } },
        { id: "w", label: "Extra for waste", u: "pct", def: { m: 5, i: 5 } }
      ],
      // 1 : 2 : 3 by volume. A 94 lb bag of Portland cement is 1 ft³ loose and makes about 4.5 ft³ of concrete
      // with 2 ft³ of sand, 3 ft³ of gravel and about 6 gal of water (Sakrete Portland Cement Type I-II data sheet).
      g(v, s) {
        const m = s === "m", bag = +v.bag, K = 0.45359237 / 0.028316846592, loose = m ? bag / (94 * K) : bag / 94; // K: kg/m³ per lb/ft³
        const y = v.y > 0 ? v.y : 4.5 * loose, need = (m ? v.V : v.V * 27) * (1 + v.w / 100);
        const ok = v.V > 0 && y > 0, bags = ok ? up(need / y) : 0;
        const sand = bags * 2 * loose, grav = bags * 3 * loose;
        const water = bags * (m ? 6 * 3.785411784 * bag / (94 * 0.45359237) : 6 * bag / 94);
        return { ok, m, bag, loose, y, need, bags, sand, grav, water, sw: m ? sand * 85 * K / 1000 : sand * 85 / 2000, gw: m ? grav * 90 * K / 1000 : grav * 90 / 2000 };
      },
      qty(v, s) { return this.g(v, s).bags; },
      calc(v, s) {
        const g = this.g(v, s), vu = g.m ? "m³" : "ft³", wu = g.m ? " t" : " tons";
        if (!g.ok) return [["Check the inputs", "Enter the concrete needed above zero", 1]];
        const vol = x => g.m ? f(x, 2) + " m³" : f(x, 1) + " ft³ (" + f(x / 27, 2) + " yd³)";
        return [
          ["Bags of Portland cement", f(g.bags, 0) + " × " + v.bag + (g.m ? " kg" : " lb") + " bags", 1],
          ["Sand", vol(g.sand)],
          ["Gravel or crushed stone", vol(g.grav)],
          ["Water, about", f(g.water, 0) + (g.m ? " L" : " gal")],
          ["Sand weight, about", f(g.sw, 2) + wu],
          ["Gravel weight, about", f(g.gw, 2) + wu],
          ["Sand per bag", f(2 * g.loose, g.m ? 3 : 1) + " " + vu],
          ["Gravel per bag", f(3 * g.loose, g.m ? 3 : 1) + " " + vu],
          ["Concrete per bag", f(g.y, g.m ? 3 : 2) + " " + vu]
        ];
      },
      unit: () => "bags", tl: "Total bags of cement",
      item(v, s) { return [`${v.V} ${s === "m" ? "m³" : "yd³"} of 1:2:3 concrete`, this.g(v, s).bags]; },
      pr: { m: "per bag", i: "$ per bag" }
    }
  });

  // Every tool with a price unit gets an optional price box and an estimated cost line
  for (const c of Object.values(C)) {
    if (c.pr && !c.fields.some(fd => fd.id === "pr")) c.fields.push({ id: "pr", label: "Price, optional", ul: c.pr, def: { m: 0, i: 0 } });
  }
  const money = (x, s) => (s === "i" ? "$" : "") + x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const root = document.getElementById("calc");
  if (root && C[root.dataset.calc]) {
    const id = root.dataset.calc, cal = C[id], key = "hardhatcalcs:" + id;
    let st = { s: "i", v: { m: {}, i: {} } };
    try { const saved = JSON.parse(localStorage.getItem(key)); if (saved && saved.v) st = saved; } catch (e) {}
    const fix = () => { if (!st.L) st.L = { m: [], i: [] }; if (cal.one) st.s = "i"; };
    fix();
    // A shared link (#u=i&L=12&W=10) sets the inputs, over anything saved in this browser
    try {
      const h = new URLSearchParams(location.hash.slice(1));
      if (h.has("u")) {
        const s = cal.one ? "i" : h.get("u") === "m" ? "m" : "i";
        st.s = s; st.v[s] = {};
        for (const fd of cal.fields) if (h.has(fd.id)) st.v[s][fd.id] = h.get(fd.id);
      }
    } catch (e) {}

    const opts = fd => typeof fd.opts === "function" ? fd.opts(st.s) : fd.opts;
    const raw = fd => st.v[st.s][fd.id] ?? fd.def[st.s];
    const vals = () => {
      const o = {};
      for (const fd of cal.fields) o[fd.id] = fd.opts ? String(raw(fd)) : parseFloat(raw(fd));
      return o;
    };
    const shown = v => cal.fields.filter(fd => !fd.when || fd.when(v));
    const save = () => { try { localStorage.setItem(key, JSON.stringify(st)); } catch (e) {} };

    const out = () => {
      const dm = root.querySelector("details.math");
      if (dm) mathOpen = dm.open;
      const v = vals();
      const bad = shown(v).some(fd => !fd.opts && fd.id !== "pr" && !Number.isFinite(v[fd.id]));
      const rows = bad ? [["Enter a number in every box", "–", 1]] : cal.calc(v, st.s);
      if (!bad && cal.qty && v.pr > 0) {
        const c = cal.qty(v, st.s) * v.pr;
        if (Number.isFinite(c)) rows.push(["Estimated cost", money(c, st.s)]);
      }
      last = bad ? null : rows;
      root.querySelector(".out").innerHTML = rows.map(([t, n, big]) =>
        `<div${big ? ' class="big"' : ""}><span>${t}</span><b>${n}</b></div>`).join("") +
        (cal.math && !bad ? `<details class="math"${mathOpen ? " open" : ""}><summary>Show the math for your numbers</summary><ol>${cal.math(v, st.s).map(x => `<li>${x}</li>`).join("")}</ol></details>` : "") +
        `<p class="acts"><button type="button" data-act="copy">Copy result</button><button type="button" data-act="link">Copy link</button>${cal.item && !bad ? '<button type="button" data-act="add">Add to list</button>' : ""}<button type="button" data-act="print">Print</button><button type="button" data-act="reset">Reset</button></p>`;
      list();
    };
    const list = () => {
      const box = root.querySelector(".list");
      if (!box) return;
      const items = st.L[st.s];
      box.hidden = !items.length;
      if (!items.length) { box.innerHTML = ""; return; }
      const u = cal.unit(st.s), sum = items.reduce((a, it) => a + it[1], 0);
      box.innerHTML = `<h3>Your list</h3><ol>${items.map((it, i) =>
        `<li><span>${it[0]}</span><b>${f(it[1], 2)} ${u}</b><button type="button" data-rm="${i}" aria-label="Remove item ${i + 1}">Remove</button></li>`).join("")}</ol>` +
        `<div class="ltot"><span>${cal.tl || "Total, with waste"}</span><b>${f(sum, 2)} ${u}</b></div>` +
        `<p class="acts"><button type="button" data-act="clear">Clear list</button></p>`;
    };
    let last = null, mathOpen = false;
    root.addEventListener("toggle", e => { if (e.target.matches("details.math")) mathOpen = e.target.open; }, true);
    const copyText = () => {
      const v = vals(), lines = [document.querySelector("h1").textContent];
      for (const fd of shown(v)) {
        const u = fd.u ? " " + units[fd.u][st.s] : fd.ul ? " " + fd.ul[st.s] : "";
        const shownVal = fd.opts ? (opts(fd).find(o => String(o[0]) === v[fd.id]) || [, v[fd.id]])[1] : v[fd.id];
        lines.push(`${fd.label}: ${shownVal}${u}`);
      }
      lines.push("—", ...last.map(([t, n]) => `${t}: ${n}`));
      if (cal.item && st.L[st.s].length) {
        const u = cal.unit(st.s), items = st.L[st.s];
        lines.push("—", "List:", ...items.map((it, i) => `${i + 1}. ${it[0]}: ${f(it[1], 2)} ${u}`),
          `Total: ${f(items.reduce((a, it) => a + it[1], 0), 2)} ${u}`);
      }
      lines.push(location.href.split("#")[0]);
      return lines.join("\n");
    };

    const draw = () => {
      const v = vals();
      root.innerHTML =
        (cal.one ? "" : `<div class="sys" role="group" aria-label="Units">${[["i", "US units"], ["m", "Metric"]].map(([k, t]) =>
          `<button type="button" data-s="${k}" aria-pressed="${st.s === k}">${t}</button>`).join("")}</div>`) +
        `<form class="fields" novalidate>${shown(v).map(fd => {
          const fid = id + "-" + fd.id, u = fd.u ? units[fd.u][st.s] : fd.ul ? fd.ul[st.s] : "", cur = raw(fd);
          const ctl = fd.opts
            ? `<select id="${fid}" data-f="${fd.id}">${opts(fd).map(([k, t]) => `<option value="${k}"${String(k) === String(cur) ? " selected" : ""}>${t}</option>`).join("")}</select>`
            : `<input id="${fid}" data-f="${fd.id}" type="number" inputmode="decimal" min="0" step="any" value="${cur}">`;
          return `<label for="${fid}"><span>${fd.label}${u ? ` <em>(${u})</em>` : ""}</span>${ctl}</label>`;
        }).join("")}</form>` +
        `<div class="out" aria-live="polite"></div>` + (cal.item ? `<div class="list" hidden></div>` : "");
      out();
    };

    root.addEventListener("click", e => {
      const b = e.target.closest("[data-s]");
      if (b && b.dataset.s !== st.s) { st.s = b.dataset.s; save(); draw(); return; }
      const rm = e.target.closest("[data-rm]");
      if (rm) { st.L[st.s].splice(+rm.dataset.rm, 1); save(); list(); return; }
      const a = e.target.closest("[data-act]");
      if (!a) return;
      if (a.dataset.act === "reset") { st.v[st.s] = {}; save(); draw(); return; }
      if (a.dataset.act === "clear") { st.L[st.s] = []; save(); list(); return; }
      if (a.dataset.act === "add") {
        const it = cal.item(vals(), st.s);
        if (Number.isFinite(it[1])) { st.L[st.s].push(it); save(); list(); a.textContent = "Added"; setTimeout(() => { a.textContent = "Add to list"; }, 1500); }
        return;
      }
      if (a.dataset.act === "print") { window.print(); return; }
      if (a.dataset.act === "link") {
        const p = new URLSearchParams({ u: st.s });
        for (const fd of shown(vals())) p.set(fd.id, String(raw(fd)));
        const url = location.href.split("#")[0] + "#" + p;
        try { history.replaceState(null, "", url); } catch (err) {}
        const ok = t => { a.textContent = t; setTimeout(() => { a.textContent = "Copy link"; }, 1800); };
        try { navigator.clipboard.writeText(url).then(() => ok("Link copied"), () => ok("Link is in the address bar")); }
        catch (err) { ok("Link is in the address bar"); }
        return;
      }
      if (!last) return;
      const done = t => { a.textContent = t; setTimeout(() => { a.textContent = "Copy result"; }, 1800); };
      try { navigator.clipboard.writeText(copyText()).then(() => done("Copied"), () => done("Copy not allowed")); }
      catch (err) { done("Copy not allowed"); }
    });
    root.addEventListener("input", e => {
      const k = e.target.dataset.f;
      if (!k) return;
      st.v[st.s][k] = e.target.value;
      save();
      if (e.target.tagName === "SELECT") { draw(); document.getElementById(e.target.id)?.focus(); } else out();
    });
    root.addEventListener("submit", e => e.preventDefault());

    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => st);
    const start = d => { if (d && d.v) st = d; fix(); draw(); root.classList.add("ready"); };
    if (hot && hot.ready) hot.ready(start); else start(null);
  }

  // Home page: filter calculators as you type
  const q = document.getElementById("q");
  if (q) {
    const filter = () => {
      const words = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      let any = false;
      document.querySelectorAll("#tools .cat").forEach(sec => {
        let n = 0;
        sec.querySelectorAll(".card").forEach(c => {
          const hit = words.every(w => c.dataset.k.includes(w));
          c.hidden = !hit; if (hit) n++;
        });
        sec.hidden = !n; if (n) any = true;
      });
      document.getElementById("none").hidden = any;
    };
    q.addEventListener("input", filter);
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => ({ q: q.value }));
    const start = d => { if (d && typeof d.q === "string") q.value = d.q; filter(); };
    if (hot && hot.ready) hot.ready(start); else start(null);
  }

  // Ads: nothing loads until CFG.adClient is filled in.
  if (CFG.adClient) {
    const sc = document.createElement("script");
    sc.async = true;
    sc.crossOrigin = "anonymous";
    sc.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + CFG.adClient;
    document.head.appendChild(sc);
    document.querySelectorAll(".ad").forEach(el => {
      const slot = CFG.slots[el.dataset.slot];
      if (!slot) return;
      el.hidden = false;
      el.innerHTML = `<ins class="adsbygoogle" style="display:block" data-ad-client="${CFG.adClient}" data-ad-slot="${slot}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    });
  }
}

// "Cite this calculator": copy the citation text
document.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", () => {
  const t = (document.getElementById(b.dataset.copy) || {}).textContent || "", label = b.textContent;
  const done = m => { b.textContent = m; setTimeout(() => { b.textContent = label; }, 1800); };
  try { navigator.clipboard.writeText(t).then(() => done("Copied"), () => done("Select the text to copy")); }
  catch (e) { done("Select the text to copy"); }
}));

// "Recently used": the last calculators this visitor opened, kept only in this browser
(() => {
  const KEY = "hh_recent";
  let list = [];
  try { list = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { list = []; }
  if (!Array.isArray(list)) list = [];
  const ok = x => x && /^[a-z0-9-]+\.html$/.test(x.f) && typeof x.t === "string";
  list = list.filter(ok);
  if (document.getElementById("calc") && !document.documentElement.classList.contains("embed")) {
    const f = location.pathname.split("/").pop() || "", t = ((document.querySelector("h1") || {}).textContent || "").trim();
    if (ok({ f, t }) && t) {
      list = [{ f, t }].concat(list.filter(x => x.f !== f)).slice(0, 6);
      try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* storage blocked: nothing to remember */ }
    }
  }
  const chips = document.getElementById("chips");
  if (chips && list.length) {
    const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    chips.innerHTML = "<span>Recently used:</span>" + list.map(x => `<a href="${x.f}">${esc(x.t.replace(/ calculator\b/i, ""))}</a>`).join("");
  }
})();
