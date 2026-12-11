import React, { useEffect, useRef, useState } from 'react';
import { CLASSES, RACES } from '../data/worldData';
import { getHeroSprite } from '../engine/pixelSprites';
import { CombatClassId, Gender, RaceId } from '../types/game';

interface CharacterCreatorProps {
  onConfirm: (name: string, race: RaceId, classId: CombatClassId, gender: Gender) => void;
  onBack: () => void;
}

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({ onConfirm, onBack }) => {
  const [name, setName] = useState('Aelric');
  const [gender, setGender] = useState<Gender>('male');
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
      const spr = getHeroSprite(race, classId, 'Lower', frame, 'down', gender);
      ctx.drawImage(spr, 8, 8, 80, 80);
    };
    draw();
    const timer = setInterval(() => {
      frame = frame === 0 ? 1 : 0;
      draw();
    }, 350);
    return () => clearInterval(timer);
  }, [race, classId, gender]);

  const selectedRace = RACES[race];
  const selectedClass = CLASSES[classId];

  return (
    <div className="w-full h-[100dvh] bg-[#0d111a] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-5xl rounded-lg border border-slate-700/80 bg-[#131926] p-4 sm:p-6 md:p-8 flex flex-col gap-4 sm:gap-6 my-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 sm:pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-display text-amber-300">Forge Your Hero</h1>
            <p className="text-xs text-slate-400 mt-1">Select your lineage, gender, and combat calling. Guilds & professions await in Aethervale.</p>
          </div>
          <button
            onClick={onBack}
            className="min-h-[44px] px-4 py-2 rounded border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            Back
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
          {/* Left: Preview, Name & Gender */}
          <div className="lg:col-span-4 flex flex-col gap-3.5 bg-[#0f1420] rounded border border-slate-800 p-4 sm:p-5">
            <div className="flex flex-col items-center gap-2.5 py-1">
              <div className="w-24 h-24 rounded border border-amber-500/30 bg-[#182032] flex items-center justify-center">
                <canvas ref={previewRef} width={96} height={96} className="pixelated" />
              </div>
              <div className="text-center">
                <div className="text-sm font-bold text-slate-100">{name || 'Aetherborn'}</div>
                <div className="text-xs text-amber-400">
                  {gender === 'male' ? '♂ Male' : '♀ Female'} · {selectedClass.tiers[0].title}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Gender</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGender('male');
                    if (name === 'Aelira') setName('Aelric');
                  }}
                  className={`min-h-[44px] rounded border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    gender === 'male'
                      ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                      : 'border-slate-700 bg-[#161e2e] text-slate-400 hover:border-slate-500'
                  }`}
                >
                  ♂ Male
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGender('female');
                    if (name === 'Aelric') setName('Aelira');
                  }}
                  className={`min-h-[44px] rounded border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    gender === 'female'
                      ? 'border-rose-400 bg-rose-500/15 text-rose-200'
                      : 'border-slate-700 bg-[#161e2e] text-slate-400 hover:border-slate-500'
                  }`}
                >
                  ♀ Female
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Hero Name</label>
              <input
                type="text"
                maxLength={18}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[42px] rounded border border-slate-700 bg-[#161e2e] px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-400"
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
          <div className="lg:col-span-8 flex flex-col gap-4">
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

        <div className="flex justify-end border-t border-slate-800 pt-3">
          <button
            onClick={() => onConfirm(name, race, classId, gender)}
            className="min-h-[44px] px-8 py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Enter Aethervale
          </button>
        </div>
      </div>
    </div>
  );
};
