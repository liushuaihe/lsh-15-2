import { create } from 'zustand';
import type { AttributeType, OfflineSettlement, PetState, PetStage } from '../types/pet';
import { calculateTimeDecay, getTodayDateString } from '../utils/decayEngine';
import { feedPet, getDailyFeedRemaining, getRemainingByAttribute } from '../utils/feedEngine';

const STORAGE_KEY = 'gene_pet_state_v1';

export function generatePetId(): string {
  return 'pet_' + Math.random().toString(36).substring(2, 10);
}

export function createInitialPet(): PetState {
  const now = Date.now();
  return {
    id: generatePetId(),
    name: '实验体 #' + Math.floor(Math.random() * 9000 + 1000),
    stage: 0 as PetStage,
    satiety: 70,
    mutation: 0,
    feedCountToday: 0,
    fireFeedCountToday: 0,
    iceFeedCountToday: 0,
    psyFeedCountToday: 0,
    lastFeedDate: getTodayDateString(),
    lastUpdateTime: now,
    dominantAttribute: null,
    fireExp: 0,
    iceExp: 0,
    psyExp: 0,
    createdAt: new Date().toISOString(),
    adversityTriggered: false,
  };
}

export function loadPetFromStorage(): PetState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PetState;
    const migrated: PetState = {
      fireFeedCountToday: 0,
      iceFeedCountToday: 0,
      psyFeedCountToday: 0,
      ...parsed,
    };
    return migrated;
  } catch {
    return null;
  }
}

export function savePetToStorage(pet: PetState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pet));
  } catch (e) {
    console.error('Failed to save pet state:', e);
  }
}

export interface FeedAnimation {
  id: number;
  type: AttributeType;
  value: number;
  x: number;
  y: number;
}

interface PetStore {
  pet: PetState;
  isInitialized: boolean;
  offlineSettlement: OfflineSettlement | null;
  showOfflineModal: boolean;
  feedAnimations: FeedAnimation[];
  isEvolving: boolean;

  initializePet: () => void;
  confirmOfflineSettlement: () => void;
  feed: (type: AttributeType, clickX?: number, clickY?: number) => { success: boolean; message?: string };
  tick: () => void;
  resetPet: () => void;
  removeFeedAnimation: (id: number) => void;
  setEvolving: (v: boolean) => void;
}

export const usePetStore = create<PetStore>((set, get) => ({
  pet: createInitialPet(),
  isInitialized: false,
  offlineSettlement: null,
  showOfflineModal: false,
  feedAnimations: [],
  isEvolving: false,

  initializePet: () => {
    const stored = loadPetFromStorage();
    const now = Date.now();

    if (!stored) {
      const fresh = createInitialPet();
      savePetToStorage(fresh);
      set({ pet: fresh, isInitialized: true });
      return;
    }

    const deltaMs = now - stored.lastUpdateTime;
    const deltaHours = deltaMs / 3600000;

    let pet = stored;
    let settlement: OfflineSettlement | null = null;
    let showModal = false;

    if (deltaHours >= 1) {
      const result = calculateTimeDecay(
        stored.satiety,
        stored.mutation,
        deltaHours,
        stored.adversityTriggered
      );

      pet = {
        ...stored,
        satiety: result.finalSatiety,
        mutation: result.finalMutation,
        lastUpdateTime: now,
        adversityTriggered: stored.adversityTriggered || result.adversityTriggered,
      };

      const today = getTodayDateString();
      if (pet.lastFeedDate !== today) {
        pet.feedCountToday = 0;
        pet.fireFeedCountToday = 0;
        pet.iceFeedCountToday = 0;
        pet.psyFeedCountToday = 0;
        pet.lastFeedDate = today;
      }

      settlement = {
        offlineHours: deltaHours,
        satietyDecay: result.totalSatietyDecay,
        mutationDelta: result.totalMutationDelta,
        finalSatiety: result.finalSatiety,
        finalMutation: result.finalMutation,
        snapshots: result.snapshots,
        warnings: result.warnings,
        adversityTriggered: result.adversityTriggered,
      };
      showModal = true;

      savePetToStorage(pet);
    } else {
      const today = getTodayDateString();
      if (pet.lastFeedDate !== today) {
        pet = { ...pet, feedCountToday: 0, fireFeedCountToday: 0, iceFeedCountToday: 0, psyFeedCountToday: 0, lastFeedDate: today, lastUpdateTime: now };
        savePetToStorage(pet);
      }
    }

    set({
      pet,
      isInitialized: true,
      offlineSettlement: settlement,
      showOfflineModal: showModal,
    });
  },

  confirmOfflineSettlement: () => {
    set({ showOfflineModal: false, offlineSettlement: null });
  },

  feed: (type: AttributeType, clickX?: number, clickY?: number) => {
    const { pet } = get();

    if (getDailyFeedRemaining(pet) <= 0) {
      return { success: false, message: '今日投喂次数已用完，请明天再来' };
    }

    if (getRemainingByAttribute(pet, type) <= 0) {
      const name = type === 'fire' ? '熔岩晶核' : type === 'ice' ? '霜寒凝露' : '灵能脉动';
      return { success: false, message: `${name}今日投喂次数已用完，请明天再来` };
    }

    const { updated, result } = feedPet(pet, type);
    savePetToStorage(updated);

    const animId = Date.now() + Math.random();
    const anim: FeedAnimation = {
      id: animId,
      type,
      value: result.satietyGain,
      x: clickX ?? window.innerWidth / 2,
      y: clickY ?? window.innerHeight / 2,
    };

    set((state) => ({
      pet: updated,
      feedAnimations: [...state.feedAnimations, anim],
      isEvolving: result.evolved,
    }));

    if (result.evolved) {
      setTimeout(() => get().setEvolving(false), 2500);
    }

    return { success: true };
  },

  tick: () => {
    const { pet } = get();
    const now = Date.now();
    const deltaMs = now - pet.lastUpdateTime;
    const deltaHours = deltaMs / 3600000;

    if (deltaHours >= 0.01) {
      const result = calculateTimeDecay(
        pet.satiety,
        pet.mutation,
        deltaHours,
        pet.adversityTriggered
      );

      const today = getTodayDateString();
      const dateChanged = pet.lastFeedDate !== today;
      const updated: PetState = {
        ...pet,
        satiety: result.finalSatiety,
        mutation: result.finalMutation,
        lastUpdateTime: now,
        adversityTriggered: pet.adversityTriggered || result.adversityTriggered,
        feedCountToday: dateChanged ? 0 : pet.feedCountToday,
        fireFeedCountToday: dateChanged ? 0 : pet.fireFeedCountToday,
        iceFeedCountToday: dateChanged ? 0 : pet.iceFeedCountToday,
        psyFeedCountToday: dateChanged ? 0 : pet.psyFeedCountToday,
        lastFeedDate: dateChanged ? today : pet.lastFeedDate,
      };

      savePetToStorage(updated);
      set({ pet: updated });
    }
  },

  resetPet: () => {
    const fresh = createInitialPet();
    savePetToStorage(fresh);
    set({ pet: fresh, feedAnimations: [], isEvolving: false });
  },

  removeFeedAnimation: (id: number) => {
    set((state) => ({
      feedAnimations: state.feedAnimations.filter((a) => a.id !== id),
    }));
  },

  setEvolving: (v: boolean) => {
    set({ isEvolving: v });
  },
}));
