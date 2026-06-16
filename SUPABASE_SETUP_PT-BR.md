+# 🚀 Configuração do Supabase - VozZap

## ⚡ Resumo
O app usa uma tabela chamada **`profiles`** para armazenar dados de usuários. Esta guia explica como configurar tudo no Supabase para o app funcionar.

## 📋 Checklist de Configuração

### 1️⃣ Criar as Tabelas (SQL)

1. Abra [https://app.supabase.com/](https://app.supabase.com/)
2. Selecione o projeto **vozzap-audio-social**
3. Vá para **SQL Editor** (menu esquerdo)
4. Clique em **New Query**
5. Copie o conteúdo de `SUPABASE_SETUP.sql` e cole na janela
6. Clique em **Run** (Ctrl + Enter)
7. Aguarde a mensagem de sucesso ✅

### 2️⃣ Verificar Tabelas Criadas

- Vá para **Database** → **Tables**
- Você deve ver:
  - ✅ `profiles`
  - ✅ `posts`
  - ✅ `comments`
  - ✅ `conversations`
  - ✅ `messages`

### 3️⃣ Verificar Autenticação

- Vá para **Authentication** → **Providers**
- Confirme que **Email** está **habilitado** ✅
- Clique em **Email** para expandir
- Procure por "Confirm email" ou "Confirm signup"
- Configure conforme necessário

### 4️⃣ Verificar Credenciais .env

No arquivo `.env` da raiz do projeto:

```env
VITE_SUPABASE_URL=https://mmmxkzdhfwipendxstye.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_layl5AuABxNXPcczLhDtvw_fNYLjmBt
```

**Estas devem estar preenchidas corretamente.** Se não, vá para:
- **Settings** → **API**
- Copie a **URL** e a **Public Key (anon)**
- Atualize o `.env`

---

## 🐛 Troubleshooting

### Erro: "User already registered"
- Significa que este email já existe no Supabase
- Solução: Use outro email ou delete o usuário em **Authentication** → **Users**

### Erro: "Insert or update on table profiles violates foreign key constraint"
- Significa a policy RLS está bloqueando a inserção
- Solução: Execute novamente o script SQL (tudo de uma vez)

### Erro: "relation 'public.profiles' does not exist"
- Significa a tabela não foi criada
- Solução: Volte ao passo 1 e execute o SQL

### Signup funciona mas profile não aparece
- Significa a policy de SELECT está incorreta
- Solução: Verifique em **Database** → **Tables** → **profiles** → **RLS** que as policies estão habilitadas

---

## ✅ Teste Agora

1. Inicie o dev server:
   ```bash
   npm run dev
   ```

2. Abra http://localhost:5173

3. Vá para **Registrar**

4. Preencha com um email único (ex: test+123@example.com)

5. Se funcionar, você verá:
   - ✅ Toast: "Conta criada!"
   - ✅ Redirecionamento para /login
   - ✅ Abra DevTools (F12) → Console para ver logs de debug

6. Se tiver erro, copie a mensagem de erro do console e compartilhe aqui

---

## 📚 Estrutura das Tabelas

### `profiles` (usuários)
```
- id: UUID (referência auth.users)
- username: TEXT (único)
- nome: TEXT
- bio: TEXT (opcional)
- avatar_url: TEXT (opcional)
- cidade: TEXT (opcional)
- website: TEXT (opcional)
- created_at: TIMESTAMP
- updated_at: TIMESTAMP
```

### `posts` (publicações com áudio)
```
- id: UUID (PK)
- user_id: UUID (FK → profiles)
- title: TEXT
- description: TEXT (opcional)
- audio_url: TEXT
- duration: INTEGER (segundos)
- likes_count: INTEGER
- comments_count: INTEGER
- created_at, updated_at: TIMESTAMP
```

### `comments` (comentários)
```
- id: UUID (PK)
- post_id: UUID (FK → posts)
- user_id: UUID (FK → profiles)
- content: TEXT
- created_at: TIMESTAMP
```

### `conversations` e `messages` (chat)
```
- Conversation: entre user1_id e user2_id
- Message: dentro de uma conversation
```

---

## 🔐 Row Level Security (RLS)

Cada tabela tem policies que garantem:
- ✅ Usuários só podem ver seus próprios dados (ou dados públicos)
- ✅ Usuários não podem deletar outras publicações
- ✅ Admins podem fazer tudo

Todas as policies já estão configuradas no script `SUPABASE_SETUP.sql`.
