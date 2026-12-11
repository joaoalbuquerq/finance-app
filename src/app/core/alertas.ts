import { Injectable, computed, inject } from '@angular/core';
import { Store } from './store';
import { Alerta } from './models';
import {
  comprometidoNoMes,
  contaAtivaNoMes,
  fatura,
  faturaAberta,
  rotuloMes,
  rendaReferencia,
  resumoPote,
  somarMeses,
} from './finance';

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pct = (v: number) => `${Math.round(v)}%`;

@Injectable({ providedIn: 'root' })
export class Alertas {
  private store = inject(Store);

  readonly lista = computed<Alerta[]>(() => {
    const s = this.store.estado();
    const hoje = this.store.hoje();
    const mes = this.store.mes();
    const cfg = s.config;
    const out: Alerta[] = [];

    // Faturas perto da meta de gasto
    for (const c of s.cartoes) {
      if (!c.limiteGasto) continue;
      const f = fatura(s, c, faturaAberta(c, hoje));
      const nomeFat = `fatura de ${rotuloMes(f.mes, true)}`;
      if (f.pct >= 100) {
        out.push({
          id: `fat-${c.id}`, nivel: 'perigo', icone: 'credit_card_off', rota: '/cartoes',
          titulo: `${c.nome} passou da meta`,
          detalhe: `A ${nomeFat} está em ${brl(f.total)}, ${pct(f.pct)} da meta de ${brl(c.limiteGasto)}. Segure novas compras neste cartão.`,
        });
      } else if (f.pct >= cfg.faturaPerigo) {
        out.push({
          id: `fat-${c.id}`, nivel: 'perigo', icone: 'credit_card', rota: '/cartoes',
          titulo: `${c.nome} em ${pct(f.pct)} da meta`,
          detalhe: `Restam ${brl(c.limiteGasto - f.total)} até a meta de ${brl(c.limiteGasto)} na ${nomeFat}.`,
        });
      } else if (f.pct >= cfg.faturaAviso) {
        out.push({
          id: `fat-${c.id}`, nivel: 'aviso', icone: 'credit_card', rota: '/cartoes',
          titulo: `${c.nome} em ${pct(f.pct)} da meta`,
          detalhe: `Restam ${brl(c.limiteGasto - f.total)} para fechar a ${nomeFat} dentro do planejado.`,
        });
      }
    }

    // Assinaturas que aumentaram nos últimos 90 dias
    const limite90 = new Date(hoje);
    limite90.setDate(limite90.getDate() - 90);
    const corte = limite90.toISOString().slice(0, 10);
    for (const a of s.assinaturas) {
      if (!a.ativa || a.historico.length < 2) continue;
      const [ant, atual] = a.historico.slice(-2);
      if (atual.valor > ant.valor && atual.data >= corte) {
        const alta = ((atual.valor - ant.valor) / ant.valor) * 100;
        out.push({
          id: `ass-${a.id}`, nivel: 'aviso', icone: 'trending_up', rota: '/contas',
          titulo: `${a.nome} subiu ${pct(alta)}`,
          detalhe: `Foi de ${brl(ant.valor)} para ${brl(atual.valor)}. São ${brl((atual.valor - ant.valor) * 12)} a mais por ano.`,
        });
      }
    }

    // Comprometimento da renda
    const renda = rendaReferencia(s, mes);
    const prox = somarMeses(mes, 1);
    const compProx = comprometidoNoMes(s, prox);
    if (renda > 0) {
      const pParc = (compProx.parcelas / renda) * 100;
      if (pParc >= cfg.parcelasMaxPct) {
        out.push({
          id: 'parc', nivel: 'perigo', icone: 'event_repeat', rota: '/contas',
          titulo: `Parcelas levam ${pct(pParc)} da renda`,
          detalhe: `No mês que vem já são ${brl(compProx.parcelas)} em parcelas. O teto que você definiu é ${cfg.parcelasMaxPct}%. Evite parcelar mais.`,
        });
      } else if (pParc >= cfg.parcelasMaxPct * 0.66) {
        out.push({
          id: 'parc', nivel: 'aviso', icone: 'event_repeat', rota: '/contas',
          titulo: `Parcelas em ${pct(pParc)} da renda`,
          detalhe: `${brl(compProx.parcelas)} já comprometidos no mês que vem. Teto de ${cfg.parcelasMaxPct}%.`,
        });
      }
      const pTot = (compProx.total / renda) * 100;
      if (pTot >= cfg.comprometidoMaxPct) {
        out.push({
          id: 'comp', nivel: pTot >= 85 ? 'perigo' : 'aviso', icone: 'account_balance_wallet', rota: '/contas',
          titulo: `Renda ${pct(pTot)} comprometida`,
          detalhe: `Parcelas, assinaturas e contas fixas somam ${brl(compProx.total)} no mês que vem, antes de qualquer gasto novo.`,
        });
      }
    } else {
      out.push({
        id: 'renda', nivel: 'info', icone: 'payments', rota: '/divisao',
        titulo: 'Cadastre sua renda',
        detalhe: 'Com a renda mensal o app calcula quanto dela já está comprometido.',
      });
    }

    // Contas vencendo em até 3 dias
    const diaHoje = Number(hoje.slice(8, 10));
    for (const c of s.contas) {
      if (!contaAtivaNoMes(c, mes) || c.pagos.includes(mes)) continue;
      const falta = c.diaVencimento - diaHoje;
      if (falta < 0) {
        out.push({
          id: `cnt-${c.id}`, nivel: 'perigo', icone: 'event_busy', rota: '/contas',
          titulo: `${c.nome} venceu dia ${c.diaVencimento}`,
          detalhe: `${brl(c.valor)} ainda não marcado como pago.`,
        });
      } else if (falta <= 3) {
        out.push({
          id: `cnt-${c.id}`, nivel: 'aviso', icone: 'event', rota: '/contas',
          titulo: falta === 0 ? `${c.nome} vence hoje` : `${c.nome} vence em ${falta} dia${falta > 1 ? 's' : ''}`,
          detalhe: `${brl(c.valor)} no dia ${c.diaVencimento}.`,
        });
      }
    }

    // Potes diários estourados
    for (const p of s.potes) {
      if (!p.limiteMensal) continue;
      const r = resumoPote(p, hoje);
      if (r.disponivelHoje < 0) {
        out.push({
          id: `pote-${p.id}`, nivel: 'aviso', icone: p.icone, rota: p.id === 'almoco' ? '/almoco' : '/metas',
          titulo: `${p.nome}: ${brl(-r.disponivelHoje)} acima do ritmo`,
          detalhe: `Fique alguns dias sem gastar para o saldo voltar ao positivo.`,
        });
      }
    }

    const ordem = { perigo: 0, aviso: 1, info: 2 };
    return out.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
  });
}
