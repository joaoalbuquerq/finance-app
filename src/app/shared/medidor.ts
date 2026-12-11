import { Component, computed, input } from '@angular/core';

/** Barra de consumo com marcas nos pontos de aviso e perigo. Muda de cor conforme a faixa. */
@Component({
  selector: 'app-medidor',
  template: `
    <div class="trilho" role="meter" [attr.aria-valuenow]="pctArred()" aria-valuemin="0" aria-valuemax="100"
      [attr.aria-label]="rotulo()" [class]="'trilho faixa-' + faixa()">
      <div class="preenchido" [style.width.%]="largura()"></div>
      <span class="marca" [style.left.%]="posAviso()" title="Aviso em {{ aviso() }}%"></span>
      <span class="marca" [style.left.%]="posPerigo()" title="Perigo em {{ perigo() }}%"></span>
    </div>
    @if (legenda()) {
      <div class="legenda">
        <span>{{ pctArred() }}% da meta</span>
        <span class="marcas">alertas em {{ aviso() }}% e {{ perigo() }}%</span>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .trilho { position: relative; height: 12px; border-radius: 6px; background: var(--trilho); overflow: hidden; }
    .preenchido { height: 100%; border-radius: 6px; transition: width .5s cubic-bezier(.2,.8,.2,1), background-color .3s; }
    .faixa-ok .preenchido { background: var(--verde); }
    .faixa-aviso .preenchido { background: var(--amarelo); }
    .faixa-perigo .preenchido { background: var(--laranja); }
    .faixa-estourou .preenchido { background: var(--perigo); }
    .faixa-estourou { box-shadow: 0 0 0 1px var(--perigo); }
    .marca { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--fundo); opacity: .9; }
    .legenda { display: flex; justify-content: space-between; margin-top: 6px; font-size: .75rem; color: var(--texto-2); font-variant-numeric: tabular-nums; }
    .marcas { opacity: .7; }
    @media (prefers-reduced-motion: reduce) { .preenchido { transition: none; } }
  `,
})
export class Medidor {
  readonly pct = input.required<number>();
  readonly aviso = input(70);
  readonly perigo = input(90);
  readonly legenda = input(false);
  readonly rotulo = input('Consumo');

  /** A escala vai até 100% ou até o valor, se passar; assim o estouro aparece. */
  private escala = computed(() => Math.max(100, this.pct()));
  readonly largura = computed(() => (Math.max(0, this.pct()) / this.escala()) * 100);
  readonly posAviso = computed(() => (this.aviso() / this.escala()) * 100);
  readonly posPerigo = computed(() => (this.perigo() / this.escala()) * 100);
  readonly pctArred = computed(() => Math.round(this.pct()));
  readonly faixa = computed(() => {
    const p = this.pct();
    if (p > 100) return 'estourou';
    if (p >= this.perigo()) return 'perigo';
    if (p >= this.aviso()) return 'aviso';
    return 'ok';
  });
}
