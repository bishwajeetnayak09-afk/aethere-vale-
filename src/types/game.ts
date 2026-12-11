export type ItemTier = 'Lower' | 'Higher' | 'Epic' | 'Legendary' | 'Mythic' | 'Unique';

export type Gender = 'male' | 'female';
export type RaceId = 'human' | 'elf' | 'dwarf' | 'drakari';
export type CombatClassId = 'warrior' | 'mage' | 'rogue' | 'healer';
export type ProfessionId = 'blacksmith' | 'alchemist' | 'merchant';

export type FactionGuildId = 'merchant' | 'hunter' | 'mercenary';
export type GuildRank = 'Novice' | 'Bronze' | 'Silver' | 'Gold' | 'Master';
export type MountTier = 'none' | 'draft' | 'warhorse' | 'royal_steed';
export type WorldEventKind = 'kingdom_war' | 'race_war' | 'monster_raid' | 'abyss_raid';

export type ZoneId =
  | 'solgard'
  | 'palace_solgard'
  | 'fief_montfort'
  | 'verdant'
  | 'palace_verdant'
  | 'fief_starbough'
  | 'ironpeak'
  | 'palace_ironpeak'
  | 'fief_goldvein'
  | 'aurelia'
  | 'palace_aurelia'
  | 'fief_devries'
  | 'ashen'
  | 'palace_ashen'
  | 'fief_valerius'
  | 'kingdom_frostwatch'
  | 'palace_frostwatch'
  | 'kingdom_sunspire'
  | 'palace_sunspire'
  | 'forest_solgard'
  | 'forest_whisperwood'
  | 'forest_ironpass'
  | 'forest_corsair_cove'
  | 'forest_ashen_wastes'
  | 'housing'
  | 'guild_castle'
  | 'dungeon_warren'
  | 'dungeon_crypt'
  | 'dungeon_spire'
  | 'dragons_den'
  | 'daily_raid';

export type EquipSlot = 'weapon' | 'armor' | 'ring';

export type ItemCategory =
  | 'weapon'
  | 'armor'
  | 'ring'
  | 'consumable'
  | 'material'
  | 'trade_good'
  | 'gift'
  | 'furniture';

export interface ItemStats {
  atk?: number;
  def?: number;
  maxHp?: number;
  maxMp?: number;
  crit?: number; // percentage e.g. 5 = 5%
  speed?: number;
  healHp?: number;
  healMp?: number;
  buffAtk?: number;
  buffDuration?: number;
}

export interface ItemDef {
  id: string;
  name: string;
  tier: ItemTier;
  category: ItemCategory;
  slot?: EquipSlot;
  classRestriction?: CombatClassId[];
  description: string;
  baseValue: number;
  stats?: ItemStats;
  color: string;
  iconType: 'sword' | 'staff' | 'dagger' | 'mace' | 'armor' | 'ring' | 'potion' | 'ore' | 'herb' | 'gem' | 'crate' | 'gift' | 'furniture';
}

export interface InventoryEntry {
  itemId: string;
  qty: number;
}

export interface SkillNode {
  id: string;
  name: string;
  description: string;
  tierReq: ItemTier;
  maxRank: number;
  cost: number;
  effectKey: string;
  bonusPerRank: number;
}

export interface ActiveSkillDef {
  id: string;
  slot: 1 | 2 | 3 | 4;
  name: string;
  description: string;
  manaCost: number;
  cooldown: number; // seconds
  powerMult: number;
  type: 'melee_arc' | 'projectile' | 'aoe_self' | 'aoe_target' | 'dash' | 'heal' | 'buff';
  color: string;
  unlockTier: ItemTier;
}

export interface ClassTierInfo {
  tier: ItemTier;
  title: string;
  minLevel: number;
  expRequiredToReach: number;
  materialsRequired: { itemId: string; qty: number }[];
  questIdRequired: string;
  statBonus: { atk: number; def: number; maxHp: number; maxMp: number };
}

