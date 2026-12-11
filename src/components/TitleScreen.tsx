import React, { useEffect, useState } from 'react';
import { Download, Volume2, VolumeX, Upload } from 'lucide-react';
import titleKeyArt from '../assets/images/aethervale_title_keyart_1796885171187.jpg';
import { CombatClassId, GameSaveData, RaceId } from '../types/game';
import { RACES, CLASSES } from '../data/worldData';
import { PWAInstallButton, useOnlineStatus } from './PWAInstallButton';

interface TitleScreenProps {
  existingSave: GameSaveData | null;
  muted: boolean;
  onToggleMute: () => void;
  onContinue: () => void;
  onQuickPlay: (race: RaceId, classId: CombatClassId) => void;
  onNewGame: () => void;
  onImportSave: (data: GameSaveData) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  existingSave,
  muted,
  onToggleMute,
  onContinue,
  onQuickPlay,
  onNewGame,
  onImportSave,
}) => {
  const [imgError, setImgError] = useState(false);
  const [selectedClass, setSelectedClass] = useState<CombatClassId>('warrior');
  const [selectedRace, setSelectedRace] = useState<RaceId>('human');
  const isOnline = useOnlineStatus();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (existingSave) onContinue();
        else onQuickPlay(selectedRace, selectedClass);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [existingSave, onContinue, onQuickPlay, selectedRace, selectedClass]);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as GameSaveData;
        if (parsed?.player && parsed?.world) {
          onImportSave(parsed);
        }
      } catch {
        // Ignore invalid JSON
      }
    };
    reader.readAsText(file);
  };

  const classList = Object.values(CLASSES);
  const raceList = Object.values(RACES);

  return (
    <div className="relative w-full h-full overflow-y-auto overflow-x-hidden bg-[#0d111a] flex items-center py-8">
      {/* Key Art Backdrop */}
      {!imgError ? (
        <img
          src={titleKeyArt}
          alt="Pixel art panorama of the Kingdoms of Aethervale"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="fixed inset-0 w-full h-full object-cover object-center pixelated pointer-events-none"
        />
      ) : (
        <div className="fixed inset-0 bg-gradient-to-br from-[#0d111a] via-[#1b2438] to-[#2e1b2e] pointer-events-none" />
      )}

      {/* Measured contrast scrim */}
      <div className="fixed inset-0 bg-gradient-to-r from-[#090d16]/95 via-[#090d16]/76 to-[#090d16]/25 pointer-events-none" />
      <div className="fixed inset-0 bg-gradient-to-b from-[#090d16]/85 via-transparent to-[#090d16]/55 pointer-events-none" />

      {/* Top-right compact audio & offline install */}
      <div className="fixed top-4 right-4 md:top-5 md:right-6 z-20 flex items-center gap-3">
        {!isOnline && (
          <span className="text-xs text-amber-300 font-medium">
            Offline Ready
          </span>
        )}
        <PWAInstallButton />
        <button
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="flex items-center justify-center w-11 h-11 rounded border border-slate-700 bg-[#111622]/90 text-slate-200 hover:border-amber-400 transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Left Focal Lockup */}
      <div className="relative z-10 max-w-xl px-6 md:px-14 flex flex-col items-start gap-4">
        {/* Bespoke inline SVG Title Lockup */}
        <div className="flex flex-col gap-2.5">
          <svg viewBox="0 0 380 96" className="w-full max-w-[340px] h-auto" aria-label="Chronicles of Aethervale">
            <rect x="0" y="6" width="32" height="32" fill="#182032" stroke="#f59e0b" strokeWidth="2" />
            <rect x="8" y="14" width="4" height="14" fill="#f59e0b" />
            <rect x="14" y="10" width="4" height="18" fill="#fbbf24" />
            <rect x="20" y="14" width="4" height="14" fill="#f59e0b" />
            <rect x="8" y="26" width="16" height="4" fill="#d97706" />
            <rect x="14" y="16" width="4" height="5" fill="#38bdf8" />
            <text x="44" y="25" fill="#fbbf24" fontSize="13" fontWeight="700" letterSpacing="4" fontFamily="serif">
              CHRONICLES OF
            </text>
            <text x="0" y="76" fill="#f8fafc" fontSize="42" fontWeight="800" letterSpacing="2" fontFamily="Cinzel, Georgia, serif">
              AETHERVALE
            </text>
            <rect x="0" y="88" width="210" height="3" fill="#f59e0b" />
          </svg>
          <p className="text-sm text-slate-300 leading-relaxed max-w-md">
            Real-time retro pixel action RPG. Master your class, earn Power &amp; Authority, trade &amp; converse across five walled kingdoms, raid dungeons, and ascend from Lower to Legendary.
          </p>
        </div>

        {/* Saved Hero Summary */}
        {existingSave ? (
          <div className="w-full max-w-md rounded border border-amber-500/35 bg-[#111622]/90 px-4 py-3 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-sm font-bold text-amber-300 truncate">{existingSave.player.name}</div>
              <div className="text-xs text-slate-400 font-mono-num">
                Lv {existingSave.player.level} · {existingSave.player.classTier} {CLASSES[existingSave.player.classId].name} · {RACES[existingSave.player.race].name}
              </div>
            </div>
            <div className="text-xs font-mono-num text-amber-400 shrink-0">
              {existingSave.player.gold} G
            </div>
          </div>
        ) : (
          /* Quick Class & Race Selector right on the Title Screen */
          <div className="w-full max-w-lg rounded border border-slate-700/90 bg-[#111622]/92 p-3.5 space-y-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-1.5">
                Choose Your Starting Class
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {classList.map((c) => {
                  const active = selectedClass === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedClass(c.id)}
                      className={`px-2.5 py-2 rounded border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-slate-700 bg-[#0d111a] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold">{c.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono-num">
                        ATK {c.baseAtk} · HP {c.baseHp}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Choose Lineage
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {raceList.map((r) => {
                  const active = selectedRace === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRace(r.id)}
                      className={`px-2.5 py-1.5 rounded border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                          : 'border-slate-700 bg-[#0d111a] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold">{r.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{r.bonusesText}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Primary CTA Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          {existingSave ? (
            <>
              <button
                onClick={onContinue}
                className="min-h-[44px] px-7 py-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Continue Adventure
              </button>
              <button
                onClick={onNewGame}
                className="min-h-[44px] px-5 py-3 rounded border border-slate-600 bg-[#131a29]/90 hover:border-slate-400 text-slate-200 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                New Hero
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => onQuickPlay(selectedRace, selectedClass)}
                className="min-h-[44px] px-7 py-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Start as {RACES[selectedRace].name} {CLASSES[selectedClass].name}
              </button>
              <button
                onClick={onNewGame}
                className="min-h-[44px] px-5 py-3 rounded border border-slate-600 bg-[#131a29]/90 hover:border-slate-400 text-slate-200 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Customize Name &amp; Details
              </button>
            </>
          )}

          <label className="min-h-[44px] flex items-center gap-2 px-4 py-3 rounded border border-slate-700 bg-[#111622]/85 hover:border-slate-500 text-slate-300 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0">
            <Upload className="w-3.5 h-3.5" />
            Import Save
            <input type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
          </label>
          <a
            href="./aethervale-crazygames.zip"
            download="aethervale-crazygames.zip"
            className="min-h-[44px] flex items-center gap-2 px-4 py-3 rounded border border-emerald-500/45 bg-emerald-950/40 hover:border-emerald-400 text-emerald-200 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download CrazyGames ZIP
          </a>
        </div>

        {/* Single flat control hint line */}
        <div className="text-xs text-slate-400 font-mono-num tracking-wide">
          WASD / Stick Move · Space Attack · Shift Dodge · 1–4 Skills · E Interact · Esc Menu
        </div>
      </div>
    </div>
  );
};
