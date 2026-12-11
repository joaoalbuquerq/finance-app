import { Injectable, computed, effect, signal } from '@angular/core';
import { AppState, POTE_ALMOCO } from './models';
import { hojeIso, mesAtual, somarMeses, uid } from './finance';

const CHAVE = 'sobra:v1';

export function estadoInicial(): AppState {
  return {
    versao: 1,
    config: { rendaMensal: 0, faturaAviso: 70, faturaPerigo: 90, parcelasMaxPct: 30, comprometidoMaxPct: 60, investidoInicial: 0 },
    cartoes: [],
    lancamentos: [],
    assinaturas: [],
    contas: [],
    potes: [
      { id: POTE_ALMOCO, nome: 'Almoço', icone: 'lunch_dining', categoria: 'Alimentação', limiteMensal: 0, gastos: [] },
      { id: 'mor', nome: 'Saídas com mor <3', icone: 'favorite', categoria: 'Lazer', limiteMensal: 0, gastos: [] },
    ],
    entradas: [],
    divisao: [
      { id: 'inv', nome: 'Investimento', percentual: 20, cor: '#4BE39A' },
      { id: 'contas', nome: 'Contas', percentual: 80, cor: '#9D6BFF' },
    ],
    aportes: [],
  };
}

function carregar(): AppState {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return estadoInicial();
    const s = JSON.parse(bruto) as AppState;
    return { ...estadoInicial(), ...s, config: { ...estadoInicial().config, ...s.config } };
  } catch {
    return estadoInicial();
  }
}

@Injectable({ providedIn: 'root' })
export class Store {
  private readonly _estado = signal<AppState>(carregar());
  readonly estado = this._estado.asReadonly();

  /** Data de hoje; atualizada quando o app volta para a frente (PWA fica aberto por dias). */
  readonly hoje = signal(hojeIso());
  readonly mes = computed(() => this.hoje().slice(0, 7));

  readonly vazio = computed(() => {
    const s = this._estado();
    return !s.cartoes.length && !s.assinaturas.length && !s.contas.length && !s.entradas.length && !s.config.rendaMensal;
  });

