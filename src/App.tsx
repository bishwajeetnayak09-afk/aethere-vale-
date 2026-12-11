import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { CharacterCreator } from './components/CharacterCreator';
import { ActiveModalType, GameHUD } from './components/GameHUD';
import { ClassSkillModal } from './components/Modals/ClassSkillModal';
import { GuardGateModal } from './components/Modals/GuardGateModal';
import { HousingGuildModal } from './components/Modals/HousingGuildModal';
import { InventoryModal } from './components/Modals/InventoryModal';
import { ModalShell } from './components/Modals/ModalShell';
import { NpcDialogueModal } from './components/Modals/NpcDialogueModal';
import { ProfessionModal } from './components/Modals/ProfessionModal';
import { QuestRaidModal } from './components/Modals/QuestRaidModal';
import { WeeklyDungeonModal } from './components/Modals/WeeklyDungeonModal';
import { WorldMapModal } from './components/Modals/WorldMapModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import {
  CARRIAGE_ROUTES,
  CLASSES,
  expForLevel,
  FACTION_GUILDS,
  FIEF_PROVINCES,
  ITEMS,
  MOUNT_DEFS,
  NPCS,
  QUESTS,
  RECIPES,
  ZONES,
} from './data/worldData';
import { GameCanvas, GameEngineHandle, HudSnapshot } from './engine/GameCanvas';
import { getZoneMap, MAP_COLS, MAP_ROWS, TILE_SIZE, ZoneStation } from './engine/worldMaps';
import {
  CombatClassId,
  EquipSlot,
  FactionGuildId,
  GameSaveData,
  Gender,
  MountTier,
  PlayerState,
  RaceId,
  WorldState,
  ZoneId,
} from './types/game';
import {
  addFactionGuildXp,
  addItemToInventory,
  applyNpcGift,
  canAscendClass,
  createNewGameState,
  generateInitialMarketPrices,
  getCarriageQuote,
  getDerivedStats,
  getItemCount,
  getItemMarketPrice,
  getMaxDurabilityForTier,
  getRepairInfo,
  isBuildingLockedByRaid,
  isOppositeSexRomanceEligible,
  normalizeLoadedSaveData,
  removeItemFromInventory,
} from './utils/rpgLogic';
import {
  cgGameplayStart,
  cgGameplayStop,
  cgHappytime,
  cgRequestMidgameAd,
  cgRequestRewardedAd,
  initCrazyGamesSDK,
} from './sdk/crazygames';
import { loadGameAsync, loadGameSync, saveGameSync } from './utils/storage';

type ScreenMode = 'TITLE' | 'CHAR_CREATE' | 'PLAYING';

interface ToastMsg {
  id: number;
  text: string;
  tone: 'info' | 'gold' | 'legend' | 'danger';
}

