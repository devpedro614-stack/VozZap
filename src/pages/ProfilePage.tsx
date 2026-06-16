import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Settings, Link as LinkIcon, MapPin, UserPlus, UserMinus, Mic } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

import { supabase } from "@/lib/supabase";
import { deleteService } from "@/lib/deleteService";
import { Profile, AudioPost } from "@/types";
import { PostCard } from "@/components/PostCard";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { EditProfileModal } from "@/components/EditProfileModal";
import { EditPostModal } from "@/components/EditPostModal";

export function ProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<AudioPost[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [editingPost, setEditingPost] = useState<AudioPost | null>(null);

  const targetId = userId ?? user?.id ?? "";
  const isOwner = user?.id === targetId;

  useEffect(() => {
    if (!targetId) return;
    fetchProfileData();
  }, [targetId]);

  const fetchProfileData = async () => {
    setLoading(true);

    const [profileRes, postsRes, followersRes, followingRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", targetId).single(),
      supabase.from("audio_posts").select("*, profiles(*)").eq("user_id", targetId).order("created_at", { ascending: false }),
      supabase.from("followers").select("id", { count: "exact" }).eq("following_id", targetId),
      supabase.from("followers").select("id", { count: "exact" }).eq("follower_id", targetId),
    ]);

    setProfile(profileRes.data as Profile);
    setFollowersCount(followersRes.count ?? 0);
    setFollowingCount(followingRes.count ?? 0);

    if (postsRes.data) {
      const enriched = await Promise.all(
        postsRes.data.map(async (post) => {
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
      setPosts(enriched);
    }

    if (user && !isOwner) {
      const { data } = await supabase
        .from("followers")
        .select("id")
        .eq("follower_id", user.id)
        .eq("following_id", targetId)
        .single();
      setIsFollowing(!!data);
    }

    setLoading(false);
  };

  const handleFollow = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (isFollowing) {
      await supabase.from("followers").delete()
        .eq("follower_id", user.id).eq("following_id", targetId);
      setIsFollowing(false);
      setFollowersCount((c) => c - 1);
    } else {
      await supabase.from("followers").insert({ follower_id: user.id, following_id: targetId });
      setIsFollowing(true);
      setFollowersCount((c) => c + 1);
      await supabase.from("notifications").insert({
        user_id: targetId,
        type: "follow",
        reference_id: user.id,
        read: false,
      });
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    if (!window.confirm("Tem certeza? Esta ação não pode ser desfeita!")) return;
    if (!window.confirm("Confirme novamente: sua conta será excluída permanentemente.")) return;

    try {
      const result = await deleteService.deleteUserAccount();

      if (result.success) {
        await supabase.auth.signOut();
        navigate("/login");
        toast({
          title: "Conta excluída",
          description: result.message || "Sua conta foi removida com sucesso.",
          variant: "default",
        });
      } else {
        toast({
          title: "Erro ao excluir",
          description: result.error || "Não foi possível excluir a conta",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      console.error("Delete account error:", err);
      toast({
        title: "Erro ao excluir",
        description: err?.message || "Não foi possível excluir a conta",
        variant: "destructive",
      });
    }
  };

  const handlePostDelete = (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  const handleEditSave = (updated: AudioPost) => {
    setPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
    setEditingPost(null);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-[#25D366] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">Perfil não encontrado</p>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto">
      {/* Cover / Header */}
      <div className="h-24 gradient-vozzo" />

      <div className="px-4 pb-6">
        <div className="flex items-end justify-between -mt-10 mb-4">
          <Avatar className="w-20 h-20 border-4 border-background shadow-xl">
            {profile.avatar_url && <AvatarImage src={profile.avatar_url} />}
            <AvatarFallback className="text-xl">{profile.nome.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="flex gap-2 mt-2">
            {isOwner ? (
              <Button variant="outline" size="sm" onClick={() => setShowEditProfile(true)}>
                <Settings className="w-4 h-4 mr-1" /> Editar
              </Button>
            ) : (
              <Button
                size="sm"
                variant={isFollowing ? "outline" : "default"}
                onClick={handleFollow}
              >
                {isFollowing ? (
                  <><UserMinus className="w-4 h-4 mr-1" /> Seguindo</>
                ) : (
                  <><UserPlus className="w-4 h-4 mr-1" /> Seguir</>
                )}
              </Button>
            )}
          </div>
        </div>

        <div className="mb-4">
          <h2 className="text-xl font-bold">{profile.nome}</h2>
          <p className="text-muted-foreground text-sm">@{profile.username}</p>
          {profile.bio && <p className="text-sm mt-2 leading-relaxed">{profile.bio}</p>}
          <div className="flex flex-wrap gap-3 mt-2">
            {profile.cidade && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="w-3 h-3" /> {profile.cidade}
              </span>
            )}
            {profile.website && (
              <a
                href={profile.website}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-[#25D366] hover:underline"
              >
                <LinkIcon className="w-3 h-3" /> {profile.website.replace(/^https?:\/\//, "")}
              </a>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="flex gap-6 py-3 border-y border-border mb-4">
          <div className="text-center">
            <p className="font-bold text-lg">{posts.length}</p>
            <p className="text-xs text-muted-foreground">Áudios</p>
          </div>
          <div className="text-center">
            <p className="font-bold text-lg">{followersCount}</p>
            <p className="text-xs text-muted-foreground">Seguidores</p>
          </div>
          <div className="text-center">
            <p className="font-bold text-lg">{followingCount}</p>
            <p className="text-xs text-muted-foreground">Seguindo</p>
          </div>
        </div>

        {/* Posts */}
        {posts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mb-3">
              <Mic className="w-7 h-7 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-sm">
              {isOwner ? "Você ainda não publicou nenhum áudio" : "Nenhum áudio publicado"}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onDelete={handlePostDelete}
                onEdit={setEditingPost}
              />
            ))}
          </div>
        )}

        {isOwner && (
          <div className="mt-8 pt-4 border-t border-border">
            <button
              onClick={handleDeleteAccount}
              className="text-sm text-red-500 hover:underline"
            >
              Excluir minha conta
            </button>
          </div>
        )}
      </div>

      {showEditProfile && (
        <EditProfileModal
          profile={profile}
          onClose={() => setShowEditProfile(false)}
          onSave={(updated) => { setProfile(updated); setShowEditProfile(false); }}
        />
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
