const { chromium } = require("playwright");
const AI = process.env.AI === "1", URL = process.env.URL || "http://localhost:3000";
const res = [];
const ok = (name, cond, extra = "") => { res.push([cond ? "PASS" : "FAIL", name, extra]); console.log(cond ? "PASS" : "FAIL", name, extra); };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const api = []; p.on("request", r => { if (r.url().includes("/api/")) api.push(r.url()); });
  const errs = []; p.on("pageerror", e => errs.push(String(e)));
  await p.goto(URL); await p.waitForTimeout(500);
  const txt = s => p.locator(s).innerText();
  const reset = () => p.click("#reset");
  const setFail = v => p.setChecked("#fail", v);

  // 2 ملعوب
  await p.click('#samples button[data-i="6"]'); await p.click("#next");
  ok("2 حدود صوتهم", (await txt("#aiCard")).includes("حدود صوتهم") && api.length === 0, await txt("#aiCard"));

  // 3 تعطّل (البيت)
  await reset(); await setFail(true);
  await p.click('#samples button[data-i="0"]'); await p.click("#next");
  const c3 = await txt("#aiCard");
  const dis = await p.isDisabled("#confirm");
  await p.click('#dom .chip:has-text("النوم")'); await p.click('#dir .chip:text-is("قلّ")');
  await p.click("#confirm");
  const e3 = await p.evaluate(() => JSON.parse(localStorage.getItem("sawtahum-entries")));
  ok("3 تعطّل البيت", c3.includes("تعذّر الاقتراح") && dis && e3.length === 1 && e3[0].text === "ما صار ينام زين" && e3[0].dom === "النوم" && e3[0].dir === "قلّ" && api.length === 0, JSON.stringify(e3));

  // 5 تعطّل (الطبيب)
  await p.click('[data-go="sD"]'); await p.click('.nav[data-go="s5"]');
  const tl = await txt("#tl");
  await p.click("#toNote"); await p.fill("#note", "تأخر في الدخول في النوم"); await p.waitForTimeout(1400);
  ok("5 تعطّل الطبيب", (await txt("#patCard")).includes("تعذّر الاقتراح") && (await txt("#newPat")) === "احفظ الملاحظة معلّقة" && await p.isDisabled("#addPat") && tl.includes("«ما صار ينام زين»"), await txt("#newPat"));

  // 7 المعرّفات
  await p.fill("#note", "المريض رقمه 0512345678");
  ok("7 المعرّفات", await p.isVisible("#idWarn") && await p.isDisabled("#addPat") && await p.isDisabled("#newPat"), await txt("#idWarn"));

  // 6 الرمز
  await reset(); await setFail(false);
  await p.click('[data-go="sD"]'); await p.click('.nav[data-go="sC"]');
  await p.click('#evs .chip:has-text("زيادة جرعة")'); await p.click("#issue");
  const code = (await txt(".bigcode")).trim();
  await p.click('#sC .back'); await p.click('#sD .back'); await p.click('[data-go="s2"]');
  const startDis = await p.isDisabled("#startRec");
  await p.fill("#codeIn", code); await p.click("#codeOk");
  const lk = await txt("#lkEv"); const startEn = !(await p.isDisabled("#startRec"));
  await p.click('#s2 .back'); await p.click('[data-go="sD"]'); await p.click('.nav[data-go="s5"]');
  const evK = await txt("#evK");
  await reset(); await p.click('[data-go="s2"]');
  await p.fill("#codeIn", code); await p.click("#codeOk");
  const err = await txt("#codeErr");
  ok("6 الرمز", /^[A-Z0-9]{6}$/.test(code) && startDis && lk === "زيادة جرعة" && startEn && evK.startsWith("زيادة جرعة") && err.startsWith("هذا الرمز استُعمل من قبل"), `${code} | ${lk} | ${evK} | ${err}`);

  if (AI) {
    // 8 + 1 + 4: الرحلة كاملة مع توقيت
    await reset(); const t0 = Date.now();
    await p.click('#samples button[data-i="0"]'); await p.click("#next");
    await p.waitForFunction(() => !document.querySelector("#aiCard .dot"), null, { timeout: 20000 });
    const c1 = await txt("#aiCard");
    const pressed = await p.$$eval('#s4 .chip[aria-pressed="true"]', els => els.map(e => e.textContent));
    await p.click("#confirm");
    const e1 = await p.evaluate(() => JSON.parse(localStorage.getItem("sawtahum-entries")));
    ok("1 عادي", c1.includes("النوم، قلّ") && pressed.join() === "النوم,قلّ" && e1[0].text === "ما صار ينام زين", c1.replace(/\n/g, " | "));
    await p.click('[data-go="sD"]'); await p.click('.nav[data-go="s5"]'); await p.click("#toNote");
    await p.fill("#note", "تأخر في الدخول في النوم");
    await p.waitForFunction(() => { const c = document.querySelector("#patCard"); return !c.querySelector(".dot") && !c.textContent.includes("اكتب ملاحظتك"); }, null, { timeout: 25000 });
    const c4 = await txt("#patCard");
    await p.click("#addPat");
    const row = await p.locator(".prow.new").innerText().catch(() => "");
    const dt = (Date.now() - t0) / 1000;
    const s7 = await p.isVisible("#s7.on");
    ok("4 النمط", c4.includes("«صعوبة في بدء النوم»") && c4.includes("٣ حالات") && s7 && row.includes("صعوبة في بدء النوم") && row.includes("٤ حالات"), (c4 + " => " + row).replace(/\n/g, " | "));
    ok("8 الوقت", dt < 60, dt.toFixed(1) + "s");
    await p.screenshot({ path: "s7.png" });
  }
  ok("لا أخطاء في الصفحة", errs.length === 0, errs.join(";"));
  await b.close();
  process.exit(res.some(r => r[0] === "FAIL") ? 1 : 0);
})();
