import { Component, computed, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Store, estadoInicial } from '../core/store';
import { arred, entradasDoMes, mesDe, rotuloMes, totalInvestido, uid } from '../core/finance';
import { Aporte, CORES_CARTAO, Entrada, FatiaDivisao } from '../core/models';
import { abrirForm } from '../shared/form-dialog';

@Component({
  selector: 'app-divisao',
  imports: [CurrencyPipe, DatePipe, MatButtonModule, MatIconModule, MatSnackBarModule],
  templateUrl: './divisao.html',
  styleUrl: './divisao.scss',
})
export class Divisao {
  readonly store = inject(Store);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);

  readonly cfg = computed(() => this.store.estado().config);
  readonly nomeMes = computed(() => rotuloMes(this.store.mes(), true));
  readonly entrouMes = computed(() => entradasDoMes(this.store.estado(), this.store.mes()));
  /** Base da divisão: o que entrou no mês; se nada foi lançado ainda, a renda mensal. */
  readonly base = computed(() => this.entrouMes() || this.cfg().rendaMensal);
  readonly entradasMes = computed(() =>
    this.store.estado().entradas.filter((e) => mesDe(e.data) === this.store.mes()).sort((a, b) => b.data.localeCompare(a.data)),
  );
  readonly fatias = computed(() =>
    this.store.estado().divisao.map((f) => ({ ...f, valor: arred((this.base() * f.percentual) / 100) })),
  );
  readonly somaPct = computed(() => this.store.estado().divisao.reduce((t, f) => t + f.percentual, 0));

  readonly investido = computed(() => totalInvestido(this.store.estado()));
  readonly aportesRecentes = computed(() => [...this.store.estado().aportes].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 6));
  readonly aportadoMes = computed(() =>
    arred(this.store.estado().aportes.filter((a) => mesDe(a.data) === this.store.mes()).reduce((t, a) => t + a.valor, 0)),
  );
  readonly planejadoInvestir = computed(() => {
    const f = this.fatias().find((x) => x.id === 'inv' || /invest/i.test(x.nome));
    return f?.valor ?? 0;
  });

  // ---------- renda e entradas ----------
  async editarRenda() {
    const v = await abrirForm(this.dialog, {
      titulo: 'Renda mensal',
      acao: 'Salvar',
      campos: [{ chave: 'renda', rotulo: 'Quanto você recebe por mês', tipo: 'dinheiro', valor: this.cfg().rendaMensal || '', min: 0, dica: 'Usada para calcular quanto da renda está comprometida' }],
    });
    if (v && v !== 'excluir') this.store.alterar((s) => (s.config.rendaMensal = arred(v['renda'])));
  }

  async novaEntrada(e?: Entrada) {
    const v = await abrirForm(this.dialog, {
      titulo: e ? 'Editar recebimento' : 'Novo recebimento',
      acao: e ? 'Salvar' : 'Lançar',
      excluir: !!e,
      campos: [
        { chave: 'descricao', rotulo: 'Descrição', tipo: 'texto', valor: e?.descricao ?? 'Salário' },
        { chave: 'valor', rotulo: 'Valor recebido', tipo: 'dinheiro', valor: e?.valor ?? (this.cfg().rendaMensal || ''), min: 0.01 },
        { chave: 'data', rotulo: 'Data', tipo: 'data', valor: e?.data ?? this.store.hoje() },
      ],
    });
    if (!v) return;
    this.store.alterar((s) => {
      if (v === 'excluir') s.entradas = s.entradas.filter((x) => x.id !== e!.id);
      else if (e) Object.assign(s.entradas.find((x) => x.id === e.id)!, v, { valor: arred(v['valor']) });
      else s.entradas.push({ id: uid(), ...(v as any), valor: arred(v['valor']) });
    });
  }

  // ---------- fatias ----------
  async editarFatia(f?: FatiaDivisao) {
    const usado = this.somaPct() - (f?.percentual ?? 0);
    const v = await abrirForm(this.dialog, {
      titulo: f ? f.nome : 'Nova fatia',
      acao: 'Salvar',
      excluir: !!f,
      campos: [
        { chave: 'nome', rotulo: 'Nome', tipo: 'texto', valor: f?.nome ?? '' },
        { chave: 'percentual', rotulo: 'Percentual', tipo: 'numero', valor: f?.percentual ?? Math.max(0, 100 - usado), min: 0, max: 100, dica: `Livre: ${Math.max(0, 100 - usado)}%` },
        { chave: 'cor', rotulo: 'Cor', tipo: 'cor', valor: f?.cor ?? CORES_CARTAO[2], opcoes: CORES_CARTAO.map((x) => ({ valor: x, rotulo: x })) },
      ],
    });
    if (!v) return;
    this.store.alterar((s) => {
      if (v === 'excluir') s.divisao = s.divisao.filter((x) => x.id !== f!.id);
      else if (f) Object.assign(s.divisao.find((x) => x.id === f.id)!, v);
      else s.divisao.push({ id: uid(), ...(v as any) });
    });
  }

  // ---------- investimentos ----------
  async editarInicial() {
    const v = await abrirForm(this.dialog, {
      titulo: 'Quanto você já tem investido',
      acao: 'Salvar',
      campos: [{ chave: 'inicial', rotulo: 'Saldo investido antes do app', tipo: 'dinheiro', valor: this.cfg().investidoInicial || '', min: 0, dica: 'Os aportes que você registrar são somados a este valor' }],
    });
    if (v && v !== 'excluir') this.store.alterar((s) => (s.config.investidoInicial = arred(v['inicial'])));
  }

  async novoAporte(a?: Aporte) {
    const sugestao = Math.max(0, arred(this.planejadoInvestir() - this.aportadoMes()));
    const v = await abrirForm(this.dialog, {
      titulo: a ? 'Editar aporte' : 'Novo aporte',
      acao: a ? 'Salvar' : 'Registrar aporte',
      excluir: !!a,
      campos: [
        { chave: 'valor', rotulo: 'Valor investido', tipo: 'dinheiro', valor: a?.valor ?? (sugestao || ''), min: 0.01 },
        { chave: 'descricao', rotulo: 'Descrição', tipo: 'texto', valor: a?.descricao ?? 'Aporte do mês', obrigatorio: false },
        { chave: 'data', rotulo: 'Data', tipo: 'data', valor: a?.data ?? this.store.hoje() },
      ],
    });
    if (!v) return;
    this.store.alterar((s) => {
      if (v === 'excluir') s.aportes = s.aportes.filter((x) => x.id !== a!.id);
      else if (a) Object.assign(s.aportes.find((x) => x.id === a.id)!, v, { valor: arred(v['valor']), descricao: v['descricao'] || 'Aporte' });
      else s.aportes.push({ id: uid(), data: v['data'], valor: arred(v['valor']), descricao: v['descricao'] || 'Aporte' });
    });
  }

  // ---------- alertas ----------
  async editarAlertas() {
    const c = this.cfg();
    const v = await abrirForm(this.dialog, {
      titulo: 'Quando avisar',
      acao: 'Salvar',
      campos: [
        { chave: 'faturaAviso', rotulo: 'Fatura: primeiro aviso (%)', tipo: 'numero', valor: c.faturaAviso, min: 1, max: 100 },
        { chave: 'faturaPerigo', rotulo: 'Fatura: alerta forte (%)', tipo: 'numero', valor: c.faturaPerigo, min: 1, max: 100 },
        { chave: 'parcelasMaxPct', rotulo: 'Teto de parcelas sobre a renda (%)', tipo: 'numero', valor: c.parcelasMaxPct, min: 1, max: 100 },
        { chave: 'comprometidoMaxPct', rotulo: 'Teto de renda comprometida (%)', tipo: 'numero', valor: c.comprometidoMaxPct, min: 1, max: 100, dica: 'Parcelas, assinaturas e contas fixas somadas' },
      ],
    });
    if (v && v !== 'excluir') this.store.alterar((s) => Object.assign(s.config, v));
  }

  // ---------- backup ----------
  exportar() {
    const blob = new Blob([this.store.exportar()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sobra-backup-${this.store.hoje()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  importar(ev: Event) {
    const arquivo = (ev.target as HTMLInputElement).files?.[0];
    if (!arquivo) return;
    arquivo.text().then((t) => {
      try {
        const s = JSON.parse(t);
        if (!s || s.versao !== 1) throw new Error();
        this.store.substituir(s);
        this.snack.open('Backup restaurado', undefined, { duration: 2500 });
      } catch {
        this.snack.open('Arquivo inválido. Escolha um backup exportado pelo app.', 'Ok', { duration: 4000 });
      }
    });
    (ev.target as HTMLInputElement).value = '';
  }

  apagarTudo() {
    if (!confirm('Apagar todos os dados deste aparelho? Não dá para desfazer. Exporte um backup antes se quiser guardar.')) return;
    this.store.substituir(estadoInicial());
    this.snack.open('Dados apagados', undefined, { duration: 2500 });
  }
}
