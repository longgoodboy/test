import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { buddies, currentBuddy } from "../../data/mockData";
import { getLocalizedBuddyContent } from "../../i18n/contentLocalization";
import { AUTH_TOKEN_KEY } from "../../services/apiClient";
import { getActiveBuddy, getBuddies, setActiveBuddy as setActiveBuddyApi } from "../../services/buddiesApi";
import type { Buddy as ApiBuddy } from "../../services/types";
import type { BuddyVariant } from "./BuddyModel";

const STORAGE_KEY = "study-buddy-active-id";
const API_ACTIVE_BUDDY_CACHE_KEY = "study-buddy-api-active-buddy";
const API_BUDDIES_CACHE_KEY = "study-buddy-api-buddies";
const PENDING_BUDDY_SELECTION_KEY = "study-buddy-pending-active-id";
const BUDDY_DATA_REFRESH_TTL_MS = 30_000;
const PENDING_BUDDY_SELECTION_TTL_MS = 15_000;

let buddyDataCache: { activeBuddy: ApiBuddy; buddies: ApiBuddy[]; fetchedAt: number } | null = null;
let buddyDataPromise: Promise<{ activeBuddy: ApiBuddy; buddies: ApiBuddy[] }> | null = null;

function readCachedJson<T>(storageKey: string): T | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) as T : null;
  } catch {
    return null;
  }
}

function mergeBuddyVisuals<T extends ApiBuddy>(buddy: T): T {
  const visualFallback = buddies.find((candidate) => candidate.id === buddy.id) ?? currentBuddy;

  return {
    ...visualFallback,
    ...buddy,
    description: buddy.description ?? visualFallback.description,
    accent: buddy.accent ?? visualFallback.accent,
    emoji: buddy.emoji ?? visualFallback.emoji,
    fallbackImage: buddy.fallbackImage ?? visualFallback.fallbackImage,
    gradient: buddy.gradient ?? visualFallback.gradient,
    level: buddy.level ?? visualFallback.level,
    mood: buddy.mood ?? visualFallback.mood,
    name: buddy.name ?? visualFallback.name,
    nextLevelXp: buddy.nextLevelXp ?? visualFallback.nextLevelXp,
    personality: buddy.personality ?? visualFallback.personality,
    role: buddy.role ?? visualFallback.role,
    skills: Array.isArray(buddy.skills) && buddy.skills.length ? buddy.skills : visualFallback.skills,
    tags: Array.isArray(buddy.tags) && buddy.tags.length ? buddy.tags : visualFallback.tags,
    type: buddy.type ?? visualFallback.type,
    xp: buddy.xp ?? visualFallback.xp,
  };
}

function buildOptimisticBuddy(id: BuddyVariant, apiBuddies: ApiBuddy[]): ApiBuddy {
  const apiMatch = apiBuddies.find((buddy) => buddy.id === id);
  if (apiMatch) {
    return mergeBuddyVisuals(apiMatch);
  }

  const fallbackBuddy = buddies.find((buddy) => buddy.id === id) ?? currentBuddy;
  return {
    ...fallbackBuddy,
    energy: currentBuddy.energy,
    focus: currentBuddy.focus,
    motivation: currentBuddy.motivation,
    quote: currentBuddy.quote,
  } as ApiBuddy;
}

function readCachedBuddyData() {
  if (buddyDataCache) {
    return buddyDataCache;
  }

  const cachedBuddies = readCachedJson<ApiBuddy[]>(API_BUDDIES_CACHE_KEY);
  const cachedActiveBuddy = readCachedJson<ApiBuddy>(API_ACTIVE_BUDDY_CACHE_KEY);
  if (!cachedBuddies?.length || !cachedActiveBuddy) {
    return null;
  }

  buddyDataCache = {
    activeBuddy: cachedActiveBuddy,
    buddies: cachedBuddies,
    fetchedAt: 0,
  };
  return buddyDataCache;
}

