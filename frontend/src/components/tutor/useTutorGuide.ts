import { useCallback } from "react";
import type { TFunction } from "i18next";
import type { TutorEvent, TutorResponse } from "./tutorTypes";

function buildTutorResponses(t: TFunction): Record<TutorEvent, TutorResponse> {
  return {
    welcome: {
      emotion: "encourage",
      message: t("tutor.responses.welcome"),
      shouldSpeak: true,
    },
    placement_intro: {
      emotion: "thinking",
      message: t("tutor.responses.placementIntro"),
      shouldSpeak: true,
    },
    quiz_intro: {
      emotion: "encourage",
      message: t("tutor.responses.quizIntro"),
      shouldSpeak: true,
    },
    hint: {
      emotion: "thinking",
      message: t("tutor.responses.hint"),
      shouldSpeak: true,
    },
    wrong_answer: {
      emotion: "thinking",
      message: t("tutor.responses.wrongAnswer"),
      shouldSpeak: true,
    },
    correct_answer: {
      emotion: "happy",
      message: t("tutor.responses.correctAnswer"),
      shouldSpeak: true,
    },
    quiz_completed: {
      emotion: "encourage",
      message: t("tutor.responses.quizCompleted"),
      shouldSpeak: true,
    },
  };
}

export function getTutorResponseForEvent(event: TutorEvent, t: TFunction): TutorResponse {
  return buildTutorResponses(t)[event];
}

export function useTutorGuide(): {
  getTutorResponse: (event: TutorEvent, t: TFunction, context?: unknown) => TutorResponse;
} {
  const getTutorResponse = useCallback((event: TutorEvent, t: TFunction) => getTutorResponseForEvent(event, t), []);

  return { getTutorResponse };
}
