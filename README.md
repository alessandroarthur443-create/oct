# AR System · Gestão de Empréstimos e Cobrança

Sistema web com visual claro e premium para controlar empréstimos, fichas de clientes e cobrança.

![Login](docs/login.png)

![Dashboard](docs/2-dashboard.png)

## Funcionalidades

- **Login com usuário e senha.** No primeiro acesso você cria o administrador; depois cadastra os funcionários.
- **Valor em caixa** no topo: alterna entre "capital + juros" e "só capital", e tem o botão 👁 para ocultar o valor.
- **Dashboard:** investimento, total a receber, somente juros, recebido, em atraso, juros atrasados e a barra **"A saúde do seu negócio"** (em dia, atrasados, lista negra).
- **Faturamento:** recebido, capital recuperado e juros recebidos, por período (hoje, 7 dias, mês, ano ou tudo).
- **Empréstimos:** valor fixo de **R$ 200,00** com duas modalidades de pagamento parcelado:
  - **Modalidade 1:** 10× R$ 32,00 = R$ 320,00 (juros de R$ 120,00)
  - **Modalidade 2:** 15× R$ 25,00 = R$ 375,00 (juros de R$ 175,00)
- **Histórico:** todas as parcelas recebidas, com opção de **Exportar Excel**.
- **Adicionar cliente:** CPF validado, endereço **opcional** (preenchido pelo CEP), **dias de cobrança** (padrão: segunda a sábado; no plano diário os domingos são pulados), número do contrato automático e **funcionário que cadastrou**.
- **Lista de clientes**, com busca e filtros.
- **Memória por CPF:** ao digitar o CPF de quem já pegou empréstimo, aparece **"Cliente já cadastrado"** com o selo **PAGADOR** (verde) ou **NÃO PAGADOR** (vermelho), o histórico de contratos, e os dados do último cadastro já preenchidos. Não pagador é quem está na lista negra ou tem parcela vencida sem pagar.
- **Lista negra:** bloqueia novos empréstimos para um CPF e registra o motivo.
- **Cobrança por dia**, em cartões. Cada cartão mostra vencimento, valor investido, juros, total e funcionário, com botões **Cobrar** (WhatsApp) e **Receber**.
- **Cobrança diária pelo WhatsApp:** no horário configurado (padrão **10:00**), com o sistema aberto, aparece o painel "Hora da cobrança!" com todos que vencem hoje e os atrasados. Cada linha já traz a mensagem pronta com nome, valor e parcela: é só clicar em **Enviar** e apertar ➤ no WhatsApp. O botão **Resumo no meu WhatsApp** manda a lista do dia para o seu número. As mensagens e o horário se ajustam em Configurações. O envio é assistido (você confirma cada mensagem); envio 100% automático exigiria a API paga do WhatsApp Business e um servidor ligado o tempo todo.
- **Atrasados:** todas as parcelas vencidas, com dias de atraso.
- **Configurações** (admin): nome da empresa, capital inicial em caixa, valor do empréstimo, planos, periodicidade, cobrança pelo WhatsApp (horário, mensagens, seu número, dias de cobrança) e backup.


## Versão online (celular e computador com os mesmos dados)

A versão publicada no Claude (link do artefato **AR System**) guarda os dados num banco online privado, só seu.
Abra o mesmo link no computador e no celular, logado na mesma conta Claude, e os dois mostram os mesmos clientes;
o que você cadastra num aparece no outro sozinho.

**Levar os clientes do arquivo antigo para a versão online:**
1. No arquivo `AR-System.html` do computador, vá em **Configurações → Backup → Exportar** (salva um arquivo `backup-AAAA-MM-DD.json`).
2. Abra o link da versão online. Na tela de primeiro acesso, clique em **Já tenho um backup: importar** e escolha esse arquivo.
3. Entre com o mesmo usuário e senha de sempre.

## Dados compartilhados entre todos (banco online)

Com o banco online, **todos os funcionários veem e salvam os mesmos dados**, em qualquer computador ou celular,
e o que um cadastra aparece para os outros na hora. O banco usado é o [Supabase](https://supabase.com) (plano gratuito).

**Configuração (uma vez só, cerca de 10 minutos):**

1. Crie uma conta em **supabase.com** e clique em **New project**. Anote a senha do banco.
2. No menu do projeto, abra **SQL Editor → New query**, cole todo o conteúdo de [`supabase/setup.sql`](supabase/setup.sql) e clique em **Run**.
3. Abra **Authentication → Sign In / Providers → Email** e **desative "Confirm email"**. O login é por usuário, não por e-mail real.
4. Abra **Project Settings → API** e copie a **Project URL** e a chave **anon public**.
5. Cole os dois valores em [`js/config.js`](js/config.js):
   ```js
   window.LUMEN_CONFIG = {
     supabaseUrl: 'https://SEU-PROJETO.supabase.co',
     supabaseKey: 'SUA-CHAVE-ANON',
   };
   ```
6. Abra o site: aparecerá **"Crie o administrador"**. Depois, cadastre os funcionários em **Usuários**.

> A chave *anon* pode ficar no site: quem protege os dados são as regras de segurança do `setup.sql`
> (só usuários cadastrados acessam). **Nunca** use a chave *service_role* no site.

Sem essa configuração, o sistema funciona em **modo local**: os dados ficam só no navegador daquele computador.
O canto inferior do menu mostra em que modo você está: **"Sincronizado online"** ou **"Salvo só neste navegador"**.

## Como usar

**Jeito mais simples (uso individual):** baixe o arquivo [`dist/AR-System.html`](dist/AR-System.html), salve no computador e abra com dois cliques.
Ele contém o sistema inteiro em um arquivo só. Use sempre o **mesmo navegador** e faça backups em **Configurações → Exportar backup**.


Abra o `index.html` no navegador ou publique pelo GitHub Pages:
**Settings → Pages → Branch: `main` / root → Save**.