function readPendingBuddySelection() {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = readCachedJson<{ id: BuddyVariant; updatedAt: number }>(PENDING_BUDDY_SELECTION_KEY);
  if (!raw?.id || !raw.updatedAt) {
    return null;
  }

  if (Date.now() - raw.updatedAt > PENDING_BUDDY_SELECTION_TTL_MS) {
    window.localStorage.removeItem(PENDING_BUDDY_SELECTION_KEY);
    return null;
  }

  return raw;
}

function persistPendingBuddySelection(id: BuddyVariant) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(PENDING_BUDDY_SELECTION_KEY, JSON.stringify({ id, updatedAt: Date.now() }));
}

function clearPendingBuddySelection(id?: BuddyVariant) {
  if (typeof window === "undefined") {
    return;
  }

  const pending = readPendingBuddySelection();
  if (id && pending?.id && pending.id !== id) {
    return;
  }

  window.localStorage.removeItem(PENDING_BUDDY_SELECTION_KEY);
}

function persistBuddyData(buddies: ApiBuddy[], activeBuddy: ApiBuddy) {
  buddyDataCache = {
    activeBuddy,
    buddies,
    fetchedAt: Date.now(),
  };

  if (typeof window === "undefined") return;
  window.localStorage.setItem(API_BUDDIES_CACHE_KEY, JSON.stringify(buddies));
  window.localStorage.setItem(API_ACTIVE_BUDDY_CACHE_KEY, JSON.stringify(activeBuddy));
}

function loadBuddyData(force = false) {
  if (typeof window === "undefined" || !window.localStorage.getItem(AUTH_TOKEN_KEY)) {
    return Promise.resolve(null);
  }

  const cached = readCachedBuddyData();
  if (!force && cached && Date.now() - cached.fetchedAt < BUDDY_DATA_REFRESH_TTL_MS) {
    return Promise.resolve({
      activeBuddy: cached.activeBuddy,
      buddies: cached.buddies,
    });
  }

  if (buddyDataPromise) {
    return buddyDataPromise;
  }

  buddyDataPromise = Promise.all([getBuddies(), getActiveBuddy()])
    .then(([buddies, activeBuddy]) => {
      persistBuddyData(buddies, activeBuddy);
      return { activeBuddy, buddies };
    })
    .finally(() => {
      buddyDataPromise = null;
    });

  return buddyDataPromise;
}

