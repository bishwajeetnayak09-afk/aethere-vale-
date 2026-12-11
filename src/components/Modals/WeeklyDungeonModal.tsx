import React from 'react';
import { Sparkles } from 'lucide-react';
import { ModalShell } from './ModalShell';

interface WeeklyDungeonModalProps {
  onClose: () => void;
}

export const WeeklyDungeonModal: React.FC<WeeklyDungeonModalProps> = ({ onClose }) => {
  return (
    <ModalShell
      title="Weekly Rift Dungeon"
      subtitle="Rotating Endgame Gauntlet"
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <div className="rounded border border-purple-500/45 bg-[#0d111a] p-6 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full border border-purple-400/50 bg-purple-950/60 flex items-center justify-center">
          <Sparkles className="w-6 h-6 text-purple-300" />
        </div>
        <div className="text-base font-bold font-display text-amber-300">
          Coming Soon — Available in the Next Update
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          The Astral Seal above the Weekly Rift Obelisk is still stabilizing. Prepare your Mythic arsenal, guild rank, and Dwarven-forged gear for the upcoming weekly gauntlet!
        </p>
        <button
          onClick={onClose}
          className="w-full min-h-[44px] rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
        >
          Close Notice
        </button>
      </div>
    </ModalShell>
  );
};
