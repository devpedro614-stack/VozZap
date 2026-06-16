-- ==============================================
-- EDGE FUNCTION PARA DELETAR CONTA DO USUÁRIO
-- ==============================================
-- Esta Edge Function permite que o usuário autenticado
-- delete sua própria conta de forma segura

-- Passos para criar:

-- 1. No Supabase Dashboard, vá para:
--    Edge Functions (menu lateral esquerdo)

-- 2. Clique em "Create a new function"

-- 3. Nome: delete_user_account

-- 4. Escolha o template: "HTTP request with Postgres"

-- 5. Substitua o conteúdo do arquivo gerado por:

------- COPIE TUDO ABAIXO -------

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

  // Verificar token do usuário autenticado
  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)

  if (authError || !user) {
    return new Response('Unauthorized', { status: 401 })
  }

  try {
    // Deletar perfil (cascata irá deletar relacionados)
    const { error: profileError } = await supabase
      .from('profiles')
      .delete()
      .eq('id', user.id)

    if (profileError) throw profileError

    // Deletar usuário de auth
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

------- FIM DO CÓDIGO -------

-- 6. Clique em "Deploy"

-- 7. Copie a URL da função gerada (aparece em azul)

-- 8. Cole no arquivo src/lib/supabase.ts na variável EDGE_FUNCTION_URL

-- EXEMPLO DA URL:
-- https://sua-projeto.supabase.co/functions/v1/delete_user_account

-- Pronto! A função estará ativa.
