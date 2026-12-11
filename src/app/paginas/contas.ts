import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, PercentPipe } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Store } from '../core/store';
import {
  arred,
  comprometidoNoMes,
  contaAtivaNoMes,
  parcelaDaConta,
  parcelaNoMes,
  parcelasDoMes,
  parcelasRestantes,
  rendaReferencia,
  rotuloMes,
  somarMeses,
  ultimaParcela,
  uid,
} from '../core/finance';
import { Assinatura, CATEGORIAS, ContaMensal, corCategoria, iconeCategoria } from '../core/models';
import { Campo, abrirForm } from '../shared/form-dialog';
import { Medidor } from '../shared/medidor';

@Component({
  selector: 'app-contas',
  imports: [CurrencyPipe, PercentPipe, MatButtonModule, MatIconModule, MatTabsModule, MatSlideToggleModule, Medidor],
  templateUrl: './contas.html',
  styleUrl: './contas.scss',
})
export class Contas {
  readonly store = inject(Store);
  private dialog = inject(MatDialog);
  readonly aba = signal(0);
  readonly icone = iconeCategoria;
  readonly cor = corCategoria;
  readonly rotuloMes = rotuloMes;

  // ---------- assinaturas ----------
  readonly assinaturas = computed(() =>
    [...this.store.estado().assinaturas].sort((a, b) => Number(b.ativa) - Number(a.ativa) || b.valor - a.valor),
  );
  readonly totalAssinaturas = computed(() =>
    arred(this.store.estado().assinaturas.filter((a) => a.ativa).reduce((t, a) => t + a.valor, 0)),
  );
  nomeCartao(id: string | null): string {
    return this.store.estado().cartoes.find((c) => c.id === id)?.nome ?? 'Fora do cartão';
  }
  variacao(a: Assinatura): number | null {
    if (a.historico.length < 2) return null;
    const [ant, atual] = a.historico.slice(-2);
    return (atual.valor - ant.valor) / ant.valor;
  }

  private camposAssinatura(a?: Assinatura): Campo[] {
    return [
      { chave: 'nome', rotulo: 'Serviço', tipo: 'texto', valor: a?.nome },
      { chave: 'valor', rotulo: 'Valor mensal', tipo: 'dinheiro', valor: a?.valor ?? '', min: 0.01, dica: a ? 'Se o preço mudou, o app guarda o histórico e avisa sobre aumentos' : undefined },
      { chave: 'diaCobranca', rotulo: 'Dia da cobrança', tipo: 'numero', valor: a?.diaCobranca ?? 1, min: 1, max: 31 },
      { chave: 'cartaoId', rotulo: 'Cobrada em', tipo: 'select', valor: a?.cartaoId ?? null, opcoes: [{ valor: null, rotulo: 'Fora do cartão (débito, Pix)' }, ...this.store.estado().cartoes.map((c) => ({ valor: c.id, rotulo: c.nome }))], dica: 'No cartão, ela entra na fatura automaticamente' },
      { chave: 'categoria', rotulo: 'Categoria', tipo: 'select', valor: a?.categoria ?? 'Assinaturas', opcoes: CATEGORIAS.map((c) => ({ valor: c.nome, rotulo: c.nome })) },
    ];
  }

  async novaAssinatura() {
    const v = await abrirForm(this.dialog, { titulo: 'Nova assinatura', acao: 'Adicionar', campos: this.camposAssinatura() });
    if (!v || v === 'excluir') return;
    const hoje = this.store.hoje();
    this.store.alterar((s) =>
      s.assinaturas.push({ id: uid(), ...(v as any), valor: arred(v['valor']), ativa: true, inicio: this.store.mes(), historico: [{ data: hoje, valor: arred(v['valor']) }] }),
    );
  }

