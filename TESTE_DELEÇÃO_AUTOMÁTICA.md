# 🧪 Guia de Testes - Deleção Automática

Instruções para testar se tudo está funcionando corretamente.

---

## ✅ Teste 1: Deleção de Post

### Pré-requisitos:
- ✅ Edge Function `delete_audio_post` deployada
- ✅ URL atualizada em `deleteService.ts`
- ✅ Usuário autenticado

### Passos:
1. Faça login no site
2. Vá para **Publicar** e crie um novo áudio
3. Aguarde o post aparecer na sua timeline
4. Clique nos **3 pontinhos** do seu post
5. Selecione **Excluir**
6. Confirme a exclusão

### Resultado Esperado:
- ✅ Post desaparece da timeline
- ✅ Mensagem de sucesso aparece
- ✅ Ir para Supabase Dashboard → `audio_posts` → Confirmar que foi deletado
- ✅ Likes e comentários do post também foram deletados
- ✅ Notificações relacionadas foram limpas

### Se der erro:
```
❌ "Erro ao excluir"
```
- Verifique a URL da Edge Function em `deleteService.ts`
- Verifique se a function foi deployada no Supabase
- Veja o console do navegador (F12) para erros
- Verifique os logs no Supabase Dashboard → Edge Functions → Logs

---

## ✅ Teste 2: Deleção de Comentário

### Passos:
1. Faça login no site
2. Abra um post qualquer
3. Clique em **Comentários**
4. Faça um comentário
5. Clique no menu do seu comentário
6. Selecione **Excluir**

### Resultado Esperado:
- ✅ Comentário desaparece
- ✅ Contador de comentários diminui
- ✅ No banco: Confirmar que o comentário foi deletado
- ✅ Notificação de comentário foi deletada

---

## ✅ Teste 3: Deleção de Like

### Passos:
1. Faça login no site
2. Clique no coração de um post
3. Veja o contador aumentar
4. Clique novamente no coração para remover

### Resultado Esperado:
- ✅ Contador de likes diminui
- ✅ Coração fica em branco
- ✅ No banco: Confirmar que o like foi deletado

---

## ✅ Teste 4: Deleção de Conta

### ⚠️ CUIDADO: ESTA AÇÃO NÃO PODE SER DESFEITA

### Passos:
1. Faça login com uma conta de teste
2. Vá para **Perfil → Configurações** (ou menu de perfil)
3. Procure pela opção **Deletar Conta** ou **Excluir Conta**
4. Clique em **Deletar**
5. Confirme **2 vezes** (por segurança)

### Resultado Esperado:
- ✅ 2 confirmações aparecem
- ✅ Você é desconectado automaticamente
- ✅ Redireciona para página de login
- ✅ Mensagem de sucesso: "Conta excluída"
- ✅ No banco:
  - `profiles` → Perfil foi deletado
  - `audio_posts` → Todos os posts foram deletados
  - `followers` → Todas as relações foram deletadas
  - `notifications` → Todas as notificações foram deletadas

### Se der erro:
```
❌ "Erro ao excluir a conta"
```
- Verifique a URL da Edge Function em `deleteService.ts`
- Verifique se a function foi deployada
- Tente fazer logout e login novamente
- Se persistir, verifique os logs do Supabase

---

## 🔍 Verificações no Banco de Dados

### Como verificar se os dados foram deletados:

1. Abra [Supabase Dashboard](https://app.supabase.com)
2. Vá para **SQL Editor**
3. Execute estas queries:

#### Verificar posts deletados:
```sql
SELECT * FROM public.audio_posts WHERE user_id = 'seu-user-id';
-- Deve estar vazio após deletar conta
```

#### Verificar comentários deletados:
```sql
SELECT * FROM public.comments WHERE post_id = 'seu-post-id';
-- Deve estar vazio após deletar post
```

#### Verificar likes deletados:
```sql
SELECT * FROM public.likes WHERE post_id = 'seu-post-id';
-- Deve estar vazio após deletar post
```

#### Verificar perfil deletado:
```sql
SELECT * FROM public.profiles WHERE id = 'seu-user-id';
-- Deve estar vazio após deletar conta
```

#### Verificar notificações deletadas:
```sql
SELECT * FROM public.notifications WHERE reference_id = 'seu-post-id';
-- Deve estar vazio após deletar post
```

---

## 📊 Teste de Cascata

### Como verificar se ON DELETE CASCADE está funcionando:

1. Crie um post e deixe 3 pessoas curtirem
2. Observe no banco:
   ```sql
   SELECT COUNT(*) FROM public.likes WHERE post_id = 'post-id';
   -- Resultado: 3
   ```

3. Agora delete o post via interface
4. Verifique novamente:
   ```sql
   SELECT COUNT(*) FROM public.likes WHERE post_id = 'post-id';
   -- Resultado: 0 (todos os likes foram deletados em cascata)
   ```

---

## 🔧 Teste de Fallback

Se a Edge Function não estiver disponível, o sistema deve funcionar localmente:

### Forçar uso do fallback:
1. No `deleteService.ts`, deixe uma URL inválida temporariamente
2. Tente deletar um post
3. Verifique se ainda funciona (usando fallback local)
4. Volte a colocar a URL correta

---

## 📝 Teste de Validação

### Verificar se apenas o dono pode deletar:

1. Usuário A: Cria um post
2. Usuário B: Tenta deletar o post de A
   - ❌ Deve dar erro 403 (Unauthorized)
3. Usuário A: Deleta seu próprio post
   - ✅ Funciona com sucesso

---

## 🧩 Teste de Counters

### Verificar se os contadores estão sendo atualizados:

1. Post X tem 0 comentários
2. Adicione 3 comentários
   - Counter deve ir para 3
3. Delete 1 comentário
   - Counter deve ir para 2
4. Delete 2 comentários
   - Counter deve ir para 0

---

## 📋 Checklist de Testes

- [ ] Deleção de post funciona
- [ ] Post desaparece da timeline
- [ ] Likes do post são deletados em cascata
- [ ] Comentários do post são deletados em cascata
- [ ] Notificações relacionadas são limpas
- [ ] Deleção de comentário funciona
- [ ] Contador de comentários é atualizado
- [ ] Deleção de like funciona
- [ ] Contador de likes é atualizado
- [ ] Deleção de conta funciona
- [ ] Usuário é desconectado após deletar conta
- [ ] Todos os dados do usuário são deletados
- [ ] Validation: Apenas dono pode deletar
- [ ] Fallback funciona se Edge Function cair
- [ ] Mensagens de erro são claras

---

## 🎯 Resultado Final

Se todos os testes passarem ✅, então:
- **A deleção automática está funcionando perfeitamente**
- **Os dados estão sendo limpos do banco corretamente**
- **A cascata de deleções está funcionando**
- **O sistema é seguro e confiável**

---

## 💡 Dicas

- Use o DevTools do navegador (F12) para ver logs
- Monitore os logs do Supabase em real-time
- Teste em um ambiente de staging antes de usar em produção
- Sempre faça backup antes de fazer testes em produção

---

**Happy Testing! 🚀**
