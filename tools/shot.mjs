// Real-time headless screenshots via Chrome DevTools Protocol (no puppeteer needed).
// usage: node shot.mjs <file-or-url> <out.png> <width> <height> [waitMs] [scrollY] [mobile:0|1]
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [, , target, out, W = '1440', H = '900', wait = '8000', scrollY = '0', mobile = '0'] = process.argv;
const url = /^https?:|^file:/.test(target) ? target : 'file://' + target;
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--window-size=${W},${H}`, '--autoplay-policy=no-user-gesture-required', 'about:blank'],
  { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map(); const logs = [];
const send = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params }));
});
try {
  let tabs;
  for (let t = 0; t < 50; t++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
  const page = tabs.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(m.params.type + ' ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
  });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile: mobile === '1' });
  if (mobile === '1') await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Page.navigate', { url });
  await sleep(+wait);
  if (+scrollY) { await send('Runtime.evaluate', { expression: `window.scrollTo(0, ${+scrollY})` }); await sleep(2500); }
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(out, Buffer.from(data, 'base64'));
  console.log('ok', out, logs.length ? '\n' + logs.slice(0, 15).join('\n') : '(no console errors)');
} catch (e) { console.error('fail', e.message); } finally { chrome.kill('SIGKILL'); process.exit(0); }
