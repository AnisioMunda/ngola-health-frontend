import { chromium } from '@playwright/test';
const API = 'http://localhost:8081/api', PW = 'E2e-Senha-Teste-2026', SP = process.argv[2];
const tok = (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'enfermeira.demo', password: PW }) })).json()).accessToken;
const h = { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` };
const t = await (await fetch(`${API}/triage`, { method: 'POST', headers: h, body: JSON.stringify({ patientId: null, notes: 'Chegou pelos próprios meios, acompanhado pela esposa.\nSem alergias conhecidas.', tempName: 'Homem 50 anos', tempAge: 50, tempGender: 'MALE', priority: 'YELLOW', chiefComplaint: 'Dor torácica opressiva há 1 hora, com sudorese', painScale: 8, vitals: { systolicBp: 168, diastolicBp: 96, heartRate: 114, respiratoryRate: 24, temperature: 36.9, oxygenSaturation: 92, weightKg: 82 } }) })).json();
console.log((await fetch(`${API}/triage/${t.id}/priority`, { method: 'PATCH', headers: h, body: JSON.stringify({ priority: 'ORANGE', reason: 'ECG com alterações; dessaturação a 92%' }) })).status);
const b = await chromium.launch({ channel: 'chromium' });
for (const [w, hgt, name] of [[1440, 1000, 'wide'], [390, 844, 'phone']]) {
  const p = await b.newPage({ viewport: { width: w, height: hgt } });
  await p.goto('http://localhost:4300/login');
  await p.getByLabel('Utilizador ou correio electrónico').fill('enfermeira.demo');
  await p.locator('input[autocomplete="current-password"]').fill(PW);
  await p.keyboard.press('Enter');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'));
  await p.goto(`http://localhost:4300/triage/${t.id}`); await p.waitForSelector('.hero');
  if (name === 'wide') await p.getByRole('button', { name: 'Alterar prioridade' }).click();
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${SP}/td-${name}.png`, fullPage: true });
}
await b.close();
