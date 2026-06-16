-- ========================================
-- TRIGGERS PARA DELEÇÃO AUTOMÁTICA
-- ========================================
-- Execute estes scripts no Supabase Dashboard > SQL Editor
-- para automatizar limpeza de dados relacionados

-- 1️⃣ Trigger: Limpar notificações quando post é deletado
CREATE OR REPLACE FUNCTION delete_post_notifications()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM public.notifications 
  WHERE reference_id = OLD.id 
  AND type IN ('like', 'comment');
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER delete_post_notifications_trigger
AFTER DELETE ON public.audio_posts
FOR EACH ROW
EXECUTE FUNCTION delete_post_notifications();

-- 2️⃣ Trigger: Limpar notificações quando usuário é deletado
CREATE OR REPLACE FUNCTION delete_user_notifications()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM public.notifications 
  WHERE user_id = OLD.id 
  OR reference_id = OLD.id;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER delete_user_notifications_trigger
AFTER DELETE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION delete_user_notifications();

-- 3️⃣ Trigger: Atualizar contador de comentários quando deletado
CREATE OR REPLACE FUNCTION update_post_comments_count_on_delete()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.audio_posts 
  SET comments_count = (SELECT COUNT(*) FROM public.comments WHERE post_id = OLD.post_id)
  WHERE id = OLD.post_id;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_post_comments_count_on_delete_trigger
AFTER DELETE ON public.comments
FOR EACH ROW
EXECUTE FUNCTION update_post_comments_count_on_delete();

-- 4️⃣ Trigger: Atualizar contador de likes quando deletado
CREATE OR REPLACE FUNCTION update_post_likes_count_on_delete()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.audio_posts 
  SET likes_count = (SELECT COUNT(*) FROM public.likes WHERE post_id = OLD.post_id)
  WHERE id = OLD.post_id;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_post_likes_count_on_delete_trigger
AFTER DELETE ON public.likes
FOR EACH ROW
EXECUTE FUNCTION update_post_likes_count_on_delete();

-- 5️⃣ Trigger: Atualizar contador de comentários quando criado
CREATE OR REPLACE FUNCTION update_post_comments_count_on_insert()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.audio_posts 
  SET comments_count = (SELECT COUNT(*) FROM public.comments WHERE post_id = NEW.post_id)
  WHERE id = NEW.post_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_post_comments_count_on_insert_trigger
AFTER INSERT ON public.comments
FOR EACH ROW
EXECUTE FUNCTION update_post_comments_count_on_insert();

-- 6️⃣ Trigger: Atualizar contador de likes quando criado
CREATE OR REPLACE FUNCTION update_post_likes_count_on_insert()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.audio_posts 
  SET likes_count = (SELECT COUNT(*) FROM public.likes WHERE post_id = NEW.post_id)
  WHERE id = NEW.post_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_post_likes_count_on_insert_trigger
AFTER INSERT ON public.likes
FOR EACH ROW
EXECUTE FUNCTION update_post_likes_count_on_insert();

-- 7️⃣ Trigger: Deletar conversa vazia quando todos os participantes saem
CREATE OR REPLACE FUNCTION delete_empty_conversations()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM public.conversations
  WHERE id = OLD.conversation_id
    AND NOT EXISTS (
      SELECT 1 FROM public.conversation_participants WHERE conversation_id = OLD.conversation_id
    );
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER delete_empty_conversations_trigger
AFTER DELETE ON public.conversation_participants
FOR EACH ROW
EXECUTE FUNCTION delete_empty_conversations();

-- ========================================
-- VERIFICAÇÃO DE TRIGGERS
-- ========================================
-- Execute esta query para listar todos os triggers criados:
-- SELECT * FROM information_schema.triggers WHERE trigger_schema = 'public';

-- ========================================
-- Pronto! Agora as deleções são automáticas
-- ========================================
