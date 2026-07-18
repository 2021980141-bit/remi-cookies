// ---------- constants ----------
const DEFAULT_SIZES = [
  { id: "s1", name: "صغير", price: 5 },
  { id: "s2", name: "وسط", price: 8 },
  { id: "s3", name: "كبير", price: 12 },
  { id: "s4", name: "عائلي", price: 18 },
];
const PURCHASE_SUGGESTIONS = ["طحين", "سكر", "بيض", "زبدة/سمنة", "شوكولاتة", "علب تغليف", "توصيل"];
const STORAGE_KEY = "remi-cookies-data";

// ---------- helpers ----------
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const todayISO = () => new Date().toISOString().slice(0, 10);
const fmt = (n) => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function startOfWeek(d) { const date = new Date(d); date.setDate(date.getDate() - date.getDay()); date.setHours(0,0,0,0); return date; }
function endOfWeek(d) { const s = startOfWeek(d); const e = new Date(s); e.setDate(e.getDate()+6); e.setHours(23,59,59,999); return e; }
function startOfMonth(d) { const date = new Date(d); return new Date(date.getFullYear(), date.getMonth(), 1); }
function endOfMonth(d) { const date = new Date(d); return new Date(date.getFullYear(), date.getMonth()+1, 0, 23,59,59,999); }
function inRange(dateStr, start, end) { const t = new Date(dateStr + "T12:00:00").getTime(); return t >= start.getTime() && t <= end.getTime(); }
function arabicDate(dateStr) { try { return new Date(dateStr + "T12:00:00").toLocaleDateString("ar-JO", { day: "numeric", month: "short", year: "numeric" }); } catch { return dateStr; } }

// ---------- state ----------
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      return { sizes: d.sizes && d.sizes.length ? d.sizes : DEFAULT_SIZES.map(s => ({...s})), entries: d.entries || [], setupDone: !!d.setupDone };
    }
  } catch (e) { console.error(e); }
  return { sizes: DEFAULT_SIZES.map(s => ({...s})), entries: [], setupDone: false };
}

let state = Object.assign(loadState(), {
  view: "home",
  wiz: {},
  setupTemp: [],
  logFilter: "all",
  sumPeriod: "week",
  sumRef: new Date(),
});
if (!state.setupDone) {
  state.view = "setupSizes";
  state.setupTemp = state.sizes.map(s => ({...s}));
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ sizes: state.sizes, entries: state.entries, setupDone: state.setupDone }));
  toast("تم الحفظ ✓");
}

function toast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window.__toastT);
  window.__toastT = setTimeout(() => el.classList.remove("show"), 1100);
}

// ---------- nav ----------
function nav(view) {
  state.view = view;
  if (view === "addSale") {
    const s = state.sizes[0];
    state.wiz = { step: 0, sizeId: s?.id, qty: 1, price: s?.price || 0, date: todayISO(), customer: "", note: "" };
  } else if (view === "addPurchase") {
    state.wiz = { step: 0, item: "", qtyNote: "", cost: "", date: todayISO(), note: "" };
  } else if (view === "setupSizes") {
    state.setupTemp = state.sizes.map(s => ({...s}));
  }
  render();
}

// ---------- render dispatch ----------
function render() {
  const app = document.getElementById("app");
  let html = "";
  if (state.view === "home") html = renderHome();
  else if (state.view === "setupSizes") html = renderSetup();
  else if (state.view === "addSale") html = renderAddSale();
  else if (state.view === "addPurchase") html = renderAddPurchase();
  else if (state.view === "log") html = renderLog();
  else if (state.view === "summary") html = renderSummary();
  app.innerHTML = html;
}

function header(title, backView) {
  return `<div class="top-header">
    ${backView ? `<button class="back-btn" onclick="nav('${backView}')">←</button>` : `<div class="spacer"></div>`}
    <div class="title">${esc(title)}</div>
    <div class="spacer"></div>
  </div>`;
}

function summaryRow(label, value, bold) {
  return `<div class="sr"><div class="val${bold ? " bold" : ""}${bold ? " mono" : ""}">${value}</div><div class="lbl">${esc(label)}</div></div>`;
}

