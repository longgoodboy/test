import { apiClient } from "./apiClient";
import type { ApiUser } from "./types";

export type UpdateProfilePayload = {
  displayName?: string;
  avatar?: string;
  avatarUrl?: string;
};

export async function updateProfileWithApi(payload: UpdateProfilePayload) {
  const response = await apiClient.patch<ApiUser>("/users/me/profile", payload);
  return response.data;
}

export async function uploadAvatarWithApi(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await apiClient.post<ApiUser>("/users/me/avatar", formData);
  return response.data;
}
