"use client";

import { useEffect, useState } from "react";
import { VoiceLibrary } from "@/components/VoiceLibrary";
import { Generator } from "@/components/Generator";
import { History } from "@/components/History";
import { getVoices, getHistory, Voice, HistoryItem, getHealth, HealthStatus } from "@/lib/api";

export default function Home() {
  const [voices, setVoices] = useState<Voice[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<Voice | undefined>(undefined);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [v, h, he] = await Promise.all([getVoices(), getHistory(), getHealth()]);
      setVoices(v);
      setHistory(h);
      setHealth(he);
    } catch (e) {
      console.error("Błąd ładowania danych:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <header className="relative border-b border-border px-6 py-3 flex items-center justify-between bg-surface shrink-0">
        {/* amber accent line */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-accent to-transparent opacity-70" />

        <div className="flex items-center gap-3">
          <span className="text-accent text-lg">▲</span>
          <h1 className="font-display text-base font-700 tracking-widest uppercase text-foreground">
            OmniVoice
          </h1>
        </div>

        <div className="flex items-center gap-4 text-[11px] font-mono">
          {health ? (
            <>
              <StatusDot label="OmniVoice" ready={health.omnivoice_ready} />
              <StatusDot label="Whisper" ready={health.whisper_ready} />
            </>
          ) : (
            <span className="text-muted-foreground">Łączenie...</span>
          )}
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-[260px_1fr_300px] divide-y lg:divide-y-0 lg:divide-x divide-border">
        {loading ? (
          <div className="col-span-full flex items-center justify-center text-sm text-muted-foreground tracking-widest uppercase font-mono">
            inicjalizacja...
          </div>
        ) : (
          <>
            <section className="overflow-hidden flex flex-col bg-surface">
              <PanelHeader label="Biblioteka głosów" />
              <div className="flex-1 overflow-hidden p-4 pt-0">
                <VoiceLibrary
                  voices={voices}
                  selectedId={selectedVoice?.id}
                  onSelect={setSelectedVoice}
                  onRefresh={loadData}
                />
              </div>
            </section>

            <section className="overflow-hidden flex flex-col bg-background">
              <PanelHeader label="Generator" />
              <div className="flex-1 overflow-hidden p-4 pt-0">
                <Generator selectedVoice={selectedVoice} onGenerated={loadData} />
              </div>
            </section>

            <section className="overflow-hidden flex flex-col bg-surface">
              <PanelHeader label={selectedVoice ? `Historia · ${selectedVoice.name}` : "Historia"} />
              <div className="flex-1 overflow-hidden p-4 pt-0">
                <History
                  items={selectedVoice ? history.filter((h) => h.voice_id === selectedVoice.id) : []}
                  onRefresh={loadData}
                  voiceSelected={!!selectedVoice}
                />
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function PanelHeader({ label }: { label: string }) {
  return (
    <div className="px-4 py-3 border-b border-border flex items-center gap-2.5">
      <span className="w-1 h-3.5 rounded-full bg-accent opacity-80 shrink-0" />
      <span className="section-title">{label}</span>
    </div>
  );
}

function StatusDot({ label, ready }: { label: string; ready: boolean }) {
  return (
    <span className="flex items-center gap-1.5 text-muted-foreground">
      <span className={`relative flex w-1.5 h-1.5`}>
        {ready && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-40" />
        )}
        <span className={`rounded-full w-1.5 h-1.5 ${ready ? "bg-accent" : "bg-red-500"}`} />
      </span>
      {label}
    </span>
  );
}