// ---------- home ----------
function renderHome() {
  const s = startOfWeek(new Date()), e = endOfWeek(new Date());
  const weekEntries = state.entries.filter(x => inRange(x.date, s, e));
  const revenue = weekEntries.filter(x => x.type === "sale").reduce((a,x)=>a+x.total,0);
  const expenses = weekEntries.filter(x => x.type === "purchase").reduce((a,x)=>a+x.cost,0);
  const profit = revenue - expenses;
  return `
    <div class="brand"><span class="icon">🍪</span><span class="brand-title mono">Remi Cookies</span><span class="icon">🍪</span></div>
    <div class="tagline">صنع بكل حب و هندسة</div>
    <div class="subtitle">دفتر تسجيل المبيعات والمشتريات وحساب الأرباح</div>
    <div class="card week-card">
      <div class="lbl">ربح هالأسبوع</div>
      <div class="amt mono ${profit >= 0 ? "pos" : "neg"}">${fmt(profit)} <span class="cur">د.أ</span></div>
    </div>
    <div class="btn-grid2">
      <button class="btn btn-primary" onclick="nav('addSale')"><span class="icon">🛍️</span>تسجيل بيع</button>
      <button class="btn btn-subtle" onclick="nav('addPurchase')"><span class="icon">📦</span>تسجيل شراء</button>
    </div>
    <div class="btn-grid2">
      <button class="btn btn-ghost" onclick="nav('log')"><span class="icon">🧾</span>السجل</button>
      <button class="btn btn-ghost" onclick="nav('summary')"><span class="icon">📊</span>الملخص</button>
    </div>
    <button class="btn btn-ghost" onclick="nav('setupSizes')"><span class="icon">⚙️</span>إعدادات الأحجام والأسعار</button>
  `;
}

// ---------- setup ----------
function setupField(i, key, val) { state.setupTemp[i][key] = val; }
function saveSizes() {
  const sizes = state.setupTemp.map(s => ({ id: s.id, name: (s.name || "").trim() || "بدون اسم", price: Number(s.price) || 0 }));
  state.sizes = sizes;
  state.setupDone = true;
  persist();
  nav("home");
}
function renderSetup() {
  const rows = state.setupTemp.map((s, i) => `
    <div class="card" style="margin-bottom:12px;">
      <div style="display:flex; gap:10px;">
        <div style="flex:2;">
          <div class="field-label">اسم الحجم</div>
          <input type="text" value="${esc(s.name)}" oninput="setupField(${i},'name',this.value)" />
        </div>
        <div style="flex:1;">
          <div class="field-label">السعر</div>
          <input type="number" inputmode="decimal" value="${esc(s.price)}" oninput="setupField(${i},'price',this.value)" />
        </div>
      </div>
    </div>`).join("");
  return `
    ${header("أحجام كعكات الكوكيز", state.setupDone ? "home" : null)}
    <div style="font-size:13.5px; color:var(--muted); margin-bottom:16px; text-align:right; line-height:1.7;">
      سمّي الأربع أحجام وحطي سعر البيع الافتراضي لكل وحدة. بتقدر تعدليه لاحقًا من الإعدادات.
    </div>
    ${rows}
    <button class="btn btn-primary" onclick="saveSizes()">✅ حفظ الأحجام</button>
  `;
}

// ---------- add sale wizard ----------
function wizGoto(step) { state.wiz.step = step; render(); }
function wizChooseSize(id) {
  state.wiz.sizeId = id;
  const s = state.sizes.find(x => x.id === id);
  state.wiz.price = s ? s.price : 0;
  render();
}
function wizQty(delta) { state.wiz.qty = Math.max(1, (Number(state.wiz.qty)||1) + delta); render(); }
function wizField(key, val) { state.wiz[key] = val; }

function confirmSale() {
  const s = state.sizes.find(x => x.id === state.wiz.sizeId);
  const qty = Number(state.wiz.qty) || 0;
  const price = Number(state.wiz.price) || 0;
  const entry = {
    id: uid(), type: "sale", date: state.wiz.date || todayISO(),
    sizeId: state.wiz.sizeId, sizeName: s ? s.name : "", qty, unitPrice: price,
    total: qty * price, customer: state.wiz.customer || "", note: state.wiz.note || "",
  };
  state.entries.push(entry);
  persist();
  nav("home");
}