export default function App() {
  const [screen, setScreen] = useState<ScreenMode>('TITLE');
  const [existingSave, setExistingSave] = useState<GameSaveData | null>(() => {
    const raw = loadGameSync();
    return raw ? normalizeLoadedSaveData(raw) : null;
  });
  const [muted, setMuted] = useState(false);
  const [sdkMuted, setSdkMuted] = useState(false);
  const [adPlaying, setAdPlaying] = useState(false);
  const [crazyGamesReady, setCrazyGamesReady] = useState(false);

  const initialData = existingSave || createNewGameState('Aelric', 'human', 'warrior', 'male');
  const playerRef = useRef<PlayerState>(initialData.player);
  const worldRef = useRef<WorldState>(initialData.world);
  const engineRef = useRef<GameEngineHandle | null>(null);

  const [, setUiTick] = useState(0);
  const forceUiRefresh = useCallback(() => setUiTick((t) => t + 1), []);

  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [professionTab, setProfessionTab] = useState<'blacksmith' | 'alchemist' | 'merchant' | 'repairs'>('blacksmith');
  const [housingTab, setHousingTab] = useState<'housing' | 'guild' | 'stables'>('housing');
  const [activeNpcId, setActiveNpcId] = useState<string | null>(null);
  const [guardGateTarget, setGuardGateTarget] = useState<{
    targetZone: ZoneId;
    targetX: number;
    targetY: number;
    label: string;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    hp: initialData.player.hp,
    maxHp: initialData.player.maxHp,
    mp: initialData.player.mp,
    maxMp: initialData.player.maxMp,
    exp: initialData.player.exp,
    expToNext: initialData.player.expToNext,
    level: initialData.player.level,
    gold: initialData.player.gold,
    zone: initialData.player.zone,
    cooldowns: [0, 0, 0, 0],
    dodgeCooldown: 0,
    buffTimer: 0,
    interactPrompt: null,
    bossBar: null,
    worldTimeSeconds: initialData.world.worldTimeSeconds,
    dayNumber: initialData.world.dayNumber,
    playerDead: false,
    objectiveHint: 'Hunt monsters (0/4) — Space Attack · Shift Dodge',
    mounted: initialData.player.mounted,
    mountType: initialData.player.mount,
    minDurabilityPct: 100,
    worldEvent: initialData.world.worldEvent,
  }));

  useEffect(() => {
    initCrazyGamesSDK((settings) => {
      setSdkMuted(settings.muteAudio);
    }).then((res) => {
      setCrazyGamesReady(res.available);
      if (res.muteAudio) setSdkMuted(true);
      loadGameAsync().then((loaded) => {
        if (loaded) {
          const norm = normalizeLoadedSaveData(loaded);
          if (norm) {
            setExistingSave((prev) => (!prev || (norm.savedAt || 0) > (prev.savedAt || 0) ? norm : prev));
          }
        }
      });
    });
  }, []);

  const effectiveMuted = muted || sdkMuted || adPlaying;
  useEffect(() => {
    soundEngine.muted = effectiveMuted;
  }, [effectiveMuted]);

  const pushToast = useCallback((text: string, tone: ToastMsg['tone'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const persistNow = useCallback(() => {
    const data: GameSaveData = {
      version: 3,
      savedAt: Date.now(),
      player: playerRef.current,
      world: worldRef.current,
    };
    saveGameSync(data);
    setExistingSave(data);
  }, []);

  // Periodic offline autosave while playing
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const id = setInterval(() => {
      persistNow();
    }, 10000);
    return () => clearInterval(id);
  }, [screen, persistNow]);

  // Global Modal Shortcuts
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();

      if (k === 'escape') {
        if (guardGateTarget) setGuardGateTarget(null);
        else if (activeNpcId) setActiveNpcId(null);
        else if (activeModal) setActiveModal(null);
        else setActiveModal('pause');
        return;
      }
      if (activeNpcId || guardGateTarget) return;

      if (k === 'i') setActiveModal((m) => (m === 'inventory' ? null : 'inventory'));
      else if (k === 'k') setActiveModal((m) => (m === 'skills' ? null : 'skills'));
      else if (k === 'c') {
        setProfessionTab('blacksmith');
        setActiveModal((m) => (m === 'professions' ? null : 'professions'));
      } else if (k === 'h') {
        setHousingTab('housing');
        setActiveModal((m) => (m === 'housing_guild' ? null : 'housing_guild'));
      } else if (k === 'm') setActiveModal((m) => (m === 'map' ? null : 'map'));
      else if (k === 'q') setActiveModal((m) => (m === 'quests' ? null : 'quests'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, activeModal, activeNpcId, guardGateTarget]);

  const toggleMute = () => {
    if (sdkMuted) {
      pushToast('Audio muted by CrazyGames platform settings.', 'info');
      return;
    }
    setMuted((m) => !m);
  };

  const normalizeLoadedData = (rawP: PlayerState, rawW: WorldState, saveVersion = 1): { player: PlayerState; world: WorldState } => {
    const normalized = normalizeLoadedSaveData({ version: saveVersion, savedAt: Date.now(), player: rawP, world: rawW })!;
    const p = normalized.player;
    const w = normalized.world;

    const defaultMarket = generateInitialMarketPrices();
    const mergedMarket: typeof defaultMarket = { ...defaultMarket };
    Object.keys(w.marketPrices || {}).forEach((zKey) => {
      const zId = zKey as ZoneId;
      mergedMarket[zId] = { ...(defaultMarket[zId] || {}), ...(w.marketPrices[zId] || {}) };
    });

    const defaultFiefs: Record<string, number> = {
      fief_montfort: 1,
      fief_starbough: 1,
      fief_goldvein: 1,
      fief_devries: 1,
      fief_valerius: 1,
    };

    const safeZone: ZoneId = ZONES[p.zone] ? p.zone : 'solgard';
    let safeX = p.x;
    let safeY = p.y;
    const zMap = getZoneMap(safeZone);
    const col = Math.floor(safeX / TILE_SIZE);
    const row = Math.floor(safeY / TILE_SIZE);
    const tile = col >= 0 && col < MAP_COLS && row >= 0 && row < MAP_ROWS ? zMap.tiles[row][col] : 'wall';
    const isBlocked = tile === 'wall' || tile === 'water' || tile === 'lava' || tile === 'tree';

    if (saveVersion < 3 || isBlocked) {
      const zoneDef = ZONES[safeZone];
      if (zoneDef.type === 'forest') {
        safeX = 18 * TILE_SIZE + 16;
        safeY = 21 * TILE_SIZE + 16;
      } else if (zoneDef.type === 'palace' || safeZone === 'housing' || safeZone === 'guild_castle') {
        safeX = 44 * TILE_SIZE + 16;
        safeY = 44 * TILE_SIZE + 16;
      } else if (zoneDef.type === 'dungeon' || zoneDef.type === 'raid') {
        safeX = 14 * TILE_SIZE + 16;
        safeY = 45 * TILE_SIZE + 16;
      } else {
        safeX = 44 * TILE_SIZE + 16;
        safeY = 31 * TILE_SIZE + 16;
      }
    }

    return {
      player: {
        ...p,
        zone: safeZone,
        x: safeX,
        y: safeY,
        discoveredWaystones: p.discoveredWaystones?.length ? p.discoveredWaystones : ['solgard'],
      },
      world: {
        ...w,
        trackedZoneId: w.trackedZoneId && ZONES[w.trackedZoneId] ? w.trackedZoneId : null,
        marketPrices: mergedMarket,
        fiefDevelopment: { ...defaultFiefs, ...(w.fiefDevelopment || {}) },
      },
    };
  };

  const handleContinue = () => {
    if (!existingSave) return;
    const rawP = JSON.parse(JSON.stringify(existingSave.player));
    const rawW = JSON.parse(JSON.stringify(existingSave.world));
    const norm = normalizeLoadedData(rawP, rawW, existingSave.version || 1);
    playerRef.current = norm.player;
    worldRef.current = norm.world;
    setActiveModal(null);
    setActiveNpcId(null);
    setGuardGateTarget(null);
    setScreen('PLAYING');
    forceUiRefresh();
  };

  const handleStartNewHero = (name: string, race: RaceId, classId: CombatClassId, gender: Gender = 'male') => {
    const fresh = createNewGameState(name, race, classId, gender);
    playerRef.current = fresh.player;
    worldRef.current = fresh.world;
    persistNow();
    setActiveModal(null);
    setActiveNpcId(null);
    setGuardGateTarget(null);
    setScreen('PLAYING');
    pushToast(`Welcome to ${ZONES[fresh.player.zone].name}, ${fresh.player.name}!`, 'gold');
    forceUiRefresh();
  };

  const handleImportSave = (data: GameSaveData) => {
    const norm = normalizeLoadedData(data.player, data.world, data.version || 1);
    const updated: GameSaveData = { ...data, version: 3, player: norm.player, world: norm.world };
    saveGameSync(updated);
    setExistingSave(updated);
    playerRef.current = updated.player;
    worldRef.current = updated.world;
    setScreen('PLAYING');
    pushToast(`Loaded save for ${updated.player.name}!`, 'gold');
    forceUiRefresh();
  };

  const handleExportSave = () => {
    persistNow();
    const data: GameSaveData = {
      version: 3,
      savedAt: Date.now(),
      player: playerRef.current,
      world: worldRef.current,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aethervale_${playerRef.current.name.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported offline save file!', 'info');
  };

  // === GAMEPLAY HANDLERS ===
  const grantPlayerExp = (amount: number) => {
    const p = playerRef.current;
    p.exp += amount;
    while (p.exp >= p.expToNext) {
      p.exp -= p.expToNext;
      p.level += 1;
      p.skillPoints += 1;
      p.expToNext = expForLevel(p.level);
      soundEngine.playLevelUp();
      pushToast(`Level Up! Now Level ${p.level}`, 'gold');
    }
    const stats = getDerivedStats(p, worldRef.current);
    p.maxHp = stats.maxHp;
    p.maxMp = stats.maxMp;
  };

  const handleEquip = (itemId: string) => {
    const item = ITEMS[itemId];
    if (!item?.slot) return;
    const p = playerRef.current;
    const prev = p.equipment[item.slot];
    p.inventory = removeItemFromInventory(p.inventory, itemId, 1);
    if (prev) {
      p.inventory = addItemToInventory(p.inventory, prev, 1);
    }
    p.equipment[item.slot] = itemId;
    const newMax = getMaxDurabilityForTier(item.tier);
    if (item.slot === 'weapon') {
      p.durability.weapon = newMax;
      p.durability.weaponMax = newMax;
    } else if (item.slot === 'armor') {
      p.durability.armor = newMax;
      p.durability.armorMax = newMax;
    } else if (item.slot === 'ring') {
      p.durability.ring = newMax;
      p.durability.ringMax = newMax;
    }

    soundEngine.playCraft();
    const st = getDerivedStats(p, worldRef.current);
    p.maxHp = st.maxHp;
    p.maxMp = st.maxMp;
    p.hp = Math.min(p.hp, st.maxHp);
    p.mp = Math.min(p.mp, st.maxMp);
    persistNow();
    forceUiRefresh();
  };

  const handleUnequip = (slot: EquipSlot) => {
    const p = playerRef.current;
    const prev = p.equipment[slot];
    if (!prev) return;
    p.equipment[slot] = null;
    p.inventory = addItemToInventory(p.inventory, prev, 1);
    persistNow();
    forceUiRefresh();
  };

  const handleUseConsumable = (itemId: string) => {
    if (hud.playerDead) return;
    const item = ITEMS[itemId];
    const p = playerRef.current;
    if (!item || item.category !== 'consumable') return;
    if (getItemCount(p.inventory, itemId) <= 0) return;
    const st = getDerivedStats(p, worldRef.current);
    p.inventory = removeItemFromInventory(p.inventory, itemId, 1);
    if (item.stats?.healHp) p.hp = Math.min(st.maxHp, p.hp + item.stats.healHp);
    if (item.stats?.healMp) p.mp = Math.min(st.maxMp, p.mp + item.stats.healMp);
    soundEngine.playHeal();
    pushToast(`Used ${item.name}`, 'info');
    forceUiRefresh();
  };

  const handleQuickPotion = (kind: 'hp' | 'mp') => {
    if (hud.playerDead) return;
    const p = playerRef.current;
    if (kind === 'hp') {
      const order = ['epic_hp_pot', 'greater_hp_pot', 'minor_hp_pot'];
      const found = order.find((id) => getItemCount(p.inventory, id) > 0);
      if (found) handleUseConsumable(found);
      else pushToast('No Healing Potions left!', 'danger');
    } else {
      if (getItemCount(p.inventory, 'mana_tonic') > 0) handleUseConsumable('mana_tonic');
      else if (getItemCount(p.inventory, 'epic_hp_pot') > 0) handleUseConsumable('epic_hp_pot');
      else pushToast('No Mana Tonics left!', 'danger');
    }
  };

  const handleBuyItem = (itemId: string) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const st = getDerivedStats(p, w);
    const price = getItemMarketPrice(itemId, p.zone, w, false, st.tradeMult);
    if (p.gold < price) {
      pushToast('Not enough Gold!', 'danger');
      return;
    }
    p.gold -= price;
    p.inventory = addItemToInventory(p.inventory, itemId, 1);
    soundEngine.playCoin();
    pushToast(`Bought ${ITEMS[itemId].name} for ${price} G`, 'info');
    persistNow();
    forceUiRefresh();
  };

  const awardMerchantTradeExp = (p: PlayerState, gain: number) => {
    p.professions.merchant.exp += gain;
    while (p.professions.merchant.exp >= p.professions.merchant.level * 100) {
      p.professions.merchant.exp -= p.professions.merchant.level * 100;
      p.professions.merchant.level += 1;
      pushToast(`Merchant Level ${p.professions.merchant.level}!`, 'gold');
    }
  };

  const handleSellItem = (itemId: string) => {
    const p = playerRef.current;
    const w = worldRef.current;
    if (getItemCount(p.inventory, itemId) <= 0) return;
    const st = getDerivedStats(p, w);
    const price = getItemMarketPrice(itemId, p.zone, w, true, st.tradeMult);
    p.inventory = removeItemFromInventory(p.inventory, itemId, 1);
    p.gold += price;
    const cat = ITEMS[itemId]?.category;
    if (cat === 'trade_good' || cat === 'material') {
      p.professions.merchant.totalProfit += price;
      awardMerchantTradeExp(p, cat === 'trade_good' ? 28 : 8);
    }
    soundEngine.playCoin();
    pushToast(`Sold ${ITEMS[itemId].name} for +${price} G`, 'gold');
    persistNow();
    forceUiRefresh();
  };

  const handleSellAllItem = (itemId: string) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const qty = getItemCount(p.inventory, itemId);
    if (qty <= 0) return;
    const st = getDerivedStats(p, w);
    const unitPrice = getItemMarketPrice(itemId, p.zone, w, true, st.tradeMult);
    const totalGold = unitPrice * qty;
    p.inventory = removeItemFromInventory(p.inventory, itemId, qty);
    p.gold += totalGold;
    const cat = ITEMS[itemId]?.category;
    if (cat === 'trade_good' || cat === 'material') {
      p.professions.merchant.totalProfit += totalGold;
      awardMerchantTradeExp(p, (cat === 'trade_good' ? 28 : 8) * qty);
    }
    soundEngine.playCoin();
    pushToast(`Sold ${qty}x ${ITEMS[itemId].name} for +${totalGold} G`, 'gold');
    persistNow();
    forceUiRefresh();
  };

  const handleCraftRecipe = (recipeId: string) => {
    const rec = RECIPES.find((r) => r.id === recipeId);
    if (!rec) return;
    const p = playerRef.current;
    const prof = rec.profession === 'blacksmith' ? p.professions.blacksmith : p.professions.alchemist;
    if (prof.level < rec.minProfLevel || p.gold < rec.goldCost) return;
    const hasAll = rec.ingredients.every((i) => getItemCount(p.inventory, i.itemId) >= i.qty);
    if (!hasAll) return;

    p.gold -= rec.goldCost;
    rec.ingredients.forEach((i) => {
      p.inventory = removeItemFromInventory(p.inventory, i.itemId, i.qty);
    });
    p.inventory = addItemToInventory(p.inventory, rec.outputItemId, rec.outputQty);
    prof.exp += rec.expGain;
    while (prof.exp >= prof.level * 100) {
      prof.exp -= prof.level * 100;
      prof.level += 1;
      pushToast(`${rec.profession === 'blacksmith' ? 'Blacksmith' : 'Alchemist'} reached Lv ${prof.level}!`, 'gold');
    }
    soundEngine.playCraft();
    pushToast(`Crafted ${rec.outputQty}x ${ITEMS[rec.outputItemId].name}!`, 'gold');
    persistNow();
    forceUiRefresh();
  };

  const handleRepairEquipment = (isDwarvenSmith: boolean) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const info = getRepairInfo(p, w, isDwarvenSmith);
    if (info.restrictedByWar) {
      pushToast('Ironpeak Embargo: Dwarven Forge closed to outsiders during Race War!', 'danger');
      return;
    }
    if (info.missingPoints <= 0) {
      pushToast('Equipped gear is already in pristine condition.', 'info');
      return;
    }
    if (p.gold < info.totalCost) {
      pushToast(`Need ${info.totalCost} Gold for repairs!`, 'danger');
      return;
    }
    p.gold -= info.totalCost;
    const d = p.durability;
    const repairSlot = (slot: EquipSlot, cur: number, curMax: number) => {
      const id = p.equipment[slot];
      if (!id || !ITEMS[id]) return { next: cur, max: curMax };
      const trueMax = getMaxDurabilityForTier(ITEMS[id].tier);
      if (isDwarvenSmith) {
        return { next: trueMax, max: trueMax };
      }
      const isHighTier = ITEMS[id].tier === 'Unique' || ITEMS[id].tier === 'Legendary' || ITEMS[id].tier === 'Mythic';
      const nextMax = isHighTier ? Math.max(Math.round(trueMax * 0.72), curMax - 6) : Math.min(trueMax, curMax);
      return { next: Math.min(trueMax, Math.max(cur, nextMax)), max: nextMax };
    };

    const wRes = repairSlot('weapon', d.weapon, d.weaponMax);
    const aRes = repairSlot('armor', d.armor, d.armorMax);
    const rRes = repairSlot('ring', d.ring, d.ringMax);
    p.durability = {
      weapon: wRes.next,
      weaponMax: wRes.max,
      armor: aRes.next,
      armorMax: aRes.max,
      ring: rRes.next,
      ringMax: rRes.max,
    };

    const st = getDerivedStats(p, w);
    p.maxHp = st.maxHp;
    p.maxMp = st.maxMp;
    soundEngine.playCraft();
    pushToast(
      isDwarvenSmith
        ? `Dwarven Forge restored all gear to 100% Max Durability! (-${info.totalCost} G)`
        : `Equipment repaired (-${info.totalCost} G). ${info.hasHighTierRisk ? 'High-tier gear suffered minor max durability wear.' : ''}`,
      isDwarvenSmith ? 'legend' : 'gold'
    );
    persistNow();
    forceUiRefresh();
  };

  const handleAscendClass = () => {
    const p = playerRef.current;
    const w = worldRef.current;
    const check = canAscendClass(p, w);
    if (!check.canAscend || !check.nextTierInfo) return;

    check.nextTierInfo.materialsRequired.forEach((m) => {
      p.inventory = removeItemFromInventory(p.inventory, m.itemId, m.qty);
    });
    p.classTier = check.nextTierInfo.tier;
    p.skillPoints += 2;
    const st = getDerivedStats(p, w);
    p.maxHp = st.maxHp;
    p.hp = st.maxHp;
    p.maxMp = st.maxMp;
    p.mp = st.maxMp;

    soundEngine.playAscend();
    cgHappytime();
    pushToast(`ASCENDED! You are now ${p.classTier} · ${check.nextTierInfo.title}!`, 'legend');
    persistNow();
    forceUiRefresh();
  };

  const handleUpgradeSkill = (nodeId: string) => {
    const p = playerRef.current;
    const cls = CLASSES[p.classId];
    const node = cls.skillTree.find((n) => n.id === nodeId);
    if (!node) return;
    const rank = p.skillRanks[nodeId] || 0;
    if (rank >= node.maxRank || p.skillPoints < node.cost) return;

    p.skillPoints -= node.cost;
    p.skillRanks[nodeId] = rank + 1;
    const st = getDerivedStats(p, worldRef.current);
    p.maxHp = st.maxHp;
    p.maxMp = st.maxMp;
    soundEngine.playCraft();
    persistNow();
    forceUiRefresh();
  };

  const handleUpgradeHouse = () => {
    const p = playerRef.current;
    const w = worldRef.current;
    if (w.housingLevel >= 3) return;
    const cost = w.housingLevel === 1 ? 450 : 1200;
    if (p.gold < cost) return;
    p.gold -= cost;
    w.housingLevel += 1;
    soundEngine.playAscend();
    pushToast(`Homestead upgraded to Tier ${w.housingLevel}!`, 'gold');
    persistNow();
    forceUiRefresh();
  };

  const handlePlaceFurniture = (slotIdx: number, furnitureId: string) => {
    const p = playerRef.current;
    const w = worldRef.current;
    if (getItemCount(p.inventory, furnitureId) <= 0) return;
    const slot = w.housingSlots.find((s) => s.slotIndex === slotIdx);
    if (!slot || slot.furnitureId) return;
    p.inventory = removeItemFromInventory(p.inventory, furnitureId, 1);
    slot.furnitureId = furnitureId;
    soundEngine.playCraft();
    pushToast(`Placed ${ITEMS[furnitureId].name} in Homestead!`, 'info');
    persistNow();
    forceUiRefresh();
  };

  const handleRemoveFurniture = (slotIdx: number) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const slot = w.housingSlots.find((s) => s.slotIndex === slotIdx);
    if (!slot || !slot.furnitureId) return;
    p.inventory = addItemToInventory(p.inventory, slot.furnitureId, 1);
    slot.furnitureId = null;
    persistNow();
    forceUiRefresh();
  };

  const handleJoinGuild = (guildId: FactionGuildId) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const gDef = FACTION_GUILDS[guildId];
    if (!gDef || w.factionGuilds[guildId]?.joined) return;
    if (p.gold < gDef.joinFee) {
      pushToast(`Need ${gDef.joinFee} Gold to register with ${gDef.name}!`, 'danger');
      return;
    }
    p.gold -= gDef.joinFee;
    w.factionGuilds = {
      ...w.factionGuilds,
      [guildId]: { joined: true, xp: 0, rank: 'Novice', completedContracts: 0 },
    };
    soundEngine.playAscend();
    pushToast(`Registered in ${gDef.name} as Novice!`, 'gold');
    persistNow();
    forceUiRefresh();
  };

  const handleBuyMount = (tier: Exclude<MountTier, 'none'>) => {
    const p = playerRef.current;
    const m = MOUNT_DEFS[tier];
    if (!m || p.gold < m.cost) {
      pushToast(`Need ${m?.cost || 0} Gold to purchase ${m?.name}!`, 'danger');
      return;
    }
    p.gold -= m.cost;
    p.mount = tier;
    const zt = ZONES[p.zone]?.type;
    p.mounted = zt !== 'dungeon' && zt !== 'raid' && zt !== 'palace';
    soundEngine.playAscend();
    pushToast(`Purchased ${m.name} (+${Math.round(m.speedBonus * 100)}% Overland Speed)!`, 'gold');
    persistNow();
    forceUiRefresh();
  };

  const handleToggleMount = () => {
    const p = playerRef.current;
    if (p.mount === 'none') {
      pushToast('Visit Stables & Carriages to purchase a Horse first!', 'info');
      return;
    }
    const zt = ZONES[p.zone]?.type;
    if (!p.mounted && (zt === 'dungeon' || zt === 'raid' || zt === 'palace')) {
      pushToast('Mounts cannot be ridden inside Dungeons or Royal Palaces.', 'danger');
      return;
    }
    p.mounted = !p.mounted;
    soundEngine.playCraft();
    pushToast(p.mounted ? `Mounted ${MOUNT_DEFS[p.mount].name}` : 'Dismounted', 'info');
    persistNow();
    forceUiRefresh();
  };

  const handleBoardCarriage = (routeId: string) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const route = CARRIAGE_ROUTES.find((r) => `${r.from}->${r.to}` === routeId);
    if (!route || p.zone !== route.from) return;
    const quote = getCarriageQuote(route, w);
    if (quote.disrupted) {
      pushToast('Route suspended due to active Kingdom War!', 'danger');
      return;
    }
    if (p.gold < quote.cost) {
      pushToast(`Need ${quote.cost} Gold for Carriage fare!`, 'danger');
      return;
    }
    p.gold -= quote.cost;
    setActiveModal(null);
    engineRef.current?.teleportToZone(route.to);
    soundEngine.playCoin();
    pushToast(`Carriage arrived at ${ZONES[route.to].name} (-${quote.cost} G)`, 'gold');
    persistNow();
    forceUiRefresh();
  };

  const handleGiveGift = (npcId: string, itemId: string): string => {
    const res = applyNpcGift(playerRef.current, worldRef.current, npcId, itemId);
    if (res.success) {
      playerRef.current = res.nextPlayer;
      worldRef.current = res.nextWorld;
      soundEngine.playHeal();
      pushToast(res.message, 'gold');
      persistNow();
      forceUiRefresh();
    } else {
      pushToast(res.message, 'danger');
    }
    return res.message;
  };

  const handleProposeMarriage = (npcId: string) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const npc = NPCS[npcId];
    if (!npc || !npc.marriageable || w.marriedNpcId) return;
    if (!isOppositeSexRomanceEligible(p, npc)) {
      pushToast(`${npc.name} is not an opposite-sex romance partner.`, 'danger');
      return;
    }
    if (npcId === 'queen_isolde' && !w.queenStoryUnlocked && !w.activeQuests['royal_queen_widow_trial']?.claimed) {
      pushToast("Complete Queen Isolde's Royal Favor questline first!", 'danger');
      return;
    }
    if ((w.npcLove?.[npcId] || 0) <= 80) {
      pushToast(`Love Bar must exceed 80% before proposing! (Currently ${w.npcLove?.[npcId] || 0}%)`, 'danger');
      return;
    }
    if (getItemCount(p.inventory, 'gift_ring_eternity') <= 0) return;

    p.inventory = removeItemFromInventory(p.inventory, 'gift_ring_eternity', 1);
    w.marriedNpcId = npcId;
    w.npcTrust[npcId] = 100;
    w.npcLove = { ...(w.npcLove || {}), [npcId]: 100 };
    soundEngine.playMarriage();
    cgHappytime();
    pushToast(`MARRIED! ${npc.name} is now your wedded spouse!`, 'legend');
    persistNow();
    forceUiRefresh();
  };

  const handleTalkTopic = (npcId: string, topicKey: string, trustBonus: number, loveBonus = 0) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const npc = NPCS[npcId];
    if (!npc) return;
    const list = w.discussedTopics || [];
    if (list.includes(topicKey)) return;
    w.discussedTopics = [...list, topicKey];
    if (trustBonus > 0) {
      w.npcTrust[npcId] = Math.min(100, (w.npcTrust[npcId] || 0) + trustBonus);
    }
    let loveGain = 0;
    if (loveBonus > 0 && isOppositeSexRomanceEligible(p, npc)) {
      loveGain = loveBonus;
      w.npcLove = { ...(w.npcLove || {}), [npcId]: Math.min(100, (w.npcLove?.[npcId] || 0) + loveBonus) };
    }
    if (trustBonus > 0 || loveGain > 0) {
      soundEngine.playHeal();
      pushToast(
        `${npc.name} appreciated your insight (+${trustBonus} Trust${loveGain > 0 ? `, +${loveGain}% Love` : ''})`,
        'gold'
      );
    }
    persistNow();
    forceUiRefresh();
  };

  const handleBuyFromNpc = (npcId: string, itemId: string, price: number) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const npc = NPCS[npcId];
    const item = ITEMS[itemId];
    if (!npc || !item) return;
    if (p.gold < price) {
      pushToast('Not enough Gold!', 'danger');
      return;
    }
    p.gold -= price;
    p.inventory = addItemToInventory(p.inventory, itemId, 1);
    w.npcTrust[npcId] = Math.min(100, (w.npcTrust[npcId] || 0) + 1);
    soundEngine.playCoin();
    pushToast(`Traded ${price} G with ${npc.name} for ${item.name}`, 'gold');
    persistNow();
    forceUiRefresh();
  };

  const handleInnRest = () => {
    const p = playerRef.current;
    const w = worldRef.current;
    if (p.gold < 15) {
      pushToast('Need 15 Gold to rest at the Tavern!', 'danger');
      return;
    }
    p.gold -= 15;
    const st = getDerivedStats(p, w);
    p.maxHp = st.maxHp;
    p.maxMp = st.maxMp;
    p.hp = st.maxHp;
    p.mp = st.maxMp;
    soundEngine.playHeal();
    pushToast('Rested at the Tavern! HP & MP completely restored.', 'gold');
    persistNow();
    forceUiRefresh();
  };

  const handleSleepUntilDawn = (costGold: number) => {
    const p = playerRef.current;
    const w = worldRef.current;
    if (p.gold < costGold) {
      pushToast(`Need ${costGold} Gold to book a room until Dawn!`, 'danger');
      return;
    }
    p.gold -= costGold;
    const currentMin = w.worldTimeSeconds % 1440;
    if (currentMin >= 360) {
      w.dayNumber += 1;
      const hasPlanter = w.housingSlots.some((s) => s.furnitureId === 'furn_garden');
      if (hasPlanter) {
        p.inventory = addItemToInventory(p.inventory, 'moonbloom', 2);
      }
      if (w.marriedNpcId && w.lastSpouseGiftDay < w.dayNumber) {
        w.lastSpouseGiftDay = w.dayNumber;
        const sp = NPCS[w.marriedNpcId];
        if (w.marriedNpcId === 'lyra') p.inventory = addItemToInventory(p.inventory, 'greater_hp_pot', 1);
        else if (w.marriedNpcId === 'seraphina') p.gold += 80;
        else if (sp?.socialRank === 'noble') p.gold += 140;
        else if (sp?.socialRank === 'queen' || sp?.socialRank === 'king') p.gold += 250;
      }
    }
    w.worldTimeSeconds = 360;
    const st = getDerivedStats(p, w);
    p.maxHp = st.maxHp;
    p.maxMp = st.maxMp;
    p.hp = st.maxHp;
    p.mp = st.maxMp;
    soundEngine.playHeal();
    pushToast(`Slept peacefully until Morning (Day ${w.dayNumber}, 06:00 AM)!`, 'gold');
    persistNow();
    forceUiRefresh();
  };

  const handleDevelopFief = (npcId: string, fiefId: string) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const fief = FIEF_PROVINCES[fiefId];
    if (!fief) return;
    const fiefMap = w.fiefDevelopment || (w.fiefDevelopment = {});
    const curTier = fiefMap[fiefId] || 1;
    if (curTier >= 3) return;
    const cost = fief.upgradeCosts[curTier - 1] || 0;
    if (p.gold < cost) {
      pushToast(`Need ${cost} Gold to develop ${fief.name}!`, 'danger');
      return;
    }
    p.gold -= cost;
    fiefMap[fiefId] = curTier + 1;
    w.npcTrust[npcId] = Math.min(100, (w.npcTrust[npcId] || 0) + 15);
    w.localReputation = {
      ...w.localReputation,
      [fiefId]: Math.min(100, (w.localReputation?.[fiefId] || 0) + 18),
    };
    grantPlayerExp(curTier * 160);
    soundEngine.playAscend();
    pushToast(`${fief.tierNames[curTier]} constructed! (+15 Noble Trust, +18 Rep)`, 'legend');
    persistNow();
    forceUiRefresh();
  };

  const handleClaimQuest = (questId: string) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const q = QUESTS[questId];
    const st = w.activeQuests[questId];
    if (!q || !st || !st.completed || st.claimed) return;

    st.claimed = true;
    p.gold += q.rewardGold;
    grantPlayerExp(q.rewardExp);
    q.rewardItems?.forEach((ri) => {
      p.inventory = addItemToInventory(p.inventory, ri.itemId, ri.qty);
    });
    if (q.rewardTrustNpcId && q.rewardTrustAmount) {
      w.npcTrust[q.rewardTrustNpcId] = Math.min(100, (w.npcTrust[q.rewardTrustNpcId] || 0) + q.rewardTrustAmount);
      const tNpc = NPCS[q.rewardTrustNpcId];
      if (tNpc && isOppositeSexRomanceEligible(p, tNpc)) {
        w.npcLove = { ...(w.npcLove || {}), [tNpc.id]: Math.min(100, (w.npcLove?.[tNpc.id] || 0) + 14) };
      }
    }
    if (questId === 'royal_queen_widow_trial') {
      w.queenStoryUnlocked = true;
      pushToast('Royal Favor Earned! Queen Isolde now trusts you deeply.', 'legend');
    }
    if (q.guildId && w.factionGuilds?.[q.guildId]?.joined) {
      const prevRank = w.factionGuilds[q.guildId].rank;
      worldRef.current = addFactionGuildXp(w, q.guildId, q.rewardGuildXp || 45);
      const nextRank = worldRef.current.factionGuilds[q.guildId].rank;
      if (nextRank !== prevRank) {
        pushToast(`GUILD PROMOTION! ${FACTION_GUILDS[q.guildId].name} Rank: ${nextRank}!`, 'legend');
      }
    }
    soundEngine.playAscend();
    if (q.category === 'ascension' || q.category === 'daily_raid' || q.category === 'world_event' || questId === 'royal_queen_widow_trial') {
      cgHappytime();
    }
    pushToast(`Quest Claimed: ${q.title} (+${q.rewardGold} G)`, 'gold');
    persistNow();
    forceUiRefresh();
  };

  const handleOpenStation = (kind: ZoneStation['kind']) => {
    const p = playerRef.current;
    const w = worldRef.current;
    if (kind !== 'waystone' && kind !== 'raid_gate' && kind !== 'weekly_dungeon' && isBuildingLockedByRaid(w, p.zone)) {
      pushToast('Town buildings are barricaded during the Monster Raid! Repel all raid waves first!', 'danger');
      return;
    }

    if (kind === 'blacksmith') {
      setProfessionTab('blacksmith');
      setActiveModal('professions');
    } else if (kind === 'alchemist') {
      setProfessionTab('alchemist');
      setActiveModal('professions');
    } else if (kind === 'market') {
      setProfessionTab('merchant');
      setActiveModal('professions');
    } else if (kind === 'repair_anvil') {
      setProfessionTab('repairs');
      setActiveModal('repairs');
    } else if (kind === 'waystone') {
      setActiveModal('map');
    } else if (kind === 'housing_board') {
      setHousingTab('housing');
      setActiveModal('housing_guild');
    } else if (kind === 'guild_board' || kind === 'faction_guild') {
      setHousingTab('guild');
      setActiveModal('housing_guild');
    } else if (kind === 'carriage_post') {
      setHousingTab('stables');
      setActiveModal('stables');
    } else if (kind === 'raid_gate') {
      setActiveModal('quests');
    } else if (kind === 'weekly_dungeon') {
      setActiveModal('weekly_dungeon');
    }
  };

  const handleGuardPersuade = (targetZone: ZoneId, chancePct: number) => {
    const w = worldRef.current;
    const pass = Math.random() * 100 < chancePct;
    if (pass) {
      w.clearedGates = { ...(w.clearedGates || {}), [targetZone]: true };
      soundEngine.playHeal();
      pushToast(`Guards convinced! Entry granted to ${ZONES[targetZone].name}.`, 'gold');
      const gate = guardGateTarget;
      setGuardGateTarget(null);
      if (gate) engineRef.current?.teleportToZone(targetZone, gate.targetX, gate.targetY);
    } else {
      const kKey = targetZone
        .replace('palace_', '')
        .replace('fief_montfort', 'solgard')
        .replace('fief_starbough', 'verdant')
        .replace('fief_goldvein', 'ironpeak')
        .replace('fief_devries', 'aurelia')
        .replace('fief_valerius', 'ashen');
      w.localReputation = {
        ...w.localReputation,
        [targetZone]: Math.max(0, (w.localReputation?.[targetZone] || 0) - 8),
        [kKey]: Math.max(0, (w.localReputation?.[kKey] || 0) - 8),
      };
      soundEngine.playHit();
      pushToast('Persuasion failed! Guards lowered your Local Reputation (-8).', 'danger');
      setGuardGateTarget(null);
    }
    persistNow();
    forceUiRefresh();
  };

  const handleGuardBribe = (targetZone: ZoneId, cost: number) => {
    const p = playerRef.current;
    const w = worldRef.current;
    if (p.gold < cost) {
      pushToast(`Need ${cost} Gold to bribe the watch!`, 'danger');
      return;
    }
    p.gold -= cost;
    w.clearedGates = { ...(w.clearedGates || {}), [targetZone]: true };
    soundEngine.playCoin();
    pushToast(`Bribe accepted (-${cost} G). Gate cleared.`, 'gold');
    const gate = guardGateTarget;
    setGuardGateTarget(null);
    if (gate) engineRef.current?.teleportToZone(targetZone, gate.targetX, gate.targetY);
    persistNow();
    forceUiRefresh();
  };

  const handleSetTrackedZone = (zoneId: ZoneId | null) => {
    worldRef.current.trackedZoneId = zoneId;
    if (zoneId && ZONES[zoneId]) {
      pushToast(`Overland Compass set -> ${ZONES[zoneId].name}`, 'info');
    } else {
      pushToast('Overland Compass cleared', 'info');
    }
    persistNow();
    forceUiRefresh();
  };

  const handleRespawnWithAd = () => {
    cgRequestMidgameAd({
      onStart: () => setAdPlaying(true),
      onFinish: () => {
        setAdPlaying(false);
        engineRef.current?.respawnPlayer(false);
      },
    });
  };

  const handleRewardedRevive = () => {
    let rewardedSuccess = false;
    cgRequestRewardedAd({
      onStart: () => setAdPlaying(true),
      onReward: () => {
        rewardedSuccess = true;
        playerRef.current.gold += 150;
        engineRef.current?.respawnPlayer(true);
        soundEngine.playAscend();
        pushToast('Second Wind! Revived on the spot with +150 Gold!', 'legend');
        persistNow();
        forceUiRefresh();
      },
      onFinish: (rewarded) => {
        setAdPlaying(false);
        if (!rewarded && !rewardedSuccess) {
          pushToast('Ad unavailable — reviving in Solgard.', 'info');
          engineRef.current?.respawnPlayer(false);
        }
      },
    });
  };

  const isPaused = !!activeModal || !!activeNpcId || !!guardGateTarget || adPlaying;

  useEffect(() => {
    if (screen === 'PLAYING' && !isPaused && !hud.playerDead) {
      cgGameplayStart();
    } else {
      cgGameplayStop();
    }
  }, [screen, isPaused, hud.playerDead]);

  if (screen === 'TITLE') {
    return (
      <TitleScreen
        existingSave={existingSave}
        muted={effectiveMuted}
        onToggleMute={toggleMute}
        onContinue={handleContinue}
        onQuickPlay={(race, classId) => handleStartNewHero('Aelric', race, classId, 'male')}
        onNewGame={() => setScreen('CHAR_CREATE')}
        onImportSave={handleImportSave}
      />
    );
  }

  if (screen === 'CHAR_CREATE') {
    return (
      <CharacterCreator
        onConfirm={handleStartNewHero}
        onBack={() => setScreen('TITLE')}
      />
    );
  }

  const marriedNpcName = worldRef.current.marriedNpcId ? NPCS[worldRef.current.marriedNpcId]?.name || null : null;

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#090d14]">
      <GameCanvas
        playerRef={playerRef}
        worldRef={worldRef}
        paused={isPaused}
        onHudSync={setHud}
        onStateMutated={() => {
          persistNow();
          forceUiRefresh();
        }}
        onOpenNpc={(npcId) => setActiveNpcId(npcId)}
        onOpenStation={handleOpenStation}
        onGuardGateChallenge={(portalTarget) => setGuardGateTarget(portalTarget)}
        onToast={pushToast}
        engineRef={engineRef}
      />

      <GameHUD
        hud={hud}
        player={playerRef.current}
        world={worldRef.current}
        marriedNpcName={marriedNpcName}
        muted={effectiveMuted}
        onToggleMute={toggleMute}
        onToggleMount={handleToggleMount}
        onOpenModal={(m) => {
          if (m === 'repairs') {
            setProfessionTab('repairs');
          } else if (m === 'professions') {
            setProfessionTab('blacksmith');
          } else if (m === 'stables') {
            setHousingTab('stables');
          } else if (m === 'housing_guild') {
            setHousingTab('housing');
          }
          setActiveModal(m);
        }}
        onTriggerSkill={(s) => engineRef.current?.triggerSkill(s)}
        onTriggerAttack={() => engineRef.current?.triggerAttack()}
        onTriggerDodge={() => engineRef.current?.triggerDodge()}
        onTriggerInteract={() => engineRef.current?.triggerInteract()}
        onUseQuickPotion={handleQuickPotion}
        onRespawn={handleRespawnWithAd}
        onRewardedRevive={handleRewardedRevive}
        crazyGamesActive={crazyGamesReady}
        onClearTrackZone={() => handleSetTrackedZone(null)}
      />

      {showTouchControls && !isPaused && !hud.playerDead && (
        <TouchControls
          onMoveVector={(vx, vy) => engineRef.current?.setTouchMoveVector(vx, vy)}
        />
      )}

      {/* Non-blocking Toast Banner */}
      <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5 px-4 max-w-md w-full">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-1.5 rounded border text-xs font-bold shadow-lg text-center ${
              t.tone === 'legend'
                ? 'border-amber-400 bg-amber-950/95 text-amber-200'
                : t.tone === 'gold'
                ? 'border-amber-500/60 bg-[#131926]/95 text-amber-300'
                : t.tone === 'danger'
                ? 'border-rose-500/60 bg-rose-950/95 text-rose-200'
                : 'border-slate-600 bg-[#111622]/95 text-slate-100'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>

      {/* Modals */}
      {activeModal === 'inventory' && (
        <InventoryModal
          player={playerRef.current}
          world={worldRef.current}
          onClose={() => setActiveModal(null)}
          onEquip={handleEquip}
          onUnequip={handleUnequip}
          onUseConsumable={handleUseConsumable}
          onSellItem={handleSellItem}
          onToggleMount={handleToggleMount}
        />
      )}

      {activeModal === 'skills' && (
        <ClassSkillModal
          player={playerRef.current}
          world={worldRef.current}
          onClose={() => setActiveModal(null)}
          onAscendClass={handleAscendClass}
          onUpgradeSkill={handleUpgradeSkill}
        />
      )}

      {(activeModal === 'professions' || activeModal === 'repairs') && (
        <ProfessionModal
          key={activeModal === 'repairs' ? 'repairs' : professionTab}
          player={playerRef.current}
          world={worldRef.current}
          initialTab={activeModal === 'repairs' ? 'repairs' : professionTab}
          onClose={() => setActiveModal(null)}
          onCraftRecipe={handleCraftRecipe}
          onBuyItem={handleBuyItem}
          onSellItem={handleSellItem}
          onSellAllItem={handleSellAllItem}
          onRepairEquipment={handleRepairEquipment}
        />
      )}

      {(activeModal === 'housing_guild' || activeModal === 'stables') && (
        <HousingGuildModal
          key={activeModal === 'stables' ? 'stables' : housingTab}
          player={playerRef.current}
          world={worldRef.current}
          initialTab={activeModal === 'stables' ? 'stables' : housingTab}
          onClose={() => setActiveModal(null)}
          onUpgradeHouse={handleUpgradeHouse}
          onPlaceFurniture={handlePlaceFurniture}
          onRemoveFurniture={handleRemoveFurniture}
          onJoinGuild={handleJoinGuild}
          onBuyMount={handleBuyMount}
          onToggleMount={handleToggleMount}
          onBoardCarriage={handleBoardCarriage}
          onSleepUntilDawn={() => handleSleepUntilDawn(0)}
        />
      )}

      {activeModal === 'map' && (
        <WorldMapModal
          player={playerRef.current}
          world={worldRef.current}
          onClose={() => setActiveModal(null)}
          onSelectTrackZone={(z) => handleSetTrackedZone(z)}
        />
      )}

      {activeModal === 'quests' && (
        <QuestRaidModal
          world={worldRef.current}
          onClose={() => setActiveModal(null)}
          onClaimQuest={handleClaimQuest}
          onTrackRaidRoute={() => {
            handleSetTrackedZone('daily_raid');
            setActiveModal(null);
          }}
          onTrackEventZone={(z) => {
            handleSetTrackedZone(z ?? null);
            setActiveModal(null);
          }}
          onOpenWeeklyDungeon={() => setActiveModal('weekly_dungeon')}
        />
      )}

      {activeModal === 'weekly_dungeon' && (
        <WeeklyDungeonModal onClose={() => setActiveModal(null)} />
      )}

      {guardGateTarget && (
        <GuardGateModal
          player={playerRef.current}
          world={worldRef.current}
          targetZone={guardGateTarget.targetZone}
          gateLabel={guardGateTarget.label}
          onClose={() => setGuardGateTarget(null)}
          onAttemptPersuade={handleGuardPersuade}
          onBribeGuards={handleGuardBribe}
        />
      )}

      {activeNpcId && (
        <NpcDialogueModal
          npcId={activeNpcId}
          player={playerRef.current}
          world={worldRef.current}
          onClose={() => setActiveNpcId(null)}
          onGiveGift={handleGiveGift}
          onProposeMarriage={handleProposeMarriage}
          onClaimQuest={handleClaimQuest}
          onOpenMarket={() => {
            setActiveNpcId(null);
            setProfessionTab('merchant');
            setActiveModal('professions');
          }}
          onOpenRepairs={() => {
            setActiveNpcId(null);
            setProfessionTab('repairs');
            setActiveModal('repairs');
          }}
          onOpenStables={() => {
            setActiveNpcId(null);
            setHousingTab('stables');
            setActiveModal('stables');
          }}
          onTalkTopic={handleTalkTopic}
          onBuyFromNpc={handleBuyFromNpc}
          onSellToNpc={handleSellItem}
          onInnRest={handleInnRest}
          onSleepUntilDawn={handleSleepUntilDawn}
          onDevelopFief={handleDevelopFief}
        />
      )}

      {activeModal === 'pause' && (
        <ModalShell title="Game Paused" subtitle="Chronicles of Aethervale · Offline Single-Player" onClose={() => setActiveModal(null)} maxWidth="max-w-sm">
          <div className="space-y-2.5">
            <button
              onClick={() => setActiveModal(null)}
              className="w-full py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Resume Adventure
            </button>
            <button
              onClick={() => {
                persistNow();
                pushToast('Progress saved offline!', 'gold');
                setActiveModal(null);
              }}
              className="w-full py-2.5 rounded border border-slate-600 bg-[#0d111a] hover:border-amber-400 text-slate-100 font-semibold text-xs cursor-pointer"
            >
              Save Progress Locally
            </button>
            <button
              onClick={handleExportSave}
              className="w-full py-2.5 rounded border border-slate-600 bg-[#0d111a] hover:border-amber-400 text-slate-100 font-semibold text-xs cursor-pointer"
            >
              Export Offline Save (.json)
            </button>
            <a
              href="./aethervale-crazygames.zip"
              download="aethervale-crazygames.zip"
              className="block w-full py-2.5 rounded border border-emerald-500/45 bg-emerald-950/35 hover:border-emerald-400 text-center text-emerald-200 font-semibold text-xs"
            >
              Download CrazyGames Build (.zip)
            </a>
            <button
              onClick={() => setShowTouchControls((v) => !v)}
              className="w-full py-2.5 rounded border border-slate-600 bg-[#0d111a] hover:border-amber-400 text-slate-100 font-semibold text-xs cursor-pointer"
            >
              Virtual Touch Joystick: {showTouchControls ? 'ON' : 'OFF'}
            </button>
            <div className="flex justify-center pt-1">
              <PWAInstallButton />
            </div>
            <button
              onClick={() => {
                persistNow();
                setActiveModal(null);
                setScreen('TITLE');
              }}
              className="w-full py-2.5 rounded border border-rose-500/40 bg-rose-950/30 hover:bg-rose-950/60 text-rose-300 font-semibold text-xs cursor-pointer"
            >
              Save & Return to Title
            </button>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
