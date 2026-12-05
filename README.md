# Lumen Crédito · Gestão de Empréstimos e Cobrança

Sistema web com visual claro e premium para controlar empréstimos, fichas de clientes e cobrança.

![Dashboard](docs/2-dashboard.png)

## Funcionalidades

- **Login com usuário e senha.** No primeiro acesso você cria o administrador; depois cadastra os funcionários.
- **Dashboard:** capital emprestado, recebido, a receber, valor em atraso, juros previstos, gráfico mensal, situação das parcelas, próximos vencimentos e cadastros por funcionário.
- **Ficha cadastral:** nome, CPF (com validação), telefone, endereço (preenchido automaticamente pelo CEP), valor emprestado, forma de pagamento, valor da parcela e **funcionário que cadastrou**, registrado automaticamente.
- **Empréstimos:** valor fixo de **R$ 200,00** e duas formas de pagamento parceladas:
  - **10× R$ 36,00** = R$ 360,00 (juros de R$ 160,00)
  - **24× R$ 10,00** = R$ 240,00 (juros de R$ 40,00)
- **Cobrança:** parcelas atrasadas, que vencem hoje e dos próximos 7 dias; botão para registrar o recebimento e lembrete pronto pelo WhatsApp.
- **Configurações** (admin): nome da empresa, valor do empréstimo, planos, periodicidade (diária, semanal, quinzenal ou mensal) e backup (exportar e importar).

## Como usar

Abra o `index.html` no navegador ou publique pelo GitHub Pages:
**Settings → Pages → Branch: `main` / root → Save**.

## Importante

Nesta versão, os dados ficam salvos **no navegador de cada computador** (localStorage).
Para vários funcionários usarem os mesmos dados em aparelhos diferentes, o próximo passo é
conectar um banco de dados online. Até lá, use **Configurações → Exportar backup** com frequência.
