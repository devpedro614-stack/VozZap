import { useState, useEffect } from "react";
import { Search, User, Mic } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/lib/supabase";
import { Profile, AudioPost, CATEGORIAS } from "@/types";
import { PostCard } from "@/components/PostCard";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

export function SearchPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<Profile[]>([]);
  const [posts, setPosts] = useState<AudioPost[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    if (!query.trim() && !selectedCategory) return;
    setLoading(true);

    if (query.trim()) {
      const [usersRes, postsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .or(`username.ilike.%${query}%,nome.ilike.%${query}%`)
          .limit(10),
        supabase
          .from("audio_posts")
          .select("*, profiles(*)")
          .or(`titulo.ilike.%${query}%,descricao.ilike.%${query}%`)
          .eq("visibilidade", "publico")
          .limit(20),
      ]);
      setUsers(usersRes.data as Profile[] ?? []);
      const postsData = postsRes.data ?? [];
      const enriched = await enrichPosts(postsData, user?.id);
      setPosts(enriched);
    } else if (selectedCategory) {
      const { data } = await supabase
        .from("audio_posts")
        .select("*, profiles(*)")
        .eq("categoria", selectedCategory)
        .eq("visibilidade", "publico")
        .order("created_at", { ascending: false })
        .limit(20);
      const enriched = await enrichPosts(data ?? [], user?.id);
      setPosts(enriched);
      setUsers([]);
    }

    setLoading(false);
  };

  const enrichPosts = async (postsData: AudioPost[], userId?: string): Promise<AudioPost[]> => {
    return Promise.all(
      postsData.map(async (post) => {
        const [likesRes, commentsRes, userLikedRes] = await Promise.all([
          supabase.from("likes").select("id", { count: "exact" }).eq("post_id", post.id),
          supabase.from("comments").select("id", { count: "exact" }).eq("post_id", post.id),
          userId
            ? supabase.from("likes").select("id").eq("post_id", post.id).eq("user_id", userId).single()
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
  };

  useEffect(() => {
    const timer = setTimeout(search, 400);
    return () => clearTimeout(timer);
  }, [query, selectedCategory]);

  const handleCategoryClick = (cat: string) => {
    setSelectedCategory(selectedCategory === cat ? null : cat);
    setQuery("");
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-4">
      <div className="sticky top-0 bg-background z-10 pb-3">
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedCategory(null); }}
            placeholder="Buscar usuários, áudios..."
            className="pl-10"
          />
        </div>

        {/* Categories */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {CATEGORIAS.map((cat) => (
            <button
              key={cat}
              onClick={() => handleCategoryClick(cat)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                selectedCategory === cat
                  ? "bg-[#25D366] text-white"
                  : "bg-muted text-muted-foreground hover:bg-[#25D366]/20"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {!query && !selectedCategory && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-[#25D366]/10 flex items-center justify-center mb-4">
            <Search className="w-8 h-8 text-[#25D366]" />
          </div>
          <h3 className="font-semibold mb-2">Descubra conteúdo</h3>
          <p className="text-muted-foreground text-sm">
            Pesquise usuários, áudios ou navegue por categorias
          </p>
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-8">
          <div className="w-6 h-6 border-2 border-[#25D366] border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {!loading && (query || selectedCategory) && (
        <Tabs defaultValue={users.length > 0 ? "users" : "posts"} className="mt-2">
          <TabsList className="w-full mb-4">
            <TabsTrigger value="users" className="flex-1">
              <User className="w-4 h-4 mr-1" /> Usuários ({users.length})
            </TabsTrigger>
            <TabsTrigger value="posts" className="flex-1">
              <Mic className="w-4 h-4 mr-1" /> Áudios ({posts.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="space-y-2">
            {users.length === 0 ? (
              <p className="text-center text-muted-foreground text-sm py-8">Nenhum usuário encontrado</p>
            ) : (
              users.map((u) => (
                <div
                  key={u.id}
                  onClick={() => navigate(`/profile/${u.id}`)}
                  className="flex items-center gap-3 p-3 bg-card border border-border rounded-xl cursor-pointer hover:bg-muted/50 transition-colors"
                >
                  <Avatar className="w-12 h-12">
                    {u.avatar_url && <AvatarImage src={u.avatar_url} />}
                    <AvatarFallback>{u.nome.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-semibold text-sm">{u.nome}</p>
                    <p className="text-xs text-muted-foreground">@{u.username}</p>
                    {u.bio && <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{u.bio}</p>}
                  </div>
                </div>
              ))
            )}
          </TabsContent>

          <TabsContent value="posts" className="space-y-4">
            {posts.length === 0 ? (
              <p className="text-center text-muted-foreground text-sm py-8">Nenhum áudio encontrado</p>
            ) : (
              posts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