function renderAddSale() {
  const w = state.wiz;
  const total = (Number(w.qty)||0) * (Number(w.price)||0);
  const steps = 5;
  let body = "";
  if (w.step === 0) {
    body = `<div style="font-size:16px; font-weight:700; margin-bottom:16px; text-align:right;">وش الحجم يلي انباع؟</div>
    <div class="size-grid">
      ${state.sizes.map(s => `
        <button class="size-choice ${w.sizeId === s.id ? "selected" : ""}" onclick="wizChooseSize('${s.id}')">
          <div class="name">${esc(s.name)}</div>
          <div class="price">${fmt(s.price)} د.أ</div>
        </button>`).join("")}
    </div>`;
  } else if (w.step === 1) {
    body = `<div style="font-size:16px; font-weight:700; margin-bottom:16px; text-align:right;">كم كعكة انباعت؟</div>
    <div class="stepper-row">
      <button class="stepper-btn" onclick="wizQty(-1)">−</button>
      <div class="stepper-value mono">${w.qty}</div>
      <button class="stepper-btn" onclick="wizQty(1)">+</button>
    </div>`;
  } else if (w.step === 2) {
    body = `<div style="font-size:16px; font-weight:700; margin-bottom:16px; text-align:right;">سعر الوحدة (بتقدري تعدليه)</div>
    <input type="number" inputmode="decimal" style="font-size:22px; text-align:center;" class="mono" value="${esc(w.price)}" oninput="wizField('price',this.value); document.getElementById('saleTotalPreview').textContent = fmt((Number(this.value)||0)*(Number(state.wiz.qty)||0))" />
    <div style="text-align:center; margin-top:14px; color:var(--muted); font-size:14px;">الإجمالي: <b class="mono" id="saleTotalPreview" style="color:var(--ink);">${fmt(total)}</b> د.أ</div>`;
  } else if (w.step === 3) {
    body = `
    <div class="field"><div class="field-label">التاريخ</div><input type="date" value="${esc(w.date)}" oninput="wizField('date',this.value)" /></div>
    <div class="field"><div class="field-label">اسم الزبون (اختياري)</div><input type="text" value="${esc(w.customer)}" placeholder="مثلاً: أم أحمد" oninput="wizField('customer',this.value)" /></div>
    <div class="field"><div class="field-label">ملاحظة (اختياري)</div><input type="text" value="${esc(w.note)}" placeholder="أي تفاصيل إضافية" oninput="wizField('note',this.value)" /></div>`;
  } else if (w.step === 4) {
    const s = state.sizes.find(x => x.id === w.sizeId);
    body = `<div style="font-size:16px; font-weight:700; margin-bottom:14px; text-align:right;">تأكيد عملية البيع</div>
    <div class="card">
      ${summaryRow("الحجم", esc(s ? s.name : ""))}
      ${summaryRow("الكمية", w.qty)}
      ${summaryRow("سعر الوحدة", fmt(w.price) + " د.أ")}
      ${summaryRow("التاريخ", arabicDate(w.date))}
      ${w.customer ? summaryRow("الزبون", esc(w.customer)) : ""}
      <div class="dashed"></div>
      ${summaryRow("الإجمالي", fmt(total) + " د.أ", true)}
    </div>`;
  }
  const dots = Array.from({length: steps}).map((_,i)=>`<div class="dot ${i===w.step?"active":""}"></div>`).join("");
  const nextDisabled = w.step === 2 && Number(w.price) < 0;
  return `
    ${header("عملية بيع", null)}
    <div class="progress">${dots}</div>
    <div style="min-height:190px;">${body}</div>
    <div class="btn-row">
      ${w.step > 0 ? `<button class="btn btn-ghost" onclick="wizGoto(${w.step-1})">→ رجوع</button>` : `<button class="btn btn-ghost" onclick="nav('home')">إلغاء</button>`}
      ${w.step < steps-1
        ? `<button class="btn btn-primary" ${nextDisabled?"disabled":""} onclick="wizGoto(${w.step+1})">التالي ←</button>`
        : `<button class="btn btn-primary" onclick="confirmSale()">✅ حفظ العملية</button>`}
    </div>
  `;
}

// ---------- add purchase wizard ----------
function confirmPurchase() {
  const w = state.wiz;
  const entry = {
    id: uid(), type: "purchase", date: w.date || todayISO(),
    item: w.item || "", qtyNote: w.qtyNote || "", cost: Number(w.cost) || 0, note: w.note || "",
  };
  state.entries.push(entry);
  persist();
  nav("home");
}
function pickSuggestion(name) { state.wiz.item = name; render(); }

