import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';

import { CallAnnouncer } from '../data/call-announcer';
import { CallBoard, CalledTicket, PRIORITY_LABELS, TriagePriority } from '../data/triage.model';
import { TriageService } from '../data/triage.service';

/** Intervalo entre consultas ao servidor (ms). */
export const POLL_MS = 3000;
/** Quanto tempo a senha nova pisca (ms). */
const FLASH_MS = 6000;
const SOUND_KEY = 'ngola.callDisplay.sound';
/** Quantas chamadas anteriores e quantas senhas em espera cabem na coluna lateral. */
const HISTORY_SHOWN = 4;
const WAITING_SHOWN = 7;

/**
 * Ecrã de chamadas para o televisor da sala de espera (ecrã inteiro, sem menu). Mostra a senha
 * chamada em grande, as últimas chamadas e as senhas em espera; quando a enfermagem chama (ou chama
 * de novo) uma senha, toca um aviso e diz a senha em voz alta. Mostra senha, nome e
 * classificação; nunca queixas nem dados clínicos.
 */
@Component({
  selector: 'app-call-display',
  imports: [DatePipe],
  templateUrl: './call-display.html',
  styleUrl: './call-display.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(click)': 'onAnyClick()' },
})
export class CallDisplay implements OnInit {
  private readonly triage = inject(TriageService);
  private readonly announcer = inject(CallAnnouncer);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly board = signal<CallBoard | null>(null);
  protected readonly offline = signal(false);
  protected readonly now = signal(new Date());
  /** Senha em destaque: a última anunciada (ou a última chamada, ao abrir o ecrã). */
  protected readonly highlighted = signal<CalledTicket | null>(null);
  protected readonly flashing = signal(false);
  protected readonly soundOn = signal(readSoundPreference());
  protected readonly soundUnlocked = signal(false);
  protected readonly priorityLabels = PRIORITY_LABELS;

  protected readonly current = computed(
    () => this.highlighted() ?? this.board()?.recent[0] ?? null,
  );
  protected readonly history = computed(() => {
    const current = this.current();
    return (this.board()?.recent ?? []).filter((t) => t.id !== current?.id).slice(0, HISTORY_SHOWN);
  });
  protected readonly waitingShown = computed(() =>
    (this.board()?.waiting ?? []).slice(0, WAITING_SHOWN),
  );
  protected readonly waitingHidden = computed(
    () => (this.board()?.waiting.length ?? 0) - this.waitingShown().length,
  );
  protected readonly needsTap = computed(() => this.soundOn() && !this.soundUnlocked());

  /** Última contagem de chamadas vista por senha (para detectar chamadas e repetições novas). */
  private readonly seen = new Map<string, number>();
  private firstLoad = true;
  private readonly pending: CalledTicket[] = [];
  private announcing = false;
  private inFlight = false;
  private flashTimer?: ReturnType<typeof setTimeout>;
  private wakeLock: { release(): Promise<void> } | null = null;

  ngOnInit(): void {
    this.poll();
    const poll = setInterval(() => this.poll(), POLL_MS);
    const clock = setInterval(() => this.now.set(new Date()), 1000);
    this.keepScreenOn();
    this.destroyRef.onDestroy(() => {
      clearInterval(poll);
      clearInterval(clock);
      clearTimeout(this.flashTimer);
      void this.wakeLock?.release().catch(() => undefined);
    });
  }

  protected label(p: TriagePriority): string {
    return PRIORITY_LABELS[p].split(' · ')[0];
  }

  protected async toggleSound(event: Event): Promise<void> {
    event.stopPropagation();
    const on = !this.soundOn();
    this.soundOn.set(on);
    writeSoundPreference(on);
    if (on) await this.unlockSound();
  }

  protected toggleFullscreen(event: Event): void {
    event.stopPropagation();
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }

  /** Qualquer clique no ecrã serve de gesto para o browser deixar tocar som. */
  protected onAnyClick(): void {
    if (this.needsTap()) void this.unlockSound();
  }

  private async unlockSound(): Promise<void> {
    try {
      await this.announcer.unlock();
      this.soundUnlocked.set(this.announcer.unlocked || !this.announcer.supported);
    } catch {
      this.soundUnlocked.set(false);
    }
  }

  private poll(): void {
    if (this.inFlight) return;
    this.inFlight = true;
    this.triage.calls().subscribe({
      next: (b) => {
        this.inFlight = false;
        this.offline.set(false);
        this.board.set(b);
        this.detectNewCalls(b.recent);
      },
      error: () => {
        this.inFlight = false;
        this.offline.set(true);
      },
    });
  }

  /** Senhas chamadas (ou chamadas de novo) desde a última consulta, por ordem de chamada. */
  private detectNewCalls(recent: CalledTicket[]): void {
    const fresh = recent.filter((t) => this.seen.get(t.id) !== t.callCount);
    recent.forEach((t) => this.seen.set(t.id, t.callCount));
    if (this.firstLoad) {
      // Ao abrir o ecrã não se anuncia o que já tinha sido chamado.
      this.firstLoad = false;
      return;
    }
    fresh.sort((a, b) => a.calledAt.localeCompare(b.calledAt)).forEach((t) => this.pending.push(t));
    void this.drain();
  }

  private async drain(): Promise<void> {
    if (this.announcing) return;
    this.announcing = true;
    while (this.pending.length > 0) {
      const ticket = this.pending.shift()!;
      this.highlight(ticket);
      if (this.soundOn() && this.soundUnlocked()) {
        await this.announcer.announce(spokenText(ticket)).catch(() => undefined);
      }
      if (this.pending.length > 0) await wait(1500);
    }
    this.announcing = false;
  }

  private highlight(ticket: CalledTicket): void {
    this.highlighted.set(ticket);
    this.flashing.set(true);
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => this.flashing.set(false), FLASH_MS);
  }

  /** Evita que o televisor apague o ecrã (quando o browser o permite). */
  private keepScreenOn(): void {
    const nav = navigator as Navigator & {
      wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> };
    };
    nav.wakeLock
      ?.request('screen')
      .then((lock) => (this.wakeLock = lock))
      .catch(() => undefined);
  }
}

/** O que a voz diz. */
export function spokenText(t: CalledTicket): string {
  const again = t.callCount > 1 ? 'Chamada repetida. ' : '';
  return `${again}Senha número ${t.queueNumber}. Por favor, dirija-se ao atendimento.`;
}

function readSoundPreference(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

function writeSoundPreference(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    /* sem armazenamento: fica só nesta sessão */
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
