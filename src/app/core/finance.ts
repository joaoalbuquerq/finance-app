import {
  AppState,
  Assinatura,
  Cartao,
  ContaMensal,
  Iso,
  Lancamento,
  Mes,
  Pote,
} from './models';

// ---------- datas ----------

export function hojeIso(d = new Date()): Iso {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function mesDe(data: Iso): Mes {
  return data.slice(0, 7);
}
export function mesAtual(): Mes {
  return mesDe(hojeIso());
}
export function somarMeses(mes: Mes, n: number): Mes {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export function diffMeses(de: Mes, ate: Mes): number {
  const [a1, m1] = de.split('-').map(Number);
  const [a2, m2] = ate.split('-').map(Number);
  return (a2 - a1) * 12 + (m2 - m1);
}
export function diasNoMes(mes: Mes): number {
  const [a, m] = mes.split('-').map(Number);
  return new Date(a, m, 0).getDate();
}
const NOMES_MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const NOMES_MES_LONGO = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
export function rotuloMes(mes: Mes, longo = false): string {
  const m = Number(mes.slice(5, 7)) - 1;
  return longo ? NOMES_MES_LONGO[m] : NOMES_MES[m];
}
export function arred(v: number): number {
  return Math.round(v * 100) / 100;
}

// ---------- cartões e parcelas ----------

/** Mês da fatura em que cai a primeira parcela, considerando o dia de fechamento. */
export function primeiraFatura(l: Lancamento, c: Cartao | undefined): Mes {
  return l.faturaInicial ?? primeiraFaturaPelaData(l, c);
}

/** Regra pela data: compra no dia do fechamento ou depois vai para a fatura seguinte. */
export function primeiraFaturaPelaData(l: Pick<Lancamento, 'data'>, c: Cartao | undefined): Mes {
  const dia = Number(l.data.slice(8, 10));
  const mes = mesDe(l.data);
  return c && dia >= c.diaFechamento ? somarMeses(mes, 1) : mes;
}

/** Fatura ainda aberta (a próxima a fechar) de um cartão. */
export function faturaAberta(c: Cartao, hoje: Iso = hojeIso()): Mes {
  return primeiraFaturaPelaData({ data: hoje }, c);
}

export interface ParcelaNoMes {
  lancamento: Lancamento;
  numero: number; // 1..n
  valor: number;
}

export function parcelaNoMes(l: Lancamento, c: Cartao | undefined, mes: Mes): ParcelaNoMes | null {
  const idx = diffMeses(primeiraFatura(l, c), mes);
  if (idx < 0 || idx >= l.parcelas) return null;
  return { lancamento: l, numero: idx + 1, valor: arred(l.valor / l.parcelas) };
}

export function assinaturaAtivaNoMes(a: Assinatura, mes: Mes): boolean {
  return a.ativa && diffMeses(a.inicio, mes) >= 0;
}

export interface Fatura {
  cartao: Cartao;
  mes: Mes;
  itens: { id: string; descricao: string; categoria: string; valor: number; detalhe: string; data: Iso | null; tipo: 'compra' | 'assinatura' }[];
  total: number;
  pct: number; // % da meta de gasto
}

export function fatura(s: AppState, cartao: Cartao, mes: Mes): Fatura {
  const itens: Fatura['itens'] = [];
  for (const l of s.lancamentos) {
    if (l.cartaoId !== cartao.id) continue;
    const p = parcelaNoMes(l, cartao, mes);
    if (!p) continue;
    itens.push({
      id: l.id,
      descricao: l.descricao,
      categoria: l.categoria,
      valor: p.valor,
      detalhe: l.parcelas > 1 ? `${p.numero} de ${l.parcelas}, ${l.parcelas - p.numero === 0 ? 'última' : `faltam ${l.parcelas - p.numero}`}` : '',
      data: l.data,
      tipo: 'compra',
    });
  }
  for (const a of s.assinaturas) {
    if (a.cartaoId !== cartao.id || !assinaturaAtivaNoMes(a, mes)) continue;
    itens.push({
      id: a.id,
      descricao: a.nome,
      categoria: a.categoria,
      valor: a.valor,
      detalhe: 'assinatura',
      data: null,
      tipo: 'assinatura',
    });
  }
  itens.sort((x, y) => (y.data ?? '').localeCompare(x.data ?? ''));
  const total = arred(itens.reduce((t, i) => t + i.valor, 0));
  const pct = cartao.limiteGasto > 0 ? (total / cartao.limiteGasto) * 100 : 0;
  return { cartao, mes, itens, total, pct };
}

/** Total das parcelas (compras com 2+ parcelas) que caem num mês, em todos os cartões. */
export function parcelasDoMes(s: AppState, mes: Mes): ParcelaNoMes[] {
  const out: ParcelaNoMes[] = [];
  for (const l of s.lancamentos) {
    if (l.parcelas < 2) continue;
    const c = s.cartoes.find((x) => x.id === l.cartaoId);
    const p = parcelaNoMes(l, c, mes);
    if (p) out.push(p);
  }
  return out;
}

export function parcelasRestantes(s: AppState, l: Lancamento, mes: Mes): number {
  const c = s.cartoes.find((x) => x.id === l.cartaoId);
  const idx = diffMeses(primeiraFatura(l, c), mes);
  return Math.max(0, Math.min(l.parcelas, l.parcelas - idx));
}

export function ultimaParcela(s: AppState, l: Lancamento): Mes {
  const c = s.cartoes.find((x) => x.id === l.cartaoId);
  return somarMeses(primeiraFatura(l, c), l.parcelas - 1);
}

// ---------- contas mensais ----------

export function contaAtivaNoMes(c: ContaMensal, mes: Mes): boolean {
  const d = diffMeses(c.inicio, mes);
  if (d < 0) return false;
  return c.totalParcelas == null || d < c.totalParcelas;
}
export function parcelaDaConta(c: ContaMensal, mes: Mes): number {
  return diffMeses(c.inicio, mes) + 1;
}

// ---------- potes diários ----------

export interface ResumoPote {
  pote: Pote;
  porDia: number;
  diasMes: number;
  diaHoje: number;
  gastoMes: number;
  gastoHoje: number;
  /** Quanto pode gastar hoje: cota acumulada até hoje menos o que já saiu. */
  disponivelHoje: number;
  /** Sobra acumulada até ontem. */
  acumulado: number;
  restanteMes: number;
  dias: { dia: number; data: Iso; gasto: number; status: 'futuro' | 'hoje' | 'livre' | 'dentro' | 'acima' }[];
}

export function resumoPote(p: Pote, hoje: Iso = hojeIso()): ResumoPote {
  const mes = mesDe(hoje);
  const diasMes = diasNoMes(mes);
  const diaHoje = Number(hoje.slice(8, 10));
  const porDia = p.limiteMensal / diasMes;
  const doMes = p.gastos.filter((g) => mesDe(g.data) === mes);
  const porData = new Map<string, number>();
  for (const g of doMes) porData.set(g.data, (porData.get(g.data) ?? 0) + g.valor);

  const gastoMes = arred(doMes.reduce((t, g) => t + g.valor, 0));
  const gastoAteHoje = arred(doMes.filter((g) => g.data <= hoje).reduce((t, g) => t + g.valor, 0));
  const gastoHoje = porData.get(hoje) ?? 0;
  const disponivelHoje = arred(porDia * diaHoje - gastoAteHoje);
  const acumulado = arred(porDia * (diaHoje - 1) - (gastoAteHoje - gastoHoje));

  const dias: ResumoPote['dias'] = [];
  for (let d = 1; d <= diasMes; d++) {
    const data = `${mes}-${String(d).padStart(2, '0')}`;
    const gasto = porData.get(data) ?? 0;
    let status: ResumoPote['dias'][number]['status'];
    if (d > diaHoje) status = 'futuro';
    else if (d === diaHoje) status = 'hoje';
    else if (gasto === 0) status = 'livre';
    else status = gasto <= porDia + 0.005 ? 'dentro' : 'acima';
    dias.push({ dia: d, data, gasto, status });
  }

  return {
    pote: p,
    porDia: arred(porDia),
    diasMes,
    diaHoje,
    gastoMes,
    gastoHoje,
    disponivelHoje,
    acumulado,
    restanteMes: arred(p.limiteMensal - gastoMes),
    dias,
  };
}

// ---------- visão do mês ----------

export interface SaidaItem {
  categoria: string;
  valor: number;
}

export function saidasDoMes(s: AppState, mes: Mes): SaidaItem[] {
  const out: SaidaItem[] = [];
  for (const c of s.cartoes) {
    for (const i of fatura(s, c, mes).itens) out.push({ categoria: i.categoria, valor: i.valor });
  }
  for (const a of s.assinaturas) {
    if (!a.cartaoId && assinaturaAtivaNoMes(a, mes)) out.push({ categoria: a.categoria, valor: a.valor });
  }
  for (const c of s.contas) {
    if (contaAtivaNoMes(c, mes)) out.push({ categoria: c.categoria, valor: c.valor });
  }
  for (const p of s.potes) {
    for (const g of p.gastos) if (mesDe(g.data) === mes) out.push({ categoria: p.categoria, valor: g.valor });
  }
  return out;
}

export function entradasDoMes(s: AppState, mes: Mes): number {
  return arred(s.entradas.filter((e) => mesDe(e.data) === mes).reduce((t, e) => t + e.valor, 0));
}

/** Renda usada nos cálculos de comprometimento: o que entrou no mês ou, se nada foi lançado, a renda mensal cadastrada. */
export function rendaReferencia(s: AppState, mes: Mes): number {
  return Math.max(entradasDoMes(s, mes), s.config.rendaMensal);
}

export function porCategoria(itens: SaidaItem[]): { categoria: string; valor: number }[] {
  const m = new Map<string, number>();
  for (const i of itens) m.set(i.categoria, (m.get(i.categoria) ?? 0) + i.valor);
  return [...m.entries()].map(([categoria, valor]) => ({ categoria, valor: arred(valor) })).sort((a, b) => b.valor - a.valor);
}

/** Compromissos que já existem para um mês: parcelas, assinaturas e contas mensais. */
export function comprometidoNoMes(s: AppState, mes: Mes): { parcelas: number; assinaturas: number; contas: number; total: number } {
  const parcelas = arred(parcelasDoMes(s, mes).reduce((t, p) => t + p.valor, 0));
  const assinaturas = arred(s.assinaturas.filter((a) => assinaturaAtivaNoMes(a, mes)).reduce((t, a) => t + a.valor, 0));
  const contas = arred(s.contas.filter((c) => contaAtivaNoMes(c, mes)).reduce((t, c) => t + c.valor, 0));
  return { parcelas, assinaturas, contas, total: arred(parcelas + assinaturas + contas) };
}

export function totalInvestido(s: AppState): number {
  return arred(s.config.investidoInicial + s.aportes.reduce((t, a) => t + a.valor, 0));
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
