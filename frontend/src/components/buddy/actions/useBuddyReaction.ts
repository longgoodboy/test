import { useCallback } from "react";
import { resolveBuddyAction, type BuddyReactionEvent, type ResolveBuddyActionInput } from "./buddyActionResolver";

type UseBuddyReactionOptions = Omit<ResolveBuddyActionInput, "event">;

export function useBuddyReaction(options: UseBuddyReactionOptions) {
  const triggerBuddyReaction = useCallback(
    (event: BuddyReactionEvent, payload: Partial<ResolveBuddyActionInput> = {}) => resolveBuddyAction({ ...options, ...payload, event }),
    [options],
  );

  return { triggerBuddyReaction };
}

