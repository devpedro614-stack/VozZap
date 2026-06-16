import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, Camera, Loader2 } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Profile } from "@/types";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";

const schema = z.object({
  nome: z.string().min(2, "Mínimo 2 caracteres"),
  username: z.string().min(3).regex(/^[a-z0-9_]+$/, "Apenas letras minúsculas, números e _"),
  bio: z.string().max(200).optional(),
  cidade: z.string().max(100).optional(),
  website: z.string().url("URL inválida").optional().or(z.literal("")),
});

type FormData = z.infer<typeof schema>;

interface EditProfileModalProps {
  profile: Profile;
  onClose: () => void;
  onSave: (updated: Profile) => void;
}

export function EditProfileModal({ profile, onClose, onSave }: EditProfileModalProps) {
  const { user, refreshProfile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      nome: profile.nome,
      username: profile.username,
      bio: profile.bio ?? "",
      cidade: profile.cidade ?? "",
      website: profile.website ?? "",
    },
  });

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setAvatarUploading(true);
    const ext = file.name.split(".").pop();
    const fileName = `${user.id}/avatar.${ext}`;

    const { error } = await supabase.storage
      .from("avatars")
      .upload(fileName, file, { upsert: true, contentType: file.type });

    if (!error) {
      const { data } = supabase.storage.from("avatars").getPublicUrl(fileName);
      const url = `${data.publicUrl}?t=${Date.now()}`;
      await supabase.from("profiles").update({ avatar_url: url }).eq("id", user.id);
      setAvatarUrl(url);
      await refreshProfile();
      toast({ title: "Foto atualizada!", variant: "success" });
    } else {
      toast({ title: "Erro ao atualizar foto", variant: "destructive" });
    }
    setAvatarUploading(false);
  };

  const onSubmit = async (data: FormData) => {
    if (!user) return;
    setLoading(true);

    const { data: updated, error } = await supabase
      .from("profiles")
      .update({
        nome: data.nome,
        username: data.username,
        bio: data.bio || null,
        cidade: data.cidade || null,
        website: data.website || null,
      })
      .eq("id", user.id)
      .select()
      .single();

    if (!error && updated) {
      await refreshProfile();
      toast({ title: "Perfil atualizado!", variant: "success" });
      onSave(updated as Profile);
    } else {
      toast({ title: "Erro ao salvar", description: error?.message, variant: "destructive" });
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold">Editar perfil</h2>
          <button onClick={onClose} title="Fechar" className="p-2 rounded-lg hover:bg-muted transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Avatar */}
        <div className="flex justify-center mb-6">
          <div className="relative">
            <Avatar className="w-20 h-20">
              {avatarUrl && <AvatarImage src={avatarUrl} />}
              <AvatarFallback className="text-xl">{profile.nome.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#25D366] flex items-center justify-center shadow-md"
            >
              {avatarUploading ? (
                <Loader2 className="w-4 h-4 text-white animate-spin" />
              ) : (
                <Camera className="w-4 h-4 text-white" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
              title="Selecionar imagem"
            />
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input {...register("nome")} placeholder="Seu nome" />
            {errors.nome && <p className="text-xs text-red-500">{errors.nome.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Username</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">@</span>
              <Input {...register("username")} className="pl-7" placeholder="username" />
            </div>
            {errors.username && <p className="text-xs text-red-500">{errors.username.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Bio</Label>
            <Textarea {...register("bio")} placeholder="Fale sobre você..." rows={3} />
          </div>
          <div className="space-y-1.5">
            <Label>Cidade</Label>
            <Input {...register("cidade")} placeholder="Sua cidade" />
          </div>
          <div className="space-y-1.5">
            <Label>Link externo</Label>
            <Input {...register("website")} placeholder="https://seu-site.com" />
            {errors.website && <p className="text-xs text-red-500">{errors.website.message}</p>}
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={loading}>
              {loading ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
