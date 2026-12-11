import { Component, computed, inject } from '@angular/core';
import { CurrencyPipe, PercentPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Store } from '../core/store';
import { Alertas } from '../core/alertas';
import {
  comprometidoNoMes,
  entradasDoMes,
  fatura,
  faturaAberta,
  totalInvestido,
  mesDe,
  porCategoria,
  rendaReferencia,
  resumoPote,
  rotuloMes,
  saidasDoMes,
  somarMeses,
} from '../core/finance';
import { corCategoria, iconeCategoria } from '../core/models';
import { Medidor } from '../shared/medidor';

@Component({
  selector: 'app-resumo',
  imports: [CurrencyPipe, PercentPipe, RouterLink, MatButtonModule, MatIconModule, Medidor],
  templateUrl: './resumo.html',
  styleUrl: './resumo.scss',
})
export class Resumo {
  readonly store = inject(Store);
  readonly alertas = inject(Alertas);

  readonly nomeMes = computed(() => rotuloMes(this.store.mes(), true));

  readonly saidas = computed(() => saidasDoMes(this.store.estado(), this.store.mes()));
  readonly totalSaidas = computed(() => this.saidas().reduce((t, i) => t + i.valor, 0));
  readonly totalEntradas = computed(() => entradasDoMes(this.store.estado(), this.store.mes()));
  readonly sobra = computed(() => this.totalEntradas() - this.totalSaidas());

  readonly categorias = computed(() => {
    const total = this.totalSaidas() || 1;
    return porCategoria(this.saidas()).map((c) => ({
      ...c,
      pct: c.valor / total,
      cor: corCategoria(c.categoria),
      icone: iconeCategoria(c.categoria),
    }));
  });
  readonly maiorCategoria = computed(() => this.categorias()[0]);
  readonly outrasCategorias = computed(() => this.categorias().slice(1, 6));

  /** Seis meses: cinco anteriores e o atual, para o gráfico de entradas e saídas. */
  readonly meses = computed(() => {
    const s = this.store.estado();
    const atual = this.store.mes();
    const lista = Array.from({ length: 6 }, (_, i) => somarMeses(atual, i - 5)).map((m) => ({
      mes: m,
      rotulo: rotuloMes(m),
      entrou: entradasDoMes(s, m),
      saiu: saidasDoMes(s, m).reduce((t, i) => t + i.valor, 0),
      atual: m === atual,
    }));
    const max = Math.max(1, ...lista.flatMap((x) => [x.entrou, x.saiu]));
    return lista.map((x) => ({ ...x, hEntrou: (x.entrou / max) * 100, hSaiu: (x.saiu / max) * 100 }));
  });

  readonly faturas = computed(() => {
    const s = this.store.estado();
    return s.cartoes.map((c) => fatura(s, c, faturaAberta(c, this.store.hoje())));
  });

  readonly potes = computed(() =>
    this.store.estado().potes.filter((p) => p.limiteMensal > 0).map((p) => resumoPote(p, this.store.hoje())),
  );

  readonly investido = computed(() => {
    const s = this.store.estado();
    const mes = this.store.mes();
    const doMes = s.aportes.filter((a) => mesDe(a.data) === mes).reduce((t, a) => t + a.valor, 0);
    const fatia = s.divisao.find((f) => f.id === 'inv' || /invest/i.test(f.nome));
    const base = entradasDoMes(s, mes) || s.config.rendaMensal;
    const planejado = fatia ? (base * fatia.percentual) / 100 : 0;
    return { total: totalInvestido(s), doMes, planejado };
  });

  rotuloMesLongo(m: string) {
    return rotuloMes(m, true);
  }

  readonly comprometido = computed(() => {
    const s = this.store.estado();
    const prox = somarMeses(this.store.mes(), 1);
    const c = comprometidoNoMes(s, prox);
    const renda = rendaReferencia(s, this.store.mes());
    return { ...c, renda, pct: renda ? c.total / renda : 0, nomeMes: rotuloMes(prox, true) };
  });
}
