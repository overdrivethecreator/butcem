"use strict";
const $ = (q) => document.querySelector(q),
  dialog = $("dialog");
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const paths = {
  home: "M3 10 12 3l9 7v10q0 1-1 1h-5v-7H9v7H4q-1 0-1-1Z",
  down: "M19 5 5 19M5 7v12h12",
  up: "M5 19 19 5M7 5h12v12",
  chart: "M3 20V13M10 20V5M17 20V9M3 20h17",
  plus: "M5 12h14M12 5v14",
  x: "M6 6l12 12M6 18 18 6",
  next: "M9 6l6 6-6 6",
  drop: "M6 9l6 6 6-6",
  wallet: "M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12q0 2 2 2h15V8m0 4h-5v4h5",
  date: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18",
  gear: "M10 2h4l.6 2.5 2.6 1.4 2.4-.7 2 3.6-1.8 1.8v2.8l1.8 1.8-2 3.6-2.4-.7-2.6 1.4L14 22h-4l-.6-2.5-2.6-1.4-2.4.7-2-3.6 1.8-1.8v-2.8L2.4 8.8l2-3.6 2.4.7 2.6-1.4ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  Market:
    "M2 4h3l3 12h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0M19 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0",
  Maaş: "M5 7h14q2 0 2 2v10H3V9q0-2 2-2M9 7V4h6v3M3 12q9 4 18 0M12 13v2",
  Yemek: "M4 3v6q3 5 6 0V3M7 3v18M19 21V3q-5 3-4 10h4",
  Ulaşım: "M3 18v-6l3-7h12l3 7v6ZM4 11h16M6 15h2m8 0h2M5 18v2m14-2v2",
  Abonelikler:
    "M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6m-5 4a8 8 0 0 0 14 3l3-3m0 6v-6h-6",
  Faturalar: "M14 2 4 14h7l-1 8 10-12h-7Z",
  Giyim: "M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5Z",
  tag: "M3 3h9l10 10-9 9L3 12ZM8 8h.1",
  eye: "M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  hide: "M3 3l18 18M2 12q4 6 11 7M10 5q7-1 12 7l-2 3",
};
const icon = (k, w = 20) =>
  '<svg width="' +
  w +
  '" height="' +
  w +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  (Object.hasOwn(paths, k) ? paths[k] : paths.tag) +
  '"/></svg>';
const btn = (act, txt, cls = "", label = "") =>
  `<button type="button" data-act="${act}" class="${cls}" ${label ? 'aria-label="' + label + '"' : ""}>${txt}</button>`;
const options = (items, v) =>
  items
    .map(
      (a, i) =>
        `<option value="${i}" ${i === v ? "selected" : ""}>${esc(a)}</option>`,
    )
    .join("");
const date = (d, long = false) =>
  at(d).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: long ? "long" : "short",
    year: "numeric",
  });
const titles = ["Genel Bakış", "Gelirler", "Giderler", "Finansal Analiz"],
  types = ["Gelir", "Gider"],
  plans = ["Düzenli Gelirler", "Abonelikler"],
  freq = { w: "Haftalık", m: "Aylık", y: "Yıllık" };
let db,
  state,
  example = false,
  page = 0,
  period = 0,
  custom = [today(), today()],
  filter = "",
  hide = false,
  rev = 0,
  clockDay = today(),
  toastTimer;
function toast(msg) {
  $("#toast").textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").textContent = ""), 3600);
}
const channel =
  "BroadcastChannel" in window ? new BroadcastChannel("butcem-sync") : null;
