import { chromium } from '@playwright/test';
const API = 'http://localhost:8081/api', PW = 'E2e-Senha-Teste-2026', SP = process.argv[2];
const tok = (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'enfermeira.demo', password: PW }) })).json()).accessToken;
const h = { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` };
const NAMES = ['João Manuel Domingos', 'Teresa Kiala', 'Desconhecido (homem, ~40 anos)', 'Ana Paula dos Santos Ferreira da Silva', 'Pedro Lukamba', 'Maria da Conceição Neto', 'Isabel Mbala', 'Carlos Tchissola', 'Rosa Ngola'];
let k = 0;
const mk = async (priority) => (await (await fetch(`${API}/triage`, { method: 'POST', headers: h, body: JSON.stringify({ tempName: NAMES[k++ % NAMES.length], priority, chiefComplaint: 'Teste' }) })).json()).id;
const ids = [];
for (const p of ['GREEN', 'YELLOW', 'ORANGE', 'BLUE', 'GREEN', 'RED', 'YELLOW', 'ORANGE', 'GREEN', 'BLUE', 'YELLOW', 'GREEN']) ids.push(await mk(p));
for (const id of ids.slice(0, 3)) await fetch(`${API}/triage/${id}/call`, { method: 'PATCH', headers: h });
const b = await chromium.launch({ channel: 'chromium' });
async function login(p) {
  await p.goto('http://localhost:4300/login');
  await p.getByLabel('Utilizador ou correio electrónico').fill('enfermeira.demo');
  await p.locator('input[autocomplete="current-password"]').fill(PW);
  await p.keyboard.press('Enter');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'));
}
// Ecrã de chamadas (TV) com uma chamada nova a piscar
const tv = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await login(tv);
await tv.goto('http://localhost:4300/triage/display'); await tv.waitForSelector('.ticket');
await fetch(`${API}/triage/${ids[5]}/call`, { method: 'PATCH', headers: h });
await tv.waitForTimeout(3800);
await tv.screenshot({ path: `${SP}/display-tv.png` });
const ph = await b.newPage({ viewport: { width: 390, height: 844 } });
await login(ph); await ph.goto('http://localhost:4300/triage/display'); await ph.waitForSelector('.ticket'); await ph.waitForTimeout(500);
await ph.screenshot({ path: `${SP}/display-phone.png`, fullPage: true });
// Formulário
for (const [w, hgt, name] of [[1440, 1000, 'wide'], [390, 844, 'phone']]) {
  const p = await b.newPage({ viewport: { width: w, height: hgt } });
  await login(p);
  await p.goto('http://localhost:4300/triage/new'); await p.waitForSelector('.prio-card');
  await p.getByLabel('Laranja · Muito urgente').check();
  await p.getByLabel('Queixa principal *').fill('Dor torácica há 1 hora, com sudorese');
  await p.getByLabel('Dor 7').check();
  await p.getByLabel('TA sistólica').fill('165');
  await p.getByLabel('Frequência cardíaca').fill('112');
  await p.getByLabel('Saturação O₂').fill('97');
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${SP}/form-${name}.png`, fullPage: true });
}
await b.close();
