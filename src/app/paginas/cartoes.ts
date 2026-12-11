import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Store } from '../core/store';
import { arred, diffMeses, fatura, faturaAberta, primeiraFatura, primeiraFaturaPelaData, rotuloMes, somarMeses, uid } from '../core/finance';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CATEGORIAS, CORES_CARTAO, Cartao, Lancamento, iconeCategoria, corCategoria } from '../core/models';
import { Campo, abrirForm } from '../shared/form-dialog';
import { Medidor } from '../shared/medidor';

@Component({
  selector: 'app-cartoes',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, MatButtonModule, MatIconModule, Medidor],
  templateUrl: './cartoes.html',
  styleUrl: './cartoes.scss',
})
export class Cartoes {
  readonly store = inject(Store);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);

  /** 0 = fatura aberta de cada cartão (a próxima a fechar); -1 = a que já fechou, e assim por diante. */
  readonly deslocamento = signal(0);
  readonly selecionadoId = signal<string | null>(null);

  readonly faturas = computed(() => {
    const s = this.store.estado();
    const hoje = this.store.hoje();
    return s.cartoes.map((c) => fatura(s, c, somarMeses(faturaAberta(c, hoje), this.deslocamento())));
  });
  readonly nomeMes = computed(() => {
    const m = this.atual()?.mes;
    return m ? `${rotuloMes(m, true)} ${m.slice(0, 4)}` : '';
  });
  readonly situacao = computed(() => {
    const d = this.deslocamento();
    return d === 0 ? 'aberta' : d === -1 ? 'fechada' : d < 0 ? 'anterior' : 'futura';
  });
  readonly atual = computed(() => {
    const fs = this.faturas();
    return fs.find((f) => f.cartao.id === this.selecionadoId()) ?? fs[0];
  });
  readonly cfg = computed(() => this.store.estado().config);

  readonly icone = iconeCategoria;
  readonly cor = corCategoria;
  rotulo(m: string) {
    return rotuloMes(m, true);
  }

  private camposCartao(c?: Cartao): Campo[] {
    return [
      { chave: 'nome', rotulo: 'Nome do cartão', tipo: 'texto', valor: c?.nome },
      { chave: 'limiteGasto', rotulo: 'Meta de gasto da fatura', tipo: 'dinheiro', valor: c?.limiteGasto ?? '', min: 0, dica: 'Quanto você quer gastar no máximo por fatura' },
      { chave: 'diaFechamento', rotulo: 'Dia de fechamento', tipo: 'numero', valor: c?.diaFechamento ?? 1, min: 1, max: 31 },
      { chave: 'diaVencimento', rotulo: 'Dia de vencimento', tipo: 'numero', valor: c?.diaVencimento ?? 10, min: 1, max: 31 },
      { chave: 'cor', rotulo: 'Cor', tipo: 'cor', valor: c?.cor ?? CORES_CARTAO[this.store.estado().cartoes.length % CORES_CARTAO.length], opcoes: CORES_CARTAO.map((x) => ({ valor: x, rotulo: x })) },
    ];
  }

  async novoCartao() {
    const v = await abrirForm(this.dialog, { titulo: 'Novo cartão', acao: 'Adicionar cartão', campos: this.camposCartao() });
    if (!v || v === 'excluir') return;
    const id = uid();
    this.store.alterar((s) => s.cartoes.push({ id, ...(v as Omit<Cartao, 'id'>) }));
    this.selecionadoId.set(id);
  }

  async editarCartao(c: Cartao) {
    const v = await abrirForm(this.dialog, { titulo: 'Editar cartão', acao: 'Salvar', excluir: true, campos: this.camposCartao(c) });
    if (!v) return;
    this.store.alterar((s) => {
      if (v === 'excluir') {
        s.cartoes = s.cartoes.filter((x) => x.id !== c.id);
        s.lancamentos = s.lancamentos.filter((l) => l.cartaoId !== c.id);
        s.assinaturas.forEach((a) => a.cartaoId === c.id && (a.cartaoId = null));
      } else Object.assign(s.cartoes.find((x) => x.id === c.id)!, v);
    });
  }

  private camposLancamento(cartaoId: string, l?: Lancamento): Campo[] {
    const atual = l ? this.parcelaAtual(l) : null;
    return [
      { chave: 'descricao', rotulo: 'Descrição', tipo: 'texto', valor: l?.descricao },
      { chave: 'valor', rotulo: 'Valor total da compra', tipo: 'dinheiro', valor: l?.valor ?? '', min: 0.01 },
      { chave: 'parcelas', rotulo: 'Total de parcelas', tipo: 'numero', valor: l?.parcelas ?? 1, min: 1, max: 48, dica: 'Use 1 para compra à vista' },
      { chave: 'atual', rotulo: 'Parcela atual na fatura aberta', tipo: 'numero', valor: atual ?? '', obrigatorio: false, min: 0, max: 48, dica: 'Opcional. Para uma compra que já vinha sendo paga, diga em qual parcela ela está agora (ex.: 3 de 10). Vazio: calcula pela data.' },
      { chave: 'categoria', rotulo: 'Categoria', tipo: 'select', valor: l?.categoria ?? 'Outros', opcoes: CATEGORIAS.map((c) => ({ valor: c.nome, rotulo: c.nome })) },
      { chave: 'data', rotulo: 'Data da compra', tipo: 'data', valor: l?.data ?? this.store.hoje() },
      { chave: 'cartaoId', rotulo: 'Cartão', tipo: 'select', valor: cartaoId, opcoes: this.store.estado().cartoes.map((c) => ({ valor: c.id, rotulo: c.nome })) },
    ];
  }

  private cartao(id: string): Cartao | undefined {
    return this.store.estado().cartoes.find((c) => c.id === id);
  }

  /** Número da parcela que cai na fatura aberta do cartão, ou null se ela não cai lá. */
  private parcelaAtual(l: Lancamento): number | null {
    const c = this.cartao(l.cartaoId);
    if (!c || l.parcelas < 2) return null;
    const n = diffMeses(primeiraFatura(l, c), faturaAberta(c, this.store.hoje())) + 1;
    return n >= 1 && n <= l.parcelas ? n : null;
  }

  /** Monta o lançamento a partir do formulário; a parcela atual, se informada, define a fatura da 1ª parcela. */
  private montar(id: string, v: Record<string, any>): Lancamento {
    const l: Lancamento = {
      id,
      descricao: v['descricao'],
      valor: arred(v['valor']),
      parcelas: Math.max(1, Math.round(v['parcelas'])),
      categoria: v['categoria'],
      data: v['data'],
      cartaoId: v['cartaoId'],
    };
    const c = this.cartao(l.cartaoId);
    const atual = Math.round(Number(v['atual']) || 0);
    if (c && l.parcelas > 1 && atual >= 1) {
      const inicial = somarMeses(faturaAberta(c, this.store.hoje()), -(Math.min(atual, l.parcelas) - 1));
      if (inicial !== primeiraFaturaPelaData(l, c)) l.faturaInicial = inicial;
    }
    return l;
  }

  private avisarFatura(l: Lancamento) {
    const c = this.cartao(l.cartaoId);
    if (!c) return;
    const aberta = faturaAberta(c, this.store.hoje());
    const ultima = somarMeses(primeiraFatura(l, c), l.parcelas - 1);
    const primeira = primeiraFatura(l, c);
    let texto: string;
    if (diffMeses(aberta, ultima) < 0) texto = 'Essa compra já foi toda paga em faturas anteriores';
    else if (diffMeses(aberta, primeira) > 0) texto = `Primeira parcela na fatura de ${rotuloMes(primeira, true)}`;
    else {
      const n = diffMeses(primeira, aberta) + 1;
      texto = l.parcelas > 1 ? `Parcela ${n} de ${l.parcelas} na fatura de ${rotuloMes(aberta, true)}, faltam ${l.parcelas - n}` : `Lançada na fatura de ${rotuloMes(aberta, true)}`;
    }
    this.snack.open(texto, 'Ok', { duration: 4000 });
    this.selecionadoId.set(l.cartaoId);
  }

  async lancar() {
    const f = this.atual();
    if (!f) return;
    const v = await abrirForm(this.dialog, { titulo: 'Nova compra', acao: 'Lançar compra', campos: this.camposLancamento(f.cartao.id) });
    if (!v || v === 'excluir') return;
    const novo = this.montar(uid(), v);
    this.store.alterar((s) => s.lancamentos.push(novo));
    this.avisarFatura(novo);
  }

  async editarItem(id: string, tipo: 'compra' | 'assinatura') {
    if (tipo === 'assinatura') return;
    const l = this.store.estado().lancamentos.find((x) => x.id === id)!;
    const v = await abrirForm(this.dialog, { titulo: 'Editar compra', acao: 'Salvar', excluir: true, campos: this.camposLancamento(l.cartaoId, l) });
    if (!v) return;
    this.store.alterar((s) => {
      if (v === 'excluir') s.lancamentos = s.lancamentos.filter((x) => x.id !== id);
      else {
        const i = s.lancamentos.findIndex((x) => x.id === id);
        s.lancamentos[i] = this.montar(id, v);
      }
    });
    if (v !== 'excluir') this.avisarFatura(this.store.estado().lancamentos.find((x) => x.id === id)!);
  }
}
