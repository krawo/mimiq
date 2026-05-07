"use client";

import { useState } from "react";
import { HistoryItem, getAudioUrl, deleteHistory } from "@/lib/api";

interface HistoryProps {
  items: HistoryItem[];
  onRefresh: () => void;
  voiceSelected: boolean;
}

export function History({ items, onRefresh, voiceSelected }: HistoryProps) {
  const [deleting, setDeleting] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try {
      await deleteHistory(id);
      onRefresh();
    } catch (e) {
      alert("Błąd usuwania: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5 mt-3">
        {items.map((item) => {
          const audioUrl = getAudioUrl(`/audio/history/${item.id}/${item.audio_filename}`);
          return (
            <div
              key={item.id}
              className="rounded-lg border border-border bg-surface-2 p-3 hover:border-border-hi transition-colors group"
            >
              {/* Text preview */}
              <p className="text-sm text-foreground line-clamp-2 mb-2 leading-snug">
                {item.text}
              </p>

              {/* Meta */}
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground mb-2.5">
                <span className="text-accent/70">{item.voice_name}</span>
                <span>·</span>
                <span>{item.preset}</span>
                <span>·</span>
                <span>{new Date(item.created_at).toLocaleString("pl-PL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
              </div>

              {/* Player */}
              <audio controls src={audioUrl} className="mb-2" />

              {/* Actions */}
              <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <a
                  href={audioUrl}
                  download={`${item.voice_name}_${item.id}.wav`}
                  className="text-[10px] font-mono tracking-wider px-2 py-1 rounded bg-border text-muted-foreground hover:text-foreground hover:bg-border-hi transition-colors"
                >
                  pobierz
                </a>
                <button
                  onClick={() => handleDelete(item.id)}
                  disabled={deleting === item.id}
                  className="text-[10px] font-mono tracking-wider px-2 py-1 rounded bg-red-500/10 text-red-500/60 hover:text-red-400 hover:bg-red-500/15 transition-colors disabled:opacity-40"
                >
                  {deleting === item.id ? "…" : "usuń"}
                </button>
              </div>
            </div>
          );
        })}

        {!voiceSelected && (
          <div className="text-center py-12 text-muted-foreground text-[10px] font-mono tracking-widest uppercase leading-relaxed">
            wybierz głos<br />aby zobaczyć historię
          </div>
        )}
        {voiceSelected && items.length === 0 && (
          <div className="text-center py-12 text-muted-foreground text-[10px] font-mono tracking-widest uppercase">
            brak nagrań dla tego głosu
          </div>
        )}
      </div>
    </div>
  );
}
