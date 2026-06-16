import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { AudioPost, CATEGORIAS } from "@/types";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";

const schema = z.object({
  titulo: z.string().min(1, "Título obrigatório").max(100),
  descricao: z.string().max(500).optional(),
  categoria: z.string().min(1, "Selecione uma categoria"),
  visibilidade: z.enum(["publico", "seguidores"]),
});

type FormData = z.infer<typeof schema>;

interface EditPostModalProps {
  post: AudioPost;
  onClose: () => void;
  onSave: (updated: AudioPost) => void;
}

export function EditPostModal({ post, onClose, onSave }: EditPostModalProps) {
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      titulo: post.titulo,
      descricao: post.descricao ?? "",
      categoria: post.categoria,
      visibilidade: post.visibilidade,
    },
  });

  const categoria = watch("categoria");
  const visibilidade = watch("visibilidade");

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    const { data: updated, error } = await supabase
      .from("audio_posts")
      .update({
        titulo: data.titulo,
        descricao: data.descricao || null,
        categoria: data.categoria,
        visibilidade: data.visibilidade,
      })
      .eq("id", post.id)
      .select()
      .single();

    if (!error && updated) {
      toast({ title: "Publicação atualizada!", variant: "success" });
      onSave({ ...post, ...updated } as AudioPost);
    } else {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md p-6 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold">Editar publicação</h2>
          <button onClick={onClose} title="Fechar" className="p-2 rounded-lg hover:bg-muted transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Título</Label>
            <Input {...register("titulo")} placeholder="Título do áudio" />
            {errors.titulo && <p className="text-xs text-red-500">{errors.titulo.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Descrição</Label>
            <Textarea {...register("descricao")} placeholder="Descreva seu áudio..." rows={3} />
          </div>

          <div className="space-y-1.5">
            <Label>Categoria</Label>
            <Select value={categoria} onValueChange={(v) => setValue("categoria", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma categoria" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIAS.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.categoria && <p className="text-xs text-red-500">{errors.categoria.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Visibilidade</Label>
            <Select value={visibilidade} onValueChange={(v) => setValue("visibilidade", v as "publico" | "seguidores")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="publico">🌍 Público</SelectItem>
                <SelectItem value="seguidores">👥 Somente seguidores</SelectItem>
              </SelectContent>
            </Select>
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
