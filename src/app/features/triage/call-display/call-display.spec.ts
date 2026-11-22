import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CallAnnouncer } from '../data/call-announcer';
import { CallBoard, CalledTicket } from '../data/triage.model';
import { TriageService } from '../data/triage.service';
import { CallDisplay, POLL_MS, spokenText } from './call-display';

function ticket(n: number, at: string, callCount = 1): CalledTicket {
  return {
    id: `t${n}`,
    queueNumber: n,
    priority: 'ORANGE',
    patientName: `Doente ${n}`,
    calledAt: at,
    callCount,
  };
}

describe('CallDisplay', () => {
  let board: CallBoard;
  let announce: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    try {
      localStorage.removeItem('ngola.callDisplay.sound');
    } catch {
      /* sem armazenamento */
    }
    board = {
      serverTime: '2026-11-22T08:00:00Z',
      recent: [ticket(3, '2026-11-22T07:50:00Z')],
      waiting: [{ queueNumber: 5, priority: 'RED', patientName: 'Em Espera' }],
    };
    announce = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      imports: [CallDisplay],
      providers: [
        { provide: TriageService, useValue: { calls: vi.fn(() => of(board)) } },
        {
          provide: CallAnnouncer,
          useValue: {
            supported: true,
            unlocked: true,
            unlock: vi.fn().mockResolvedValue(undefined),
            announce,
          },
        },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  async function render() {
    const fixture = TestBed.createComponent(CallDisplay);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el };
  }

  async function nextPoll(fixture: { detectChanges(): void }) {
    await vi.advanceTimersByTimeAsync(POLL_MS);
    fixture.detectChanges();
  }

  it('ao abrir mostra a última senha chamada sem a anunciar e pede um toque para o som', async () => {
    const { el } = await render();
    expect(el.querySelector('.ticket')?.textContent?.trim()).toBe('3');
    const waiting = el.querySelector('.rows--waiting')?.textContent ?? '';
    expect(waiting).toContain('5');
    expect(waiting).toContain('Em Espera');
    expect(waiting).toContain('Vermelho · Imediato');
    expect(el.querySelector('.tap')).not.toBeNull();
    expect(announce).not.toHaveBeenCalled();
  });

  it('anuncia a senha chamada e, se for chamada de novo, volta a anunciar', async () => {
    const { fixture, el } = await render();
    el.click(); // gesto que liberta o som
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(el.querySelector('.tap')).toBeNull();

    board = { ...board, recent: [ticket(7, '2026-11-22T08:01:00Z'), ...board.recent] };
    await nextPoll(fixture);
    expect(announce).toHaveBeenCalledWith(spokenText(ticket(7, '')));
    expect(el.querySelector('.ticket')?.textContent?.trim()).toBe('7');
    expect(el.querySelector('.calling__name')?.textContent?.trim()).toBe('Doente 7');

    expect(el.querySelector('.ticket')?.classList).toContain('flash');

    board = {
      ...board,
      recent: [ticket(7, '2026-11-22T08:03:00Z', 2), ticket(3, '2026-11-22T07:50:00Z')],
    };
    await nextPoll(fixture);
    expect(announce).toHaveBeenCalledTimes(2);
    expect(announce.mock.calls[1][0]).toContain('Chamada repetida');
    const recent = el.querySelector('.rows:not(.rows--waiting)')?.textContent ?? '';
    expect(recent).toContain('3');
    expect(recent).toContain('Doente 3');
    expect(recent).toContain('Laranja · Muito urgente');
  });

  it('com o som desligado mostra a chamada mas não fala', async () => {
    const { fixture, el } = await render();
    (el.querySelector('.control') as HTMLButtonElement).click(); // desliga o som
    fixture.detectChanges();
    board = { ...board, recent: [ticket(8, '2026-11-22T08:02:00Z'), ...board.recent] };
    await nextPoll(fixture);
    expect(el.querySelector('.ticket')?.textContent?.trim()).toBe('8');
    expect(announce).not.toHaveBeenCalled();
  });
});
