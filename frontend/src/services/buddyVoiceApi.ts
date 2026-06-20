import { apiClient } from "./apiClient";

export type BuddyVoiceProfile = "buddy_female" | "buddy_male";

export type BuddyVoiceStatus = {
  baseUrl: string;
  cacheDir: string;
  enabled: boolean;
  message: string;
  profiles: Record<string, {
    hasPromptText: boolean;
    hasReferenceAudio: boolean;
    label: string;
    referenceAudioExists: boolean;
  }>;
  provider: string;
  ready: boolean;
};

export type BuddyVoiceSynthesizeResponse = {
  audioUrl: string;
  cached: boolean;
  filename: string;
  profile: BuddyVoiceProfile;
};

export async function getBuddyVoiceStatus() {
  const response = await apiClient.get<BuddyVoiceStatus>("/buddy-voice/status");
  return response.data;
}

export async function synthesizeBuddyVoice(payload: {
  profile: BuddyVoiceProfile;
  speedFactor?: number;
  text: string;
}) {
  const response = await apiClient.post<BuddyVoiceSynthesizeResponse>("/buddy-voice/synthesize", payload);
  return response.data;
}
