# 🗑️ Configuração de Deleção Automática

Este guia configura deleção automática de dados do banco quando você deleta algo no site.

## 1️⃣ Edge Function para Deletar Posts

### Passo 1: Criar a Edge Function

1. No Supabase Dashboard → **Edge Functions** (menu lateral)
2. Clique em **"Create a new function"**
3. Nome: `delete_audio_post`
4. Template: "HTTP request with Postgres"
5. Substitua o conteúdo por:

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const supabase = createClient(supabaseUrl, supabaseServiceKey)

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return new Response('Missing authorization header', { status: 401 })
  }

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)

  if (authError || !user) {
    return new Response('Unauthorized', { status: 401 })
  }

  const { postId } = await req.json()

  if (!postId) {
    return new Response(
      JSON.stringify({ error: 'postId is required' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    )
  }

  try {
    // Verificar se o post pertence ao usuário
    const { data: post, error: fetchError } = await supabase
      .from('audio_posts')
      .select('id')
      .eq('id', postId)
      .eq('user_id', user.id)
      .single()

    if (fetchError || !post) {
      return new Response(
        JSON.stringify({ error: 'Post not found or unauthorized' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Deletar post (cascata deleta comentários e likes automaticamente)
    const { error: deleteError } = await supabase
      .from('audio_posts')
      .delete()
      .eq('id', postId)

    if (deleteError) throw deleteError

    return new Response(
      JSON.stringify({ message: 'Post deleted successfully' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})
```

6. Clique em **Deploy**
7. Copie a URL gerada (ex: `https://sua-projeto.supabase.co/functions/v1/delete_audio_post`)

---

## 2️⃣ Edge Function para Deletar Conta (Melhorada)

### Passo 1: Atualizar/Criar a Edge Function

1. No Supabase Dashboard → **Edge Functions**
2. Clique em **"Create a new function"** (ou edit a existente)
3. Nome: `delete_user_account`
4. Template: "HTTP request with Postgres"
5. Substitua o conteúdo por:

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const supabase = createClient(supabaseUrl, supabaseServiceKey)

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return new Response('Missing authorization header', { status: 401 })
  }

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)

  if (authError || !user) {
    return new Response('Unauthorized', { status: 401 })
  }

  try {
    // Deletar posts (cascata deleta likes e comentários)
    const { error: postsError } = await supabase
      .from('audio_posts')
      .delete()
      .eq('user_id', user.id)

    if (postsError) console.error('Posts delete error:', postsError)

    // Deletar seguidores
    const { error: followersError } = await supabase
      .from('followers')
      .delete()
      .or(`follower_id.eq.${user.id},following_id.eq.${user.id}`)

    if (followersError) console.error('Followers delete error:', followersError)

    // Deletar conversas onde é participante
    const { error: conversationsError } = await supabase
      .from('conversation_participants')
      .delete()
      .eq('user_id', user.id)

    if (conversationsError) console.error('Conversations delete error:', conversationsError)

    // Deletar perfil
    const { error: profileError } = await supabase
      .from('profiles')
      .delete()
      .eq('id', user.id)

    if (profileError) throw profileError

    // Deletar usuário de auth (DEVE SER POR ÚLTIMO)
    const { error: deleteError } = await supabase.auth.admin.deleteUser(user.id)

    if (deleteError) throw deleteError

    return new Response(
      JSON.stringify({ message: 'User account deleted successfully' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})
```

6. Clique em **Deploy**
7. Copie a URL gerada

---

## 3️⃣ Triggers no Banco de Dados (Automático)

Execute isso no **Supabase Dashboard → SQL Editor**:

```sql
-- ========================================
-- TRIGGERS PARA DELEÇÃO AUTOMÁTICA
-- ========================================

-- Trigger: Deletar notificações quando post é deletado
CREATE TRIGGER delete_post_notifications
AFTER DELETE ON public.audio_posts
FOR EACH ROW
BEGIN
  DELETE FROM public.notifications 
  WHERE reference_id = OLD.id 
  AND type IN ('like', 'comment');
END;

-- Trigger: Deletar notificações quando usuário é deletado
CREATE TRIGGER delete_user_notifications
AFTER DELETE ON public.profiles
FOR EACH ROW
BEGIN
  DELETE FROM public.notifications 
  WHERE user_id = OLD.id 
  OR reference_id = OLD.id;
END;

-- Trigger: Atualizar counter de posts quando comentário é deletado
CREATE TRIGGER update_post_comments_count_on_delete
AFTER DELETE ON public.comments
FOR EACH ROW
BEGIN
  UPDATE public.audio_posts 
  SET comments_count = (SELECT COUNT(*) FROM public.comments WHERE post_id = OLD.post_id)
  WHERE id = OLD.post_id;
END;

-- Trigger: Atualizar counter de likes quando like é deletado
CREATE TRIGGER update_post_likes_count_on_delete
AFTER DELETE ON public.likes
FOR EACH ROW
BEGIN
  UPDATE public.audio_posts 
  SET likes_count = (SELECT COUNT(*) FROM public.likes WHERE post_id = OLD.post_id)
  WHERE id = OLD.post_id;
END;
```

---

## 4️⃣ Adicionar URLs das Functions ao Código

Edite o arquivo `src/lib/supabase.ts` e adicione:

```typescript
export const DELETE_POST_FUNCTION_URL = 'https://sua-projeto.supabase.co/functions/v1/delete_audio_post'
export const DELETE_USER_FUNCTION_URL = 'https://sua-projeto.supabase.co/functions/v1/delete_user_account'
```

Substitua `sua-projeto` pela URL real do seu Supabase.

---

## 5️⃣ Resumo: Como Funciona Agora

### Ao deletar um POST:
1. ✅ Frontend chama Edge Function `delete_audio_post`
2. ✅ Function valida permissões (só o dono pode deletar)
3. ✅ Function deleta o post
4. ✅ `ON DELETE CASCADE` deleta likes e comentários automaticamente
5. ✅ Trigger deleta notificações relacionadas
6. ✅ Frontend atualiza a lista

### Ao deletar uma CONTA:
1. ✅ Frontend chama Edge Function `delete_user_account`
2. ✅ Function deleta todos os posts do usuário
3. ✅ Function deleta todas as relações (followers, conversas)
4. ✅ Function deleta o perfil
5. ✅ Function deleta a conta de auth
6. ✅ Triggers limpam notificações e counters
7. ✅ Frontend faz logout e redireciona

---

## ⚠️ IMPORTANTE

- Substitua `sua-projeto` pelas URLs reais
- Triggers precisam estar no banco (SQL)
- Edge Functions precisam estar deployadas
- Teste em um ambiente de testes antes de usar em produção
