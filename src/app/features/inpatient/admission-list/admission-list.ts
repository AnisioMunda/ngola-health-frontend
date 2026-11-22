import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { toApiError } from '../../../core/http/api-error';
import { Page } from '../../../core/http/page';
import { initialsOf } from '../../../shared/search-picker/search-picker';
import { TablePager } from '../../../shared/ui/table-pager/table-pager';
import { ADMISSION_STATUS_LABELS, Admission, AdmissionStatus, Ward } from '../data/inpatient.model';
import { InpatientService } from '../data/inpatient.service';

/** Internamentos (por omissão, os activos), filtráveis por enfermaria e estado. */
@Component({
  selector: 'app-admission-list',
  imports: [FormsModule, RouterLink, DatePipe, TablePager],
  templateUrl: './admission-list.html',
  styleUrl: './admission-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdmissionList implements OnInit {
  private readonly inpatient = inject(InpatientService);

  protected readonly statuses = ADMISSION_STATUS_LABELS;
  private readonly router = inject(Router);
  protected readonly tabs: { value: AdmissionStatus | ''; label: string }[] = [
    { value: 'ACTIVE', label: 'Internados' },
    { value: 'DISCHARGED', label: 'Com alta' },
    { value: 'CANCELLED', label: 'Anulados' },
    { value: '', label: 'Todos' },
  ];
  protected readonly wards = signal<Ward[]>([]);
  protected readonly result = signal<Page<Admission> | null>(null);
  protected readonly error = signal<string | null>(null);
  protected status: AdmissionStatus | '' = 'ACTIVE';
  protected wardId = '';
  private pageSize = 20;

  protected setStatus(status: AdmissionStatus | ''): void {
    if (this.status === status) return;
    this.status = status;
    this.load(0);
  }

  protected setPageSize(size: number): void {
    this.pageSize = size;
    this.load(0);
  }

  protected initials(name: string): string {
    return initialsOf(name);
  }

  /** A linha inteira abre o internamento (excepto ligações e botões). */
  protected openRow(a: Admission, event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a, button')) return;
    void this.router.navigate(['/inpatient/admissions', a.id]);
  }

  ngOnInit(): void {
    this.inpatient.wards(true).subscribe({ next: (w) => this.wards.set(w) });
    this.load(0);
  }

  protected load(page: number): void {
    this.error.set(null);
    this.inpatient
      .admissions({
        status: this.status || null,
        wardId: this.wardId || null,
        page,
        size: this.pageSize,
      })
      .subscribe({
        next: (p) => this.result.set(p),
        error: (err: unknown) => this.error.set(toApiError(err).message),
      });
  }
}
