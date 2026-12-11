import { Component, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Store } from '../core/store';
import { arred, uid } from '../core/finance';
import { CATEGORIAS, POTE_ALMOCO, Pote } from '../core/models';
import { abrirForm } from '../shared/form-dialog';
import { PoteView } from '../shared/pote-view';

/** Metas de gasto com saldo diário que acumula, como "Saídas com mor <3". */
@Component({
  selector: 'app-metas',
  imports: [MatButtonModule, MatIconModule, PoteView],
  template: `
    <div class="tela">
      <header class="tela__topo">
        <div>
          <h1 class="tela__titulo">Mor &lt;3</h1>
          <p class="tela__sub">Cada dia sem gastar soma para o próximo</p>
        </div>
        <button mat-stroked-button (click)="editar()"><mat-icon>add</mat-icon>Meta</button>
      </header>

      @if (metas().length > 1) {
        <div class="chips" role="tablist" aria-label="Suas metas">
          @for (m of metas(); track m.id) {
            <button role="tab" class="chip" [attr.aria-selected]="m.id === atual()?.id" (click)="metaId.set(m.id)">{{ m.nome }}</button>
          }
        </div>
      }

      @if (atual(); as m) {
        <div class="meta-nome">
          <h2>{{ m.nome }}</h2>
          <button mat-icon-button aria-label="Editar meta" (click)="editar(m)"><mat-icon>edit</mat-icon></button>
        </div>
        <app-pote-view [poteId]="m.id" />
      } @else {
        <div class="vazio-tela">
          <mat-icon>favorite</mat-icon>
          <p>Crie uma meta com um limite por mês, como as saídas a dois. O valor é dividido pelos dias e o que não for gasto passa para o dia seguinte.</p>
          <button mat-flat-button (click)="editar()">Criar meta</button>
        </div>
      }
    </div>
  `,
  styles: `
    .chips { display: flex; gap: 8px; overflow-x: auto; margin: -4px 0 16px; scrollbar-width: none; }
    .chip {
      flex: none; padding: 8px 14px; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--linha); background: var(--superficie); font-weight: 600; font-size: .875rem;
      &[aria-selected='true'] { background: var(--texto); color: #000; border-color: var(--texto); }
    }
    .meta-nome { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
    .meta-nome h2 { font-family: var(--fonte-display); font-size: 1.125rem; font-weight: 600; letter-spacing: -.02em; }
  `,
})
export class Metas {
  private store = inject(Store);
  private dialog = inject(MatDialog);

  readonly metas = computed(() => this.store.estado().potes.filter((p) => p.id !== POTE_ALMOCO));
  readonly metaId = signal<string | null>(null);
  readonly atual = computed<Pote | undefined>(() => this.metas().find((m) => m.id === this.metaId()) ?? this.metas()[0]);

  async editar(m?: Pote) {
    const v = await abrirForm(this.dialog, {
      titulo: m ? m.nome : 'Nova meta de gasto',
      acao: m ? 'Salvar' : 'Criar meta',
      excluir: !!m,
      campos: [
        { chave: 'nome', rotulo: 'Nome', tipo: 'texto', valor: m?.nome ?? '' },
        { chave: 'limiteMensal', rotulo: 'Limite por mês', tipo: 'dinheiro', valor: m?.limiteMensal ?? '', min: 0 },
        { chave: 'categoria', rotulo: 'Categoria', tipo: 'select', valor: m?.categoria ?? 'Lazer', opcoes: CATEGORIAS.map((c) => ({ valor: c.nome, rotulo: c.nome })) },
      ],
    });
    if (!v) return;
    const id = m?.id ?? uid();
    this.store.alterar((s) => {
      if (v === 'excluir') s.potes = s.potes.filter((x) => x.id !== m!.id);
      else if (m) Object.assign(s.potes.find((x) => x.id === m.id)!, v, { limiteMensal: arred(v['limiteMensal']) });
      else s.potes.push({ id, icone: 'favorite', gastos: [], nome: v['nome'], categoria: v['categoria'], limiteMensal: arred(v['limiteMensal']) });
    });
    this.metaId.set(v === 'excluir' ? null : id);
  }
}
