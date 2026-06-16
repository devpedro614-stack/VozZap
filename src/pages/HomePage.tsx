import { useEffect, useState, useCallback } from "react";
import { AudioPost } from "@/types";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { PostCard } from "@/components/PostCard";
import { EditPostModal } from "@/components/EditPostModal";
import { Loader2, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";

const PAGE_SIZE = 10;

export function HomePage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<AudioPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [editingPost, setEditingPost] = useState<AudioPost | null>(null);
  const [page, setPage] = useState(0);

  const fetchPosts = useCallback(async (pageNum: number, append = false) => {
    if (pageNum === 0) setLoading(true);
    else setLoadingMore(true);

    const from = pageNum * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, error } = await supabase
      .from("audio_posts")
      .select("*, profiles(*)")
      .eq("visibilidade", "publico")
      .order("created_at", { ascending: false })
      .range(from, to);

    if (!error && data) {
      const postsWithCounts = await Promise.all(
        data.map(async (post) => {
          const [likesRes, commentsRes, userLikedRes] = await Promise.all([
            supabase.from("likes").select("id", { count: "exact" }).eq("post_id", post.id),
            supabase.from("comments").select("id", { count: "exact" }).eq("post_id", post.id),
            user
              ? supabase.from("likes").select("id").eq("post_id", post.id).eq("user_id", user.id).single()
              : Promise.resolve({ data: null }),
          ]);
          return {
            ...post,
            likes_count: likesRes.count ?? 0,
            comments_count: commentsRes.count ?? 0,
            user_liked: !!userLikedRes.data,
          };
        })
      );

      if (append) {
        setPosts((prev) => [...prev, ...postsWithCounts]);
      } else {
        setPosts(postsWithCounts);
      }
      setHasMore(data.length === PAGE_SIZE);
    }

    setLoading(false);
    setLoadingMore(false);
  }, [user]);

  useEffect(() => {
    setPage(0);
    fetchPosts(0, false);
  }, [fetchPosts]);

  const loadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchPosts(nextPage, true);
  };

  const handleDelete = (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  const handleEditSave = (updated: AudioPost) => {
    setPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
    setEditingPost(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-[#25D366] animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-4 space-y-4">
      {posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-20 h-20 rounded-full bg-[#25D366]/10 flex items-center justify-center mb-4">
            <Radio className="w-10 h-10 text-[#25D366]" />
          </div>
          <h3 className="text-lg font-semibold mb-2">Nenhum áudio ainda</h3>
          <p className="text-muted-foreground text-sm max-w-xs">
            Seja o primeiro a publicar um áudio e começar a conversa!
          </p>
        </div>
      ) : (
        <>
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onDelete={handleDelete}
              onEdit={setEditingPost}
            />
          ))}
          {hasMore && (
            <div className="flex justify-center py-4">
              <Button variant="outline" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                Carregar mais
              </Button>
            </div>
          )}
        </>
      )}

      {editingPost && (
        <EditPostModal
          post={editingPost}
          onClose={() => setEditingPost(null)}
          onSave={handleEditSave}
        />
      )}
    </div>
  );
}
