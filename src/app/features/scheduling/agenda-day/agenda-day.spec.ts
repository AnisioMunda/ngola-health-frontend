import { registerLocaleData } from '@angular/common';
import localePtAo from '@angular/common/locales/pt-AO';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../../core/auth/auth.service';
import { Role } from '../../../core/auth/roles';
import { EpisodeService } from '../../episodes/data/episode.service';
import { Appointment, isoDate } from '../data/scheduling.model';
import { SchedulingService } from '../data/scheduling.service';
import { AgendaDay } from './agenda-day';

registerLocaleData(localePtAo);

const today = isoDate(new Date());

function appt(id: string, status: Appointment['status'], start: string, date = today): Appointment {
  return {
    id,
    patientId: 'p-' + id,
    patientName: 'Ana Silva ' + id,
    patientRecordNumber: '00000' + id,
    patientPhone: null,
    doctorId: 'd1',
    doctorName: 'Dr. Paulo Neto',
    type: 'CONSULTATION',
    date,
    startTime: start,
    endTime: start.slice(0, 3) + '30',
    slotPosition: 1,
    status,
    reason: 'Dor de cabeça',
    notes: null,
    bookedByName: 'Recepção',
    bookedAt: '2026-11-01T10:00:00Z',
    confirmedAt: null,
    checkedInAt: null,
    episodeId: null,
    noShowAt: null,
    cancelledAt: null,
    cancelledByName: null,
    cancellationReason: null,
    rescheduledFromId: null,
    rescheduledToId: null,
    version: 0,
  };
}

function render(list: Appointment[]) {
  const scheduling = {
    appointments: vi.fn().mockReturnValue(of({ content: list })),
    confirm: vi.fn((id: string) => of({ ...list.find((a) => a.id === id)!, status: 'CONFIRMED' })),
    checkIn: vi.fn(),
    noShow: vi.fn(),
  };
  const roles: Role[] = ['RECEPTIONIST'];
  TestBed.configureTestingModule({
    imports: [AgendaDay],
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'pt-AO' },
      { provide: SchedulingService, useValue: scheduling },
      { provide: EpisodeService, useValue: { doctors: () => of([]) } },
      {
        provide: AuthService,
        useValue: {
          user: () => ({ id: 'u1', roles }),
          hasAnyRole: (allowed: readonly Role[]) => roles.some((r) => allowed.includes(r)),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(AgendaDay);
  fixture.detectChanges();
  return { fixture, scheduling, el: fixture.nativeElement as HTMLElement };
}

describe('AgendaDay', () => {
  it('mostra o resumo do dia e as acções rápidas conforme o estado e a hora', () => {
    const { el } = render([
      appt('1', 'SCHEDULED', '00:00'), // já começou: confirmar, chegou, faltou
      appt('2', 'CONFIRMED', '23:59'), // ainda não começou: chegou (sem confirmar, sem falta)
      appt('3', 'CANCELLED', '10:00'),
    ]);
    const counts = el.querySelector('.day-counts')!.textContent!.replace(/\s+/g, ' ');
    expect(counts).toContain('3 marcações');
    expect(counts).toContain('2 por atender');
    expect(counts).toContain('1 faltas / canceladas');

    const actions = (i: number) =>
      [...el.querySelectorAll('tbody tr')[i].querySelectorAll('td.actions button')].map(
        (b) => b.getAttribute('aria-label')?.split(' de ')[0],
      );
    expect(actions(0)).toEqual(['Confirmar marcação', 'Registar chegada', 'Registar falta']);
    expect(actions(1)).toEqual(['Registar chegada']);
    expect(actions(2)).toEqual([]);
  });

  it('confirmar actualiza a linha sem recarregar a agenda', () => {
    const { fixture, scheduling, el } = render([appt('1', 'SCHEDULED', '23:59')]);
    el.querySelector<HTMLButtonElement>('button[aria-label^="Confirmar"]')!.click();
    fixture.detectChanges();
    expect(scheduling.confirm).toHaveBeenCalledWith('1');
    expect(scheduling.appointments).toHaveBeenCalledTimes(1);
    expect(el.querySelector('tbody .badge')?.textContent).toContain('Confirmada');
    expect(el.querySelector('.alert-success')?.textContent).toContain('confirmada');
  });

  it('pagina a tabela (10 por página) e o rodapé mostra o total e a página', () => {
    const list = Array.from({ length: 12 }, (_, i) =>
      appt(
        String(i + 1),
        'CHECKED_IN',
        `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
      ),
    );
    const { fixture, el } = render(list);
    const text = (sel: string) => el.querySelector(sel)?.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(el.querySelectorAll('tbody tr').length).toBe(10);
    expect(text('.pager__total')).toContain('12 marcação(ões)');
    expect(text('.pager__info')).toContain('Página 1 de 2');

    const next = [...el.querySelectorAll<HTMLButtonElement>('.pager__nav button')].find((b) =>
      b.textContent?.includes('Seguinte'),
    )!;
    next.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('tbody tr').length).toBe(2);
    expect(text('.pager__info')).toContain('Página 2 de 2');
    // Os contadores do dia continuam a contar todas as marcações.
    expect(text('.day-counts')).toContain('12 marcações');
  });
});
