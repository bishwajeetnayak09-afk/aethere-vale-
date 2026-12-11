import React from 'react';
import { AlertTriangle, Coins, MessageSquare, ShieldAlert } from 'lucide-react';
import { ZONES } from '../../data/worldData';
import { PlayerState, WorldState, ZoneId } from '../../types/game';
import { evaluateGuardEntry } from '../../utils/rpgLogic';
import { ModalShell } from './ModalShell';

interface GuardGateModalProps {
  player: PlayerState;
  world: WorldState;
  targetZone: ZoneId;
  gateLabel: string;
  onClose: () => void;
  onAttemptPersuade: (targetZone: ZoneId, chancePct: number) => void;
  onBribeGuards: (targetZone: ZoneId, cost: number) => void;
}

export const GuardGateModal: React.FC<GuardGateModalProps> = ({
  player,
  world,
  targetZone,
  gateLabel,
  onClose,
  onAttemptPersuade,
  onBribeGuards,
}) => {
  const check = evaluateGuardEntry(player, world, targetZone);
  const zDef = ZONES[targetZone];

  return (
    <ModalShell
      title={`Gate Check: ${zDef?.name || gateLabel}`}
      subtitle={`Armored Guards Block Entry · Your Gold: ${player.gold} G`}
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <div
          className={`rounded border p-3.5 space-y-2 ${
            check.underWarAlert
              ? 'border-rose-500/60 bg-rose-950/35 text-rose-200'
              : 'border-amber-500/45 bg-[#0d111a] text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            {check.underWarAlert ? <AlertTriangle className="w-4 h-4 text-rose-400" /> : <ShieldAlert className="w-4 h-4" />}
            {check.underWarAlert ? 'Wartime High Alert Active!' : 'Authorized Entry Required'}
          </div>
          <p className="text-xs leading-relaxed">{check.reason}</p>
        </div>

        <div className="rounded border border-slate-800 bg-[#0d111a] p-3.5 text-xs text-slate-300 space-y-1.5">
          <div className="font-bold text-slate-100">Permanent Ways to Pass Freely:</div>
          <div>• Reach Silver Guild Rank (Noble Estates) or Gold Guild Rank (Royal Castles)</div>
          <div>• Raise Local Reputation or Authority Rank</div>
          <div>• Accept an official Royal or Guild quest requiring access inside</div>
          <div>• Marry into this Noble House or Royal Court</div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            onClick={() => onAttemptPersuade(targetZone, check.persuasionChancePct)}
            className="min-h-[46px] px-4 py-2 rounded border border-sky-500/60 bg-sky-950/50 hover:bg-sky-900/60 text-sky-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            Persuade Guards ({check.persuasionChancePct}%)
          </button>

          <button
            disabled={player.gold < check.bribeCost}
            onClick={() => onBribeGuards(targetZone, check.bribeCost)}
            className={`min-h-[46px] px-4 py-2 rounded text-xs font-bold flex items-center justify-center gap-2 ${
              player.gold >= check.bribeCost
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Coins className="w-4 h-4" />
            Offer Bribe ({check.bribeCost} G)
          </button>
        </div>

        <p className="text-[11px] text-slate-400">
          Warning: Failed persuasion lowers your local province reputation by 8 points.
        </p>
      </div>
    </ModalShell>
  );
};
