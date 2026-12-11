import { Component, computed, inject, input } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Store } from '../core/store';
import { arred, mesDe, resumoPote, uid } from '../core/finance';
import { abrirForm } from './form-dialog';

/** Pote com saldo diário que acumula: hero do dia, calendário do mês e lançamentos. */
@Component({
  selector: 'app-pote-view',
  imports: [CurrencyPipe, DatePipe, MatButtonModule, MatIconModule],
  template: `
    @if (r(); as r) {
      @if (!r.pote.limiteMensal) {
        <div class="vazio">
          <p>Defina quanto você quer gastar com {{ r.pote.nome.toLowerCase() }} por mês. O valor é dividido pelos dias e o que você não gastar passa para o dia seguinte.</p>
          <button mat-flat-button (click)="definirLimite()">Definir valor mensal</button>
        </div>
      } @else {
        <section class="hoje" [class.negativo]="r.disponivelHoje < 0">
          <p class="hoje__rotulo">Pode gastar hoje</p>
          <p class="hoje__valor">{{ r.disponivelHoje | currency }}</p>
          <p class="hoje__conta">
            {{ r.porDia | currency }} do dia
            @if (r.acumulado > 0) { + {{ r.acumulado | currency }} que sobrou dos dias anteriores }
            @if (r.acumulado < 0) { menos {{ -r.acumulado | currency }} gastos além do ritmo }
          </p>
          <button mat-flat-button class="hoje__acao" (click)="lancar()">
            <mat-icon>add</mat-icon> Lançar gasto
          </button>
        </section>

        <div class="numeros">
          <div><span>Mensal</span><strong>{{ r.pote.limiteMensal | currency }}</strong></div>
          <div><span>Gasto no mês</span><strong>{{ r.gastoMes | currency }}</strong></div>
          <div><span>Resta no mês</span><strong [class.ruim]="r.restanteMes < 0">{{ r.restanteMes | currency }}</strong></div>
        </div>

        <div class="cal" role="list" aria-label="Dias do mês">
          @for (d of offset(); track $index) { <span class="cal__vazio"></span> }
          @for (d of r.dias; track d.dia) {
            <span role="listitem" class="cal__dia" [class]="'cal__dia s-' + d.status"
              [attr.aria-label]="d.dia + ': ' + (d.gasto ? (d.gasto | currency) : 'sem gasto')">
              {{ d.dia }}
            </span>
          }
        </div>
        <div class="cal__legenda">
          <span><i class="s-livre"></i>sem gasto</span>
          <span><i class="s-dentro"></i>dentro da cota</span>
          <span><i class="s-acima"></i>acima da cota</span>
        </div>

        <div class="lista">
          <div class="lista__topo">
            <h3>Lançamentos do mês</h3>
            <button mat-button (click)="definirLimite()">Alterar valor</button>
          </div>
          @for (g of gastosMes(); track g.id) {
            <button class="linha" (click)="editar(g.id)">
              <span class="linha__data">{{ g.data | date: 'dd/MM' }}</span>
              <span class="linha__desc">{{ g.descricao }}</span>
              <span class="linha__valor">{{ g.valor | currency }}</span>
            </button>
          } @empty {
            <p class="nada">Nenhum gasto neste mês ainda.</p>
          }
        </div>
      }
    }
  `,
  styleUrl: './pote-view.scss',
})
export class PoteView {
  private store = inject(Store);
  private dialog = inject(MatDialog);
  readonly poteId = input.required<string>();

  readonly pote = computed(() => this.store.estado().potes.find((p) => p.id === this.poteId()));
  readonly r = computed(() => {
    const p = this.pote();
    return p ? resumoPote(p, this.store.hoje()) : null;
  });
  readonly gastosMes = computed(() =>
    (this.pote()?.gastos ?? []).filter((g) => mesDe(g.data) === this.store.mes()).sort((a, b) => b.data.localeCompare(a.data)),
  );
  /** Espaços antes do dia 1 para alinhar o calendário (semana começa no domingo). */
  readonly offset = computed(() => {
    const [a, m] = this.store.mes().split('-').map(Number);
    return Array(new Date(a, m - 1, 1).getDay());
  });

  async definirLimite() {
    const p = this.pote()!;
    const v = await abrirForm(this.dialog, {
      titulo: `Valor mensal de ${p.nome}`,
      acao: 'Salvar',
      campos: [{ chave: 'limite', rotulo: 'Valor por mês', tipo: 'dinheiro', valor: p.limiteMensal || '', min: 0 }],
    });
    if (v && v !== 'excluir') this.store.alterar((s) => (s.potes.find((x) => x.id === p.id)!.limiteMensal = arred(v['limite'])));
  }

  async lancar() {
    const p = this.pote()!;
    const v = await abrirForm(this.dialog, {
      titulo: `Gasto em ${p.nome}`,
      acao: 'Lançar',
      campos: [
        { chave: 'valor', rotulo: 'Valor', tipo: 'dinheiro', min: 0.01 },
        { chave: 'descricao', rotulo: 'Descrição', tipo: 'texto', valor: p.nome, obrigatorio: false },
        { chave: 'data', rotulo: 'Data', tipo: 'data', valor: this.store.hoje() },
      ],
    });
    if (v && v !== 'excluir')
      this.store.alterar((s) =>
        s.potes.find((x) => x.id === p.id)!.gastos.push({ id: uid(), valor: arred(v['valor']), descricao: v['descricao'] || p.nome, data: v['data'] }),
      );
  }

  async editar(id: string) {
    const p = this.pote()!;
    const g = p.gastos.find((x) => x.id === id)!;
    const v = await abrirForm(this.dialog, {
      titulo: 'Editar gasto',
      acao: 'Salvar',
      excluir: true,
      campos: [
        { chave: 'valor', rotulo: 'Valor', tipo: 'dinheiro', valor: g.valor, min: 0.01 },
        { chave: 'descricao', rotulo: 'Descrição', tipo: 'texto', valor: g.descricao, obrigatorio: false },
        { chave: 'data', rotulo: 'Data', tipo: 'data', valor: g.data },
      ],
    });
    if (!v) return;
    this.store.alterar((s) => {
      const pote = s.potes.find((x) => x.id === p.id)!;
      if (v === 'excluir') pote.gastos = pote.gastos.filter((x) => x.id !== id);
      else Object.assign(pote.gastos.find((x) => x.id === id)!, { valor: arred(v['valor']), descricao: v['descricao'] || p.nome, data: v['data'] });
    });
  }
}
