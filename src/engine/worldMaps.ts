import { ZoneId } from '../types/game';

export const TILE_SIZE = 32;
export const MAP_COLS = 40;
export const MAP_ROWS = 28;

export type TileKind = 'ground' | 'path' | 'wall' | 'water' | 'lava' | 'floor' | 'carpet';

export interface ZonePortal {
  x: number; // tile col
  y: number; // tile row
  targetZone: ZoneId;
  targetX: number; // tile col
  targetY: number; // tile row
  label: string;
  color: string;
}

export interface ZoneStation {
  id: string;
  x: number;
  y: number;
  kind: 'blacksmith' | 'alchemist' | 'market' | 'waystone' | 'housing_board' | 'guild_board' | 'raid_gate';
  label: string;
}

export interface ResourceNodeDef {
  id: string;
  x: number;
  y: number;
  itemId: string;
  kind: 'ore' | 'herb';
  label: string;
}

export interface EnemySpawnDef {
  templateId: string;
  x: number;
  y: number;
}

export interface ZoneMapData {
  id: ZoneId;
  tiles: TileKind[][];
  portals: ZonePortal[];
  stations: ZoneStation[];
  nodes: ResourceNodeDef[];
  spawns: EnemySpawnDef[];
}

function createEmptyGrid(fill: TileKind): TileKind[][] {
  return Array.from({ length: MAP_ROWS }, () => Array.from({ length: MAP_COLS }, () => fill));
}

function drawRect(grid: TileKind[][], x: number, y: number, w: number, h: number, kind: TileKind) {
  for (let r = y; r < y + h; r++) {
    for (let c = x; c < x + w; c++) {
      if (r >= 0 && r < MAP_ROWS && c >= 0 && c < MAP_COLS) {
        grid[r][c] = kind;
      }
    }
  }
}

function addBorder(grid: TileKind[][], kind: TileKind) {
  for (let c = 0; c < MAP_COLS; c++) {
    grid[0][c] = kind;
    grid[MAP_ROWS - 1][c] = kind;
  }
  for (let r = 0; r < MAP_ROWS; r++) {
    grid[r][0] = kind;
    grid[r][MAP_COLS - 1] = kind;
  }
}

const zoneCache = new Map<ZoneId, ZoneMapData>();

