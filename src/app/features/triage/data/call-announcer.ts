import { Injectable } from '@angular/core';

/** Duração aproximada do toque antes de a voz começar (ms). */
const CHIME_MS = 1300;

/**
 * Som e voz do ecrã de chamadas: um toque de dois tons ("ding-dong") seguido da senha dita em
 * português. Os browsers só deixam tocar som depois de um gesto do utilizador, por isso o ecrã
 * chama {@link unlock} no primeiro clique.
 */
@Injectable({ providedIn: 'root' })
export class CallAnnouncer {
  private audio: AudioContext | null = null;

  get supported(): boolean {
    return typeof window !== 'undefined' && 'AudioContext' in window;
  }

  get unlocked(): boolean {
    return this.audio?.state === 'running';
  }

  /** Activa o som (tem de ser chamado num clique ou toque). */
  async unlock(): Promise<void> {
    if (!this.supported) return;
    this.audio ??= new AudioContext();
    await this.audio.resume();
    // Algumas plataformas só libertam a voz depois de uma primeira fala, também num gesto.
    if ('speechSynthesis' in window) {
      const silent = new SpeechSynthesisUtterance(' ');
      silent.volume = 0;
      window.speechSynthesis.speak(silent);
    }
  }

  /** Toca o aviso e diz a frase; resolve quando a voz termina (ou ao fim de um tempo máximo). */
  async announce(text: string): Promise<void> {
    this.chime();
    await wait(CHIME_MS);
    await this.speak(text);
  }

  private chime(): void {
    const ctx = this.audio;
    if (!ctx || ctx.state !== 'running') return;
    const start = ctx.currentTime + 0.05;
    // Dois tons descendentes (Mi5 → Dó5), suaves no início e no fim.
    [
      [659.25, 0],
      [523.25, 0.55],
    ].forEach(([freq, offset]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = start + offset;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.35, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  private speak(text: string): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return Promise.resolve();
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(synth.getVoices());
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? 'pt-PT';
    utterance.rate = 0.92;
    return new Promise((resolve) => {
      const done = () => resolve();
      utterance.onend = done;
      utterance.onerror = done;
      // Nunca prender a fila se o browser não avisar o fim da fala.
      setTimeout(done, 8000);
      synth.speak(utterance);
    });
  }
}

/** Voz de Portugal, senão qualquer voz portuguesa (Brasil, Angola…). */
function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return (
    voices.find((v) => v.lang.toLowerCase() === 'pt-pt') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('pt'))
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