  constructor() {
    effect(() => localStorage.setItem(CHAVE, JSON.stringify(this._estado())));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.hoje.set(hojeIso());
    });
    navigator.storage?.persist?.();
  }

  alterar(fn: (rascunho: AppState) => void): void {
    const r = structuredClone(this._estado());
    fn(r);
    this._estado.set(r);
  }

  substituir(s: AppState): void {
    this._estado.set({ ...estadoInicial(), ...s, config: { ...estadoInicial().config, ...s.config } });
  }

  exportar(): string {
    return JSON.stringify(this._estado(), null, 2);
  }

  carregarExemplo(): void {
    const m = mesAtual();
    const hoje = hojeIso();
    const dia = (mes: string, d: number) => `${mes}-${String(d).padStart(2, '0')}`;
    const ant = somarMeses(m, -1);
    const diaHoje = Number(hoje.slice(8, 10));
    const s = estadoInicial();
    s.config.rendaMensal = 7800;
    s.config.investidoInicial = 12000;
    s.aportes = [
      { id: uid(), descricao: 'Aporte do mês', valor: 1560, data: dia(somarMeses(m, -2), 6) },
      { id: uid(), descricao: 'Aporte do mês', valor: 1740, data: dia(ant, 6) },
    ];
    s.cartoes = [
      { id: 'nu', nome: 'Roxinho', cor: '#9D6BFF', diaFechamento: 3, diaVencimento: 10, limiteGasto: 2500 },
      { id: 'inter', nome: 'Laranja', cor: '#FFD43B', diaFechamento: 25, diaVencimento: 5, limiteGasto: 1200 },
    ];
    const l = (cartaoId: string, descricao: string, valor: number, categoria: string, data: string, parcelas = 1) =>
      s.lancamentos.push({ id: uid(), cartaoId, descricao, valor, categoria, data, parcelas });
    l('nu', 'Notebook', 4800, 'Compras', dia(somarMeses(m, -3), 12), 10);
    l('nu', 'Passagem aérea', 1350, 'Viagem', dia(ant, 20), 3);
    l('nu', 'Mercado do mês', 640.5, 'Mercado', dia(ant, 28));
    l('nu', 'Farmácia', 89.9, 'Saúde', dia(m, 1));
    l('nu', 'Combustível', 230, 'Transporte', dia(ant, 22));
    l('inter', 'Tênis', 599.9, 'Compras', dia(ant, 26), 4);
    l('inter', 'Restaurante japonês', 186, 'Alimentação', dia(m, Math.max(1, diaHoje - 2)));
    l('inter', 'Uber', 48.7, 'Transporte', dia(m, Math.max(1, diaHoje - 1)));
    s.assinaturas = [
      { id: uid(), nome: 'Netflix', valor: 59.9, categoria: 'Assinaturas', diaCobranca: 8, cartaoId: 'nu', ativa: true, inicio: somarMeses(m, -14), historico: [{ data: dia(somarMeses(m, -14), 8), valor: 44.9 }, { data: dia(ant, 8), valor: 59.9 }] },
      { id: uid(), nome: 'Spotify', valor: 21.9, categoria: 'Assinaturas', diaCobranca: 15, cartaoId: 'inter', ativa: true, inicio: somarMeses(m, -30), historico: [{ data: dia(somarMeses(m, -30), 15), valor: 21.9 }] },
      { id: uid(), nome: 'Academia', valor: 129.9, categoria: 'Saúde', diaCobranca: 5, cartaoId: null, ativa: true, inicio: somarMeses(m, -6), historico: [{ data: dia(somarMeses(m, -6), 5), valor: 119.9 }, { data: dia(m, 1), valor: 129.9 }] },
      { id: uid(), nome: 'iCloud', valor: 4.9, categoria: 'Assinaturas', diaCobranca: 20, cartaoId: 'nu', ativa: true, inicio: somarMeses(m, -20), historico: [{ data: dia(somarMeses(m, -20), 20), valor: 4.9 }] },
    ];
    s.contas = [
      { id: uid(), nome: 'Aluguel', valor: 1900, categoria: 'Moradia', diaVencimento: 10, tipo: 'fixa', inicio: somarMeses(m, -12), totalParcelas: null, pagos: [ant] },
      { id: uid(), nome: 'Financiamento do carro', valor: 1150, categoria: 'Transporte', diaVencimento: 15, tipo: 'financiamento', inicio: somarMeses(m, -18), totalParcelas: 48, pagos: [ant] },
      { id: uid(), nome: 'Internet', valor: 119.9, categoria: 'Moradia', diaVencimento: Math.min(28, diaHoje + 2), tipo: 'fixa', inicio: somarMeses(m, -8), totalParcelas: null, pagos: [] },
    ];
    s.entradas = [
      { id: uid(), descricao: 'Salário', valor: 7800, data: dia(somarMeses(m, -2), 5) },
      { id: uid(), descricao: 'Salário', valor: 7800, data: dia(ant, 5) },
      { id: uid(), descricao: 'Freela', valor: 900, data: dia(ant, 18) },
      { id: uid(), descricao: 'Salário', valor: 7800, data: dia(m, 1) },
    ];
    const almoco = s.potes[0];
    almoco.limiteMensal = 900;
    const mor = s.potes[1];
    mor.limiteMensal = 600;
    for (let d = 1; d < diaHoje; d++) {
      if (d % 7 === 0 || d % 7 === 6) continue;
      if (d % 3 === 0) continue;
      almoco.gastos.push({ id: uid(), data: dia(m, d), valor: [27, 34.5, 22, 41][d % 4], descricao: 'Almoço' });
    }
    if (diaHoje > 4) mor.gastos.push({ id: uid(), data: dia(m, 2), valor: 140, descricao: 'Cinema e jantar' });
    if (diaHoje > 9) mor.gastos.push({ id: uid(), data: dia(m, 8), valor: 95, descricao: 'Barzinho' });
    this.substituir(s);
  }
}
