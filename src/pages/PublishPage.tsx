import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { Upload, Mic, X, MicOff, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORIAS } from "@/types";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";
import { AudioPlayer } from "@/components/AudioPlayer";

const schema = z.object({
  titulo: z.string().min(1, "Título obrigatório").max(100),
  descricao: z.string().max(500).optional(),
  categoria: z.string().min(1, "Selecione uma categoria"),
  visibilidade: z.enum(["publico", "seguidores"]),
});

type FormData = z.infer<typeof schema>;

export function PublishPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { visibilidade: "publico" },
  });

  const categoria = watch("categoria");
  const visibilidade = watch("visibilidade");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("audio/")) {
      toast({ title: "Arquivo inválido", description: "Selecione um arquivo de áudio", variant: "destructive" });
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast({ title: "Arquivo muito grande", description: "Máximo 50MB", variant: "destructive" });
      return;
    }
    setAudioFile(file);
    setAudioUrl(URL.createObjectURL(file));
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast({
        title: "Microfone não suportado",
        description: "Seu navegador não suporta gravação de áudio.",
        variant: "destructive",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => chunksRef.current.push(e.data);
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const file = new File([blob], `recording_${Date.now()}.webm`, { type: "audio/webm" });
        setAudioFile(file);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      setMediaRecorder(mr);
      setRecording(true);
    } catch (error) {
      const reason = error instanceof Error ? error.name : undefined;
      if (reason === "NotAllowedError" || reason === "PermissionDeniedError") {
        toast({
          title: "Permissão negada",
          description: "Permita o acesso ao microfone nas configurações do navegador.",
          variant: "destructive",
        });
      } else if (reason === "NotFoundError" || reason === "DevicesNotFoundError") {
        toast({
          title: "Microfone não encontrado",
          description: "Conecte um microfone e tente novamente.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Erro ao acessar microfone",
          description: String(error),
          variant: "destructive",
        });
      }
    }
  };

  const stopRecording = () => {
    mediaRecorder?.stop();
    setRecording(false);
    setMediaRecorder(null);
  };

  const getAudioDuration = (file: File): Promise<number> => {
    return new Promise((resolve) => {
      const audio = new Audio(URL.createObjectURL(file));
      audio.onloadedmetadata = () => resolve(Math.round(audio.duration));
      audio.onerror = () => resolve(0);
    });
  };

  const getProgressWidthClass = (progress: number) => {
    if (progress >= 100) return "w-full";
    if (progress >= 75) return "w-3/4";
    if (progress >= 50) return "w-1/2";
    if (progress >= 25) return "w-1/4";
    return "w-0";
  };

  const onSubmit = async (data: FormData) => {
    if (!user || !audioFile) {
      toast({ title: "Selecione um arquivo de áudio", variant: "destructive" });
      return;
    }

    setUploading(true);
    setUploadProgress(20);

    try {
      const ext = audioFile.name.split(".").pop() ?? "webm";
      const fileName = `${user.id}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("audios")
        .upload(fileName, audioFile, { contentType: audioFile.type });

      if (uploadError) throw uploadError;
      setUploadProgress(60);

      const { data: urlData } = supabase.storage.from("audios").getPublicUrl(fileName);
      const duracao = await getAudioDuration(audioFile);
      setUploadProgress(80);

      const { error: postError } = await supabase.from("audio_posts").insert({
        user_id: user.id,
        titulo: data.titulo,
        descricao: data.descricao || null,
        categoria: data.categoria,
        audio_url: urlData.publicUrl,
        duracao,
        visibilidade: data.visibilidade,
      });

      if (postError) throw postError;
      setUploadProgress(100);

      toast({ title: "Áudio publicado! 🎉", variant: "success" });
      navigate("/");
    } catch (err) {
      toast({ title: "Erro ao publicar", description: String(err), variant: "destructive" });
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold mb-6">Nova publicação</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Audio Upload Area */}
        <div className="space-y-3">
          <Label>Áudio</Label>
          {!audioFile ? (
            <div className="border-2 border-dashed border-border rounded-2xl p-8 text-center space-y-4">
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <Upload className="w-8 h-8" />
                <p className="text-sm">Arraste um arquivo ou</p>
              </div>
              <div className="flex gap-3 justify-center">
                <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-2" /> Selecionar arquivo
                </Button>
                <Button
                  type="button"
                  variant={recording ? "destructive" : "secondary"}
                  onClick={recording ? stopRecording : startRecording}
                >
                  {recording ? (
                    <><MicOff className="w-4 h-4 mr-2" /> Parar</>
                  ) : (
                    <><Mic className="w-4 h-4 mr-2" /> Gravar</>
                  )}
                </Button>
              </div>
              {recording && (
                <div className="flex items-center justify-center gap-2 text-red-500 animate-pulse">
                  <div className="w-2 h-2 rounded-full bg-red-500" />
                  <span className="text-sm font-medium">Gravando...</span>
                </div>
              )}
              <p className="text-xs text-muted-foreground">MP3, WAV, OGG, WEBM — máx. 50MB</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                aria-label="Selecionar arquivo de áudio"
                onChange={handleFileChange}
              />
            </div>
          ) : (
            <div className="bg-muted/30 border border-border rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#25D366]" />
                  <span className="text-sm font-medium truncate max-w-[200px]">{audioFile.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => { setAudioFile(null); setAudioUrl(null); }}
                  className="p-1.5 rounded-lg hover:bg-muted transition-colors"
                  aria-label="Remover áudio selecionado"
                  title="Remover áudio"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {audioUrl && <AudioPlayer src={audioUrl} />}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Título *</Label>
          <Input {...register("titulo")} placeholder="Dê um título ao seu áudio" />
          {errors.titulo && <p className="text-xs text-red-500">{errors.titulo.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label>Descrição</Label>
          <Textarea {...register("descricao")} placeholder="Conte um pouco sobre o áudio..." rows={3} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Categoria *</Label>
            <Select value={categoria} onValueChange={(v) => setValue("categoria", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Categoria" />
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
                <SelectItem value="seguidores">👥 Seguidores</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {uploading && (
          <div className="space-y-2">
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full bg-[#25D366] rounded-full transition-all duration-300 ${getProgressWidthClass(uploadProgress)}`}
              />
            </div>
            <p className="text-xs text-muted-foreground text-center">Enviando... {uploadProgress}%</p>
          </div>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={uploading || !audioFile}>
          {uploading ? "Publicando..." : "Publicar áudio 🎙️"}
        </Button>
      </form>
    </div>
  );
}
