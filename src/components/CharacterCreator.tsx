import React, { useEffect, useRef, useState } from 'react';
import { CLASSES, RACES } from '../data/worldData';
import { getHeroSprite } from '../engine/pixelSprites';
import { CombatClassId, RaceId } from '../types/game';

interface CharacterCreatorProps {
  onConfirm: (name: string, race: RaceId, classId: CombatClassId) => void;
  onBack: () => void;
}

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({ onConfirm, onBack }) => {
  const [name, setName] = useState('Aelric');
  const [race, setRace] = useState<RaceId>('human');
  const [classId, setClassId] = useState<CombatClassId>('warrior');
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let frame: 0 | 1 = 0;
    const draw = () => {
      const c = previewRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, c.width, c.height);
      const spr = getHeroSprite(race, classId, 'Lower', frame, 'down');
      ctx.drawImage(spr, 8, 8, 80, 80);
    };
    draw();
    const timer = setInterval(() => {
      frame = frame === 0 ? 1 : 0;
      draw();
    }, 350);
    return () => clearInterval(timer);
  }, [race, classId]);

  const selectedRace = RACES[race];
  const selectedClass = CLASSES[classId];

  return (
    <div className="w-full h-full bg-[#0d111a] flex items-center justify-center p-4 md:p-8 overflow-y-auto">
      <div className="w-full max-w-5xl rounded-lg border border-slate-700/80 bg-[#131926] p-6 md:p-8 flex flex-col gap-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold font-display text-amber-300">Forge Your Hero</h1>
            <p className="text-xs text-slate-400 mt-1">Select your lineage and combat calling. Non-combat professions unlock in-game.</p>
          </div>
          <button
            onClick={onBack}
            className="px-4 py-2 rounded border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            Back
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Preview & Name */}
          <div className="lg:col-span-4 flex flex-col gap-4 bg-[#0f1420] rounded border border-slate-800 p-5">
            <div className="flex flex-col items-center gap-3 py-2">
              <div className="w-24 h-24 rounded border border-amber-500/30 bg-[#182032] flex items-center justify-center">
                <canvas ref={previewRef} width={96} height={96} className="pixelated" />
              </div>
              <div className="text-center">
                <div className="text-sm font-bold text-slate-100">{name || 'Aetherborn'}</div>
                <div className="text-xs text-amber-400">
                  Lower · {selectedClass.tiers[0].title}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Hero Name</label>
              <input
                type="text"
                maxLength={18}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded border border-slate-700 bg-[#161e2e] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-400"
                placeholder="Enter hero name..."
              />
            </div>

            <div className="text-xs text-slate-300 space-y-1.5 border-t border-slate-800 pt-3">
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-400">Base HP</span>
                <span className="text-emerald-400">{Math.round(selectedClass.baseHp * (1 + selectedRace.statMods.hpPct))}</span>
              </div>
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-400">Base MP</span>
                <span className="text-sky-400">{Math.round(selectedClass.baseMp * (1 + selectedRace.statMods.mpPct))}</span>
              </div>
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-400">Base Attack</span>
                <span className="text-rose-400">{Math.round(selectedClass.baseAtk * (1 + selectedRace.statMods.atkPct))}</span>
              </div>
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-400">Combat Style</span>
                <span className="text-amber-300">{selectedClass.attackType === 'melee' ? 'Close Melee' : 'Ranged Arcane'}</span>
              </div>
            </div>
          </div>

          {/* Right: Race & Class Selectors */}
          <div className="lg:col-span-8 flex flex-col gap-5">
            <div>
              <div className="text-xs font-semibold text-slate-400 mb-2">1. Choose Race</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Object.values(RACES).map((r) => {
                  const active = race === r.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => setRace(r.id)}
                      className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                        active ? 'border-amber-400 bg-amber-500/10' : 'border-slate-800 bg-[#0f1420] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-100">{r.name}</span>
                        <span className="w-3 h-3 rounded-sm border border-white/20" style={{ backgroundColor: r.skinColor }} />
                      </div>
                      <p className="text-xs text-amber-300/90 mt-1">{r.bonusesText}</p>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">{r.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-400 mb-2">2. Choose Starting Class (Lower Tier)</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Object.values(CLASSES).map((c) => {
                  const active = classId === c.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => setClassId(c.id)}
                      className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                        active ? 'border-amber-400 bg-amber-500/10' : 'border-slate-800 bg-[#0f1420] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-100">{c.name}</span>
                        <span className="text-xs text-slate-400">{c.archetype}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{c.description}</p>
                      <div className="text-[11px] text-amber-300/80 mt-1.5 font-mono-num">
                        Ascends: {c.tiers.map((t) => t.tier).join(' → ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-800 pt-4">
          <button
            onClick={() => onConfirm(name, race, classId)}
            className="px-8 py-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
          >
            Enter Aethervale
          </button>
        </div>
      </div>
    </div>
  );
};
