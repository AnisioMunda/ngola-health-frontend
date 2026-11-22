import { chromium } from '@playwright/test';
const API = 'http://localhost:8081/api', PW = 'E2e-Senha-Teste-2026', SP = process.argv[2];
const tok = async (u) => (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: u, password: PW }) })).json()).accessToken;
const h = { Authorization: `Bearer ${await tok('medico.demo')}` };
const wards = await (await fetch(`${API}/inpatient/wards`, { headers: h })).json();
const adm = (await (await fetch(`${API}/inpatient/admissions?status=ACTIVE&size=1`, { headers: h })).json()).content[0];
console.log(wards.length, adm?.id);
const b = await chromium.launch({ channel: 'chromium' });
async function login(p, u) {
  await p.goto('http://localhost:4300/login');
  await p.getByLabel('Utilizador ou correio electrónico').fill(u);
  await p.locator('input[autocomplete="current-password"]').fill(PW);
  await p.keyboard.press('Enter');
  await p.waitForURL((x) => !x.pathname.startsWith('/login'));
}
const shots = [
  ['/inpatient', 'in-board'],
  [`/inpatient/wards/${adm.wardId}`, 'in-map'],
  ['/inpatient/admissions', 'in-list'],
  [`/inpatient/admissions/${adm.id}`, 'in-detail'],
  [`/inpatient/admit?wardId=${adm.wardId}`, 'in-admit'],
];
for (const [w, hh, sfx] of [[1440, 1000, ''], [390, 844, '-phone']]) {
  const p = await b.newPage({ viewport: { width: w, height: hh } });
  await login(p, 'medico.demo');
  for (const [url, name] of shots) {
    if (sfx && !['in-board', 'in-map', 'in-detail'].includes(name)) continue;
    await p.goto('http://localhost:4300' + url); await p.waitForTimeout(1500);
    await p.screenshot({ path: `${SP}/${name}${sfx}.png`, fullPage: true });
  }
}
const a = await b.newPage({ viewport: { width: 1440, height: 1000 } });
await login(a, 'admin.demo');
await a.goto('http://localhost:4300/inpatient/manage'); await a.waitForTimeout(1800);
await a.screenshot({ path: `${SP}/in-admin.png`, fullPage: true });
await b.close();
