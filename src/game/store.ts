import { create } from "zustand";

export type Phase = "menu" | "playing" | "paused" | "cleared" | "caught";

type GameUi = {
  phase: Phase;
  time: number;
  collected: number;
  total: number;
  bestScore: number | null;
  bestFloor: number;
  seed: number;
  muted: boolean;
  touchPlay: boolean;
  floor: number;
  score: number;
  blast: number;
  shield: number;
  dash: number;
  danger: number;
  invuln: number;
  setMuted: (v: boolean) => void;
  setTouchPlay: (v: boolean) => void;
};

export const useGame = create<GameUi>((set) => ({
  phase: "menu",
  time: 0,
  collected: 0,
  total: 8,
  bestScore: null,
  bestFloor: 0,
  seed: 0,
  muted: false,
  touchPlay: false,
  floor: 1,
  score: 0,
  blast: 1,
  shield: 1,
  dash: 1,
  danger: 0,
  invuln: 0,
  setMuted: (v) => set({ muted: v }),
  setTouchPlay: (v) => set({ touchPlay: v }),
}));
