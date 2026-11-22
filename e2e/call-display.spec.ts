import { expect, test } from '@playwright/test';

import { apiAs, loginAsStaff, uniqueSuffix } from './support/session';

/** Grava o que o ecrã diria, em vez de falar (o teste não tem altifalantes). */
declare global {
  interface Window {
    spoken: string[];
  }
}

test('o ecrã de chamadas mostra e anuncia a senha chamada, e de novo quando é repetida', async ({
  page,
  request,
}) => {
  await page.addInitScript(() => {
    window.spoken = [];
    window.speechSynthesis.speak = (u: SpeechSynthesisUtterance) => {
      if (u.text.trim()) window.spoken.push(u.text);
      setTimeout(() => u.onend?.(new Event('end') as SpeechSynthesisEvent), 10);
    };
  });
  const api = await apiAs(request, 'enfermeira.demo');
  const created = (await api.post('/triage', {
    tempName: `Sala E2E ${uniqueSuffix()}`,
    priority: 'YELLOW',
    chiefComplaint: 'Febre',
  })) as { id: string; queueNumber: number; displayName: string };

  await loginAsStaff(page, 'enfermeira.demo');
  await page.goto('/triage/display');
  await expect(page.getByRole('heading', { name: /Em espera/ })).toBeVisible();
  await page.getByText('Toque no ecrã para activar o som').click();
  await expect(page.getByText('Toque no ecrã para activar o som')).toBeHidden();

  await api.patch(`/triage/${created.id}/call`);
  const ticket = page.getByLabel(`Senha ${created.queueNumber}`, { exact: true });
  await expect(ticket).toBeVisible();
  await expect(page.getByText(created.displayName)).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.spoken))
    .toContain(`Senha número ${created.queueNumber}. Por favor, dirija-se ao atendimento.`);

  await api.patch(`/triage/${created.id}/recall`);
  await expect
    .poll(() => page.evaluate(() => window.spoken.join(' | ')))
    .toContain(`Chamada repetida. Senha número ${created.queueNumber}`);

  // O nome aparece em destaque, por baixo da senha chamada.
  await expect(page.locator('.calling__name')).toHaveText(created.displayName);
});
