"use client";

import { useState, useEffect, useRef } from "react";
import { generateAudio, getGenerateStatus, Voice, getAudioUrl } from "@/lib/api";
import { ParameterPresets, PresetKey, AdvancedParams } from "./ParameterPresets";

interface GeneratorProps {
  selectedVoice?: Voice;
  onGenerated: () => void;
}

export function Generator({ selectedVoice, onGenerated }: GeneratorProps) {
  const [text, setText] = useState("");
  const [preset, setPreset] = useState<PresetKey>("Balans");
  const [advanced, setAdvanced] = useState<AdvancedParams>({
    num_step: 32,
    guidance_scale: 2.0,
    language: "Polish",
    speed: 1.0,
    denoise: false,
    postprocess_output: false,
  });
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (selectedVoice?.language) {
      setAdvanced((prev) => ({ ...prev, language: selectedVoice.language }));
    }
  }, [selectedVoice?.id]);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const handleGenerate = async () => {
    if (!selectedVoice) { setError("Wybierz głos z biblioteki."); return; }
    if (!text.trim()) { setError("Wpisz tekst do syntezy."); return; }
    setError("");
    setResultUrl(null);
    setLoading(true);
    setProgress(0);

    try {
      const { id: jobId } = await generateAudio({
        text: text.trim(),
        voice_id: selectedVoice.id,
        preset,
        ...advanced,
      });

      pollRef.current = setInterval(async () => {
        try {
          const status = await getGenerateStatus(jobId);
          setProgress(status.progress);

          if (status.status === "done" && status.audio_url) {
            clearInterval(pollRef.current!);
            pollRef.current = null;
            setResultUrl(getAudioUrl(status.audio_url));
            setLoading(false);
            setProgress(100);
            onGenerated();
          } else if (status.status === "error") {
            clearInterval(pollRef.current!);
            pollRef.current = null;
            setLoading(false);
            setError("Błąd generowania: " + (status.error || "nieznany błąd"));
          }
        } catch {
          // polling error – ignorujemy, spróbujemy ponownie za chwilę
        }
      }, 1000);
    } catch (e) {
      setLoading(false);
      setError("Błąd generowania: " + (e instanceof Error ? e.message : String(e)));
    }
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto gap-4">

      {/* Voice indicator */}
      <div className="flex items-center gap-2 mt-3">
        <span className="text-[10px] font-mono text-muted-foreground tracking-widest uppercase shrink-0">Głos</span>
        <div className={[
          "flex-1 rounded-md border px-3 py-1.5 text-sm transition-all",
          selectedVoice
            ? "border-accent/40 bg-[var(--accent-dim)] text-accent font-semibold"
            : "border-border bg-surface-2 text-muted-foreground italic",
        ].join(" ")}>
          {selectedVoice ? selectedVoice.name : "— wybierz z lewego panelu —"}
        </div>
      </div>

      {/* Textarea */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-mono text-muted-foreground tracking-widest uppercase">
          Tekst do syntezy
        </label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full min-h-[180px] rounded-md border border-border bg-surface-2 px-3.5 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent/50 focus:bg-surface resize-y transition-colors"
          placeholder="Wpisz tekst który ma zostać przeczytany głosem referencyjnym..."
        />
        <div className="text-right text-[10px] font-mono text-muted-foreground">{text.length} znaków</div>
      </div>

      {/* Presets */}
      <ParameterPresets
        preset={preset}
        advanced={advanced}
        onPresetChange={setPreset}
        onAdvancedChange={setAdvanced}
      />

      {/* Error */}
      {error && (
        <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-md font-mono">
          {error}
        </div>
      )}

      {/* Progress bar */}
      {loading && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
            <span className="uppercase tracking-widest">Generowanie</span>
            <span>{progress}%</span>
          </div>
          <div className="w-full h-2 bg-surface-2 rounded-full overflow-hidden border border-border">
            <div
              className="h-full bg-gradient-to-r from-accent to-accent/70 rounded-full transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          {progress < 100 && (
            <p className="text-[10px] font-mono text-muted-foreground/60">
              {progress < 30
                ? "Przygotowywanie modelu..."
                : progress < 85
                ? "Generowanie audio..."
                : "Kończenie..."}
            </p>
          )}
        </div>
      )}

      {/* Generate button */}
      <button
        onClick={handleGenerate}
        disabled={loading}
        className={[
          "w-full py-3 rounded-md text-sm font-semibold tracking-wider uppercase transition-all font-display",
          loading
            ? "bg-accent/20 text-accent/50 cursor-not-allowed border border-accent/20"
            : "bg-accent text-[#0B0D12] hover:brightness-110 glow-accent",
        ].join(" ")}
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <span className="inline-block w-3 h-3 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
            Generowanie...
          </span>
        ) : "Generuj"}
      </button>

      {/* Result */}
      {resultUrl && (
        <div className="rounded-lg border border-accent/20 bg-[var(--accent-dim)] p-3.5">
          <div className="text-[10px] font-mono text-accent/70 tracking-widest uppercase mb-2">Wynik</div>
          <audio controls src={resultUrl} />
        </div>
      )}
    </div>
  );
}
