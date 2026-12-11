import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom } from 'rxjs';

export interface Campo {
  chave: string;
  rotulo: string;
  tipo: 'texto' | 'dinheiro' | 'numero' | 'data' | 'mes' | 'select' | 'cor';
  valor?: unknown;
  opcoes?: { valor: unknown; rotulo: string }[];
  obrigatorio?: boolean;
  min?: number;
  max?: number;
  dica?: string;
}

export interface DadosForm {
  titulo: string;
  campos: Campo[];
  acao: string;
  excluir?: boolean;
}

export type ResultadoForm = Record<string, any> | 'excluir' | undefined;

@Component({
  selector: 'app-form-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ dados.titulo }}</h2>
    <form [formGroup]="form" (ngSubmit)="salvar()">
      <mat-dialog-content>
        @for (c of dados.campos; track c.chave) {
          @switch (c.tipo) {
            @case ('select') {
              <mat-form-field appearance="outline">
                <mat-label>{{ c.rotulo }}</mat-label>
                <mat-select [formControlName]="c.chave">
                  @for (o of c.opcoes; track o.rotulo) {
                    <mat-option [value]="o.valor">{{ o.rotulo }}</mat-option>
                  }
                </mat-select>
                @if (c.dica) { <mat-hint>{{ c.dica }}</mat-hint> }
              </mat-form-field>
            }
            @case ('cor') {
              <div class="cores" role="radiogroup" [attr.aria-label]="c.rotulo">
                <span class="cores__rotulo">{{ c.rotulo }}</span>
                @for (o of c.opcoes; track o.valor) {
                  <button type="button" class="cor" role="radio"
                    [attr.aria-checked]="form.get(c.chave)!.value === o.valor"
                    [attr.aria-label]="o.rotulo"
                    [style.background]="o.valor"
                    (click)="form.get(c.chave)!.setValue(o.valor)"></button>
                }
              </div>
            }
            @default {
              <mat-form-field appearance="outline">
                <mat-label>{{ c.rotulo }}</mat-label>
                @if (c.tipo === 'dinheiro') { <span matTextPrefix>R$&nbsp;</span> }
                <input matInput [formControlName]="c.chave"
                  [type]="tipoInput(c)"
                  [attr.inputmode]="c.tipo === 'dinheiro' ? 'decimal' : c.tipo === 'numero' ? 'numeric' : null"
                  [attr.step]="c.tipo === 'dinheiro' ? '0.01' : null"
                  [attr.min]="c.min ?? null" [attr.max]="c.max ?? null" />
                @if (c.dica) { <mat-hint>{{ c.dica }}</mat-hint> }
              </mat-form-field>
            }
          }
        }
      </mat-dialog-content>
      <mat-dialog-actions>
        @if (dados.excluir) {
          <button mat-button type="button" class="excluir" (click)="ref.close('excluir')">Excluir</button>
        }
        <span class="espaco"></span>
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid">{{ dados.acao }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-dialog-content { display: flex; flex-direction: column; gap: 4px; padding-top: 8px !important; }
    mat-form-field { width: 100%; }
    .espaco { flex: 1; }
    .excluir { color: var(--perigo) !important; }
    .cores { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 4px 0 16px; }
    .cores__rotulo { width: 100%; color: var(--texto-2); font-size: 0.875rem; }
    .cor { width: 34px; height: 34px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; padding: 0; }
    .cor[aria-checked='true'] { border-color: #fff; box-shadow: 0 0 0 3px rgba(255,255,255,.18); }
  `,
})
export class FormDialog {
  readonly dados = inject<DadosForm>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<FormDialog, ResultadoForm>);
  readonly form = new FormGroup(
    Object.fromEntries(
      this.dados.campos.map((c) => {
        const v: any[] = [];
        if (c.obrigatorio !== false && c.tipo !== 'select') v.push(Validators.required);
        if (c.min != null) v.push(Validators.min(c.min));
        if (c.max != null) v.push(Validators.max(c.max));
        return [c.chave, new FormControl(c.valor ?? (c.tipo === 'select' ? null : ''), v)];
      }),
    ),
  );

  tipoInput(c: Campo): string {
    return { texto: 'text', dinheiro: 'number', numero: 'number', data: 'date', mes: 'month' }[c.tipo as 'texto'] ?? 'text';
  }

  salvar(): void {
    if (this.form.invalid) return;
    const v: Record<string, any> = { ...this.form.value };
    for (const c of this.dados.campos) {
      if (c.tipo === 'dinheiro' || c.tipo === 'numero') v[c.chave] = Number(v[c.chave]);
      if (typeof v[c.chave] === 'string') v[c.chave] = v[c.chave].trim();
    }
    this.ref.close(v);
  }
}

/** Abre o formulário e devolve os valores, 'excluir' ou undefined. */
export function abrirForm(dialog: MatDialog, dados: DadosForm): Promise<ResultadoForm> {
  return firstValueFrom(
    dialog.open<FormDialog, DadosForm, ResultadoForm>(FormDialog, {
      data: dados,
      width: '480px',
      maxWidth: 'calc(100vw - 24px)',
      autoFocus: 'first-tabbable',
      panelClass: 'sobra-dialog',
    }).afterClosed(),
  );
}
