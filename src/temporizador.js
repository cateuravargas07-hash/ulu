'use strict';

/**
 * Cuenta atrás hasta el próximo descanso. Trabaja con una hora de fin en vez
 * de restar segundos, así no se desvía aunque el tick llegue tarde o el PC
 * se suspenda.
 */
class Temporizador {
  constructor(intervaloMs, ahora = Date.now) {
    this.ahora = ahora;
    this.intervaloMs = intervaloMs;
    this.pausado = false;
    this.fin = ahora() + intervaloMs;
    this.restantePausa = 0;
  }

  restante() {
    return Math.max(0, this.pausado ? this.restantePausa : this.fin - this.ahora());
  }

  /** 0 = recién descansado, 1 = toca descansar. */
  progreso() {
    return Math.min(1, Math.max(0, 1 - this.restante() / this.intervaloMs));
  }

  vencido() {
    return !this.pausado && this.restante() === 0;
  }

  pausar() {
    if (this.pausado) return;
    this.restantePausa = this.restante();
    this.pausado = true;
  }

  reanudar() {
    if (!this.pausado) return;
    this.fin = this.ahora() + this.restantePausa;
    this.pausado = false;
  }

  /** Vuelve a empezar la cuenta (por defecto, un intervalo completo). */
  reiniciar(ms = this.intervaloMs) {
    this.fin = this.ahora() + ms;
    if (this.pausado) this.restantePausa = ms;
  }

  cambiarIntervalo(ms) {
    this.intervaloMs = ms;
    this.reiniciar();
  }
}

module.exports = { Temporizador };