export interface ClassDef {
  id: CombatClassId;
  name: string;
  archetype: string;
  description: string;
  primaryColor: string;
  accentColor: string;
  baseHp: number;
  baseMp: number;
  baseAtk: number;
  baseDef: number;
  baseSpeed: number;
  attackRange: number;
  attackType: 'melee' | 'ranged';
  tiers: ClassTierInfo[];
  activeSkills: ActiveSkillDef[];
  skillTree: SkillNode[];
}

export interface RaceDef {
  id: RaceId;
  name: string;
  homeland: ZoneId;
  description: string;
  bonusesText: string;
  skinColor: string;
  hairColor: string;
  statMods: {
    hpPct: number;
    mpPct: number;
    atkPct: number;
    critBonus: number;
    speedPct: number;
    expPct: number;
    tradePct: number;
    craftBonus: number;
  };
}

export interface RecipeDef {
  id: string;
  profession: 'blacksmith' | 'alchemist';
  outputItemId: string;
  outputQty: number;
  minProfLevel: number;
  expGain: number;
  ingredients: { itemId: string; qty: number }[];
  goldCost: number;
}

export type SocialRank = 'king' | 'queen' | 'noble' | 'guard' | 'merchant' | 'commoner' | 'swordmaster' | 'archmage';
export type FamilyRole =
  | 'king'
  | 'queen'
  | 'prince'
  | 'princess'
  | 'noble_lord'
  | 'noble_lady'
  | 'noble_heir'
  | 'spouse'
  | 'child'
  | 'citizen'
  | 'guard'
  | 'guild_master'
  | 'stablemaster'
  | 'dwarven_smith';

export interface NpcDialogueTopic {
  id: string;
  label: string;
  response: string;
  minAuthority?: number;
  trustBonus?: number;
  loveBonus?: number;
}

export interface NpcTradeOffer {
  itemId: string;
  priceMult?: number;
  minAuthority?: number;
}

export interface NpcDef {
  id: string;
  name: string;
  title: string;
  gender: Gender;
  race: RaceId;
  socialRank: SocialRank;
  familyRole?: FamilyRole;
  spouseId?: string;
  houseId?: string;
  widowed?: boolean;
  isDwarvenSmith?: boolean;
  level: number;
  powerRating: number;
  requiredAuthority: number; // 1 = Open, 2 = Recognized, 3 = Renowned, 4 = Eminent, 5 = Sovereign
  zone: ZoneId;
  homeX: number;
  homeY: number;
  role: 'merchant' | 'quest' | 'romance' | 'blacksmith' | 'alchemist' | 'guildmaster' | 'royal' | 'master' | 'innkeeper' | 'stablemaster' | 'guard';
  occupation?: string;
  wealthGold?: number;
  backstory?: string;
  transport?: 'foot' | 'carriage' | 'wagon';
  patrolBeat?: { dx: number; dy: number; speed: number };
  governsFief?: ZoneId;
  marriageable: boolean;
  favoriteGifts: string[];
  likedGifts: string[];
  dislikedGifts?: string[];
  dialogueGreeting: string;
  dialogueHighTrust: string;
  dialogueMarried: string;
  dialogueLowAuthority?: string;
  dialogueTopics?: NpcDialogueTopic[];
  tradeItems?: NpcTradeOffer[];
  spouseBuffText: string;
  questId?: string;
  shirtColor: string;
  hairColor: string;
  skinColor: string;
  accentColor?: string;
}

export interface QuestDef {
  id: string;
  title: string;
  category: 'ascension' | 'npc' | 'bounty' | 'daily_raid' | 'guild_merchant' | 'guild_hunter' | 'guild_mercenary' | 'world_event';
  guildId?: FactionGuildId;
  minGuildRank?: GuildRank;
  requiredZoneEntry?: ZoneId;
  giverNpcId?: string;
  description: string;
  objectiveType: 'kill' | 'collect' | 'craft' | 'trade_profit' | 'clear_zone';
  targetId: string; // enemyId, itemId, or zoneId
  targetQty: number;
  rewardGold: number;
  rewardExp: number;
  rewardGuildXp?: number;
  rewardReputation?: number;
  rewardItems?: { itemId: string; qty: number }[];
  rewardTrustNpcId?: string;
  rewardTrustAmount?: number;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  kingdom: string;
  type: 'kingdom' | 'palace' | 'fief' | 'forest' | 'wilds' | 'dungeon' | 'raid' | 'housing' | 'guild';
  recommendedTier: ItemTier;
  description: string;
  ambientColor: string;
  groundColor: string;
  accentTileColor: string;
  hasWaystone: boolean;
  mapPos: { x: number; y: number }; // percentage on world map 0..100
  hiddenUntilDiscovered?: boolean;
}

