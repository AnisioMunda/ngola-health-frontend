import { chromium } from '@playwright/test';
const PW = 'E2e-Senha-Teste-2026', SP = process.argv[2];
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
  await p.goto('http://localhost:4300/notifications'); await p.waitForSelector('li.item');
  // marca uma como lida para mostrar os dois estados
  const mark = p.locator('li.item.unread').nth(1).getByRole('button', { name: /Marcar como lida/ });
  if (await mark.count()) await mark.click();
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${SP}/notif-${name}.png`, fullPage: name === 'phone' });
  await p.locator('button.bell').click(); await p.waitForSelector('.panel .item, .panel .empty'); await p.waitForTimeout(300);
  await p.screenshot({ path: `${SP}/bell-${name}.png` });
}
await b.close();
