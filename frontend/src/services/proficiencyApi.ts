import { apiClient } from "./apiClient";
import type {
  PlacementAnswerResult,
  PlacementStartResponse,
  PlacementStatus,
  UserProficiency,
} from "./types";

export const getProficiencyMe = async (): Promise<UserProficiency> => {
  const response = await apiClient.get("/proficiency/me");
  return response.data;
};

export const getPlacementStatus = async (): Promise<PlacementStatus> => {
  const response = await apiClient.get("/proficiency/placement/status");
  return response.data;
};

export const startPlacementTest = async (): Promise<PlacementStartResponse> => {
  const response = await apiClient.post("/proficiency/placement/start");
  return response.data;
};

export const submitPlacementAnswer = async (
  testId: string,
  questionId: string,
  selectedOptionId: string
): Promise<PlacementAnswerResult> => {
  const response = await apiClient.post("/proficiency/placement/answer", {
    testId,
    questionId,
    selectedOptionId,
  });
  return response.data;
};
