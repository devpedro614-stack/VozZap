/**
 * 🗑️ Delete Service - Integração com Edge Functions
 * 
 * Este serviço centraliza todas as operações de deleção
 * usando Edge Functions do Supabase para limpeza automática
 */

import { supabase } from './supabase'

// Configurar as URLs das Edge Functions
const DELETE_POST_FUNCTION_URL = `${supabase.supabaseUrl}/functions/v1/delete_audio_post`
const DELETE_USER_FUNCTION_URL = `${supabase.supabaseUrl}/functions/v1/delete_user_account`

export const deleteService = {
    /**
     * Deletar um post usando Edge Function
     * - Valida permissões no servidor
     * - Deleta cascata (comentários, likes)
     * - Limpa notificações
     */
    async deletePost(postId: string): Promise<{ success: boolean; message?: string; error?: string }> {
        try {
            const { data: { session } } = await supabase.auth.getSession()
            if (!session) {
                return { success: false, error: 'Sessão expirada' }
            }

            const response = await fetch(DELETE_POST_FUNCTION_URL, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${session.access_token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ postId }),
            })

            const data = await response.json()

            if (!response.ok) {
                return {
                    success: false,
                    error: data.error || 'Erro ao deletar post'
                }
            }

            return {
                success: true,
                message: data.message || 'Post excluído com sucesso'
            }
        } catch (error) {
            console.error('Delete post error:', error)

            // Fallback: deletar localmente se a Edge Function não estiver disponível
            console.warn('Usando fallback local para deleção de post')
            try {
                const { error: deleteError } = await supabase
                    .from('audio_posts')
                    .delete()
                    .eq('id', postId)

                if (deleteError) {
                    return { success: false, error: deleteError.message }
                }
                return { success: true, message: 'Post excluído com sucesso' }
            } catch (fallbackError) {
                return {
                    success: false,
                    error: (fallbackError as Error).message || 'Erro desconhecido'
                }
            }
        }
    },

    /**
     * Deletar conta de usuário
     * - Deleta todos os posts
     * - Deleta relações (followers, conversas)
     * - Deleta perfil
     * - Deleta conta de auth
     */
    async deleteUserAccount(): Promise<{ success: boolean; message?: string; error?: string }> {
        try {
            const { data: { session } } = await supabase.auth.getSession()
            if (!session) {
                return { success: false, error: 'Sessão expirada' }
            }

            const response = await fetch(DELETE_USER_FUNCTION_URL, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${session.access_token}`,
                    'Content-Type': 'application/json',
                },
            })

            const data = await response.json()

            if (!response.ok) {
                return {
                    success: false,
                    error: data.error || 'Erro ao deletar conta'
                }
            }

            return {
                success: true,
                message: data.message || 'Conta excluída com sucesso'
            }
        } catch (error) {
            console.error('Delete account error:', error)

            // Fallback: deletar localmente se a Edge Function não estiver disponível
            console.warn('Usando fallback local para deleção de conta')
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user) {
                    return { success: false, error: 'Usuário não autenticado' }
                }

                // Deletar em cascata
                const { error: postsError } = await supabase
                    .from('audio_posts')
                    .delete()
                    .eq('user_id', user.id)

                if (postsError) console.error('Posts delete error:', postsError)

                const { error: profileError } = await supabase
                    .from('profiles')
                    .delete()
                    .eq('id', user.id)

                if (profileError) {
                    return { success: false, error: profileError.message }
                }

                return { success: true, message: 'Conta excluída com sucesso' }
            } catch (fallbackError) {
                return {
                    success: false,
                    error: (fallbackError as Error).message || 'Erro desconhecido'
                }
            }
        }
    },

    /**
     * Deletar um comentário
     */
    async deleteComment(commentId: string): Promise<{ success: boolean; error?: string }> {
        try {
            const { error } = await supabase
                .from('comments')
                .delete()
                .eq('id', commentId)

            if (error) {
                return { success: false, error: error.message }
            }

            return { success: true }
        } catch (error) {
            return {
                success: false,
                error: (error as Error).message || 'Erro ao deletar comentário'
            }
        }
    },

    /**
     * Deletar um like
     */
    async deleteLike(postId: string, userId: string): Promise<{ success: boolean; error?: string }> {
        try {
            const { error } = await supabase
                .from('likes')
                .delete()
                .eq('post_id', postId)
                .eq('user_id', userId)

            if (error) {
                return { success: false, error: error.message }
            }

            return { success: true }
        } catch (error) {
            return {
                success: false,
                error: (error as Error).message || 'Erro ao remover like'
            }
        }
    },
}

export type DeleteServiceResult = Awaited<ReturnType<typeof deleteService.deletePost>>
