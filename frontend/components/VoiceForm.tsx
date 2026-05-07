"use client";

import { useState, useRef, useCallback } from "react";
import { createVoice, updateVoice, transcribeAudio, Voice } from "@/lib/api";

interface VoiceFormProps {
  voice?: Voice;
  onClose: () => void;
  onSaved: () => void;
}

const LANGUAGES = [
  { code: "pl", label: "Polski" },
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
  { code: "ru", label: "Русский" },
  { code: "uk", label: "Українська" },
  { code: "cs", label: "Čeština" },
];

export function VoiceForm({ voice, onClose, onSaved }: VoiceFormProps) {
  const [name, setName] = useState(voice?.name ?? "");
  const [refText, setRefText] = useState(voice?.ref_text ?? "");
  const [language, setLanguage] = useState(voice?.language ?? "pl");
  const [file, setFile] = useState<File | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    if (f && !refText) handleTranscribe(f);
  };

  const handleTranscribe = useCallback(async (f: File) => {
    setTranscribing(true);
    setError("");
    try {
      const res = await transcribeAudio(f, language);
      setRefText(res.text);
    } catch (e) {
      setError("Błąd transkrypcji: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setTranscribing(false);
    }
  }, [language]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!voice && !file) { setError("Wybierz plik audio."); return; }
    if (!name.trim()) { setError("Podaj nazwę profilu."); return; }
    setSaving(true);
    try {
      if (voice) {
        await updateVoice(voice.id, { name: name.trim(), ref_text: refText.trim(), language, audio: file || undefined });
      } else {
        await createVoice(name.trim(), refText.trim(), language, file!);
      }
      onSaved();
    } catch (e) {
      setError("Błąd zapisu: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-surface border border-border rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">

        {/* Modal header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <span className="w-1 h-4 rounded-full bg-accent opacity-80" />
            <h3 className="font-display text-sm font-600 tracking-widest uppercase text-foreground">
              {voice ? "Edytuj profil" : "Nowy profil głosu"}
            </h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors text-lg leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">

          {/* Name */}
          <div>
            <label className="block text-[10px] font-mono text-muted-foreground tracking-widest uppercase mb-1.5">Nazwa</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent/50 transition-colors"
              placeholder="np. Agata"
            />
          </div>

          {/* Language */}
          <div>
            <label className="block text-[10px] font-mono text-muted-foreground tracking-widest uppercase mb-1.5">Język</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-foreground focus:outline-none focus:border-accent/50 transition-colors"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>

          {/* Audio file */}
          <div>
            <label className="block text-[10px] font-mono text-muted-foreground tracking-widest uppercase mb-1.5">Plik audio</label>
            <div
              className="relative rounded-md border border-dashed border-border-hi bg-surface-2 hover:border-accent/40 transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,video/mp4"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="px-3 py-3 text-sm text-center">
                {file ? (
                  <span className="text-accent font-mono text-xs">{file.name}</span>
                ) : (
                  <span className="text-muted-foreground text-xs font-mono">
                    {voice ? "kliknij aby zmienić plik" : "kliknij aby wybrać plik"}
                    <span className="block text-[10px] mt-0.5 opacity-60">WAV · OGG · MP3 · M4A · MP4</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Ref text */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] font-mono text-muted-foreground tracking-widest uppercase">
                Tekst referencyjny
              </label>
              {file && (
                <button
                  type="button"
                  onClick={() => handleTranscribe(file)}
                  disabled={transcribing}
                  className="text-[10px] font-mono tracking-wider px-2.5 py-1 rounded border border-accent/30 text-accent hover:bg-[var(--accent-dim)] transition-colors disabled:opacity-40"
                >
                  {transcribing ? "transkrybowanie…" : "auto-transkrypcja"}
                </button>
              )}
            </div>
            <textarea
              value={refText}
              onChange={(e) => setRefText(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent/50 transition-colors resize-none"
              placeholder="Transkrypcja pliku audio lub wygeneruj automatycznie…"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-md font-mono">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md border border-border text-sm font-mono text-muted-foreground hover:text-foreground hover:border-border-hi transition-colors"
            >
              anuluj
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-md bg-accent text-[#0B0D12] text-sm font-semibold hover:brightness-110 transition-all disabled:opacity-40 glow-accent-sm"
            >
              {saving ? "zapisywanie…" : voice ? "zapisz zmiany" : "utwórz profil"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
