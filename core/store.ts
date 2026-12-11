// Store de vérité du jeu (Zustand, version sans React). Le moteur 2D ne fait que lire cet état
// (getState / subscribe) et envoyer des actions ; il ne calcule ni dégâts ni collisions.

import { createStore, type StoreApi } from 'zustand/vanilla';
import type { GameData, ItemId, SpeciesId } from './data.ts';
import type { CreatureState } from './creature.ts';
import { createRng } from './rng.ts';
import { advance, dispatch, startBattle, skipPresentation } from './battle/engine.ts';
import { err, ok, type BattleCommand, type BattleError, type BattleOutcome, type BattleSetup, type BattleState, type Result } from './battle/types.ts';
import { advanceStep, beginStep, type Axis, type Direction, type TilePos, type Walker } from './exploration/grid.ts';

export type DexEntry = 'seen' | 'captured';

/** Sauvegarde (format de localStorage). Les champs annexes de l'ancien code restent permis. */
export interface SaveData {
  readonly version: number;
  readonly mapId: string;
  readonly pos: TilePos | null;
  readonly team: readonly CreatureState[];
  readonly box: readonly CreatureState[];
  readonly items: Readonly<Record<ItemId, number>>;
  readonly dex: Readonly<Record<SpeciesId, DexEntry>>;
  readonly flags: Readonly<Record<string, unknown>>;
  readonly badges: readonly string[];
  readonly lastHeal: { readonly mapId: string; readonly pos: TilePos } | null;
  readonly [legacy: string]: unknown;
}

export interface ExplorationState extends Walker {
  readonly mapId: string;
}

export interface GameActions {
  /** Remplace la sauvegarde (nouvelle partie, chargement). */
  setSave(save: SaveData): void;
  placePlayer(mapId: string, tile: TilePos, facing: Direction): void;
  face(facing: Direction): void;
  /** Lance un pas d'une case (dx, dy ∈ {-1, 0, 1}) ; ignoré si un pas est déjà en cours. */
  step(dx: Axis, dy: Axis, tilesPerSecond: number): void;
  /** Fait avancer le pas en cours ; renvoie true à l'arrivée. */
  tick(dt: number): boolean;

  startBattle(setup: Omit<BattleSetup, 'playerTeam' | 'items'>): void;
  battleCommand(cmd: BattleCommand): Result<BattleState, BattleError>;
  /** Le rendu a fini de jouer l'événement courant de la chronologie. */
  advanceBattle(): void;
  skipBattlePresentation(): void;
  /** Combat terminé : reporte l'équipe, le sac, le TeilleDex et la capture dans la sauvegarde. */
  finishBattle(): Result<BattleOutcome, { readonly code: 'notEnded' }>;
}

export interface GameStoreState {
  readonly data: GameData;
  readonly save: SaveData;
  readonly exploration: ExplorationState | null;
  readonly battle: BattleState | null;
  readonly rngSeed: number;
  readonly actions: GameActions;
}

export type GameStore = StoreApi<GameStoreState>;

/** Sauvegarde à écrire sur disque : position du joueur prise dans la tranche d'exploration. */
export function saveWithPosition(state: Pick<GameStoreState, 'save' | 'exploration'>): SaveData {
  const e = state.exploration;
  return e ? { ...state.save, mapId: e.mapId, pos: e.tile } : state.save;
}

/** Reporte un combat terminé dans la sauvegarde (fonction pure). */
export function commitBattle(save: SaveData, battle: BattleState): SaveData {
  const { core } = battle;
  const dex: Record<SpeciesId, DexEntry> = { ...save.dex };
  for (const id of core.seen) dex[id] ??= 'seen';
  let team = core.playerTeam;
  let box = save.box;
  if (core.captured) {
    dex[core.captured.creature.speciesId] = 'captured';
    if (core.captured.destination === 'team') team = [...team, core.captured.creature];
    else box = [...box, core.captured.creature];
  }
  return { ...save, team, box, items: core.items, dex };
}

export function createGameStore(data: GameData, save: SaveData, seed: number): GameStore {
  return createStore<GameStoreState>()((set, get) => {
    const withRng = <T>(fn: (rng: ReturnType<typeof createRng>) => T): T => {
      const rng = createRng(get().rngSeed);
      const out = fn(rng);
      set({ rngSeed: rng.seed });
      return out;
    };
    const explo = (fn: (e: ExplorationState) => ExplorationState): void => {
      const e = get().exploration;
      if (e) set({ exploration: fn(e) });
    };

    const actions: GameActions = {
      setSave: (next) => set({ save: next, battle: null }),

      // La position vit dans `exploration` ; la sauvegarde n'en garde une copie qu'à l'enregistrement
      // (saveWithPosition), pour ne pas recréer l'objet de sauvegarde à chaque pas.
      placePlayer: (mapId, tile, facing) => set({ exploration: { mapId, tile, facing, motion: null } }),
      face: (facing) => explo((e) => ({ ...e, facing })),
      step: (dx, dy, speed) => explo((e) => ({ ...e, ...beginStep(e, dx, dy, speed) })),
      tick: (dt) => {
        const e = get().exploration;
        if (!e?.motion) return false;
        const { walker, arrived } = advanceStep(e, dt);
        set({ exploration: { ...e, ...walker } });
        return arrived;
      },

      startBattle: (setup) => {
        const { save: sv } = get();
        set({ battle: startBattle({ ...setup, playerTeam: sv.team, items: sv.items }, data) });
      },
      battleCommand: (cmd) => {
        const b = get().battle;
        if (!b) return err({ code: 'wrongPhase', phase: 'ended', command: cmd.type });
        const r = withRng((rng) => dispatch(b, cmd, data, rng));
        if (r.ok) set({ battle: r.value });
        return r;
      },
      advanceBattle: () => {
        const b = get().battle;
        if (b) set({ battle: advance(b) });
      },
      skipBattlePresentation: () => {
        const b = get().battle;
        if (b) set({ battle: skipPresentation(b) });
      },
      finishBattle: () => {
        const b = get().battle;
        if (!b || b.phase.tag !== 'ended') return err({ code: 'notEnded' });
        const outcome = b.phase.outcome;
        set((s) => ({ save: commitBattle(s.save, b), battle: null }));
        return ok(outcome);
      },
    };

    return { data, save, exploration: null, battle: null, rngSeed: seed >>> 0, actions };
  });
}
