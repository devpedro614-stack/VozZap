import { useState } from "react";
import { Heart, MessageCircle, MoreVertical, Trash2, Edit, Globe, Users, Share2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AudioPost } from "@/types";
import { AudioPlayer } from "./AudioPlayer";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { deleteService } from "@/lib/deleteService";
import { toast } from "@/hooks/use-toast";
import { CommentsModal } from "./CommentsModal";
import { useNavigate } from "react-router-dom";

interface PostCardProps {
  post: AudioPost;
  onDelete?: (id: string) => void;
  onEdit?: (post: AudioPost) => void;
}

const CATEGORIA_COLORS: Record<string, string> = {
  Conversa: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  Humor: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
  Relatos: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
  Música: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300",
  Notícias: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  Opinião: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
  Educação: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  Tecnologia: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300",
  Motivação: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  Outros: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-300",
};

export function PostCard({ post, onDelete, onEdit }: PostCardProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [liked, setLiked] = useState(post.user_liked ?? false);
  const [likesCount, setLikesCount] = useState(post.likes_count ?? 0);
  const [showComments, setShowComments] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [commentsCount, setCommentsCount] = useState(post.comments_count ?? 0);

  const isOwner = user?.id === post.user_id;

  const handleLike = async () => {
    if (!user) {
      toast({ title: "Faça login para curtir", variant: "destructive" });
      return;
    }

    if (liked) {
      const { error } = await supabase
        .from("likes")
        .delete()
        .eq("user_id", user.id)
        .eq("post_id", post.id);
      if (!error) {
        setLiked(false);
        setLikesCount((c) => c - 1);
      }
    } else {
      const { error } = await supabase.from("likes").insert({
        user_id: user.id,
        post_id: post.id,
      });
      if (!error) {
        setLiked(true);
        setLikesCount((c) => c + 1);
        // Notification
        if (post.user_id !== user.id) {
          await supabase.from("notifications").insert({
            user_id: post.user_id,
            type: "like",
            reference_id: post.id,
            read: false,
          });
        }
      }
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Tem certeza que deseja excluir esta publicação?")) return;

    try {
      const result = await deleteService.deletePost(post.id);

      if (result.success) {
        onDelete?.(post.id);
        toast({
          title: "Publicação excluída",
          description: result.message || "Sua publicação foi removida com sucesso",
          variant: "default"
        });
      } else {
        toast({
          title: "Erro ao excluir",
          description: result.error || "Não foi possível excluir a publicação",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast({
        title: "Erro",
        description: "Ocorreu um erro inesperado",
        variant: "destructive"
      });
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({ title: post.titulo, text: post.descricao ?? "" });
    } else {
      await navigator.clipboard.writeText(window.location.href);
      toast({ title: "Link copiado!", variant: "success" });
    }
  };

  const authorName = post.profiles?.nome ?? "Usuário";
  const authorUsername = post.profiles?.username ?? "user";
  const avatarUrl = post.profiles?.avatar_url;
  const initials = authorName.slice(0, 2).toUpperCase();
  const catColor = CATEGORIA_COLORS[post.categoria] ?? CATEGORIA_COLORS["Outros"];

  return (
    <>
      <div className="bg-card border border-border rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => navigate(`/profile/${post.user_id}`)}
          >
            <Avatar className="w-10 h-10">
              {avatarUrl && <AvatarImage src={avatarUrl} />}
              <AvatarFallback className="text-sm">{initials}</AvatarFallback>
            </Avatar>
            <div>
              <p className="font-semibold text-sm leading-tight">{authorName}</p>
              <p className="text-xs text-muted-foreground">@{authorUsername}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: ptBR })}
            </span>
            {isOwner && (
              <div className="relative">
                <button
                  onClick={() => setShowMenu(!showMenu)}
                  className="p-1.5 rounded-lg hover:bg-muted transition-colors"
                  aria-label="Menu de opções"
                  title="Menu de opções"
                >
                  <MoreVertical className="w-4 h-4 text-muted-foreground" />
                </button>
                {showMenu && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                    <div className="absolute right-0 top-8 z-20 bg-card border border-border rounded-xl shadow-xl min-w-[140px] overflow-hidden">
                      <button
                        onClick={() => { setShowMenu(false); onEdit?.(post); }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm hover:bg-muted transition-colors"
                      >
                        <Edit className="w-4 h-4" /> Editar
                      </button>
                      <button
                        onClick={() => { setShowMenu(false); handleDelete(); }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" /> Excluir
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="mb-3">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <h3 className="font-semibold text-base leading-tight">{post.titulo}</h3>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${catColor}`}>
              {post.categoria}
            </span>
            {post.visibilidade === "seguidores" ? (
              <span title="Somente seguidores"><Users className="w-3.5 h-3.5 text-muted-foreground" /></span>
            ) : (
              <span title="Público"><Globe className="w-3.5 h-3.5 text-muted-foreground" /></span>
            )}
          </div>
          {post.descricao && (
            <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{post.descricao}</p>
          )}
        </div>

        {/* Audio Player */}
        <div className="mb-3">
          <AudioPlayer src={post.audio_url} duration={post.duracao} />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-4 pt-1 border-t border-border">
          <button
            onClick={handleLike}
            className={`flex items-center gap-1.5 text-sm transition-colors active:scale-95 ${liked ? "text-red-500" : "text-muted-foreground hover:text-red-400"
              }`}
          >
            <Heart className={`w-5 h-5 ${liked ? "fill-current" : ""}`} />
            <span>{likesCount}</span>
          </button>
          <button
            onClick={() => setShowComments(true)}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-[#25D366] transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span>{commentsCount}</span>
          </button>
          <button
            onClick={handleShare}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-[#25D366] transition-colors ml-auto"
            aria-label="Compartilhar publicação"
            title="Compartilhar"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showComments && (
        <CommentsModal
          post={post}
          onClose={() => setShowComments(false)}
          onCommentAdded={() => setCommentsCount((c) => c + 1)}
          onCommentDeleted={() => setCommentsCount((c) => c - 1)}
        />
      )}
    </>
  );
}
