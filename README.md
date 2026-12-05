# AR System · Gestão de Empréstimos e Cobrança

Sistema web com visual claro e premium para controlar empréstimos, fichas de clientes e cobrança.

![Login](docs/login.png)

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

Abra o `index.html` no navegador ou publique pelo GitHub Pages:
**Settings → Pages → Branch: `main` / root → Save**.