export function getZoneMap(zoneId: ZoneId): ZoneMapData {
  const existing = zoneCache.get(zoneId);
  if (existing) return existing;

  let map: ZoneMapData;

  if (zoneId === 'solgard') {
    const tiles = createEmptyGrid('ground');
    addBorder(tiles, 'wall');
    drawRect(tiles, 12, 8, 16, 12, 'floor'); // Central plaza
    drawRect(tiles, 18, 2, 4, 24, 'path');
    drawRect(tiles, 2, 13, 36, 3, 'path');
    // Decorative moat ponds
    drawRect(tiles, 4, 4, 6, 4, 'water');
    drawRect(tiles, 30, 20, 6, 4, 'water');

    map = {
      id: 'solgard',
      tiles,
      portals: [
        { x: 2, y: 14, targetZone: 'verdant', targetX: 36, targetY: 14, label: 'To Verdant Reach', color: '#34d399' },
        { x: 20, y: 2, targetZone: 'ironpeak', targetX: 20, targetY: 24, label: 'To Ironpeak Citadel', color: '#94a3b8' },
        { x: 20, y: 25, targetZone: 'aurelia', targetX: 20, targetY: 4, label: 'To Port Aurelia', color: '#38bdf8' },
        { x: 37, y: 14, targetZone: 'ashen', targetX: 3, targetY: 14, label: 'To Ashen Wastes', color: '#fb7185' },
        { x: 14, y: 9, targetZone: 'housing', targetX: 20, targetY: 22, label: 'Enter Your Homestead', color: '#f59e0b' },
        { x: 25, y: 9, targetZone: 'guild_castle', targetX: 20, targetY: 23, label: 'Enter Guild Castle', color: '#a78bfa' },
        { x: 6, y: 24, targetZone: 'dungeon_warren', targetX: 20, targetY: 24, label: 'Dungeon: Goblin Warren', color: '#ef4444' },
      ],
      stations: [
        { id: 'sol_market', x: 14, y: 14, kind: 'market', label: 'Solgard Grand Market' },
        { id: 'sol_smith', x: 24, y: 17, kind: 'blacksmith', label: 'Royal Forge Anvil' },
        { id: 'sol_alch', x: 15, y: 17, kind: 'alchemist', label: 'Apothecary Cauldron' },
        { id: 'sol_waystone', x: 20, y: 12, kind: 'waystone', label: 'Kingdom Waystone' },
      ],
      nodes: [
        { id: 'sol_herb_1', x: 7, y: 19, itemId: 'sunleaf', kind: 'herb', label: 'Sunleaf Bush' },
        { id: 'sol_herb_2', x: 33, y: 7, itemId: 'sunleaf', kind: 'herb', label: 'Sunleaf Bush' },
        { id: 'sol_ore_1', x: 32, y: 10, itemId: 'copper_ore', kind: 'ore', label: 'Copper Vein' },
      ],
      spawns: [
        { templateId: 'slime', x: 7, y: 21 },
        { templateId: 'slime', x: 32, y: 18 },
        { templateId: 'slime', x: 9, y: 9 },
      ],
    };
  } else if (zoneId === 'verdant') {
    const tiles = createEmptyGrid('ground');
    addBorder(tiles, 'wall');
    drawRect(tiles, 15, 10, 10, 8, 'path');
    drawRect(tiles, 2, 13, 36, 3, 'path');
    drawRect(tiles, 5, 5, 5, 5, 'water');
    drawRect(tiles, 28, 19, 6, 5, 'water');

    map = {
      id: 'verdant',
      tiles,
      portals: [
        { x: 37, y: 14, targetZone: 'solgard', targetX: 4, targetY: 14, label: 'To Solgard Capital', color: '#fbbf24' },
        { x: 20, y: 25, targetZone: 'dungeon_warren', targetX: 20, targetY: 24, label: 'Dungeon: Goblin Warren', color: '#ef4444' },
      ],
      stations: [
        { id: 'ver_alch', x: 18, y: 12, kind: 'alchemist', label: 'Moonwell Alchemy Grove' },
        { id: 'ver_market', x: 22, y: 15, kind: 'market', label: 'Sylvan Trade Stall' },
        { id: 'ver_waystone', x: 19, y: 16, kind: 'waystone', label: 'Verdant Waystone' },
      ],
      nodes: [
        { id: 'ver_h1', x: 12, y: 6, itemId: 'moonbloom', kind: 'herb', label: 'Moonbloom Grove' },
        { id: 'ver_h2', x: 29, y: 7, itemId: 'moonbloom', kind: 'herb', label: 'Moonbloom Grove' },
        { id: 'ver_h3', x: 10, y: 21, itemId: 'sunleaf', kind: 'herb', label: 'Sunleaf Bush' },
        { id: 'ver_h4', x: 25, y: 22, itemId: 'crimson_lotus', kind: 'herb', label: 'Crimson Lotus' },
      ],
      spawns: [
        { templateId: 'wolf', x: 9, y: 8 },
        { templateId: 'wolf', x: 31, y: 9 },
        { templateId: 'wolf', x: 11, y: 22 },
        { templateId: 'slime', x: 27, y: 5 },
      ],
    };
  } else if (zoneId === 'ironpeak') {
    const tiles = createEmptyGrid('ground');
    addBorder(tiles, 'wall');
    drawRect(tiles, 14, 9, 12, 10, 'floor');
    drawRect(tiles, 18, 2, 4, 24, 'path');
    drawRect(tiles, 4, 13, 32, 3, 'path');

    map = {
      id: 'ironpeak',
      tiles,
      portals: [
        { x: 20, y: 25, targetZone: 'solgard', targetX: 20, targetY: 4, label: 'To Solgard Capital', color: '#fbbf24' },
      ],
      stations: [
        { id: 'iron_smith', x: 19, y: 11, kind: 'blacksmith', label: 'Dwarven Runeforge' },
        { id: 'iron_market', x: 23, y: 15, kind: 'market', label: 'Ironpeak Exchange' },
        { id: 'iron_waystone', x: 17, y: 15, kind: 'waystone', label: 'Ironpeak Waystone' },
      ],
      nodes: [
        { id: 'iron_o1', x: 7, y: 6, itemId: 'iron_ore', kind: 'ore', label: 'Iron Vein' },
        { id: 'iron_o2', x: 32, y: 6, itemId: 'iron_ore', kind: 'ore', label: 'Iron Vein' },
        { id: 'iron_o3', x: 8, y: 21, itemId: 'mythril_ore', kind: 'ore', label: 'Mythril Seam' },
        { id: 'iron_o4', x: 33, y: 21, itemId: 'mythril_ore', kind: 'ore', label: 'Mythril Seam' },
      ],
      spawns: [
        { templateId: 'golem', x: 9, y: 8 },
        { templateId: 'golem', x: 30, y: 8 },
        { templateId: 'golem', x: 10, y: 20 },
        { templateId: 'golem', x: 31, y: 20 },
      ],
    };
  } else if (zoneId === 'aurelia') {
    const tiles = createEmptyGrid('ground');
    addBorder(tiles, 'water');
    drawRect(tiles, 3, 2, 34, 21, 'ground');
    drawRect(tiles, 12, 8, 16, 10, 'floor');
    drawRect(tiles, 18, 2, 4, 18, 'path');
    drawRect(tiles, 5, 13, 30, 3, 'path');

    map = {
      id: 'aurelia',
      tiles,
      portals: [
        { x: 20, y: 2, targetZone: 'solgard', targetX: 20, targetY: 23, label: 'To Solgard Capital', color: '#fbbf24' },
        { x: 35, y: 14, targetZone: 'dungeon_crypt', targetX: 20, targetY: 24, label: 'Dungeon: Sunken Crypt', color: '#a78bfa' },
      ],
      stations: [
        { id: 'aur_market', x: 19, y: 12, kind: 'market', label: 'Aurelian Harbor Market' },
        { id: 'aur_alch', x: 15, y: 15, kind: 'alchemist', label: 'Harbor Apothecary' },
        { id: 'aur_waystone', x: 24, y: 12, kind: 'waystone', label: 'Aurelia Waystone' },
      ],
      nodes: [
        { id: 'aur_h1', x: 7, y: 6, itemId: 'sunleaf', kind: 'herb', label: 'Coastal Herb' },
        { id: 'aur_h2', x: 32, y: 6, itemId: 'moonbloom', kind: 'herb', label: 'Tidepetal' },
      ],
      spawns: [
        { templateId: 'corsair', x: 8, y: 19 },
        { templateId: 'corsair', x: 14, y: 20 },
        { templateId: 'corsair', x: 28, y: 19 },
        { templateId: 'corsair', x: 32, y: 8 },
      ],
    };
  } else if (zoneId === 'ashen') {
    const tiles = createEmptyGrid('ground');
    addBorder(tiles, 'lava');
    drawRect(tiles, 15, 10, 10, 8, 'floor');
    drawRect(tiles, 2, 13, 36, 3, 'path');
    drawRect(tiles, 6, 4, 4, 4, 'lava');
    drawRect(tiles, 30, 20, 4, 4, 'lava');

    map = {
      id: 'ashen',
      tiles,
      portals: [
        { x: 2, y: 14, targetZone: 'solgard', targetX: 35, targetY: 14, label: 'To Solgard Capital', color: '#fbbf24' },
        { x: 36, y: 14, targetZone: 'dungeon_spire', targetX: 20, targetY: 24, label: 'Dungeon: Obsidian Spire', color: '#fb7185' },
        { x: 20, y: 3, targetZone: 'daily_raid', targetX: 20, targetY: 24, label: 'Daily Raid: Abyssal Sanctum', color: '#c084fc' },
      ],
      stations: [
        { id: 'ash_market', x: 18, y: 12, kind: 'market', label: 'Ashen Relic Trader' },
        { id: 'ash_waystone', x: 22, y: 12, kind: 'waystone', label: 'Ashen Waystone' },
      ],
      nodes: [
        { id: 'ash_o1', x: 9, y: 21, itemId: 'obsidian_shard', kind: 'ore', label: 'Obsidian Vein' },
        { id: 'ash_o2', x: 31, y: 7, itemId: 'obsidian_shard', kind: 'ore', label: 'Obsidian Vein' },
        { id: 'ash_o3', x: 20, y: 22, itemId: 'astral_crystal', kind: 'ore', label: 'Astral Rift Crystal' },
        { id: 'ash_h1', x: 11, y: 6, itemId: 'soul_dew', kind: 'herb', label: 'Soul Dew Bloom' },
      ],
      spawns: [
        { templateId: 'drake', x: 10, y: 19 },
        { templateId: 'drake', x: 30, y: 9 },
        { templateId: 'drake', x: 29, y: 18 },
        { templateId: 'spire_wyvern', x: 21, y: 6 },
      ],
    };
  } else if (zoneId === 'housing') {
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 8, 5, 24, 18, 'floor');
    drawRect(tiles, 12, 9, 16, 10, 'carpet');

    map = {
      id: 'housing',
      tiles,
      portals: [
        { x: 20, y: 22, targetZone: 'solgard', targetX: 14, targetY: 11, label: 'Exit to Solgard', color: '#fbbf24' },
      ],
      stations: [
        { id: 'home_board', x: 20, y: 10, kind: 'housing_board', label: 'Customize House & Furniture' },
        { id: 'home_smith', x: 12, y: 14, kind: 'blacksmith', label: 'Home Forge' },
        { id: 'home_alch', x: 27, y: 14, kind: 'alchemist', label: 'Home Alchemy Table' },
        { id: 'home_way', x: 20, y: 18, kind: 'waystone', label: 'Home Waystone' },
      ],
      nodes: [],
      spawns: [],
    };
  } else if (zoneId === 'guild_castle') {
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 5, 3, 30, 22, 'floor');
    drawRect(tiles, 14, 6, 12, 16, 'carpet');

    map = {
      id: 'guild_castle',
      tiles,
      portals: [
        { x: 20, y: 24, targetZone: 'solgard', targetX: 25, targetY: 11, label: 'Exit to Solgard', color: '#fbbf24' },
        { x: 20, y: 5, targetZone: 'daily_raid', targetX: 20, targetY: 24, label: 'Enter Daily Raid Sanctum', color: '#c084fc' },
      ],
      stations: [
        { id: 'guild_board', x: 20, y: 13, kind: 'guild_board', label: 'Guild Castle War Table' },
        { id: 'guild_raid', x: 20, y: 7, kind: 'raid_gate', label: 'Daily Raid Briefing' },
        { id: 'guild_smith', x: 10, y: 13, kind: 'blacksmith', label: 'Guild Runeforge' },
        { id: 'guild_alch', x: 30, y: 13, kind: 'alchemist', label: 'Guild Alchemy Lab' },
      ],
      nodes: [],
      spawns: [],
    };
  } else if (zoneId === 'dungeon_warren') {
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 15, 20, 10, 6, 'floor');
    drawRect(tiles, 18, 12, 4, 9, 'path');
    drawRect(tiles, 8, 10, 24, 5, 'floor');
    drawRect(tiles, 13, 3, 14, 8, 'floor');

    map = {
      id: 'dungeon_warren',
      tiles,
      portals: [
        { x: 20, y: 25, targetZone: 'solgard', targetX: 7, targetY: 23, label: 'Exit Dungeon', color: '#34d399' },
      ],
      stations: [],
      nodes: [{ id: 'dw_o1', x: 9, y: 12, itemId: 'iron_ore', kind: 'ore', label: 'Warren Iron Vein' }],
      spawns: [
        { templateId: 'goblin_raider', x: 12, y: 12 },
        { templateId: 'goblin_raider', x: 27, y: 12 },
        { templateId: 'goblin_raider', x: 16, y: 10 },
        { templateId: 'goblin_raider', x: 24, y: 10 },
        { templateId: 'goblin_boss', x: 20, y: 6 },
      ],
    };
  } else if (zoneId === 'dungeon_crypt') {
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 15, 20, 10, 6, 'floor');
    drawRect(tiles, 18, 13, 4, 8, 'path');
    drawRect(tiles, 7, 10, 26, 6, 'floor');
    drawRect(tiles, 12, 3, 16, 8, 'carpet');

    map = {
      id: 'dungeon_crypt',
      tiles,
      portals: [
        { x: 20, y: 25, targetZone: 'aurelia', targetX: 33, targetY: 14, label: 'Exit Crypt', color: '#38bdf8' },
      ],
      stations: [],
      nodes: [{ id: 'dc_h1', x: 9, y: 12, itemId: 'crimson_lotus', kind: 'herb', label: 'Crypt Lotus' }],
      spawns: [
        { templateId: 'crypt_wraith', x: 11, y: 12 },
        { templateId: 'crypt_wraith', x: 28, y: 12 },
        { templateId: 'crypt_wraith', x: 15, y: 11 },
        { templateId: 'crypt_wraith', x: 25, y: 11 },
        { templateId: 'lich_boss', x: 20, y: 6 },
      ],
    };
  } else if (zoneId === 'dungeon_spire') {
    const tiles = createEmptyGrid('lava');
    drawRect(tiles, 15, 20, 10, 6, 'floor');
    drawRect(tiles, 18, 13, 4, 8, 'path');
    drawRect(tiles, 8, 9, 24, 6, 'floor');
    drawRect(tiles, 12, 3, 16, 8, 'floor');

    map = {
      id: 'dungeon_spire',
      tiles,
      portals: [
        { x: 20, y: 25, targetZone: 'ashen', targetX: 34, targetY: 14, label: 'Exit Spire', color: '#fb7185' },
      ],
      stations: [],
      nodes: [{ id: 'ds_o1', x: 10, y: 11, itemId: 'obsidian_shard', kind: 'ore', label: 'Spire Obsidian' }],
      spawns: [
        { templateId: 'spire_wyvern', x: 11, y: 11 },
        { templateId: 'spire_wyvern', x: 28, y: 11 },
        { templateId: 'drake', x: 16, y: 10 },
        { templateId: 'drake', x: 24, y: 10 },
        { templateId: 'dragon_boss', x: 20, y: 6 },
      ],
    };
  } else {
    // daily_raid
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 8, 3, 24, 22, 'floor');
    drawRect(tiles, 12, 6, 16, 14, 'carpet');

    map = {
      id: 'daily_raid',
      tiles,
      portals: [
        { x: 20, y: 24, targetZone: 'guild_castle', targetX: 20, targetY: 7, label: 'Return to Guild Castle', color: '#a78bfa' },
      ],
      stations: [],
      nodes: [],
      spawns: [
        { templateId: 'raid_titan', x: 20, y: 10 },
      ],
    };
  }

  zoneCache.set(zoneId, map);
  return map;
}