// A single atomic snapshot with optimistic concurrency across tabs.
function transact(change) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("data", "readwrite"),
      store = tx.objectStore("data"),
      read = store.get("snapshot");
    let result,
      error,
      wrote = false;
    read.onsuccess = () => {
      try {
        const current = read.result || { rev: 0, data: null };
        if (change && current.rev !== rev)
          throw Error("Kayıtlar başka bir sekmede değişti. Sayfayı yenileyin.");
        let data = current.data;
        if (change) data = change(data || fresh());
        if ((data && post(data)) || change) {
          result = { rev: current.rev + 1, data: verify(data) };
          store.put(result, "snapshot");
          wrote = true;
        } else result = current;
      } catch (e) {
        error = e;
        tx.abort();
      }
    };
    tx.onabort = () =>
      reject(
        error || Error("Cihaza kaydedilemedi. Depolama alanını kontrol edin."),
      );
    tx.oncomplete = () => {
      rev = result.rev;
      example = !result.data;
      state =
        result.data ||
        (!state || clockDay !== today() || !state.isDemo
          ? Object.assign(demo(), { isDemo: true })
          : state);
      if (wrote) channel?.postMessage(rev);
      resolve();
    };
  });
}
async function save(fn, msg = "Kaydedildi") {
  const wasExample = example;
  await transact(fn);
  if (wasExample && period === 0) period = 9;
  dialog.close();
  filter = "";
  render();
  toast(msg);
}
window.addEventListener("unhandledrejection", () =>
  toast("İşlem tamamlanamadı. Verilerinizi kontrol edin."),
);
const openDB = indexedDB.open("butcem-v1", 1);
openDB.onupgradeneeded = () => openDB.result.createObjectStore("data");
openDB.onerror = () => toast("Yerel depolamaya erişilemiyor.");
openDB.onsuccess = async () => {
  db = openDB.result;
  await transact();
  if (!example) period = 9;
  render();
  const refresh = async () => {
    if (dialog.open || document.hidden) return;
    await transact();
    clockDay = today();
    render();
  };
  setInterval(() => {
    if (clockDay !== today() || period === 2) refresh();
  }, 30000);
  document.addEventListener("visibilitychange", refresh);
  if (channel) channel.onmessage = refresh;
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) refresh();
  });
};
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => toast("Çevrimdışı kurulum tamamlanamadı."));
const amount = (n) => (hide ? "••••••" : money(n));
function waves(i) {
  let lines = "";
  for (let j = 0; j < 42; j++) {
    const k = j / 41;
    lines += `<path d="M-5 ${70 + 55 * k} C94 ${-8 + 144 * k} 128 ${178 - 95 * k} 226 ${87 - 17 * k} S320 ${10 + 112 * k} 410 ${30 + 44 * k}"/>`;
  }
  return `<svg class="wave" viewBox="0 0 400 140" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width=".75" aria-hidden="true">${lines}</svg>`;
}
function summary(rows) {
  const a = sum(rows, 0),
    b = sum(rows, 1);
  return (
    '<section class="summary">' +
    [a - b, a, b]
      .map(
        (n, i) =>
          `<article class="metric m${i}">${waves(i)}<div class="line"><i>${icon(["wallet", "down", "up"][i], 21)}</i>${["Net Bakiye", "Toplam Gelir", "Toplam Gider"][i]}${i ? btn("page" + i, icon("next", 17), "plain end", titles[i]) : btn("eye", icon(hide ? "hide" : "eye"), "plain end", "Tutarları göster veya gizle")}</div><strong class="${amount(n).length > 13 ? "long" : ""}">${amount(n)}</strong></article>`,
      )
      .join("") +
    "</section>"
  );
}
const colors = [
  "#147cff",
  "#7759f7",
  "#ff9e32",
  "#16baa9",
  "#fa688b",
  "#8394af",
  "#36b6ee",
  "#cc65ed",
];
function breakdown(data, compact = false) {
  let values = cats(state, 1)
    .map((c) => [
      c,
      sum(
        data.filter((r) => r.c === c),
        1,
      ),
    ])
    .filter((x) => x[1])
    .sort((a, b) => b[1] - a[1]);
  const total = sum(data, 1);
  if (compact && values.length > 5)
    values = values
      .slice(0, 4)
      .concat([
        ["Diğer kategoriler", values.slice(4).reduce((n, x) => n + x[1], 0)],
      ]);
  let start = 0;
  const arcs = values
    .map(([, n], i) => {
      let pct = (n / total) * 100,
        gap = values.length === 1 ? 0 : Math.min(0.62, pct / 4);
      let arc = `<circle cx="100" cy="100" r="86" pathLength="100" stroke="${colors[i % 8]}" stroke-dasharray="${pct - gap} 100" stroke-dashoffset="-${start}" />`;
      start += pct;
      return arc;
    })
    .join("");
  return `<article><div class="line"><h2>Harcama Dağılımı</h2>${compact ? btn("page3", icon("next", 18), "plain end", "Finansal analiz") : ""}</div>
 <div class="donut"><svg viewBox="0 0 200 200" fill="none" stroke-width="23"><circle cx="100" cy="100" r="86" stroke="#eff2f7"/>${arcs}</svg><div><small>Toplam Gider</small><b>${amount(total)}</b></div></div>
 ${values.map(([c, n], i) => `<div class="legend line"><em style="background:${colors[i % 8]}"></em>${esc(c)} <b class="end">${amount(n)}</b><small>${((100 * n) / total).toLocaleString("tr", { maximumFractionDigits: 1 })}%</small></div>`).join("") || empty()}</article>`;
}
const empty = () => '<p class="empty">Bu dönemde kayıt yok.</p>';
function rows(data, limit = false) {
  const all = data
    .slice()
    .sort((a, b) => (b.d + b.time).localeCompare(a.d + a.time));
  return (
    all
      .slice(0, limit ? 6 : undefined)
      .map((r) => {
        const stamp =
          r.d === today()
            ? "Bugün"
            : r.d === shift(today(), -1)
              ? "Dün"
              : date(r.d);
        const k = [
          "Maaş",
          "Market",
          "Yemek",
          "Ulaşım",
          "Abonelikler",
          "Freelance",
          "Faturalar",
          "Giyim",
        ].indexOf(r.c);
        return `<button class="row" data-act="row:${r.id}"><i style="--ink:${["#0bb07d", "#197cff", "#ef891c", "#7959ed", "#e65473", "#009fa9", "#df8a1a", "#da5cbc"][k] || "#62758f"}">${icon(r.c, 21)}</i><span>${esc(r.name || r.c)}<small>${esc(r.c)}<span class="miniDate"> · ${stamp}</span></small></span><small class="when">${stamp}</small><b class="${r.t ? "red" : "green"}">${hide ? "" : r.t ? "−" : "+"}${amount(r.n)}</b>${icon("next", 15)}</button>`;
      })
      .join("") || empty()
  );
}
function history(data, limit) {
  return `<article><div class="line"><h2>${limit ? "Son İşlemler" : "İşlem Geçmişi"}</h2>${limit ? btn("all", "Tümünü Gör " + icon("next", 15), "link end") : ""}</div>${rows(data, limit)}</article>`;
}
function schedule(t) {
  const list = state.plans
    .filter((p) => p.t === t)
    .sort(
      (a, b) =>
        Number(b.active) - Number(a.active) || a.next.localeCompare(b.next),
    );
  let cost = list.reduce(
    (n, p) => n + (p.active ? p.n * { w: 52, m: 12, y: 1 }[p.freq] : 0),
    0,
  );
  return `<article><div class="line"><h2>${plans[t]}</h2>${btn("plan", icon("plus"), "round end", plans[t] + " ekle")}</div>
 ${t ? "<p>Aylık ortalama maliyet</p><h2>" + amount(Math.round(cost / 12)) + "</h2><p>Yaklaşan ödemeler</p>" : ""}
 ${list.map((p) => btn("plan:" + p.id, `<span>${esc(p.name)}<small>${freq[p.freq]} · ${p.active ? date(p.next) : "Pasif"}</small></span><b class="end">${amount(p.n)}</b>${icon("next", 14)}`, "row")).join("") || "<p>Henüz kayıt yok.</p>"}</article>`;
}
function render() {
  $("header").innerHTML =
    `<div class="bar"><div class="brand"><img src="192.png" alt="">Bütçem</div><nav>${titles.map((x, i) => btn("page" + i, icon(["home", "down", "up", "chart"][i], 18) + x, page === i ? "active" : "")).join("")}</nav>${btn("settings", icon("gear", 23), "round", "Ayarlar")}</div>`;
  const r = range(period, custom, state.rows),
    t = page - 1;
  let body =
    summary(r.data) +
    (page === 3
      ? analysisView(r)
      : '<section class="split">' +
        history(r.data, true) +
        breakdown(r.data, true) +
        "</section>");
  if (page === 1 || page === 2) {
    const list = r.data.filter((x) => x.t === t);
    body = `<section class="split"><div class="stack"><article class="line wrap"><div>Toplam ${types[t]}<h1>${amount(sum(list, t))}</h1></div><select id="filter" aria-label="Kategori filtresi" class="end">${options(["Tüm kategoriler", ...cats(state, t)], cats(state, t).indexOf(filter) + 1)}</select></article>${history(list.filter((x) => !filter || x.c === filter))}</div>
 <div class="stack">${schedule(t)}<article><div class="line"><h2>Kategoriler</h2>${btn("cats", "Düzenle", "link end")}</div>${cats(
   state,
   t,
 )
   .map(
     (c) =>
       `<div class="legend line">${esc(c)}<b class="end">${amount(
         sum(
           list.filter((x) => x.c === c),
           t,
         ),
       )}</b></div>`,
   )
   .join("")}</article></div></section>`;
  }
  $("main").innerHTML =
    `<div class="heading line wrap"><h1>${titles[page]}</h1>${example ? btn("clearDemo", "Örnek veriler " + icon("x", 14), "demo") : ""}<div class="line actions end"><div class="picker">${icon("date", 18)}${period === 10 ? custom.map(dateShort).join(" – ") : filters[period]}${icon("drop", 15)}<select id="period" aria-label="Dönem">${options(filters, period === 10 ? -1 : period)}</select></div>${btn("add", icon("plus") + (types[t] || "İşlem") + " Ekle", "primary")}</div></div>${body}`;
  if (period === 10) $("#period").selectedIndex = -1;
}
const dateShort = (d) => d.split("-").reverse().join(".");
function analysisView(r) {
  const a = sum(r.data, 0),
    b = sum(r.data, 1);
  const top = cats(state, 1)
    .map((c) => [
      c,
      sum(
        r.data.filter((x) => x.c === c),
        1,
      ),
    ])
    .sort((x, y) => y[1] - x[1])[0];
  const change = (t) => {
    let old = sum(r.prev, t),
      n = sum(r.data, t);
    return (
      amount(n - old) +
      (old
        ? " (" +
          ((n - old) / old).toLocaleString("tr", {
            style: "percent",
            maximumFractionDigits: 1,
          }) +
          ")"
        : "")
    );
  };
  const count = Math.min(7, period === 2 || r.days === 1 ? 6 : r.days);
  const hourly = r.days === 1;
  let bins = Array.from({ length: count }, (_, i) => {
    let time = (j) =>
      hourly
        ? r.start + ((r.end - r.start) * j) / count
        : +at(shift(r.a, Math.floor((j * r.days) / count)));
    const l = time(i),
      h = time(i + 1),
      items = r.data.filter(
        (x) => +at(x.d, x.time) >= l && +at(x.d, x.time) < h,
      );
    const label = hourly
      ? new Date(l).toTimeString().slice(0, 5)
      : new Date(l).toLocaleDateString("tr", {
          day: "numeric",
          month: "short",
        });
    return [
      label,
      sum(items, 0),
      sum(items, 1),
      hourly
        ? label + " – " + new Date(h).toTimeString().slice(0, 5)
        : dateShort(iso(new Date(l))) +
          (h - l > 90000000 ? " – " + dateShort(iso(new Date(h - 1))) : ""),
    ];
  });
  const max = Math.max(1, ...bins.flatMap((x) => x.slice(1)));
  const chart = (
    line,
  ) => `<article><h2>${line ? "Gelir ve Gider Eğilimi" : "Gelir ve Gider Karşılaştırması"}</h2>
 <p class="line"><em style="background:#08b58c"></em>Gelir <em style="background:#ff5665"></em>Gider</p>
 <svg viewBox="0 0 560 205" class="plot">
 ${[0, 1, 2, 3].map((i) => `<path stroke="#e1e6ee" d="M0 ${170 - i * 50}h560"/>`).join("")}
 ${[1, 2]
   .map((j) => {
     const x = (i) => ((i + 0.5) * 560) / count,
       y = (v) => 170 - (v / max) * 150,
       color = j === 1 ? "#08b58c" : "#ff5665";
     return (
       (line
         ? `<polyline points="${bins.map((v, i) => x(i) + "," + y(v[j])).join(" ")}" stroke="${color}" stroke-width="3" fill="none"/>`
         : "") +
       bins
         .map(
           (v, i) =>
             `<g fill="${color}"><title>${v[0]} · ${types[j - 1]} ${amount(v[j])}</title>${line ? `<circle cx="${x(i)}" cy="${y(v[j])}" r="5"/>` : `<rect x="${x(i) + (j - 2) * 20 + 2}" y="${y(v[j])}" width="16" rx="4" height="${170 - y(v[j])}"/>`}</g>${j === 1 ? `<text text-anchor="middle" x="${x(i)}" y="197" font-size="14" fill="#65748b">${v[0]}</text>` : ""}`,
         )
         .join("")
     );
   })
   .join(
     "",
   )}</svg><details><summary>Dönem tutarları</summary>${bins.map((v) => `<div class="line legend">${v[3]}<span class="green end">${amount(v[1])}</span><span class="red">${amount(v[2])}</span></div>`).join("")}</details></article>`;
  return `<section class="split"><div class="stack">${chart(false)}${chart(true)}</div><div class="stack"><article><h2>Dönem Özeti</h2>
 ${[
   ["En yüksek gider", b ? esc(top[0]) : "—"],
   ["Günlük ortalama", amount(Math.round(b / r.days))],
   [
     "Tasarruf oranı",
     a && !hide
       ? ((a - b) / a).toLocaleString("tr", {
           style: "percent",
           maximumFractionDigits: 1,
         })
       : "—",
   ],
   ["Gelir değişimi", change(0)],
   ["Gider değişimi", change(1)],
 ]
   .map(
     ([k, v]) => `<div class="legend line">${k}<b class="end">${v}</b></div>`,
   )
   .join("")}
 <small>Değişimler önceki eşit süreye göredir.</small></article>${breakdown(r.data)}</div></section>`;
}
let commit;
function modal(title, html, fn, submit = "Kaydet") {
  dialog.innerHTML = `<form><div class="line"><h2 id="title">${title}</h2>${btn("close", icon("x", 18), "round end", "Kapat")}</div>${html}<div role="alert"></div>${fn ? '<button class="primary">' + submit + "</button>" : ""}</form>`;
  commit = fn;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function error(e) {
  if (dialog.open) $("[role=alert]").textContent = e.message;
  else toast(e.message);
}
dialog.onsubmit = async (e) => {
  e.preventDefault();
  const button = e.submitter;
  try {
    if (button) button.disabled = true;
    await commit(Object.fromEntries(new FormData(e.target)));
  } catch (err) {
    error(err);
  } finally {
    if (button) button.disabled = false;
  }
};
function field(name, title, value = "", type = "text", attrs = "") {
  return `<label>${title}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs} ${type === "date" ? 'min="1900-01-01"' : ""}></label>`;
}
const note = () =>
  example ? "<small>Kaydettiğinizde örnek veriler kaldırılır.</small>" : "";
function editor(t, plan = false, id = "", draft = {}) {
  let group = plan ? "plans" : "rows",
    old = state[group].find((r) => r.id === id);
  if (old && example)
    return modal(
      "Örnek işlem",
      "<p>Örnek kayıtlar yalnızca görüntülenebilir.</p>" +
        btn("clearDemo", "Örnekleri kaldır", "primary"),
    );
  const item = old || {},
    list = cats(state, t);
  const name = plan ? (t ? "Abonelik" : "Düzenli Gelir") : types[t];
  const day = item.d || item.first || draft.day || today();
  modal(
    name + (old ? " Düzenle" : " Ekle"),
    (!plan && !old && (page === 0 || page === 3)
      ? '<div class="switch">' +
        types
          .map((v, i) => btn("type" + i, v, i === t ? "active" : ""))
          .join("") +
        "</div>"
      : "") +
      (plan
        ? field(
            "name",
            name + " adı",
            item.name || "",
            "text",
            'required maxlength="80"',
          )
        : "") +
      field(
        "amount",
        "Tutar (₺)",
        old ? (old.n / 100).toFixed(2).replace(".", ",") : draft.amount || "",
        "text",
        'inputmode="decimal" placeholder="0,00" required',
      ) +
      `<label>Kategori<select name="category">${options(list, old ? list.indexOf(old.c) : plan && t ? 7 : 0)}</select></label>` +
      field(
        "day",
        plan ? "İlk ödeme tarihi" : "Tarih",
        day,
        "date",
        "required " +
          (plan ? (item.last ? "readonly" : "") : 'max="' + today() + '"'),
      ) +
      (plan
        ? `<label>Sıklık<select name="freq">${Object.entries(freq)
            .map(
              ([v, l]) =>
                `<option value="${v}" ${(item.freq || "m") === v ? "selected" : ""}>${l}</option>`,
            )
            .join("")}</select></label>` +
          (old
            ? field(
                "next",
                "Sonraki ödeme tarihi",
                item.next,
                "date",
                "required",
              )
            : "<small>İlk tarihten bugüne kadar gerçekleşen ödemeler otomatik kaydedilir.</small>") +
          `<label class="line">Aktif<input class="end" type="checkbox" name="active" ${item.active === false ? "" : "checked"}></label>`
        : field(
            "time",
            "Saat",
            item.time || draft.time || new Date().toTimeString().slice(0, 5),
            "time",
            "required",
          ) +
          field(
            "name",
            "Açıklama (isteğe bağlı)",
            item.name || draft.name || "",
            "text",
            'maxlength="80"',
          )) +
      note() +
      (old ? btn("delete:" + group + ":" + id, "Sil", "danger") : ""),
    (f) => {
      let r = {
        id: id || uid(),
        t,
        n: cents(f.amount),
        c: list[+f.category],
        name: f.name.trim(),
      };
      if (!validDate(f.day)) throw Error("Tarihi kontrol edin.");
      if (plan) {
        if (!r.name) throw Error("Ad girin.");
        const next = f.next || f.day;
        if (next < f.day || (item.last && next <= item.last))
          throw Error("Sonraki tarih son işlenen ödemeden sonra olmalı.");
        Object.assign(r, {
          active: !!f.active,
          first: f.day,
          next,
          freq: f.freq,
          anchor: next === item.next ? item.anchor : +next.slice(-2),
          last: item.last,
        });
        if (
          !item.active &&
          old &&
          r.active &&
          next < today() &&
          !confirm(
            "Pasif dönemin geçmiş ödemeleri de işlensin mi? Atlamak için iptal edip sonraki tarihi değiştirin.",
          )
        )
          return;
      } else {
        if (
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(f.time) ||
          at(f.day, f.time) > new Date()
        )
          throw Error("İşlem zamanı gelecekte olamaz.");
        Object.assign(r, { d: f.day, time: f.time, key: item.key });
      }
      return save((s) => {
        if (old) s[group][s[group].findIndex((x) => x.id === id)] = r;
        else s[group].unshift(r);
        return s;
      });
    },
  );
}
function categories(t, index = -1) {
  const items = state.custom[t],
    old = items[index];
  modal(
    "Özel Kategoriler",
    items
      .map((v, i) => btn("cat:" + i, esc(v) + icon("next", 16), "row"))
      .join("") +
      field(
        "name",
        old ? "Kategori adını düzenle" : "Yeni kategori",
        old || "",
        "text",
        'maxlength="32" required',
      ) +
      (old ? btn("delcat:" + index, "Kategoriyi sil", "danger") : "") +
      note(),
    (f) => {
      const name = f.name.trim();
      if (
        !name ||
        cats(state, t).some(
          (c) =>
            c !== old &&
            c.toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr"),
        )
      )
        throw Error("Geçerli ve farklı bir kategori adı girin.");
      return save((s) => {
        if (old) {
          s.custom[t][index] = name;
          for (let r of [...s.rows, ...s.plans])
            if (r.t === t && r.c === old) r.c = name;
        } else s.custom[t].push(name);
        return s;
      });
    },
  );
}
function settings() {
  modal(
    "Ayarlar",
    "<p>Kayıtlar yalnızca bu tarayıcıda saklanır. Tarayıcı verilerini silmeden önce yedek alın. JSON dosyası şifrelenmez.</p>" +
      btn("backup", "JSON yedeği indir", "soft") +
      '<label class="soft file">Yedekten geri yükle<input id="restore" type="file" accept=".json,application/json"></label>' +
      btn("wipe", "Tüm verileri sil", "danger"),
  );
}
document.onchange = async (e) => {
  const el = e.target;
  try {
    if (el.id === "restore" && el.files.length) {
      const obj = verify(JSON.parse(await el.files[0].text()));
      el.value = "";
      if (confirm("Mevcut kayıtların tamamı bu yedekle değiştirilsin mi?"))
        await save(() => obj, "Yedek yüklendi");
    }
    if (el.id === "filter") {
      filter = cats(state, page - 1)[el.value - 1] || "";
      render();
    }
    if (el.id === "period") {
      let i = +el.value;
      if (i === 10) {
        render();
        modal(
          "Özel tarih aralığı",
          field("a", "Başlangıç", custom[0], "date", "required") +
            field(
              "b",
              "Bitiş",
              custom[1],
              "date",
              'required max="' + today() + '"',
            ),
          (f) => {
            if (!validDate(f.a) || !validDate(f.b) || f.b < f.a)
              throw Error("Tarih aralığını kontrol edin.");
            period = 10;
            custom = [f.a, f.b];
            dialog.close();
            render();
          },
          "Uygula",
        );
      } else {
        period = i;
        render();
      }
    }
  } catch (err) {
    error(err instanceof SyntaxError ? Error("JSON dosyası okunamadı.") : err);
  }
};
document.onclick = async (e) => {
  let act = e.target.closest("[data-act]")?.dataset.act;
  if (!act) return;
  let [key, id, ref] = act.split(":"),
    t = page - 1;
  try {
    if (key.startsWith("page")) {
      page = +key.slice(-1);
      filter = "";
      dialog.close();
      render();
      scrollTo(0, 0);
    }
    if (key === "eye") {
      hide = !hide;
      render();
    }
    if (key === "close") dialog.close();
    if (key === "all")
      modal("Tüm İşlemler", rows(range(period, custom, state.rows).data));
    if (key === "settings") settings();
    if (key === "add") editor([0, 1].includes(t) ? t : 1);
    if ((key === "type0" || key === "type1") && !e.target.closest(".active"))
      editor(
        +key.slice(-1),
        false,
        "",
        Object.fromEntries(new FormData($("form"))),
      );
    if (key === "plan") editor(t, true, id);
    if (key === "row") editor(state.rows.find((x) => x.id === id).t, false, id);
    if (key === "cats" || key === "cat")
      categories(t, id === undefined ? -1 : +id);
    if (
      key === "delcat" &&
      confirm(
        "Kategori silinsin mi? Bağlı kayıtlar Diğer kategorisine aktarılır.",
      )
    )
      await save((s) => {
        const [c] = s.custom[t].splice(+id, 1);
        for (const r of [...s.rows, ...s.plans])
          if (r.t === t && r.c === c) r.c = "Diğer";
        return s;
      }, "Kategori silindi");
    if (
      key === "delete" &&
      confirm(
        id === "plans"
          ? "Plan silinsin mi? Önceki işlemler korunur."
          : "İşlem silinsin mi?",
      )
    )
      await save((s) => {
        s[id] = s[id].filter((x) => x.id !== ref);
        return s;
      }, "Silindi");
    if (key === "clearDemo" && example)
      await save((s) => s, "Örnekler kaldırıldı");
    if (
      key === "wipe" &&
      confirm(
        "Tüm işlemler, özel kategoriler ve düzenli ödemeler kalıcı olarak silinsin mi? Bu işlem geri alınamaz.",
      )
    )
      await save(fresh, "Veriler silindi");
    if (key === "backup") {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(example ? fresh() : state)], {
          type: "application/json",
        }),
      );
      a.download = "Butcem-" + today() + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }
  } catch (err) {
    error(err);
  }
};
