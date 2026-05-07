"use client";

import { useState } from "react";

function Tooltip({ text, side = "center" }: { text: string; side?: "center" | "right" }) {
  const pos = side === "right" ? "left-0" : "left-1/2 -translate-x-1/2";
  return (
    <span className="relative group inline-flex items-center ml-1.5">
      <span className="text-muted-foreground cursor-help text-[9px] border border-muted-foreground/30 rounded-full w-3.5 h-3.5 inline-flex items-center justify-center leading-none select-none font-mono">?</span>
      <span className={`pointer-events-none absolute ${pos} bottom-full mb-2 w-52 rounded-md bg-surface-2 border border-border-hi text-foreground text-[11px] px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity z-50 shadow-xl leading-relaxed`}>
        {text}
      </span>
    </span>
  );
}

export type PresetKey = "Szybki" | "Balans" | "Jakość";

export interface AdvancedParams {
  num_step: number;
  guidance_scale: number;
  language: string;
  speed: number;
  denoise: boolean;
  postprocess_output: boolean;
}

interface ParameterPresetsProps {
  preset: PresetKey;
  advanced: AdvancedParams;
  onPresetChange: (preset: PresetKey) => void;
  onAdvancedChange: (advanced: AdvancedParams) => void;
}

const PRESETS: Record<PresetKey, { num_step: number; guidance_scale: number; desc: string }> = {
  Szybki: { num_step: 16, guidance_scale: 2.0, desc: "16 kroków" },
  Balans: { num_step: 32, guidance_scale: 2.0, desc: "32 kroki" },
  Jakość: { num_step: 64, guidance_scale: 3.0, desc: "64 kroki" },
};

export function ParameterPresets({ preset, advanced, onPresetChange, onAdvancedChange }: ParameterPresetsProps) {
  const [expanded, setExpanded] = useState(false);

  const handlePreset = (p: PresetKey) => {
    onPresetChange(p);
    onAdvancedChange({ ...advanced, num_step: PRESETS[p].num_step, guidance_scale: PRESETS[p].guidance_scale });
  };

  const update = (patch: Partial<AdvancedParams>) => onAdvancedChange({ ...advanced, ...patch });

  return (
    <div className="space-y-3">
      {/* Preset buttons */}
      <div className="flex gap-2">
        {(Object.keys(PRESETS) as PresetKey[]).map((p) => (
          <button
            key={p}
            onClick={() => handlePreset(p)}
            className={[
              "flex-1 py-2 rounded-md text-xs font-mono tracking-wider border transition-all",
              preset === p
                ? "border-accent bg-[var(--accent-dim)] text-accent glow-accent-sm"
                : "border-border bg-surface-2 text-muted-foreground hover:border-border-hi hover:text-foreground",
            ].join(" ")}
          >
            <div>{p}</div>
            <div className="text-[9px] opacity-60 mt-0.5">{PRESETS[p].desc}</div>
          </button>
        ))}
      </div>

      {/* Toggle advanced */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="text-[10px] font-mono tracking-wider text-muted-foreground hover:text-accent transition-colors flex items-center gap-1"
      >
        <span className={`transition-transform ${expanded ? "rotate-90" : ""}`}>▶</span>
        {expanded ? "ukryj zaawansowane" : "zaawansowane"}
      </button>

      {/* Advanced grid */}
      {expanded && (
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface-2 p-3.5">

          <div>
            <label className="flex items-center text-[10px] font-mono text-muted-foreground tracking-wider uppercase mb-1.5">
              Język
              <Tooltip text="Język tekstu do syntezy. Domyślnie pobierany z profilu głosu." side="right" />
            </label>
            <input
              type="text"
              value={advanced.language}
              onChange={(e) => update({ language: e.target.value })}
              className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-mono text-foreground focus:outline-none focus:border-accent/50 transition-colors"
            />
          </div>

          <div>
            <label className="flex items-center text-[10px] font-mono text-muted-foreground tracking-wider uppercase mb-1.5">
              Tempo
              <Tooltip text="Szybkość mowy. 1.0 = normalne, >1.0 = szybciej, <1.0 = wolniej." />
            </label>
            <input
              type="number"
              step={0.1} min={0.5} max={2.0}
              value={advanced.speed}
              onChange={(e) => update({ speed: parseFloat(e.target.value) })}
              className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-mono text-foreground focus:outline-none focus:border-accent/50 transition-colors"
            />
          </div>

          <div>
            <label className="flex items-center text-[10px] font-mono text-muted-foreground tracking-wider uppercase mb-1.5">
              Kroki
              <Tooltip text="Liczba kroków dyfuzji. Więcej = lepsza jakość, wolniej. Szybki=16, Balans=32, Jakość=64." side="right" />
            </label>
            <input
              type="number"
              step={1} min={1} max={256}
              value={advanced.num_step}
              onChange={(e) => update({ num_step: parseInt(e.target.value) })}
              className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-mono text-foreground focus:outline-none focus:border-accent/50 transition-colors"
            />
          </div>

          <div>
            <label className="flex items-center text-[10px] font-mono text-muted-foreground tracking-wider uppercase mb-1.5">
              Guidance
              <Tooltip text="Siła trzymania się głosu referencyjnego. Wyżej = bliżej oryginału. Zalecane: 2.0–4.0." />
            </label>
            <input
              type="number"
              step={0.1} min={0} max={10}
              value={advanced.guidance_scale}
              onChange={(e) => update({ guidance_scale: parseFloat(e.target.value) })}
              className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-mono text-foreground focus:outline-none focus:border-accent/50 transition-colors"
            />
          </div>

          <div className="col-span-2 flex items-center gap-5 pt-1">
            <label className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground tracking-wider uppercase cursor-pointer hover:text-foreground transition-colors">
              <input
                type="checkbox"
                checked={advanced.denoise}
                onChange={(e) => update({ denoise: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              Denoise
              <Tooltip text="Odszumianie audio referencyjnego. Może poprawić jakość przy zaszumionych nagraniach." />
            </label>
            <label className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground tracking-wider uppercase cursor-pointer hover:text-foreground transition-colors">
              <input
                type="checkbox"
                checked={advanced.postprocess_output}
                onChange={(e) => update({ postprocess_output: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              Postprocess
              <Tooltip text="Usuwa długie cisze z wygenerowanego audio i dodaje fade in/out." />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
