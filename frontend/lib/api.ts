const API_URL = "http://localhost:8000";

export interface Voice {
  id: string;
  name: string;
  ref_text: string;
  language: string;
  audio_filename: string;
  created_at: string;
}

export interface HistoryItem {
  id: string;
  text: string;
  voice_id: string;
  voice_name: string;
  preset: string;
  audio_filename: string;
  created_at: string;
  params: Record<string, unknown>;
}

export interface GenerateRequest {
  text: string;
  voice_id: string;
  preset: string;
  num_step?: number;
  guidance_scale?: number;
  language?: string;
  speed?: number;
  denoise?: boolean;
  postprocess_output?: boolean;
}

export interface HealthStatus {
  omnivoice_ready: boolean;
  whisper_ready: boolean;
}

export interface GenerateStatus {
  status: "processing" | "done" | "error";
  progress: number;
  audio_url?: string;
  error?: string;
}

export interface GenerateResponse {
  id: string;
  status: "processing";
}

async function fetchJson<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, options);
  if (!res.ok) {
    const err = await res.text().catch(() => "Unknown error");
    throw new Error(err);
  }
  return res.json() as Promise<T>;
}

export async function getHealth(): Promise<HealthStatus> {
  return fetchJson("/health");
}

export async function getVoices(): Promise<Voice[]> {
  return fetchJson("/voices");
}

export async function createVoice(
  name: string,
  ref_text: string,
  language: string,
  audio: File
): Promise<Voice> {
  const form = new FormData();
  form.append("name", name);
  form.append("ref_text", ref_text);
  form.append("language", language);
  form.append("audio", audio);
  return fetchJson("/voices", { method: "POST", body: form });
}

export async function updateVoice(
  id: string,
  data: { name?: string; ref_text?: string; language?: string; audio?: File }
): Promise<Voice> {
  const form = new FormData();
  if (data.name !== undefined) form.append("name", data.name);
  if (data.ref_text !== undefined) form.append("ref_text", data.ref_text);
  if (data.language !== undefined) form.append("language", data.language);
  if (data.audio) form.append("audio", data.audio);
  return fetchJson(`/voices/${id}`, { method: "PUT", body: form });
}

export async function deleteVoice(id: string): Promise<void> {
  await fetchJson(`/voices/${id}`, { method: "DELETE" });
}

export async function transcribeAudio(file: File, language: string): Promise<{ text: string }> {
  const form = new FormData();
  form.append("file", file);
  form.append("language", language);
  return fetchJson("/transcribe", { method: "POST", body: form });
}

export async function generateAudio(req: GenerateRequest): Promise<GenerateResponse> {
  return fetchJson("/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
}

export async function getGenerateStatus(jobId: string): Promise<GenerateStatus> {
  return fetchJson(`/generate/${jobId}/status`);
}

export async function getHistory(): Promise<HistoryItem[]> {
  return fetchJson("/history");
}

export async function deleteHistory(id: string): Promise<void> {
  await fetchJson(`/history/${id}`, { method: "DELETE" });
}

export function getAudioUrl(path: string): string {
  return `${API_URL}${path}`;
}
