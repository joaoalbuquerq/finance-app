import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule, MatIconRegistry } from '@angular/material/icon';
import { Alertas } from './core/alertas';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule],
  template: `
    <main><router-outlet /></main>
    <nav class="nav" aria-label="Navegação principal">
      @for (i of itens; track i.rota) {
        <a class="nav__item" [routerLink]="i.rota" routerLinkActive="ativo"
          [routerLinkActiveOptions]="{ exact: i.rota === '/' }" #rla="routerLinkActive"
          [attr.aria-current]="rla.isActive ? 'page' : null">
          <span class="nav__icone">
            <mat-icon>{{ i.icone }}</mat-icon>
            @if (i.rota === '/' && urgentes() > 0) { <span class="nav__badge">{{ urgentes() }}</span> }
          </span>
          <span class="nav__rotulo">{{ i.rotulo }}</span>
        </a>
      }
    </nav>
  `,
  styles: `
    .nav {
      position: fixed; left: 50%; transform: translateX(-50%);
      bottom: calc(var(--seguro-baixo) + 12px);
      width: min(calc(100% - 24px), 520px);
      display: grid; grid-template-columns: repeat(6, 1fr);
      padding: 5px; border-radius: 24px;
      background: rgba(22, 15, 34, 0.86);
      backdrop-filter: blur(18px) saturate(1.4); -webkit-backdrop-filter: blur(18px) saturate(1.4);
      border: 1px solid var(--linha);
      z-index: 10;
    }
    .nav__item {
      display: flex; flex-direction: column; align-items: center; gap: 2px;
      padding: 8px 0 6px; border-radius: 18px;
      color: var(--texto-2); text-decoration: none; font-size: .65rem; font-weight: 600; min-width: 0;
      transition: background-color .2s, color .2s;
    }
    .nav__item.ativo { background: var(--roxo); color: #13002e; }
    .nav__icone { position: relative; height: 24px; }
    .nav__item.ativo mat-icon { font-variation-settings: 'FILL' 1; }
    .nav__badge {
      position: absolute; top: -4px; right: -10px; min-width: 16px; height: 16px; padding: 0 4px;
      border-radius: 8px; background: var(--amarelo); color: #000;
      font-size: .625rem; line-height: 16px; text-align: center; font-weight: 800;
    }
  `,
})
export class App {
  private alertas = inject(Alertas);
  readonly urgentes = computed(() => this.alertas.lista().filter((a) => a.nivel !== 'info').length);
  readonly itens = [
    { rota: '/', rotulo: 'Resumo', icone: 'donut_large' },
    { rota: '/cartoes', rotulo: 'Cartões', icone: 'credit_card' },
    { rota: '/contas', rotulo: 'Contas', icone: 'receipt_long' },
    { rota: '/almoco', rotulo: 'Almoço', icone: 'lunch_dining' },
    { rota: '/metas', rotulo: 'Mor <3', icone: 'favorite' },
    { rota: '/divisao', rotulo: 'Divisão', icone: 'pie_chart' },
  ];

  constructor() {
    inject(MatIconRegistry).setDefaultFontSetClass('material-symbols-rounded');
  }
}
