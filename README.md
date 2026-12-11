# Sobra: finanças pessoais (PWA)

App web de finanças em Angular 21 (LTS) + Angular Material, instalável no iPhone.

## Telas

- **Resumo** (abre sempre): saldo do mês, total investido até agora, gráfico de entradas e saídas dos últimos 6 meses, categoria em que mais saiu dinheiro, faturas, renda já comprometida e **todos os alertas**.
- **Cartões**: vários cartões, cada um abrindo na fatura aberta (a próxima a fechar), lançamentos à vista ou parcelados com parcela atual e quantas faltam (dá para ajustar a parcela atual à mão), meta de gasto por fatura com barra que muda de cor nos pontos de alerta (padrão 70% e 90%).
- **Contas**: abas de Assinaturas (histórico de preço e alerta de aumento), Fixas e dívidas (financiamentos com parcela X de Y, marcar como pago) e Parcelas (quanto da renda as compras parceladas consomem nos próximos meses).
- **Almoço**: valor mensal dividido pelos dias; o que não gastar num dia acumula para o seguinte.
- **Mor <3**: metas de gasto com saldo diário que acumula, como "Saídas com mor <3".
- **Divisão**: renda e recebimentos, divisão em % (ex.: investimento x contas), investimentos (saldo inicial + aportes), ajustes de alerta e backup.

## Dados

Tudo fica salvo no próprio aparelho (localStorage), sem servidor e sem conta. Use **Divisão > Exportar backup** de vez em quando: se o Safari limpar os dados do site, dá para restaurar pelo arquivo.

## Rodar

```bash
npm install
npm start            # desenvolvimento em http://localhost:4200
npm run build        # gera dist/finance-app/browser
```

O service worker (modo offline) só é ativado no build de produção.

## Publicação

Cada push na branch `main` publica o app no GitHub Pages pelo workflow `.github/workflows/deploy.yml` (build com `--base-href /<nome-do-repo>/`).

## Instalar no iPhone

Abra a URL do GitHub Pages no **Safari**, toque em **Compartilhar** e em **Adicionar à Tela de Início**.
