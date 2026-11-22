import { chromium } from '@playwright/test';
const API = 'http://localhost:8081/api', PW = 'E2e-Senha-Teste-2026', SP = process.argv[2];
const tok = async (u) => (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: u, password: PW }) })).json()).accessToken;
const nurse = { 'Content-Type': 'application/json', Authorization: `Bearer ${await tok('enfermeira.demo')}` };
const open = (await (await fetch(`${API}/episodes?status=IN_PROGRESS&type=OUTPATIENT&size=1`, { headers: nurse })).json()).content[0];
const ep = await (await fetch(`${API}/episodes/${open.id}`, { headers: nurse })).json();
const r = await fetch(`${API}/episodes/${open.id}/vitals`, { method: 'PUT', headers: nurse, body: JSON.stringify({ systolicBp: 152, diastolicBp: 94, heartRate: 88, respiratoryRate: 18, temperature: 38.2, oxygenSaturation: 97, weightKg: 70, heightCm: 175, version: ep.version }) });
console.log('vitals', r.status);
const b = await chromium.launch({ channel: 'chromium' });
async function login(p, u) {
  await p.goto('http://localhost:4300/login');
  await p.getByLabel('Utilizador ou correio electrónico').fill(u);
  await p.locator('input[autocomplete="current-password"]').fill(PW);
  await p.keyboard.press('Enter');
  await p.waitForURL((x) => !x.pathname.startsWith('/login'));
}
for (const [w, h, name] of [[1440, 1000, 'wide'], [390, 844, 'phone']]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await login(p, 'medico.demo');
  await p.goto(`http://localhost:4300/episodes/${open.id}`); await p.waitForSelector('.hero'); await p.waitForTimeout(600);
  await p.screenshot({ path: `${SP}/epd-open-${name}.png`, fullPage: true });
  if (name === 'wide') {
    await p.goto('http://localhost:4300/episodes/d96c8fb1-9a51-4fe6-9088-4cd19aabcdec'); await p.waitForSelector('.hero'); await p.waitForTimeout(600);
    await p.screenshot({ path: `${SP}/epd-done.png`, fullPage: true });
    const rc = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    await login(rc, 'recepcao.demo');
    await rc.goto(`http://localhost:4300/episodes/${open.id}`); await rc.waitForSelector('.hero'); await rc.waitForTimeout(600);
    await rc.screenshot({ path: `${SP}/epd-recep.png` });
  }
}
await b.close();
