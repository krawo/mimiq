"use client";

import { useState } from "react";
import { Voice, deleteVoice } from "@/lib/api";
import { VoiceForm } from "./VoiceForm";

interface VoiceLibraryProps {
  voices: Voice[];
  selectedId?: string;
  onSelect: (voice: Voice) => void;
  onRefresh: () => void;
}

export function VoiceLibrary({ voices, selectedId, onSelect, onRefresh }: VoiceLibraryProps) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Voice | undefined>(undefined);
  const [deleting, setDeleting] = useState<string | null>(null);

  const handleDelete = async (e: React.MouseEvent, voice: Voice) => {
    e.stopPropagation();
    if (!confirm(`Usunąć profil "${voice.name}"?`)) return;
    setDeleting(voice.id);
    try {
      await deleteVoice(voice.id);
      onRefresh();
    } finally {
      setDeleting(null);
    }
  };

  const handleEdit = (e: React.MouseEvent, voice: Voice) => {
    e.stopPropagation();
    setEditing(voice);
    setShowForm(true);
  };

  return (
    <div className="flex flex-col h-full">
      <button
        onClick={() => { setEditing(undefined); setShowForm(true); }}
        className="w-full mt-3 mb-4 py-2 rounded-md border border-dashed border-border-hi text-xs font-mono tracking-wider text-muted-foreground hover:border-accent hover:text-accent transition-colors"
      >
        + Dodaj profil głosu
      </button>

      <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
        {voices.map((voice) => {
          const isSelected = selectedId === voice.id;
          return (
            <button
              key={voice.id}
              onClick={() => onSelect(voice)}
              className={[
                "w-full text-left px-3.5 py-3 rounded-lg border transition-all group",
                isSelected
                  ? "border-accent bg-[var(--accent-dim)] glow-accent-sm"
                  : "border-border bg-surface-2 hover:border-border-hi",
              ].join(" ")}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className={`text-sm font-semibold truncate ${isSelected ? "text-accent" : "text-foreground"}`}>
                    {voice.name}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 truncate font-mono">
                    {voice.language.toUpperCase()} · {voice.ref_text ? voice.ref_text.slice(0, 40) + "…" : "brak transkrypcji"}
                  </div>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <span
                    onClick={(e) => handleEdit(e, voice)}
                    className="px-1.5 py-0.5 text-[10px] rounded bg-border-hi text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    edytuj
                  </span>
                  <span
                    onClick={(e) => handleDelete(e, voice)}
                    className={`px-1.5 py-0.5 text-[10px] rounded bg-red-500/10 text-red-500/70 hover:text-red-400 transition-colors cursor-pointer ${deleting === voice.id ? "opacity-50 pointer-events-none" : ""}`}
                  >
                    {deleting === voice.id ? "…" : "usuń"}
                  </span>
                </div>
              </div>
            </button>
          );
        })}

        {voices.length === 0 && (
          <div className="text-center py-12 text-muted-foreground text-xs font-mono tracking-wider">
            brak profili głosów
          </div>
        )}
      </div>

      {showForm && (
        <VoiceForm
          voice={editing}
          onClose={() => { setShowForm(false); setEditing(undefined); }}
          onSaved={() => { setShowForm(false); setEditing(undefined); onRefresh(); }}
        />
      )}
    </div>
  );
}