  async editarAssinatura(a: Assinatura) {
    const v = await abrirForm(this.dialog, { titulo: a.nome, acao: 'Salvar', excluir: true, campos: this.camposAssinatura(a) });
    if (!v) return;
    this.store.alterar((s) => {
      if (v === 'excluir') {
        s.assinaturas = s.assinaturas.filter((x) => x.id !== a.id);
        return;
      }
      const alvo = s.assinaturas.find((x) => x.id === a.id)!;
      const novo = arred(v['valor']);
      if (novo !== alvo.valor) alvo.historico.push({ data: this.store.hoje(), valor: novo });
      Object.assign(alvo, v, { valor: novo });
    });
  }

  alternarAssinatura(a: Assinatura) {
    this.store.alterar((s) => {
      const x = s.assinaturas.find((y) => y.id === a.id)!;
      x.ativa = !x.ativa;
    });
  }

  // ---------- contas fixas e dívidas ----------
  readonly contas = computed(() => {
    const mes = this.store.mes();
    return this.store.estado().contas
      .map((c) => {
        const ativa = contaAtivaNoMes(c, mes);
        const parcela = parcelaDaConta(c, mes);
        let meta = `Vence dia ${c.diaVencimento}`;
        if (c.totalParcelas) meta += ativa ? `, parcela ${parcela} de ${c.totalParcelas}` : parcela > 0 ? ', quitado' : ', ainda não começou';
        return { c, ativa, pago: c.pagos.includes(mes), parcela, meta };
      })
      .sort((a, b) => Number(b.ativa) - Number(a.ativa) || a.c.diaVencimento - b.c.diaVencimento);
  });
  readonly totalContas = computed(() => arred(this.contas().filter((x) => x.ativa).reduce((t, x) => t + x.c.valor, 0)));
  readonly pagoContas = computed(() => arred(this.contas().filter((x) => x.ativa && x.pago).reduce((t, x) => t + x.c.valor, 0)));

  private camposConta(c?: ContaMensal): Campo[] {
    return [
      { chave: 'nome', rotulo: 'Nome', tipo: 'texto', valor: c?.nome },
      { chave: 'valor', rotulo: 'Valor mensal', tipo: 'dinheiro', valor: c?.valor ?? '', min: 0.01 },
      { chave: 'tipo', rotulo: 'Tipo', tipo: 'select', valor: c?.tipo ?? 'fixa', opcoes: [{ valor: 'fixa', rotulo: 'Despesa fixa (sem fim)' }, { valor: 'financiamento', rotulo: 'Financiamento ou dívida parcelada' }] },
      { chave: 'totalParcelas', rotulo: 'Total de parcelas', tipo: 'numero', valor: c?.totalParcelas ?? '', obrigatorio: false, min: 1, dica: 'Só para financiamentos' },
      { chave: 'inicio', rotulo: 'Mês da primeira parcela', tipo: 'mes', valor: c?.inicio ?? this.store.mes() },
      { chave: 'diaVencimento', rotulo: 'Dia do vencimento', tipo: 'numero', valor: c?.diaVencimento ?? 10, min: 1, max: 31 },
      { chave: 'categoria', rotulo: 'Categoria', tipo: 'select', valor: c?.categoria ?? 'Moradia', opcoes: CATEGORIAS.map((x) => ({ valor: x.nome, rotulo: x.nome })) },
    ];
  }

  private normalizarConta(v: Record<string, any>) {
    const total = v['tipo'] === 'financiamento' && v['totalParcelas'] ? Math.round(v['totalParcelas']) : null;
    return { ...v, valor: arred(v['valor']), totalParcelas: total };
  }

  async novaConta() {
    const v = await abrirForm(this.dialog, { titulo: 'Nova conta mensal', acao: 'Adicionar', campos: this.camposConta() });
    if (!v || v === 'excluir') return;
    this.store.alterar((s) => s.contas.push({ id: uid(), pagos: [], ...(this.normalizarConta(v) as any) }));
  }