export interface HousingSlotState {
  slotIndex: number;
  furnitureId: string | null;
}

export interface FactionGuildDef {
  id: FactionGuildId;
  name: string;
  hallZone: ZoneId;
  joinFee: number;
  entryLevelReq: number;
  summary: string;
  perksByRank: Record<GuildRank, string>;
}

export interface FactionGuildProgress {
  joined: boolean;
  xp: number;
  rank: GuildRank;
  completedContracts: number;
}

export interface MountDef {
  tier: MountTier;
  name: string;
  speedBonus: number;
  cost: number;
  description: string;
}

export interface CarriageRoute {
  from: ZoneId;
  to: ZoneId;
  baseCost: number;
  travelLabel: string;
  borderCrossing: boolean;
}

export interface WorldEventState {
  active: boolean;
  kind: WorldEventKind;
  title: string;
  description: string;
  targetZone: ZoneId;
  affectedKingdoms: ZoneId[];
  rivalRace?: RaceId;
  startedDay: number;
  endsDay: number;
  raidWavesRemaining: number;
}

export interface EquipmentDurabilityState {
  weapon: number;
  weaponMax: number;
  armor: number;
  armorMax: number;
  ring: number;
  ringMax: number;
}

export interface MarketPriceState {
  [zoneId: string]: {
    [itemId: string]: {
      multiplier: number; // 0.65 to 1.65
      trend: 'up' | 'down' | 'flat';
    };
  };
}

export interface PlayerState {
  name: string;
  gender: Gender;
  race: RaceId;
  classId: CombatClassId;
  classTier: ItemTier;
  level: number;
  exp: number;
  expToNext: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  gold: number;
  skillPoints: number;
  skillRanks: Record<string, number>;
  equipment: {
    weapon: string | null;
    armor: string | null;
    ring: string | null;
  };
  durability: EquipmentDurabilityState;
  mount: MountTier;
  mounted: boolean;
  inventory: InventoryEntry[];
  professions: {
    blacksmith: { level: number; exp: number };
    alchemist: { level: number; exp: number };
    merchant: { level: number; exp: number; totalProfit: number };
  };
  zone: ZoneId;
  x: number;
  y: number;
  discoveredWaystones: ZoneId[];
}

export interface WorldState {
  worldTimeSeconds: number; // advances in real time, 0..1440 cycle (24 min = 1 game day)
  dayNumber: number;
  lastMarketTick: number;
  marketPrices: MarketPriceState;
  npcTrust: Record<string, number>;
  npcLove: Record<string, number>;
  dailyGifts: { day: number; counts: Record<string, number> };
  localReputation: Record<string, number>;
  clearedGates: Record<string, boolean>;
  marriedNpcId: string | null;
  lastSpouseGiftDay: number;
  activeQuests: Record<string, { progress: number; completed: boolean; claimed: boolean }>;
  housingLevel: number; // 1 Cottage, 2 Manor, 3 Grand Estate
  housingSlots: HousingSlotState[];
  factionGuilds: Record<FactionGuildId, FactionGuildProgress>;
  worldEvent: WorldEventState | null;
  lastEventCheckDay: number;
  lastEventCooldownUntilDay: number;
  discoveredDragonsDen: boolean;
  queenStoryUnlocked?: boolean;
  lastDailyRaidDay: number;
  dailyRaidClears: number;
  enemiesSlain: number;
  dungeonsCleared: number;
  openedChests?: string[];
  discussedTopics?: string[];
  fiefDevelopment?: Record<string, number>;
  trackedZoneId?: ZoneId | null;
}

export interface GameSaveData {
  version: number;
  savedAt: number;
  player: PlayerState;
  world: WorldState;
}

