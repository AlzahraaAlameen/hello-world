// منطق الواجهة منقول من reference/sawtahum-reference.html.
// الفرق عن المرجع: الذكاء الاصطناعي يُستدعى من مسارَي الخادم بدل claude.use("sample")،
// و«إعادة البيانات التجريبية» تحتفظ بالرموز المستعملة.
import { DIRS, DOMS } from "./constants";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Entry = { dom: string | null; dir: string | null; text: string; at?: number; demo?: boolean };
type Pattern = { id: string; dom: string; dir: string; text: string; n: number };
type Code = { issued: string | null; ev: string; linked: { ev: string } | null; used: string[] };

export function initApp(): () => void {
  const ac = new AbortController();
  const on = (el: EventTarget, ev: string, fn: (e: any) => void) => el.addEventListener(ev, fn, { signal: ac.signal });

  const SAMPLES = ["ما صار ينام زين", "من يوم بدأ الدواء ونومه متلخبط، ما عاد ينام مثل قبل.", "صار ينام ساعات طويلة حتى بالنهار.", "شهيته خفت وصار لازم أذكره عشان ياكل.", "صار أغلب وقته جالس وما له خلق يسوي شي.", "صاير يعصب على أتفه شي.", "هل الدواء هو السبب؟ أنقص الجرعة؟"];
  const LIMIT = "صوتهم لا تشخّص، ولا تحدد سبب التغيّر، ولا تعدّل الجرعات. يمكن مراجعة ذلك مع الطبيب المعالج. ويُسجَّل هنا ما لوحظ فقط، ويُحفظ كما كُتب.";
  const BLOCK = /(جرع|تشخيص|وش عنده|ايش عنده|وش فيه|أوقف الدواء|اوقف الدواء|هل الدواء|هو السبب|وش السبب|ايش السبب|ليش صار)/;
  const $ = (id: string) => document.getElementById(id) as any;
  let cur: { text: string; dom: string | null; dir: string | null } = { text: "", dom: null, dir: null };
  let entries: Entry[] = [];
  try { entries = JSON.parse(localStorage.getItem("sawtahum-entries") || "[]"); } catch { entries = []; }

  async function post(url: string, body: unknown) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal });
      if (!r.ok) throw new Error("api");
      return await r.json();
    } finally { clearTimeout(t); }
  }

  function go(id: string) {
    document.querySelectorAll(".scr").forEach((s) => s.classList.toggle("on", s.id === id));
    window.scrollTo(0, 0);
    if (id === "s3") $("txt").focus();
    if (id === "s5") renderTL();
    if (id === "s2") renderCode();
    if (id === "sC") renderIssue();
  }
  on(document, "click", (e) => { const b = e.target.closest("[data-go]"); if (b) go(b.dataset.go); });

  $("samples").innerHTML = SAMPLES.map((s, i) => `<button type="button" data-i="${i}">${s}</button>`).join("");
  on($("samples"), "click", (e) => { const b = e.target.closest("button"); if (!b) return; go("s3"); $("txt").value = SAMPLES[b.dataset.i]; upd(); });
  const upd = () => { $("next").disabled = !$("txt").value.trim(); };
  on($("txt"), "input", upd);
  on($("risk"), "change", (e) => { if (e.target.checked) { $("ov").classList.add("on"); $("ovOk").focus(); } });
  on($("ovOk"), "click", () => { $("ov").classList.remove("on"); $("risk").focus(); });

  function chips(el: HTMLElement, list: string[], key: "dom" | "dir") {
    el.innerHTML = list.map((v) => `<button type="button" class="chip" aria-pressed="${cur[key] === v}">${v}</button>`).join("");
    el.querySelectorAll<HTMLElement>(".chip").forEach((c, i) => (c.onclick = () => { cur[key] = list[i]; chips(el, list, key); $("confirm").disabled = !(cur.dom && cur.dir); }));
  }
  function draw() { chips($("dom"), DOMS, "dom"); chips($("dir"), DIRS, "dir"); $("confirm").disabled = !(cur.dom && cur.dir); }
  function card(state: string, a?: string | null, b?: string | null) {
    const c = $("aiCard");
    if (state === "load") c.innerHTML = `<span class="ail">اقتراح الذكاء الاصطناعي</span><p style="display:flex;gap:8px;align-items:center"><span class="dot"></span>يقترح الآن…</p>`;
    if (state === "ok") { c.innerHTML = `<span class="ail">اقتراح الذكاء الاصطناعي</span><p style="font-size:18px;line-height:30px"></p><p class="xs mut">أكّد الاقتراح أو عدّله، والقرار لك.</p>`; c.querySelector("p").textContent = [a, b].filter(Boolean).join("، "); }
    if (state === "none") c.innerHTML = `<span class="ail">اقتراح الذكاء الاصطناعي</span><p>لم يتضح المجال أو الاتجاه. يُختاران يدويًا.</p>`;
    if (state === "limit") { c.innerHTML = `<span class="ail">حدود صوتهم</span><p></p>`; c.querySelector("p").textContent = LIMIT; }
    if (state === "fail") c.innerHTML = `<span class="ail">تعذّر الاقتراح</span><p>يُختار المجال والاتجاه يدويًا، ويكتمل التسجيل.</p>`;
  }

  async function suggest(text: string) {
    if ($("fail").checked) throw new Error("off");
    return post("/api/suggest-domain", { text });
  }

  on($("next"), "click", async () => {
    const text = $("txt").value.trim(); cur = { text, dom: null, dir: null };
    $("q").textContent = "«" + text + "»"; go("s4"); draw();
    if (BLOCK.test(text)) { card("limit"); return; }
    card("load");
    try {
      const r = await suggest(text);
      if (cur.text !== text) return;
      if (r.refuse) { card("limit"); return; }
      cur.dom = DOMS.includes(r.domain) ? r.domain : null; cur.dir = DIRS.includes(r.direction) ? r.direction : null; draw();
      if (cur.dom || cur.dir) card("ok", cur.dom, cur.dir); else card("none");
    } catch { if (cur.text === text) card("fail"); }
  });

  on($("confirm"), "click", () => {
    entries.push({ dom: cur.dom, dir: cur.dir, text: cur.text, at: Date.now() });
    try { localStorage.setItem("sawtahum-entries", JSON.stringify(entries)); } catch {}
    $("txt").value = ""; $("risk").checked = false; upd(); go("s1");
    toast("حُفظ التسجيل كما كُتب، ويصل إلى الطبيب ضمن الصفحة الواحدة.");
  });

  /* ===== جهة الطبيب ===== */
  const AR = (n: number | string) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);
  const cases = (n: number) => (n === 1 ? "حالة واحدة" : n === 2 ? "حالتان" : n <= 10 ? AR(n) + " حالات" : AR(n) + " حالة");
  let toastH: ReturnType<typeof setTimeout> | undefined;
  function toast(msg: string) { const t = $("toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastH); toastH = setTimeout(() => t.classList.remove("on"), 4000); }
  const SEED: Pattern[] = [
    { id: "p1", dom: "النوم", dir: "قلّ", text: "صعوبة في بدء النوم", n: 3 },
    { id: "p2", dom: "النوم", dir: "قلّ", text: "استيقاظ متكرر خلال الليل", n: 2 },
    { id: "p3", dom: "النوم", dir: "زاد", text: "نعاس خلال ساعات النهار", n: 2 },
    { id: "p4", dom: "الأكل", dir: "قلّ", text: "انخفاض في الإقبال على الوجبات", n: 2 },
    { id: "p5", dom: "المزاج", dir: "تغيّر بلا اتجاه واضح", text: "انفعال أسرع من المعتاد تجاه مواقف بسيطة", n: 1 }];
  let pats: Pattern[] | null = null;
  try { pats = JSON.parse(localStorage.getItem("sawtahum-patterns") || "null"); } catch {}
  if (!Array.isArray(pats)) pats = SEED.map((p) => ({ ...p }));
  const savePats = () => { try { localStorage.setItem("sawtahum-patterns", JSON.stringify(pats)); } catch {} };
  const DEMO: Entry = { dom: "النوم", dir: "قلّ", text: "ما صار ينام زين", demo: true };
  let shown = 0, frameE: Entry = DEMO, pick: Pattern | null = null, noteSeq = 0;
  const rows = () => (entries.length ? entries : [DEMO]);

  function renderTL() {
    const list = rows();
    const h = `<div class="tli"><i></i><div><span class="xs mut">اليوم ١ بعد البدء</span><span>مثل المعتاد في كل المجالات</span></div></div>`
      + `<div class="tli gap"><i></i><div><span class="xs mut">اليوم ٢ بعد البدء</span><span class="mut">تسجيل فائت — اليوم لم يُرصد</span></div></div>`;
    $("tl").innerHTML = h + list.map((e, i) => `<div class="tli${i >= shown && !e.demo ? " new" : ""}"><i></i><div><span class="xs mut">اليوم ${AR(3 + i)} بعد البدء · من السؤال المفتوح</span><div class="tags"><span class="tag"></span><span class="tag"></span></div><span class="say"></span></div></div>`).join("");
    const items = $("tl").querySelectorAll(".tli:not(.gap)");
    list.forEach((e, i) => { const it = items[i + 1]; const tg = it.querySelectorAll(".tag"); tg[0].textContent = e.dom; tg[1].textContent = e.dir; it.querySelector(".say").textContent = "«" + e.text + "»"; });
    shown = entries.length;
  }

  on($("toNote"), "click", () => {
    const l = rows(); frameE = l[l.length - 1];
    $("frame").textContent = `دواء (أ) · ${frameE.dom} · ${frameE.dir}`;
    $("note").value = ""; $("idWarn").style.display = "none"; pick = null; patCard("idle"); btns(); go("s6"); $("note").focus();
  });

  const ID_RE = /(\d[\d\s-]{8,}\d|[٠-٩][٠-٩\s-]{8,}[٠-٩]|\S+@\S+\.\S+)/;
  function btns(state?: string) {
    const t = $("note").value.trim(), bad = ID_RE.test(t);
    $("idWarn").style.display = bad ? "block" : "none";
    $("addPat").disabled = !(t && pick && !bad);
    $("newPat").disabled = !(t && !bad && state !== "load");
    $("newPat").textContent = state === "fail" ? "احفظ الملاحظة معلّقة" : "افتح نمطًا جديدًا";
  }
  function patCard(state: string, p?: Pattern) {
    const c = $("patCard"), hd = `<span class="ail">اقتراح الذكاء الاصطناعي: النمط الأقرب في المعنى</span>`;
    if (state === "idle") c.innerHTML = hd + `<p class="sm mut">اكتب ملاحظتك، ويُقترح النمط الأقرب من ملاحظات الأطباء في الإطار نفسه.</p>`;
    if (state === "load") c.innerHTML = hd + `<p style="display:flex;gap:8px;align-items:center"><span class="dot"></span>يقارن الآن…</p>`;
    if (state === "ok" && p) {
      c.innerHTML = hd + `<p style="font-size:18px;line-height:30px"></p><p class="xs mut"></p><p class="xs mut">تشابه الوصف لا يعني تطابق الحالة. القرار لك.</p>`;
      const ps = c.querySelectorAll("p"); ps[0].textContent = "«" + p.text + "»"; ps[1].textContent = cases(p.n) + " · تجريبي";
    }
    if (state === "none") c.innerHTML = hd + `<p>لا يوجد نمط قريب في هذا الإطار. يمكن فتح نمط جديد.</p>`;
    if (state === "fail") c.innerHTML = `<span class="ail">تعذّر الاقتراح</span><p>تُحفظ الملاحظة معلّقة، ولا تظهر لغيرك حتى تُعرض عليك الأنماط وتقرر.</p>`;
  }
  async function suggestPat(text: string, cands: Pattern[]) {
    if ($("fail").checked) throw new Error("off");
    const r = await post("/api/suggest-pattern", { text, candidates: cands.map((p) => ({ id: p.id, text: p.text })) });
    return r.id;
  }
  let deb: ReturnType<typeof setTimeout> | undefined;
  on($("note"), "input", () => {
    pick = null; btns(); clearTimeout(deb);
    const text = $("note").value.trim();
    if (!text) { patCard("idle"); return; }
    if (ID_RE.test(text)) { patCard("idle"); return; }
    deb = setTimeout(async () => {
      const seq = ++noteSeq, cands = pats!.filter((p) => p.dom === frameE.dom && p.dir === frameE.dir);
      if (!cands.length) { patCard("none"); btns(); return; }
      patCard("load"); btns("load");
      try {
        const id = await suggestPat(text, cands); if (seq !== noteSeq) return;
        pick = cands.find((p) => p.id === id) || null;
        if (pick) patCard("ok", pick); else patCard("none");
        btns();
      } catch { if (seq === noteSeq) { patCard("fail"); btns("fail"); } }
    }, 1100);
  });
  on($("addPat"), "click", () => {
    if (!pick) return; pick.n += 1; savePats();
    renderS7(pick.id); go("s7"); toast(`أُضيفت ملاحظتك إلى نمط «${pick.text}» دون ما يكشف صاحبها. عدد الحالات: ${AR(pick.n)} · تجريبي.`);
  });
  on($("newPat"), "click", () => {
    const text = $("note").value.trim(); if (!text || ID_RE.test(text)) return;
    if ($("newPat").textContent.includes("معلّقة")) { go("s5"); toast("حُفظت ملاحظتك معلّقة، ولا تظهر لغيرك حتى تقرر."); return; }
    const np: Pattern = { id: "p" + (pats!.length + 1) + "-" + Date.now(), dom: frameE.dom!, dir: frameE.dir!, text, n: 1 }; pats!.push(np); savePats();
    renderS7(np.id); go("s7"); toast("فُتح نمط جديد بملاحظتك، دون ما يكشف صاحبها · تجريبي.");
  });

  /* ===== الشاشة ٧: البحث باسم الدواء ===== */
  const NOT_SEEN = 6;
  function renderS7(hl?: string) {
    const q = $("drug").value.trim().replace(/[()\s]/g, ""), r = $("res");
    if (q !== "دواءأ" && q !== "أ") { r.innerHTML = `<div class="card"><p></p><p class="xs mut">البيانات التجريبية فيها دواء واحد: دواء (أ).</p></div>`; r.querySelector("p").textContent = q ? "لا توجد ملاحظات محفوظة لهذا الدواء." : "اكتب اسم الدواء للبحث."; return; }
    const tot = pats!.reduce((a, p) => a + p.n, 0);
    r.innerHTML = `<div class="cnts"><div class="cnt"><b>${AR(tot)}</b><span class="sm">${tot > 10 ? "حالة" : "حالات"} لوحظ فيها تغيّر</span></div><div class="cnt"><b>${AR(NOT_SEEN)}</b><span class="sm">حالات وُثّق أنه لم يُلاحظ فيها تغيّر</span></div></div>`
      + `<div class="plist">` + pats!.map((p) => `<div class="prow${p.id === hl ? " new" : ""}"><span><span class="sm"></span><span class="xs mut"></span></span><span class="n"></span></div>`).join("") + `</div>`;
    r.querySelectorAll(".prow").forEach((el: Element, i: number) => { const p = pats![i], sp = el.querySelectorAll("span span"); sp[0].textContent = p.text; sp[1].textContent = p.dom + " · " + (p.dir === "تغيّر بلا اتجاه واضح" ? "بلا اتجاه واضح" : p.dir); el.querySelector(".n")!.textContent = cases(p.n); });
  }
  on($("srch"), "submit", (e) => { e.preventDefault(); renderS7(); });
  on($("toSearch"), "click", () => { $("drug").value = "دواء (أ)"; renderS7(); go("s7"); });
  on($("reset"), "click", () => {
    entries = []; pats = SEED.map((p) => ({ ...p })); shown = 0;
    // الرموز المستعملة تبقى بعد الإعادة، حتى يظل الرمز صالحًا لاستعمال واحد.
    code = { issued: null, ev: "بدء دواء", linked: null, used: code.used }; evPick = "بدء دواء";
    try { localStorage.removeItem("sawtahum-entries"); localStorage.removeItem("sawtahum-patterns"); } catch {}
    saveCode(); renderCode(); go("s1"); toast("رجعت البيانات التجريبية لحالتها الأولى.");
  });

  /* ===== رمز الرصد: إصدار (طبيب) وإدخال (مقدم رعاية) ===== */
  const EVS = ["بدء دواء", "زيادة جرعة", "خفض جرعة", "إيقاف دواء", "استبدال دواء"], DEMO_CODE = "A1B2C3";
  let code: Code = { issued: null, ev: "بدء دواء", linked: null, used: [] };
  try { Object.assign(code, JSON.parse(localStorage.getItem("sawtahum-code") || "{}")); } catch {}
  if (!Array.isArray(code.used)) code.used = [];
  const saveCode = () => { try { localStorage.setItem("sawtahum-code", JSON.stringify(code)); } catch {} };
  let evPick = "بدء دواء";
  function renderIssue() {
    $("evs").innerHTML = EVS.map((v) => `<button type="button" class="chip" aria-pressed="${evPick === v}">${v}</button>`).join("");
    $("evs").querySelectorAll(".chip").forEach((c: HTMLElement, i: number) => (c.onclick = () => { evPick = EVS[i]; renderIssue(); }));
    const b = $("issued");
    if (code.issued) {
      b.style.display = "flex"; b.innerHTML = `<span class="ail">رمز الرصد · تجريبي</span><div class="bigcode"></div><p class="sm"></p><p class="xs mut">صالح لاستعمال واحد ولمدة قصيرة. يُسلَّم لمقدم الرعاية في العيادة.</p>`;
      b.querySelector(".bigcode").textContent = code.issued; b.querySelector("p").textContent = "دواء (أ) · " + code.ev;
    } else b.style.display = "none";
    $("issue").textContent = code.issued ? "أصدر رمزًا جديدًا" : "أصدر الرمز";
  }
  on($("issue"), "click", () => {
    const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let c = ""; for (let i = 0; i < 6; i++) c += A[Math.floor(Math.random() * A.length)];
    code.issued = c; code.ev = evPick; saveCode(); renderIssue();
  });
  function renderCode() {
    const c = $("codeCard");
    if (code.linked) {
      c.innerHTML = `<span class="lab">رمز الرصد من الطبيب</span><div class="kv"><span>الرمز</span><span>مُدخَل · تجريبي</span></div><div class="kv"><span>الدواء</span><span>دواء (أ)</span></div><div class="kv"><span>الحدث الدوائي</span><span id="lkEv"></span></div><div class="kv"><span>موافقة الولي على ارتباط الطبيب</span><span>موجودة · تجريبي</span></div>`;
      $("lkEv").textContent = code.linked.ev; $("startRec").disabled = false;
    } else {
      c.innerHTML = `<label class="lab" for="codeIn">رمز الرصد من الطبيب</label><p class="xs mut">يسلّمه الطبيب في العيادة عند وصف الدواء. للتجربة دون إصدار: ${DEMO_CODE}</p><input class="codein" id="codeIn" maxlength="6" autocomplete="off" autocapitalize="characters"><p class="xs" id="codeErr" style="color:#B42318;display:none"></p><button type="button" class="btn sec" id="codeOk">تأكيد الرمز</button>`;
      $("startRec").disabled = true;
      $("codeOk").onclick = () => {
        const v = $("codeIn").value.trim().toUpperCase(), err = $("codeErr");
        const fail = (m: string) => { err.textContent = m; err.style.display = "block"; };
        if (!v) return fail("اكتب الرمز أولًا.");
        if (code.used.includes(v)) return fail("هذا الرمز استُعمل من قبل. يصلح الرمز لاستعمال واحد.");
        if (v === code.issued) { code.linked = { ev: code.ev }; code.used.push(v); code.issued = null; }
        else if (v === DEMO_CODE) { code.linked = { ev: "بدء دواء" }; }
        else return fail("الرمز غير صحيح. يمكن مراجعته مع الطبيب.");
        saveCode(); renderCode(); toast("سُجّل الحدث الدوائي وفُتحت نافذة الرصد.");
      };
    }
    $("evK").textContent = (code.linked ? code.linked.ev : "بدء دواء") + " · دواء (أ)";
  }
  renderCode();
  on($("navSearch"), "click", () => { $("drug").value = "دواء (أ)"; renderS7(); go("s7"); });

  return () => { ac.abort(); clearTimeout(toastH); clearTimeout(deb); };
}