export function useActiveBuddy() {
  const { i18n } = useTranslation();
  const hasAuthSession = typeof window !== "undefined" && Boolean(window.localStorage.getItem(AUTH_TOKEN_KEY));
  const [activeBuddyId, setActiveBuddyId] = useState<BuddyVariant>(() => {
    if (typeof window === "undefined") return currentBuddy.id;
    const stored = window.localStorage.getItem(STORAGE_KEY) as BuddyVariant | null;
    return stored ?? currentBuddy.id;
  });
  const [apiBuddies, setApiBuddies] = useState<ApiBuddy[]>(() => (hasAuthSession ? readCachedBuddyData()?.buddies ?? [] : []));
  const [apiActiveBuddy, setApiActiveBuddy] = useState<ApiBuddy | null>(() => {
    if (!hasAuthSession) {
      return null;
    }

    const cached = readCachedBuddyData();
    const pending = readPendingBuddySelection();
    if (pending) {
      return buildOptimisticBuddy(pending.id, cached?.buddies ?? []);
    }

    return cached?.activeBuddy ?? null;
  });
  const [isInitialLoading, setIsInitialLoading] = useState(hasAuthSession);

  const refreshBuddyData = useCallback(() => {
    return loadBuddyData(true)
      .then((payload) => {
        if (!payload) return;
        const pending = readPendingBuddySelection();
        if (pending && payload.activeBuddy.id !== pending.id) {
          const optimisticBuddy = buildOptimisticBuddy(pending.id, payload.buddies);
          setApiBuddies(payload.buddies);
          setApiActiveBuddy(optimisticBuddy);
          setActiveBuddyId(pending.id);
          setIsInitialLoading(false);
          return;
        }
        setApiBuddies(payload.buddies);
        setApiActiveBuddy(payload.activeBuddy);
        setActiveBuddyId(payload.activeBuddy.id as BuddyVariant);
        clearPendingBuddySelection(payload.activeBuddy.id as BuddyVariant);
        setIsInitialLoading(false);
      })
      .catch(() => {
        setApiBuddies([]);
        setApiActiveBuddy(null);
        setIsInitialLoading(false);
      });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.localStorage.getItem(AUTH_TOKEN_KEY)) return;
    let cancelled = false;

    loadBuddyData()
      .then((payload) => {
        if (!payload || cancelled) return;
        const { buddies: nextBuddies, activeBuddy: nextActiveBuddy } = payload;
        if (cancelled) return;
        const pending = readPendingBuddySelection();
        if (pending && nextActiveBuddy.id !== pending.id) {
          const optimisticBuddy = buildOptimisticBuddy(pending.id, nextBuddies);
          setApiBuddies(nextBuddies);
          setApiActiveBuddy(optimisticBuddy);
          setActiveBuddyId(pending.id);
          setIsInitialLoading(false);
          return;
        }
        setApiBuddies(nextBuddies);
        setApiActiveBuddy(nextActiveBuddy);
        setActiveBuddyId(nextActiveBuddy.id as BuddyVariant);
        clearPendingBuddySelection(nextActiveBuddy.id as BuddyVariant);
        setIsInitialLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setApiBuddies([]);
        setApiActiveBuddy(null);
        setIsInitialLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, activeBuddyId);
  }, [activeBuddyId]);

  const activeBuddy = useMemo(() => {
    if (apiActiveBuddy) {
      return getLocalizedBuddyContent(mergeBuddyVisuals(apiActiveBuddy), i18n.language);
    }
    const selected = buddies.find((buddy) => buddy.id === activeBuddyId) ?? currentBuddy;
    return getLocalizedBuddyContent({
      ...selected,
      energy: currentBuddy.energy,
      focus: currentBuddy.focus,
      motivation: currentBuddy.motivation,
      quote: currentBuddy.quote,
    }, i18n.language);
  }, [activeBuddyId, apiActiveBuddy, i18n.language]);

  const allBuddies = useMemo(
    () => (apiBuddies.length ? apiBuddies.map(mergeBuddyVisuals) : buddies).map((buddy) => getLocalizedBuddyContent(buddy, i18n.language)),
    [apiBuddies, i18n.language],
  );

  const selectBuddy = useCallback((id: BuddyVariant) => {
    setActiveBuddyId(id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, id);
    }
    persistPendingBuddySelection(id);

    const optimisticBuddy = buildOptimisticBuddy(id, apiBuddies);
    setApiActiveBuddy(optimisticBuddy);

    if (typeof window !== "undefined" && window.localStorage.getItem(AUTH_TOKEN_KEY)) {
      const cached = readCachedBuddyData();
      persistBuddyData(cached?.buddies ?? apiBuddies, optimisticBuddy);
    }

    if (typeof window !== "undefined" && window.localStorage.getItem(AUTH_TOKEN_KEY)) {
      void setActiveBuddyApi(id).then((nextBuddy) => {
        const mergedBuddy = mergeBuddyVisuals(nextBuddy);
        setApiActiveBuddy(mergedBuddy);
        const cached = readCachedBuddyData();
        persistBuddyData(cached?.buddies ?? apiBuddies, mergedBuddy);
        clearPendingBuddySelection(nextBuddy.id as BuddyVariant);
        window.localStorage.setItem(STORAGE_KEY, nextBuddy.id as BuddyVariant);
        setActiveBuddyId(nextBuddy.id as BuddyVariant);
      }).catch(() => undefined);
    }
  }, [apiBuddies]);

  return { activeBuddy, activeBuddyId, allBuddies, isInitialLoading, refreshBuddyData, selectBuddy };
}
