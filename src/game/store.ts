import { create } from "zustand";
import { loadDifficulty, loadMuted, loadSensitivity, type Difficulty, type Sensitivity } from "./persist";

export type { Difficulty, Sensitivity };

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
  dangerDir: number;
  invuln: number;
  hp: number;
  maxHp: number;
  hurt: number;
  sensitivity: Sensitivity;
  difficulty: Difficulty;
  hints: number;
  hintLeft: number;
  lastStars: number;
  lastBonus: number;
  lastFloorTime: number;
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
  muted: loadMuted(),
  touchPlay: false,
  floor: 1,
  score: 0,
  blast: 1,
  shield: 1,
  dash: 1,
  danger: 0,
  dangerDir: 0,
  invuln: 0,
  hp: 4,
  maxHp: 4,
  hurt: 0,
  sensitivity: loadSensitivity(),
  difficulty: loadDifficulty(),
  hints: 3,
  hintLeft: 0,
  lastStars: 0,
  lastBonus: 0,
  lastFloorTime: 0,
  setMuted: (v) => set({ muted: v }),
  setTouchPlay: (v) => set({ touchPlay: v }),
}));
