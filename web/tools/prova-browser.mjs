// Prova la build web in Chromium headless via CDP.
// Solo swiftshader: la GPU vera in headless ha bloccato il PC (ottobre 2026).
// Uso: node tools/prova-browser.mjs <url> <cartella-output>
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const [,, URL, OUT] = process.argv;
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('chromium', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--remote-debugging-port=9334', `--user-data-dir=${OUT}/profilo`, '--window-size=1100,800',
  '--no-first-run', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
const fine = code => { try { chrome.kill('SIGKILL'); } catch {} process.exit(code); };
setTimeout(() => { console.log('TIMEOUT'); fine(2); }, 90000 + 1000 * Number(process.env.DURATA || 0));

let pagine;
for (let i = 0; i < 50; i++) {
  try { pagine = await (await fetch('http://127.0.0.1:9334/json/list')).json(); if (pagine.find(p => p.type === 'page')) break; } catch {}
  await sleep(200);
}
const ws = new WebSocket(pagine.find(p => p.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const attese = new Map(); const log = [];
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && attese.has(m.id)) { attese.get(m.id)(m); attese.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') log.push('ECCEZIONE ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled') log.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' '));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') log.push('LOG ' + m.params.entry.text);
};
const cdp = (method, params = {}) => new Promise(r => { const i = ++id; attese.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const val = async expr => (await cdp('Runtime.evaluate', { expression: expr, returnByValue: true })).result.result?.value;
const foto = async nome => {
  const r = await cdp('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}/${nome}.png`, Buffer.from(r.result.data, 'base64'));
};
const TASTI = {
  ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, ' ': 32, p: 80, s: 83, n: 78,
};
const tasto = async (key, shift = false) => {
  const code = key === ' ' ? 'Space' : key.startsWith('Arrow') ? key : 'Key' + key.toUpperCase();
  const vk = TASTI[key.toLowerCase()] ?? TASTI[key];
  const base = { key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: shift ? 8 : 0 };
  const testo = key.length === 1 ? { text: key, unmodifiedText: key } : {};
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...testo });
  await sleep(60);
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  await sleep(140);
};

await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
await cdp('Page.navigate', { url: URL });
await sleep(4000);
console.log('crossOriginIsolated:', await val('self.crossOriginIsolated'));
console.log('stato:', await val('document.getElementById("status").textContent'));
await foto('1-avvio');
await val('document.getElementById("canvas").focus()');
for (let i = 0; i < 3; i++) await tasto('ArrowUp');
await tasto(' ');
await sleep(300);
await foto('2-mosse');
await tasto('p');
await sleep(500);
await foto('3-pausa');
await tasto('p');
await sleep(6000);
await foto('4-dopo');
// Partita lunga: quanti Web Worker (= pthread) esistono nel tempo?
const DURATA = Number(process.env.DURATA || 0);
for (let t = 0; t < DURATA; t += 10) {
  const r = await cdp('Target.getTargets');
  const w = r.result.targetInfos.filter(x => x.type === 'worker').length;
  const mem = await val('performance.memory ? Math.round(performance.memory.usedJSHeapSize/1e6) : -1');
  console.log(`t=${t}s worker=${w} heapJS=${mem}MB`);
  await sleep(10000);
}
if (DURATA) {
  await foto('5-fine');
  // Se è comparso "Vuoi ricominciare? (S/N)", si riparte e si ricontano i worker
  await tasto('s');
  for (let t = 0; t < 30; t += 10) {
    await sleep(10000);
    const r = await cdp('Target.getTargets');
    console.log(`dopo S +${t + 10}s worker=${r.result.targetInfos.filter(x => x.type === 'worker').length}`);
  }
  await foto('6-ricomincia');
}
console.log('--- console ---');
for (const l of log.slice(0, 60)) console.log(l);
fine(0);
