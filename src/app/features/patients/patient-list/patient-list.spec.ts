import { registerLocaleData } from '@angular/common';
import localePtAo from '@angular/common/locales/pt-AO';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../../core/auth/auth.service';
import { Role } from '../../../core/auth/roles';
import { PatientService } from '../data/patient.service';
import { PatientList, SEARCH_DEBOUNCE_MS } from './patient-list';

registerLocaleData(localePtAo);

const page = {
  content: [
    {
      id: 'p1',
      recordNumber: '000001',
      fullName: 'Ana Silva',
      gender: 'FEMALE',
      age: 36,
      birthDate: '1990-05-17',
      nationalId: null,
      healthCardNumber: 'CS-1',
      phone: '923000000',
      province: 'Luanda',
      bloodType: 'O+',
      active: true,
    },
  ],
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
};

describe('PatientList', () => {
  afterEach(() => vi.useRealTimers());

  function render() {
    const service = { search: vi.fn().mockReturnValue(of(page)) };
    const roles: Role[] = ['RECEPTIONIST'];
    TestBed.configureTestingModule({
      imports: [PatientList],
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'pt-AO' },
        { provide: PatientService, useValue: service },
        {
          provide: AuthService,
          useValue: {
            hasAnyRole: (allowed: readonly Role[]) => roles.some((r) => allowed.includes(r)),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(PatientList);
    fixture.detectChanges();
    return { fixture, service, el: fixture.nativeElement as HTMLElement };
  }

  function type(el: HTMLElement, value: string) {
    const input = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  it('pesquisa enquanto se escreve, com um só pedido depois da pausa', async () => {
    vi.useFakeTimers();
    const { fixture, service, el } = render();
    await fixture.whenStable();
    expect(service.search).toHaveBeenCalledTimes(1); // carga inicial

    type(el, 'A');
    type(el, 'An');
    type(el, 'Ana');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 50);
    expect(service.search).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60);
    expect(service.search).toHaveBeenCalledTimes(2);
    expect(service.search.mock.calls[1][0]).toMatchObject({ search: 'Ana', page: 0 });

    // A mesma pesquisa outra vez (ex.: espaço no fim) não repete o pedido.
    type(el, 'Ana ');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS + 10);
    expect(service.search).toHaveBeenCalledTimes(2);
  });

  it('não tem botão Pesquisar; mostra avatar, dados de reconhecimento e paginação', async () => {
    const { fixture, el } = render();
    await fixture.whenStable();
    fixture.detectChanges();
    const buttons = [...el.querySelectorAll('button')].map((b) => b.textContent?.trim());
    expect(buttons).not.toContain('Pesquisar');
    const row = el.querySelector('tbody tr')!.textContent!.replace(/\s+/g, ' ');
    expect(el.querySelector('.avatar')?.textContent?.trim()).toBe('AS');
    expect(row).toContain('Ana Silva');
    expect(row).toContain('Processo 000001');
    expect(row).toContain('Cartão CS-1');
    expect(row).toContain('O+');
    expect(row).toContain('Luanda');
    expect(el.querySelector('.total-badge')?.textContent).toContain('1 registados');
    // A paginação aparece mesmo com uma só página.
    expect(el.querySelector('.pager__total')?.textContent?.replace(/\s+/g, ' ')).toContain(
      '1 paciente(s)',
    );
    expect(el.querySelector('.pager__info')?.textContent?.replace(/\s+/g, ' ')).toContain(
      'Página 1 de 1',
    );
  });

  it('muda o número de pacientes por página e volta à primeira', async () => {
    const { fixture, service, el } = render();
    await fixture.whenStable();
    fixture.detectChanges();
    const select = el.querySelector<HTMLSelectElement>('.pager__size select')!;
    select.value = '50';
    select.dispatchEvent(new Event('change'));
    expect(service.search).toHaveBeenLastCalledWith(expect.objectContaining({ size: 50, page: 0 }));
  });
});
