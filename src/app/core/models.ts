/** Datas no formato 'YYYY-MM-DD', meses no formato 'YYYY-MM'. */
export type Iso = string;
export type Mes = string;

export interface Cartao {
  id: string;
  nome: string;
  cor: string;
  diaFechamento: number;
  diaVencimento: number;
  /** Meta de gasto da fatura (não é o limite do banco). */
  limiteGasto: number;
}

export interface Lancamento {
  id: string;
  cartaoId: string;
  descricao: string;
  /** Valor total da compra. */
  valor: number;
  categoria: string;
  data: Iso;
  parcelas: number;
  /** Fatura da 1ª parcela definida à mão (quando o usuário informa a parcela atual). */
  faturaInicial?: Mes;
}

export interface Assinatura {
  id: string;
  nome: string;
  valor: number;
  categoria: string;
  diaCobranca: number;
  cartaoId: string | null;
  ativa: boolean;
  inicio: Mes;
  historico: { data: Iso; valor: number }[];
}

export interface ContaMensal {
  id: string;
  nome: string;
  valor: number;
  categoria: string;
  diaVencimento: number;
  tipo: 'fixa' | 'financiamento';
  inicio: Mes;
  /** Só para financiamentos/parcelamentos fora do cartão. */
  totalParcelas: number | null;
  pagos: Mes[];
}

export interface GastoPote {
  id: string;
  data: Iso;
  valor: number;
  descricao: string;
}

/** Saldo mensal dividido por dia, com sobra que acumula (almoço, saídas com mor...). */
export interface Pote {
  id: string;
  nome: string;
  icone: string;
  categoria: string;
  limiteMensal: number;
  gastos: GastoPote[];
}

export interface Entrada {
  id: string;
  descricao: string;
  valor: number;
  data: Iso;
}

export interface Aporte {
  id: string;
  descricao: string;
  valor: number;
  data: Iso;
}

export interface FatiaDivisao {
  id: string;
  nome: string;
  percentual: number;
  cor: string;
}

export interface Config {
  rendaMensal: number;
  faturaAviso: number;
  faturaPerigo: number;
  parcelasMaxPct: number;
  comprometidoMaxPct: number;
  /** Quanto já estava investido antes de começar a lançar aportes no app. */
  investidoInicial: number;
}

export interface AppState {
  versao: 1;
  config: Config;
  cartoes: Cartao[];
  lancamentos: Lancamento[];
  assinaturas: Assinatura[];
  contas: ContaMensal[];
  potes: Pote[];
  entradas: Entrada[];
  divisao: FatiaDivisao[];
  aportes: Aporte[];
}

export type NivelAlerta = 'perigo' | 'aviso' | 'info';

export interface Alerta {
  id: string;
  nivel: NivelAlerta;
  icone: string;
  titulo: string;
  detalhe: string;
  rota: string;
}

export const POTE_ALMOCO = 'almoco';

export const CATEGORIAS: { nome: string; cor: string; icone: string }[] = [
  { nome: 'Alimentação', cor: '#FFD43B', icone: 'restaurant' },
  { nome: 'Mercado', cor: '#4BE39A', icone: 'shopping_cart' },
  { nome: 'Transporte', cor: '#7FB2FF', icone: 'directions_car' },
  { nome: 'Moradia', cor: '#B58CFF', icone: 'home' },
  { nome: 'Lazer', cor: '#FF8AD8', icone: 'local_activity' },
  { nome: 'Saúde', cor: '#5EE6E6', icone: 'favorite' },
  { nome: 'Compras', cor: '#FFA552', icone: 'shopping_bag' },
  { nome: 'Educação', cor: '#A3E05A', icone: 'school' },
  { nome: 'Assinaturas', cor: '#9D6BFF', icone: 'autorenew' },
  { nome: 'Viagem', cor: '#52D1FF', icone: 'flight' },
  { nome: 'Outros', cor: '#A49DB5', icone: 'more_horiz' },
];

export function corCategoria(nome: string): string {
  return CATEGORIAS.find((c) => c.nome === nome)?.cor ?? '#A49DB5';
}
export function iconeCategoria(nome: string): string {
  return CATEGORIAS.find((c) => c.nome === nome)?.icone ?? 'more_horiz';
}

export const CORES_CARTAO = ['#9D6BFF', '#FFD43B', '#4BE39A', '#FF8AD8', '#7FB2FF', '#FFA552', '#E8E3F2'];
