export type TutorEmotion =
  | "idle"
  | "happy"
  | "thinking"
  | "encourage"
  | "speaking";

export type TutorEvent =
  | "welcome"
  | "placement_intro"
  | "quiz_intro"
  | "hint"
  | "wrong_answer"
  | "correct_answer"
  | "quiz_completed";

export type TutorMode = "onboarding" | "placement" | "quiz" | "idle";

export type TutorResponse = {
  emotion: TutorEmotion;
  message: string;
  shouldSpeak: boolean;
};