  async editarConta(c: ContaMensal) {
    const v = await abrirForm(this.dialog, { titulo: c.nome, acao: 'Salvar', excluir: true, campos: this.camposConta(c) });
    if (!v) return;
    this.store.alterar((s) => {
      if (v === 'excluir') s.contas = s.contas.filter((x) => x.id !== c.id);
      else Object.assign(s.contas.find((x) => x.id === c.id)!, this.normalizarConta(v));
    });
  }

  alternarPago(c: ContaMensal, ev: Event) {
    ev.stopPropagation();
    const mes = this.store.mes();
    this.store.alterar((s) => {
      const x = s.contas.find((y) => y.id === c.id)!;
      x.pagos = x.pagos.includes(mes) ? x.pagos.filter((m) => m !== mes) : [...x.pagos, mes];
    });
  }

  // ---------- parcelas no cartão ----------
  readonly renda = computed(() => rendaReferencia(this.store.estado(), this.store.mes()));
  readonly limitePct = computed(() => this.store.estado().config.parcelasMaxPct);

  readonly compras = computed(() => {
    const s = this.store.estado();
    const mes = this.store.mes();
    return s.lancamentos
      .filter((l) => l.parcelas > 1)
      .map((l) => {
        const c = s.cartoes.find((x) => x.id === l.cartaoId);
        const p = parcelaNoMes(l, c, mes);
        const restantes = parcelasRestantes(s, l, mes);
        return {
          l,
          cartao: c?.nome ?? '',
          valorParcela: arred(l.valor / l.parcelas),
          atual: p?.numero ?? null,
          restantes,
          saldo: arred((l.valor / l.parcelas) * restantes),
          fim: ultimaParcela(s, l),
          progresso: ((l.parcelas - restantes) / l.parcelas) * 100,
          meta: `${c?.nome ?? ''}, ${p ? `parcela ${p.numero} de ${l.parcelas}` : 'começa na próxima fatura'}, termina em ${rotuloMes(ultimaParcela(s, l))}/${ultimaParcela(s, l).slice(2, 4)}`,
        };
      })
      .filter((x) => x.restantes > 0)
      .sort((a, b) => b.saldo - a.saldo);
  });
  readonly saldoParcelado = computed(() => arred(this.compras().reduce((t, x) => t + x.saldo, 0)));

  /** Próximos seis meses de parcelas para a linha do tempo. */
  readonly linhaTempo = computed(() => {
    const s = this.store.estado();
    const renda = this.renda();
    const lista = Array.from({ length: 6 }, (_, i) => somarMeses(this.store.mes(), i)).map((m) => {
      const v = arred(parcelasDoMes(s, m).reduce((t, p) => t + p.valor, 0));
      return { mes: m, rotulo: rotuloMes(m), valor: v, pct: renda ? (v / renda) * 100 : 0 };
    });
    const max = Math.max(1, ...lista.map((x) => x.valor));
    return lista.map((x) => ({ ...x, h: (x.valor / max) * 100 }));
  });
  readonly proximoMes = computed(() => this.linhaTempo()[1]);
  readonly comprometido = computed(() => comprometidoNoMes(this.store.estado(), somarMeses(this.store.mes(), 1)));

  readonly diagnostico = computed(() => {
    const p = this.proximoMes()?.pct ?? 0;
    const lim = this.limitePct();
    if (!this.renda()) return { nivel: 'info', texto: 'Cadastre sua renda em Divisão para ver quanto dela as parcelas consomem.' };
    if (p >= lim) return { nivel: 'perigo', texto: `Renda muito comprometida. As parcelas passam do teto de ${lim}%. Evite novas compras parceladas até algumas terminarem.` };
    if (p >= lim * 0.66) return { nivel: 'aviso', texto: `Atenção: você está chegando no teto de ${lim}% da renda em parcelas.` };
    return { nivel: 'ok', texto: `Parcelas sob controle, abaixo do teto de ${lim}% da renda.` };
  });
}
