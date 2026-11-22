import { chromium } from '@playwright/test';
const API = 'http://localhost:8081/api', PW = 'E2e-Senha-Teste-2026', SP = process.argv[2];
const tok = (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'enfermeira.demo', password: PW }) })).json()).accessToken;
const h = { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` };
const mk = (b) => fetch(`${API}/triage`, { method: 'POST', headers: h, body: JSON.stringify({ patientId: null, notes: null, ...b }) }).then((r) => r.status);
//console.log(await mk({ tempName: 'Homem desconhecido', tempAge: 45, tempGender: 'MALE', priority: 'ORANGE', chiefComplaint: 'Dor torácica com irradiação para o braço esquerdo', painScale: 8, vitals: { systolicBp: 165, diastolicBp: 98, heartRate: 112, oxygenSaturation: 93, temperature: 36.8 } }));
//console.log(await mk({ tempName: 'Criança acompanhada', tempAge: 6, tempGender: 'FEMALE', priority: 'YELLOW', chiefComplaint: 'Febre alta há 2 dias e vómitos', painScale: 4, vitals: { heartRate: 128, temperature: 39.4, oxygenSaturation: 97 } }));
//console.log(await mk({ tempName: 'Mulher idosa', tempAge: 72, tempGender: 'FEMALE', priority: 'GREEN', chiefComplaint: 'Entorse do tornozelo direito após queda', painScale: 5, vitals: null }));
const b = await chromium.launch({ channel: 'chromium' });
for (const [w, hgt, name] of [[1440, 1000, 'wide'], [390, 844, 'phone']]) {
  const p = await b.newPage({ viewport: { width: w, height: hgt } });
  await p.goto('http://localhost:4300/login');
  await p.getByLabel('Utilizador ou correio electrónico').fill('enfermeira.demo');
  await p.locator('input[autocomplete="current-password"]').fill(PW);
  await p.keyboard.press('Enter');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'));
  await p.goto('http://localhost:4300/triage'); await p.waitForSelector('.ticket-card'); await p.waitForTimeout(600);
  await p.screenshot({ path: `${SP}/triage-${name}.png`, fullPage: true });
}
await b.close();