function renderAddPurchase() {
  const w = state.wiz;
  const steps = 4;
  let body = "";
  if (w.step === 0) {
    body = `<div style="font-size:16px; font-weight:700; margin-bottom:14px; text-align:right;">وش اشتريتي؟</div>
    <input type="text" value="${esc(w.item)}" placeholder="مثلاً: طحين" oninput="wizField('item',this.value)" />
    <div class="chip-row">
      ${PURCHASE_SUGGESTIONS.map(p => `<button class="chip ${w.item===p?"selected":""}" onclick="pickSuggestion('${esc(p)}')">${esc(p)}</button>`).join("")}
    </div>`;
  } else if (w.step === 1) {
    body = `
    <div class="field"><div class="field-label">الكمية / الوحدة (اختياري)</div><input type="text" value="${esc(w.qtyNote)}" placeholder="مثلاً: 5 كيلو" oninput="wizField('qtyNote',this.value)" /></div>
    <div class="field"><div class="field-label">التكلفة الإجمالية</div><input type="number" inputmode="decimal" style="font-size:22px; text-align:center;" class="mono" value="${esc(w.cost)}" placeholder="0.00" oninput="wizField('cost',this.value)" /></div>`;
  } else if (w.step === 2) {
    body = `
    <div class="field"><div class="field-label">التاريخ</div><input type="date" value="${esc(w.date)}" oninput="wizField('date',this.value)" /></div>
    <div class="field"><div class="field-label">ملاحظة (اختياري)</div><input type="text" value="${esc(w.note)}" oninput="wizField('note',this.value)" /></div>`;
  } else if (w.step === 3) {
    body = `<div style="font-size:16px; font-weight:700; margin-bottom:14px; text-align:right;">تأكيد عملية الشراء</div>
    <div class="card">
      ${summaryRow("المادة", esc(w.item || "—"))}
      ${w.qtyNote ? summaryRow("الكمية", esc(w.qtyNote)) : ""}
      ${summaryRow("التاريخ", arabicDate(w.date))}
      <div class="dashed"></div>
      ${summaryRow("التكلفة", fmt(w.cost) + " د.أ", true)}
    </div>`;
  }
  const dots = Array.from({length: steps}).map((_,i)=>`<div class="dot ${i===w.step?"active":""}"></div>`).join("");
  const nextDisabled = w.step === 0 && !(w.item||"").trim();
  return `
    ${header("عملية شراء", null)}
    <div class="progress">${dots}</div>
    <div style="min-height:170px;">${body}</div>
    <div class="btn-row">
      ${w.step > 0 ? `<button class="btn btn-ghost" onclick="wizGoto(${w.step-1})">→ رجوع</button>` : `<button class="btn btn-ghost" onclick="nav('home')">إلغاء</button>`}
      ${w.step < steps-1
        ? `<button class="btn btn-primary" ${nextDisabled?"disabled":""} onclick="wizGoto(${w.step+1})">التالي ←</button>`
        : `<button class="btn btn-primary" onclick="confirmPurchase()">✅ حفظ العملية</button>`}
    </div>
  `;
}

// ---------- log ----------
function setLogFilter(f) { state.logFilter = f; render(); }
function deleteEntry(id) {
  state.entries = state.entries.filter(e => e.id !== id);
  persist();
  render();
}
function renderLog() {
  const sorted = [...state.entries].sort((a,b) => a.date < b.date ? 1 : -1);
  const filtered = sorted.filter(e => state.logFilter === "all" || e.type === state.logFilter);
  const tabs = [["all","الكل"],["sale","مبيعات"],["purchase","مشتريات"]]
    .map(([k,l]) => `<button class="tab ${state.logFilter===k?"active":""}" onclick="setLogFilter('${k}')">${l}</button>`).join("");
  const rows = filtered.length === 0
    ? `<div class="empty-note">لسا ما في عمليات مسجلة</div>`
    : filtered.map(e => `
      <div class="card entry-card">
        <div class="entry-row">
          <button class="entry-del" onclick="deleteEntry('${e.id}')">🗑️</button>
          <div class="entry-mid">
            <div class="entry-title">${e.type==="sale" ? `بيع — ${esc(e.sizeName)} × ${e.qty}` : `شراء — ${esc(e.item)}${e.qtyNote?` (${esc(e.qtyNote)})`:""}`}</div>
            <div class="entry-sub">${arabicDate(e.date)} ${e.customer?`· ${esc(e.customer)}`:""}</div>
          </div>
          <div class="entry-amt mono ${e.type==="sale"?"pos":"neg"}">${e.type==="sale"?"+":"−"}${fmt(e.type==="sale"?e.total:e.cost)}</div>
        </div>
      </div>`).join("");
  return `
    ${header("سجل العمليات", "home")}
    <div class="tab-row">${tabs}</div>
    ${rows}
  `;
}

