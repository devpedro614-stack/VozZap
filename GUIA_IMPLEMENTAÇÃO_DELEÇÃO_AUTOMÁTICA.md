# 🗑️ Deleção Automática - Guia de Implementação

Implementação completa para **excluir automaticamente do banco de dados quando excluir do site**.

---

## 📋 O que foi criado?

### 1. **Serviço de Deleção** (`src/lib/deleteService.ts`)
- Centraliza todas as operações de deleção
- Integrações com Edge Functions
- Fallbacks se as functions não estiverem disponíveis
- Métodos:
  - `deleteService.deletePost(postId)` - Deleta um post
  - `deleteService.deleteUserAccount()` - Deleta a conta do usuário
  - `deleteService.deleteComment(commentId)` - Deleta um comentário
  - `deleteService.deleteLike(postId, userId)` - Remove um like

### 2. **Edge Functions** (Supabase)
- `delete_audio_post` - Deleta um post com validação de permissão
- `delete_user_account` - Deleta conta completa em cascata

### 3. **Componentes Atualizados**
- ✅ `PostCard.tsx` - Agora usa `deleteService` para deletar posts
- ✅ `ProfilePage.tsx` - Agora usa `deleteService` para deletar conta

### 4. **Triggers no Banco** (SQL)
- Limpeza automática de notificações
- Atualização automática de contadores
- Cascata de deleções relacionadas

---

## 🚀 Passo a Passo de Implementação

### PASSO 1: Criar as Edge Functions no Supabase

1. Abra [Supabase Dashboard](https://app.supabase.com)
2. Vá para **Edge Functions** (menu lateral esquerdo)
3. Clique em **Create a new function**
4. Crie **Função 1: `delete_audio_post`**
   - Nome: `delete_audio_post`
   - Template: "HTTP request with Postgres"
   - Copie o código de `EDGE_FUNCTIONS_COPY_PASTE.txt` (FUNCTION 1)
   - Clique em **Deploy**
   - Copie a URL gerada

5. Crie **Função 2: `delete_user_account`**
   - Nome: `delete_user_account`
   - Template: "HTTP request with Postgres"
   - Copie o código de `EDGE_FUNCTIONS_COPY_PASTE.txt` (FUNCTION 2)
   - Clique em **Deploy**
   - Copie a URL gerada

### PASSO 2: Configurar URLs no Frontend

Edite `src/lib/deleteService.ts` e atualize as URLs:

```typescript
const DELETE_POST_FUNCTION_URL = 'https://seu-projeto.supabase.co/functions/v1/delete_audio_post'
const DELETE_USER_FUNCTION_URL = 'https://seu-projeto.supabase.co/functions/v1/delete_user_account'
```

**Onde obter a URL?** Após deploy da Edge Function, aparece em azul no Supabase Dashboard.

### PASSO 3: Criar Triggers no Banco de Dados

1. No Supabase Dashboard, vá para **SQL Editor**
2. Crie uma nova query
3. Copie TODO o conteúdo de `TRIGGERS_DELEÇÃO_AUTOMATICA.sql`
4. Execute

### PASSO 4: Testar no Frontend

```bash
npm install  # Se necessário
npm run dev
```

Teste:
1. ✅ Crie um post e tente deletar
2. ✅ Crie um comentário e tente deletar
3. ✅ Vá para a página de perfil e tente deletar a conta

---

## 🔄 Como Funciona Agora

### Ao clicar em "Excluir Publicação":
1. ✅ Frontend abre uma confirmação
2. ✅ Chama `deleteService.deletePost(postId)`
3. ✅ Edge Function valida que você é o dono
4. ✅ Edge Function deleta o post
5. ✅ `ON DELETE CASCADE` deleta likes e comentários automaticamente
6. ✅ Trigger deleta notificações relacionadas
7. ✅ Frontend mostra mensagem de sucesso

### Ao clicar em "Deletar Conta":
1. ✅ Frontend abre 2 confirmações
2. ✅ Chama `deleteService.deleteUserAccount()`
3. ✅ Edge Function deleta todos os posts
4. ✅ Edge Function deleta followers/conversas
5. ✅ Edge Function deleta o perfil
6. ✅ Edge Function deleta a conta de auth
7. ✅ Triggers limpam notificações
8. ✅ Frontend faz logout e vai para login

---

## 📁 Arquivos Criados/Modificados

### Criados:
- ✅ `src/lib/deleteService.ts` - Serviço de deleção
- ✅ `DELETE_AUTOMATION_SETUP.md` - Documentação completa
- ✅ `EDGE_FUNCTIONS_COPY_PASTE.txt` - Code snippet das Edge Functions
- ✅ `TRIGGERS_DELEÇÃO_AUTOMATICA.sql` - Triggers para o banco

### Modificados:
- ✅ `src/components/PostCard.tsx` - Integração com deleteService
- ✅ `src/pages/ProfilePage.tsx` - Integração com deleteService

---

## ⚠️ Importante

- **URLs das Edge Functions**: Não esqueça de atualizar em `deleteService.ts`
- **Triggers**: Precisam estar no banco antes de usar
- **Testes**: Sempre teste em ambiente de desenvolvimento primeiro
- **Permissões**: Edge Functions validam se você é o dono
- **Cascata**: ON DELETE CASCADE no banco já está configurado

---

## 🛠️ Troubleshooting

### Erro 404 ao deletar?
- Verifique a URL da Edge Function
- Confirme que a function foi deployada
- Verifique no Supabase Dashboard → Edge Functions → Logs

### Erro 403 (Unauthorized)?
- Você é o dono do post/conta?
- Token de autenticação expirou?
- Verifique se o user_id está correto

### Dados não sendo deletados em cascata?
- Confirme que `ON DELETE CASCADE` está nas migrations
- Verifique se os triggers foram executados
- Veja os logs do Supabase

### Fallback não funciona?
- Isso é normal se Edge Function está disponível
- Se Edge Function cair, o fallback entra em ação
- Veja o console do navegador para logs

---

## 📊 Resumo da Arquitetura

```
Frontend (React)
    ↓
deleteService.deletePost()
    ↓
Edge Function (delete_audio_post)
    ↓
Supabase Database
    ├─ Deleta audio_posts
    ├─ ON DELETE CASCADE → likes, comments
    └─ Trigger → notificações
```

---

## 🎯 Próximas Melhorias (Opcional)

- [ ] Adicionar soft delete (marcar como deletado em vez de remover)
- [ ] Adicionar histórico de deleções
- [ ] Adicionar confirmação com email
- [ ] Adicionar período de carência para recuperação
- [ ] Adicionar logs de deleção para audit

---

## ✅ Checklist de Implementação

- [ ] Criar Edge Function `delete_audio_post`
- [ ] Criar Edge Function `delete_user_account`
- [ ] Copiar URLs das functions
- [ ] Atualizar `src/lib/deleteService.ts` com as URLs
- [ ] Executar triggers no banco de dados
- [ ] Testar deleção de post
- [ ] Testar deleção de comentário
- [ ] Testar deleção de conta
- [ ] Verificar se os dados estão sendo deletados em cascata
- [ ] Verificar logs do Supabase

---

**Pronto! Agora a deleção é automática e segura.** 🎉
