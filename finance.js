"use strict";
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
const today = () => iso(new Date());
const at = (day, time = "00:00") => new Date(day + "T" + time);
function shift(day, days = 0, months = 0) {
  const d = at(day, "12:00"),
    anchor = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  d.setDate(
    Math.min(anchor, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) +
      days,
  );
  return iso(d);
}
const dayCount = (a, b) => 1 + Math.round((at(b) - at(a)) / 86400000);
const money = (n) =>
  (n < 0 ? "−" : "") +
  "₺" +
  (Math.abs(n) / 100).toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
function cents(input) {
  let s = input.trim();
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replaceAll(".", "");
  if (!/^\d{1,10}([.,]\d{1,2})?$/.test(s))
    throw Error("Geçerli bir tutar girin. Örneğin 1.250,50");
  const [a, b = ""] = s.split(/[.,]/),
    n = Number(a) * 100 + Number(b.padEnd(2, "0"));
  if (!n) throw Error("Tutar sıfırdan büyük olmalı.");
  return n;
}
const uid = () => crypto.randomUUID();
const defaults = [
  ["Maaş", "Ek gelir", "Yatırım", "Freelance", "Diğer"],
  [
    "Yemek",
    "Giyim",
    "Ulaşım",
    "Market",
    "Eğlence",
    "Sağlık",
    "Faturalar",
    "Abonelikler",
    "Kira",
    "Diğer",
  ],
];
const fresh = () => ({ version: 1, custom: [[], []], rows: [], plans: [] });
const cats = (s, t) => defaults[t].concat(s.custom[t]);
const sum = (rows, t) => rows.reduce((a, r) => a + (r.t === t ? r.n : 0), 0);
function demo() {
  let s = fresh(),
    now = today(),
    first = now.slice(0, 8) + "01";
  [
    [1, "Market", "Market alışverişi", 125050, 0],
    [0, "Maaş", "Maaş", 4500000, 0],
    [1, "Yemek", "Öğle yemeği", 32000, 1],
    [1, "Ulaşım", "Akaryakıt", 150000, 2],
    [1, "Abonelikler", "Netflix", 22999, 3],
    [0, "Freelance", "Tasarım projesi", 750000, 4],
    [1, "Market", "Haftalık alışveriş", 450000, 5],
    [1, "Yemek", "Akşam yemeği", 350000, 6],
    [1, "Faturalar", "Elektrik faturası", 258000, 7],
    [1, "Ulaşım", "Ulaşım kartı", 150000, 8],
    [1, "Giyim", "Ayakkabı", 190000, 9],
  ].forEach(([t, c, name, n, k], i) => {
    let d = shift(now, -k);
    s.rows.push({
      id: uid(),
      t,
      c,
      name,
      n,
      d: d < first ? first : d,
      time: "00:" + pad(11 - i),
    });
  });
  return s;
}
// Keep the anchor day across shorter months. The cursor survives edits and deletions of posted entries.
function advance(p) {
  const d = p.next;
  if (p.freq === "w") return shift(d, 7);
  const m = shift(d.slice(0, 8) + "01", 0, p.freq === "y" ? 12 : 1);
  return (
    m.slice(0, 8) + pad(Math.min(p.anchor, Number(shift(m, -1, 1).slice(-2))))
  );
}
function post(s, until = today()) {
  let changed = false;
  const seen = new Set(s.rows.filter((r) => r.key).map((r) => r.key));
  for (const p of s.plans) {
    while (p.active && p.next <= until) {
      const { name, c, n, t, next: d } = p,
        key = p.id + "_" + d;
      if (!seen.has(key))
        s.rows.unshift({ id: uid(), name, c, n, t, d, time: "00:00", key });
      p.last = d;
      p.next = advance(p);
      changed = true;
    }
  }
  return changed;
}
const validDate = (d) =>
  typeof d === "string" &&
  /^(19|20|21)\d\d-\d\d-\d\d$/.test(d) &&
  iso(at(d)) === d;
function verify(s) {
  function check(ok) {
    if (!ok) throw Error("Geçersiz veya desteklenmeyen yedek.");
  }
  const label = (v, min = 1, max = 80) =>
    typeof v === "string" && v.trim().length >= min && v.length <= max;
  check(
    s?.version === 1 &&
      Array.isArray(s.custom) &&
      s.custom.length === 2 &&
      Array.isArray(s.rows) &&
      Array.isArray(s.plans),
  );
  s.custom.forEach((a, t) => {
    check(Array.isArray(a) && a.every((v) => label(v, 1, 32)));
    const list = cats(s, t).map((v) => v.trim().toLocaleLowerCase("tr"));
    check(new Set(list).size === list.length);
  });
  const ids = new Set(),
    keys = new Set();
  function common(r) {
    check(
      typeof r.id === "string" &&
        /^[a-f0-9-]{36}$/.test(r.id) &&
        !ids.has(r.id),
    );
    ids.add(r.id);
    check(
      [0, 1].includes(r.t) &&
        cats(s, r.t).includes(r.c) &&
        Number.isSafeInteger(r.n) &&
        r.n > 0 &&
        r.n < 1e12,
    );
  }
  for (const r of s.rows) {
    common(r);
    check(
      label(r.name, 0) &&
        validDate(r.d) &&
        typeof r.time === "string" &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time),
    );
    if (r.key !== undefined) {
      check(
        typeof r.key === "string" &&
          /^[a-f0-9-]{36}_/.test(r.key) &&
          validDate(r.key.slice(37)) &&
          !keys.has(r.key),
      );
      keys.add(r.key);
    }
  }
  for (const p of s.plans) {
    common(p);
    check(
      label(p.name) &&
        validDate(p.first) &&
        validDate(p.next) &&
        p.next >= p.first &&
        (!p.last || (validDate(p.last) && p.last < p.next)) &&
        ["w", "m", "y"].includes(p.freq) &&
        typeof p.active === "boolean" &&
        Number.isInteger(p.anchor) &&
        p.anchor >= 1 &&
        p.anchor <= 31,
    );
  }
  check(Number.isSafeInteger(sum(s.rows, 0) + sum(s.rows, 1)));
  return s;
}
const filters = [
  "Bu ay",
  "Bugün",
  "Son 24 saat",
  "Son 7 gün",
  "Son 30 gün",
  "Son 3 ay",
  "Son 6 ay",
  "Son 1 yıl",
  "Bu yıl",
  "Tüm zamanlar",
  "Özel tarih aralığı",
];
function range(i, custom, rows) {
  let b = today(),
    a = [
      b.slice(0, 8) + "01",
      b,
      shift(b, -1),
      shift(b, -6),
      shift(b, -29),
      shift(b, 1, -3),
      shift(b, 1, -6),
      shift(b, 1, -12),
      b.slice(0, 4) + "-01",
      rows.reduce((m, r) => (r.d < m ? r.d : m), b),
    ][i];
  if (i === 10) [a, b] = custom;
  const end = i === 2 ? Date.now() : +at(shift(b, 1)),
    start = i === 2 ? end - 86400000 : +at(a);
  if (i === 2) a = iso(new Date(start));
  const days = i === 2 ? 1 : dayCount(a, b);
  const between = (l, h) =>
    rows.filter((r) => {
      let x = +at(r.d, r.time);
      return x >= l && x < h;
    });
  return {
    a,
    b,
    days,
    start,
    end,
    data: between(start, end),
    prev: between(i === 2 ? start - 86400000 : +at(shift(a, -days)), start),
  };
}
