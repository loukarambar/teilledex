// Sélecteurs de présentation : ce que l'écran doit montrer à l'instant T de la chronologie.
// Le rendu lit ces valeurs, jamais `core` directement, pour ne pas montrer un K.O. avant son animation.

import type { CreatureState } from '../creature.ts';
import type { StatusId } from '../data.ts';
import type { BattleEvent, BattleState, Side } from './types.ts';

export interface PresentedSide {
  readonly index: number;
  readonly creature: CreatureState;
  /** PV à afficher (la barre s'anime vers cette valeur). */
  readonly hp: number;
  readonly status: StatusId | null;
  readonly level: number;
}

export interface Presented {
  readonly player: PresentedSide;
  readonly foe: PresentedSide;
  /** L'adversaire a été capturé (le caddie s'est refermé). */
  readonly foeCaptured: boolean;
  /** Événement en cours de présentation, s'il y en a un. */
  readonly current: BattleEvent | null;
}

export function presented(state: BattleState): Presented {
  const { core, phase } = state;
  let playerIndex = core.activeIndex, foeIndex = core.foeIndex;
  let playerHp: number | null = null, foeHp: number | null = null;
  let playerStatus: StatusId | null | undefined, foeStatus: StatusId | null | undefined, playerLevel: number | undefined;
  let foeCaptured = core.captured !== null && phase.tag !== 'presenting';
  let current: BattleEvent | null = null;

  if (phase.tag === 'presenting') {
    ({ playerIndex, foeIndex } = phase.snapshot);
    playerHp = phase.snapshot.playerHp;
    foeHp = phase.snapshot.foeHp;
    playerStatus = phase.snapshot.playerStatus;
    foeStatus = phase.snapshot.foeStatus;
    playerLevel = phase.snapshot.playerLevel;
    current = phase.timeline[phase.cursor] ?? null;
    // Un événement prend effet dès qu'il commence (la barre de PV descend pendant son message).
    for (let i = 0; i <= phase.cursor; i++) {
      const e = phase.timeline[i];
      if (!e) break;
      switch (e.type) {
        case 'sendOut':
          if (e.side === 'player') { playerIndex = e.index; playerHp = e.hp; playerStatus = e.status; playerLevel = e.level; }
          else { foeIndex = e.index; foeHp = e.hp; foeStatus = e.status; }
          break;
        case 'statusInflicted':
          if (e.side === 'player') playerStatus = e.statusId; else foeStatus = e.statusId;
          break;
        case 'statusEnded':
          if (e.side === 'player') playerStatus = null; else foeStatus = null;
          break;
        case 'statusCured':
          if (e.teamIndex === playerIndex) playerStatus = null;
          break;
        case 'levelUp':
          if (e.teamIndex === playerIndex) playerLevel = e.level;
          break;
        case 'damage':
          if (e.side === 'player') playerHp = e.hpAfter; else foeHp = e.hpAfter;
          break;
        case 'xp':
          if (e.teamIndex === playerIndex) playerHp = e.hpAfter;
          break;
        case 'captureThrow':
          // La capture n'est acquise qu'une fois l'animation du caddie terminée.
          if (e.success && i < phase.cursor) foeCaptured = true;
          break;
        case 'message': case 'attack': case 'faint':
          break;
      }
    }
  }
  const pc = core.playerTeam[playerIndex], fc = core.foes[foeIndex];
  if (!pc || !fc) throw new Error('Combat incohérent : index de présentation hors limites');
  return {
    player: { index: playerIndex, creature: pc, hp: playerHp ?? pc.hp, status: playerStatus === undefined ? pc.status?.id ?? null : playerStatus, level: playerLevel ?? pc.level },
    foe: { index: foeIndex, creature: fc, hp: foeHp ?? fc.hp, status: foeStatus === undefined ? fc.status?.id ?? null : foeStatus, level: fc.level },
    foeCaptured,
    current,
  };
}

export const sideOf = (p: Presented, side: Side): PresentedSide => (side === 'player' ? p.player : p.foe);