// ---------- summary ----------
function setSumPeriod(p) { state.sumPeriod = p; render(); }
function shiftPeriod(dir) {
  const d = new Date(state.sumRef);
  if (state.sumPeriod === "week") d.setDate(d.getDate() + dir*7);
  else d.setMonth(d.getMonth() + dir);
  state.sumRef = d;
  render();
}
function exportCSV() {
  const { start, end } = periodRange();
  const periodEntries = state.entries.filter(e => inRange(e.date, start, end));
  const sales = periodEntries.filter(e => e.type==="sale");
  const purchases = periodEntries.filter(e => e.type==="purchase");
  const revenue = sales.reduce((a,e)=>a+e.total,0);
  const expenses = purchases.reduce((a,e)=>a+e.cost,0);
  const rows = [["التاريخ","النوع","التفاصيل","الكمية","السعر/التكلفة","الإجمالي"]];
  periodEntries.slice().sort((a,b)=> a.date>b.date?1:-1).forEach(e => {
    if (e.type==="sale") rows.push([e.date,"بيع",e.sizeName,e.qty,e.unitPrice,e.total]);
    else rows.push([e.date,"شراء", e.item + (e.qtyNote?` (${e.qtyNote})`:""), "", e.cost, e.cost]);
  });
  rows.push([]);
  rows.push(["","","","","إجمالي المبيعات", revenue]);
  rows.push(["","","","","إجمالي المصاريف", expenses]);
  rows.push(["","","","","الربح الصافي", revenue-expenses]);
  const csv = "\uFEFF" + rows.map(r => r.map(c => `"${String(c??"").replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `تقرير-${state.sumPeriod==="week"?"اسبوعي":"شهري"}-${todayISO()}.csv`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast("تم تنزيل الملف ✓");
}

function periodRange() {
  if (state.sumPeriod === "week") return { start: startOfWeek(state.sumRef), end: endOfWeek(state.sumRef) };
  return { start: startOfMonth(state.sumRef), end: endOfMonth(state.sumRef) };
}

function renderSummary() {
  const { start, end } = periodRange();
  const label = state.sumPeriod === "week"
    ? `${start.toLocaleDateString("ar-JO",{day:"numeric",month:"short"})} – ${end.toLocaleDateString("ar-JO",{day:"numeric",month:"short"})}`
    : state.sumRef.toLocaleDateString("ar-JO",{month:"long",year:"numeric"});

  const periodEntries = state.entries.filter(e => inRange(e.date, start, end));
  const sales = periodEntries.filter(e => e.type==="sale");
  const purchases = periodEntries.filter(e => e.type==="purchase");
  const revenue = sales.reduce((a,e)=>a+e.total,0);
  const expenses = purchases.reduce((a,e)=>a+e.cost,0);
  const profit = revenue - expenses;

  const bySize = state.sizes.map(s => {
    const items = sales.filter(e => e.sizeId === s.id);
    return { name: s.name, qty: items.reduce((a,e)=>a+e.qty,0), revenue: items.reduce((a,e)=>a+e.total,0) };
  }).filter(s => s.qty > 0);

  const tabs = [["week","أسبوعي"],["month","شهري"]]
    .map(([k,l]) => `<button class="tab ${state.sumPeriod===k?"active":""}" onclick="setSumPeriod('${k}')">${l}</button>`).join("");

  const bySizeHtml = bySize.length ? `
    <div style="font-size:13.5px; font-weight:700; margin-bottom:10px; text-align:right;">حسب الحجم</div>
    <div class="card" style="margin-bottom:16px; padding:6px 20px;">
      ${bySize.map((s,i) => `<div style="${i<bySize.length-1?"border-bottom:1px solid var(--border2);":""}">${summaryRow(`${esc(s.name)} · ${s.qty} حبة`, fmt(s.revenue)+" د.أ")}</div>`).join("")}
    </div>` : "";

  return `
    ${header("الملخص المالي", "home")}
    <div class="tab-row">${tabs}</div>
    <div class="period-nav">
      <button class="stepper-btn" onclick="shiftPeriod(1)">‹</button>
      <div class="period-label">${label}</div>
      <button class="stepper-btn" onclick="shiftPeriod(-1)">›</button>
    </div>
    <div class="receipt">
      <div class="receipt-title mono">فاتورة ${state.sumPeriod==="week"?"الأسبوع":"الشهر"}</div>
      ${summaryRow("إجمالي المبيعات", "+"+fmt(revenue)+" د.أ")}
      ${summaryRow("إجمالي المصاريف", "−"+fmt(expenses)+" د.أ")}
      <div class="dashed"></div>
      <div class="receipt-profit">
        <div class="amt mono ${profit>=0?"pos":"neg"}">${fmt(profit)} د.أ</div>
        <div class="lbl">صافي الربح</div>
      </div>
    </div>
    ${bySizeHtml}
    <button class="btn btn-subtle" onclick="exportCSV()">⬇️ تصدير CSV (لرفعه على جوجل شيت)</button>
  `;
}

// ---------- init ----------
window.addEventListener("DOMContentLoaded", () => {
  render();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});
