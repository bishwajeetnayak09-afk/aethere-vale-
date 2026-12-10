import { ItemTier, ZoneId } from '../types/game';

export const TILE_SIZE = 32;
export const MAP_COLS = 64;
export const MAP_ROWS = 44;

export type TileKind = 'ground' | 'path' | 'wall' | 'water' | 'lava' | 'floor' | 'carpet' | 'tree' | 'bridge';

export interface ZonePortal {
  x: number;
  y: number;
  targetZone: ZoneId;
  targetX: number;
  targetY: number;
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

export interface ZoneChestDef {
  id: string;
  x: number;
  y: number;
  tier: ItemTier;
  gold: number;
  items: { itemId: string; qty: number }[];
  label: string;
}

export interface ZoneTrapDef {
  x: number;
  y: number;
  kind: 'spikes' | 'flame' | 'cursed';
  period: number;
  phase: number;
}

export interface ZonePropDef {
  x: number;
  y: number;
  kind:
    | 'pillar'
    | 'fountain'
    | 'banner'
    | 'brazier'
    | 'throne'
    | 'tent'
    | 'castle_tower'
    | 'house_cottage'
    | 'house_manor'
    | 'well'
    | 'lamp'
    | 'crops'
    | 'shop_market'
    | 'shop_forge'
    | 'shop_alchemy'
    | 'shop_magic'
    | 'shop_tavern'
    | 'dummy';
  color?: string;
}

export interface ZoneMapData {
  id: ZoneId;
  tiles: TileKind[][];
  portals: ZonePortal[];
  stations: ZoneStation[];
  nodes: ResourceNodeDef[];
  spawns: EnemySpawnDef[];
  chests: ZoneChestDef[];
  traps: ZoneTrapDef[];
  props: ZonePropDef[];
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

function drawWalledRoom(
  grid: TileKind[][],
  x: number,
  y: number,
  w: number,
  h: number,
  interior: TileKind,
  doorSide: 'south' | 'north' | 'east' | 'west' = 'south',
) {
  drawRect(grid, x, y, w, h, 'wall');
  drawRect(grid, x + 1, y + 1, w - 2, h - 2, interior);
  const mx = x + Math.floor(w / 2);
  const my = y + Math.floor(h / 2);
  if (doorSide === 'south') drawRect(grid, mx - 1, y + h - 1, 3, 1, 'path');
  if (doorSide === 'north') drawRect(grid, mx - 1, y, 3, 1, 'path');
  if (doorSide === 'east') drawRect(grid, x + w - 1, my - 1, 1, 3, 'path');
  if (doorSide === 'west') drawRect(grid, x, my - 1, 1, 3, 'path');
}

function drawCityRamparts(
  grid: TileKind[][],
  x: number,
  y: number,
  w: number,
  h: number,
  gates: { north?: number; south?: number; west?: number; east?: number },
  wallKind: TileKind = 'wall',
) {
  drawRect(grid, x, y, w, 1, wallKind);
  drawRect(grid, x, y + h - 1, w, 1, wallKind);
  drawRect(grid, x, y, 1, h, wallKind);
  drawRect(grid, x + w - 1, y, 1, h, wallKind);
  if (gates.north !== undefined) drawRect(grid, gates.north, y, 4, 1, 'path');
  if (gates.south !== undefined) drawRect(grid, gates.south, y + h - 1, 4, 1, 'path');
  if (gates.west !== undefined) drawRect(grid, x, gates.west, 1, 4, 'path');
  if (gates.east !== undefined) drawRect(grid, x + w - 1, gates.east, 1, 4, 'path');
}

function placeBuildingFootprint(grid: TileKind[][], x: number, y: number, w: number, h: number) {
  drawRect(grid, x, y, w, h, 'wall');
}

function scatterTrees(grid: TileKind[][], spots: [number, number][]) {
  spots.forEach(([x, y]) => {
    if (y >= 1 && y < MAP_ROWS - 1 && x >= 1 && x < MAP_COLS - 1) {
      grid[y][x] = 'tree';
    }
  });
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
    addBorder(tiles, 'tree');

    // === WALLED ROYAL CAPITAL OF SOLGARD (Safe City: x 11..52, y 3..31) ===
    drawRect(tiles, 11, 3, 42, 29, 'floor');
    drawCityRamparts(tiles, 11, 3, 42, 29, { north: 30, south: 30, west: 20, east: 20 });

    // Main Boulevards
    drawRect(tiles, 30, 1, 4, 42, 'path');
    drawRect(tiles, 2, 20, 60, 4, 'path');

    // Royal Palace Keep (North Center, leaving courtyard corridor at y=4 behind North Gate)
    drawWalledRoom(tiles, 23, 5, 18, 9, 'floor', 'south');
    drawRect(tiles, 21, 4, 22, 1, 'path');
    drawRect(tiles, 21, 4, 2, 14, 'path');
    drawRect(tiles, 41, 4, 2, 14, 'path');
    drawRect(tiles, 29, 6, 6, 7, 'carpet');
    drawRect(tiles, 27, 6, 10, 3, 'carpet');

    // West Noble Quarter, Manors & Celestial Arcane Emporium
    drawRect(tiles, 13, 5, 9, 13, 'floor');
    drawRect(tiles, 13, 18, 9, 2, 'path');
    placeBuildingFootprint(tiles, 13, 6, 3, 2); // Noble Manor 1
    placeBuildingFootprint(tiles, 18, 6, 3, 2); // Noble Manor 2
    placeBuildingFootprint(tiles, 14, 13, 3, 2); // Celestial Arcane Emporium

    // Central Grand Market Plaza & Shops
    drawRect(tiles, 23, 15, 18, 13, 'floor');
    drawRect(tiles, 31, 19, 2, 2, 'water'); // Fountain
    placeBuildingFootprint(tiles, 23, 17, 3, 2); // Grand Bazaar Shop
    placeBuildingFootprint(tiles, 24, 25, 3, 2); // Sunleaf Apothecary Shop
    placeBuildingFootprint(tiles, 37, 25, 3, 2); // Royal Forge & Armory Shop

    // Inner Commoner Housing Ward & Golden Griffin Tavern
    drawRect(tiles, 13, 24, 9, 6, 'path');
    placeBuildingFootprint(tiles, 14, 24, 2, 2); // Commoner House 1
    placeBuildingFootprint(tiles, 18, 24, 2, 2); // Commoner House 2
    drawRect(tiles, 42, 24, 9, 6, 'path');
    placeBuildingFootprint(tiles, 42, 24, 3, 2); // Golden Griffin Tavern
    placeBuildingFootprint(tiles, 47, 24, 2, 2); // Commoner House 4

    // East Homestead & Guild Stronghold Terrace + Swordmaster Yard
    drawRect(tiles, 42, 5, 9, 13, 'floor');
    placeBuildingFootprint(tiles, 43, 6, 3, 2); // Homestead Manor
    placeBuildingFootprint(tiles, 48, 6, 2, 2); // Guild Keep Tower

    // City Wall Corner Watchtowers
    placeBuildingFootprint(tiles, 11, 3, 2, 2);
    placeBuildingFootprint(tiles, 51, 3, 2, 2);
    placeBuildingFootprint(tiles, 11, 30, 2, 2);
    placeBuildingFootprint(tiles, 51, 30, 2, 2);

    // === OUTER BORDERLANDS & BORDER FARMING VILLAGES (Outside Walls!) ===
    // South Border Village Farms (y 33..41)
    drawRect(tiles, 10, 34, 42, 6, 'path');
    placeBuildingFootprint(tiles, 18, 34, 2, 2); // Border Farm Cottage 1
    placeBuildingFootprint(tiles, 42, 34, 2, 2); // Border Farm Cottage 2
    // West River Moat & Bridge
    drawRect(tiles, 7, 4, 2, 34, 'water');
    drawRect(tiles, 7, 20, 2, 4, 'bridge');
    // East Border Outpost
    drawRect(tiles, 54, 12, 6, 26, 'path');
    placeBuildingFootprint(tiles, 55, 13, 2, 2); // Border Forester House

    scatterTrees(tiles, [
      [3, 7], [5, 14], [4, 29], [5, 37], [59, 6], [60, 17], [60, 28], [58, 35], [26, 40], [38, 40],
    ]);

    map = {
      id: 'solgard',
      tiles,
      portals: [
        { x: 2, y: 22, targetZone: 'verdant', targetX: 58, targetY: 22, label: 'West Road: Verdant Reach', color: '#34d399' },
        { x: 31, y: 1, targetZone: 'ironpeak', targetX: 32, targetY: 40, label: 'North Road: Ironpeak Citadel', color: '#94a3b8' },
        { x: 31, y: 42, targetZone: 'aurelia', targetX: 32, targetY: 4, label: 'South Road: Port Aurelia', color: '#38bdf8' },
        { x: 61, y: 22, targetZone: 'ashen', targetX: 4, targetY: 22, label: 'East Road: Ashen Wastes', color: '#fb7185' },
        { x: 44, y: 10, targetZone: 'housing', targetX: 32, targetY: 33, label: 'Enter Your Homestead', color: '#f59e0b' },
        { x: 49, y: 10, targetZone: 'guild_castle', targetX: 32, targetY: 36, label: 'Enter Guild Castle', color: '#a78bfa' },
        { x: 10, y: 39, targetZone: 'dungeon_warren', targetX: 32, targetY: 37, label: 'Dungeon: Goblin Warren', color: '#ef4444' },
      ],
      stations: [
        { id: 'sol_market', x: 24, y: 20, kind: 'market', label: 'Solgard Grand Market' },
        { id: 'sol_smith', x: 38, y: 24, kind: 'blacksmith', label: 'Royal Forge Anvil' },
        { id: 'sol_alch', x: 25, y: 24, kind: 'alchemist', label: 'Apothecary Cauldron' },
        { id: 'sol_waystone', x: 32, y: 16, kind: 'waystone', label: 'Kingdom Waystone' },
      ],
      nodes: [
        { id: 'sol_herb_1', x: 24, y: 38, itemId: 'sunleaf', kind: 'herb', label: 'Sunleaf Bush' },
        { id: 'sol_herb_2', x: 56, y: 26, itemId: 'sunleaf', kind: 'herb', label: 'Sunleaf Bush' },
        { id: 'sol_ore_1', x: 57, y: 10, itemId: 'copper_ore', kind: 'ore', label: 'Copper Vein' },
        { id: 'sol_ore_2', x: 48, y: 39, itemId: 'copper_ore', kind: 'ore', label: 'Copper Vein' },
      ],
      // ALL monsters strictly OUTSIDE the Walled City (x<11 or x>52 or y>32)!
      spawns: [
        { templateId: 'slime', x: 22, y: 38 },
        { templateId: 'slime', x: 39, y: 38 },
        { templateId: 'slime', x: 46, y: 37 },
        { templateId: 'goblin_raider', x: 14, y: 39 },
        { templateId: 'goblin_raider', x: 57, y: 34 },
        { templateId: 'wolf', x: 4, y: 13 },
      ],
      chests: [
        {
          id: 'chest_solgard_1',
          x: 59,
          y: 39,
          tier: 'Higher',
          gold: 160,
          items: [{ itemId: 'greater_hp_pot', qty: 2 }, { itemId: 'iron_ore', qty: 3 }],
          label: 'Border Woods Chest',
        },
      ],
      traps: [],
      props: [
        // City Wall Corner Watchtowers
        { x: 11, y: 3, kind: 'castle_tower', color: '#dc2626' },
        { x: 51, y: 3, kind: 'castle_tower', color: '#dc2626' },
        { x: 11, y: 30, kind: 'castle_tower', color: '#dc2626' },
        { x: 51, y: 30, kind: 'castle_tower', color: '#dc2626' },
        // Palace Interiors
        { x: 30, y: 6, kind: 'throne', color: '#fbbf24' },
        { x: 34, y: 6, kind: 'throne', color: '#fde047' },
        { x: 25, y: 6, kind: 'banner', color: '#dc2626' },
        { x: 38, y: 6, kind: 'banner', color: '#dc2626' },
        { x: 27, y: 11, kind: 'pillar' },
        { x: 36, y: 11, kind: 'pillar' },
        // Noble Manors & Homestead Keep
        { x: 13, y: 6, kind: 'house_manor', color: '#4338ca' },
        { x: 18, y: 6, kind: 'house_manor', color: '#6d28d9' },
        { x: 43, y: 6, kind: 'house_manor', color: '#d97706' },
        { x: 48, y: 6, kind: 'castle_tower', color: '#7c3aed' },
        // Inner Commoner Cottages, Golden Griffin Tavern & Wells
        { x: 14, y: 24, kind: 'house_cottage', color: '#b45309' },
        { x: 18, y: 24, kind: 'house_cottage', color: '#991b1b' },
        { x: 42, y: 24, kind: 'shop_tavern', color: '#b45309' },
        { x: 47, y: 24, kind: 'house_cottage', color: '#854d0e' },
        { x: 17, y: 28, kind: 'well' },
        { x: 45, y: 28, kind: 'well' },
        // Real Pixel Shops, Training Dummies & Lamps
        { x: 14, y: 13, kind: 'shop_magic', color: '#312e81' },
        { x: 23, y: 17, kind: 'shop_market', color: '#ca8a04' },
        { x: 24, y: 25, kind: 'shop_alchemy', color: '#10b981' },
        { x: 37, y: 25, kind: 'shop_forge', color: '#ea580c' },
        { x: 48, y: 15, kind: 'dummy' },
        { x: 48, y: 17, kind: 'dummy' },
        { x: 29, y: 15, kind: 'lamp' },
        { x: 34, y: 15, kind: 'lamp' },
        { x: 29, y: 29, kind: 'lamp' },
        { x: 34, y: 29, kind: 'lamp' },
        // Outer Border Village Cottages & Farm Crops
        { x: 18, y: 34, kind: 'house_cottage', color: '#92400e' },
        { x: 42, y: 34, kind: 'house_cottage', color: '#92400e' },
        { x: 55, y: 13, kind: 'house_cottage', color: '#4d7c0f' },
        { x: 21, y: 35, kind: 'crops' },
        { x: 22, y: 35, kind: 'crops' },
        { x: 39, y: 35, kind: 'crops' },
        { x: 40, y: 35, kind: 'crops' },
      ],
    };
  } else if (zoneId === 'verdant') {
    const tiles = createEmptyGrid('ground');
    addBorder(tiles, 'tree');

    // === WALLED/MOATED SYLVAN SANCTUARY (x 17..46, y 4..26) ===
    drawRect(tiles, 16, 3, 32, 25, 'water');
    drawRect(tiles, 17, 4, 30, 23, 'floor');
    drawCityRamparts(tiles, 17, 4, 30, 23, { south: 30, west: 18, east: 18 });
    // Bridges over river moat
    drawRect(tiles, 15, 18, 3, 4, 'bridge');
    drawRect(tiles, 46, 18, 3, 4, 'bridge');
    drawRect(tiles, 30, 26, 4, 3, 'bridge');

    drawRect(tiles, 2, 18, 60, 4, 'path');
    drawRect(tiles, 30, 27, 4, 15, 'path');

    // Sylvan Canopy Palace North & Watchtowers
    drawWalledRoom(tiles, 23, 5, 18, 8, 'floor', 'south');
    drawRect(tiles, 29, 6, 6, 6, 'carpet');
    placeBuildingFootprint(tiles, 17, 4, 2, 2); // North-West Watchtower
    placeBuildingFootprint(tiles, 45, 4, 2, 2); // North-East Watchtower
    placeBuildingFootprint(tiles, 19, 7, 3, 2); // Elven Manor
    placeBuildingFootprint(tiles, 42, 7, 3, 2); // Elven Manor 2
    placeBuildingFootprint(tiles, 19, 22, 2, 2); // Elven Cottage
    placeBuildingFootprint(tiles, 26, 16, 3, 2); // Moonwell Alchemy Shop
    placeBuildingFootprint(tiles, 36, 23, 3, 2); // Sylvan Trade Bazaar
    placeBuildingFootprint(tiles, 41, 12, 3, 2); // Moonwell Arcane Spire Shop

    // Outer Border Herbalist Village South-West (y 29..37, x 7..16)
    drawRect(tiles, 7, 30, 11, 7, 'path');
    placeBuildingFootprint(tiles, 11, 29, 2, 2);

    scatterTrees(tiles, [
      [5, 6], [8, 12], [6, 38], [52, 8], [57, 13], [56, 31], [44, 34], [22, 36],
    ]);

    map = {
      id: 'verdant',
      tiles,
      portals: [
        { x: 60, y: 20, targetZone: 'solgard', targetX: 4, targetY: 22, label: 'East Road: Solgard Capital', color: '#fbbf24' },
        { x: 32, y: 42, targetZone: 'dungeon_warren', targetX: 32, targetY: 37, label: 'Dungeon: Goblin Warren', color: '#ef4444' },
      ],
      stations: [
        { id: 'ver_alch', x: 29, y: 19, kind: 'alchemist', label: 'Moonwell Alchemy Grove' },
        { id: 'ver_market', x: 36, y: 22, kind: 'market', label: 'Sylvan Trade Stall' },
        { id: 'ver_waystone', x: 31, y: 22, kind: 'waystone', label: 'Verdant Waystone' },
      ],
      nodes: [
        { id: 'ver_h1', x: 9, y: 8, itemId: 'moonbloom', kind: 'herb', label: 'Moonbloom Grove' },
        { id: 'ver_h2', x: 51, y: 10, itemId: 'moonbloom', kind: 'herb', label: 'Moonbloom Grove' },
        { id: 'ver_h3', x: 8, y: 39, itemId: 'sunleaf', kind: 'herb', label: 'Sunleaf Bush' },
        { id: 'ver_h4', x: 51, y: 35, itemId: 'crimson_lotus', kind: 'herb', label: 'Crimson Lotus' },
      ],
      // ALL monsters OUTSIDE Sylvan Sanctuary walls!
      spawns: [
        { templateId: 'wolf', x: 9, y: 6 },
        { templateId: 'wolf', x: 52, y: 14 },
        { templateId: 'wolf', x: 46, y: 32 },
        { templateId: 'wolf', x: 24, y: 37 },
        { templateId: 'goblin_shaman', x: 39, y: 38 },
        { templateId: 'slime', x: 56, y: 28 },
      ],
      chests: [
        {
          id: 'chest_verdant_1',
          x: 56,
          y: 7,
          tier: 'Higher',
          gold: 210,
          items: [{ itemId: 'moonbloom', qty: 4 }, { itemId: 'gift_bouquet', qty: 1 }],
          label: 'Sylvan Glade Chest',
        },
      ],
      traps: [],
      props: [
        { x: 17, y: 4, kind: 'castle_tower', color: '#10b981' },
        { x: 45, y: 4, kind: 'castle_tower', color: '#10b981' },
        { x: 30, y: 6, kind: 'throne', color: '#34d399' },
        { x: 34, y: 6, kind: 'throne', color: '#a7f3d0' },
        { x: 25, y: 6, kind: 'banner', color: '#10b981' },
        { x: 38, y: 6, kind: 'banner', color: '#10b981' },
        { x: 19, y: 7, kind: 'house_manor', color: '#047857' },
        { x: 42, y: 7, kind: 'house_manor', color: '#0f766e' },
        { x: 19, y: 22, kind: 'house_cottage', color: '#065f46' },
        { x: 11, y: 29, kind: 'house_cottage', color: '#3f6212' },
        { x: 14, y: 31, kind: 'crops' },
        { x: 26, y: 16, kind: 'shop_alchemy', color: '#059669' },
        { x: 36, y: 23, kind: 'shop_market', color: '#0d9488' },
        { x: 41, y: 12, kind: 'shop_magic', color: '#0f766e' },
      ],
    };
  } else if (zoneId === 'ironpeak') {
    const tiles = createEmptyGrid('ground');
    addBorder(tiles, 'wall');

    // === WALLED DWARVEN BASTION (x 15..48, y 3..28) ===
    drawRect(tiles, 15, 3, 34, 26, 'floor');
    drawCityRamparts(tiles, 15, 3, 34, 26, { south: 30, west: 18, east: 18 });

    drawRect(tiles, 30, 14, 4, 28, 'path');
    drawRect(tiles, 4, 18, 56, 4, 'path');

    // Dwarven Runestone Throne Hall North
    drawWalledRoom(tiles, 23, 4, 18, 9, 'floor', 'south');
    drawRect(tiles, 29, 5, 6, 7, 'carpet');
    placeBuildingFootprint(tiles, 18, 6, 3, 2); // Dwarven Guild Manor
    placeBuildingFootprint(tiles, 43, 6, 3, 2); // Dwarven Thane Vault
    placeBuildingFootprint(tiles, 18, 23, 2, 2); // Dwarven Stone House
    placeBuildingFootprint(tiles, 44, 23, 2, 2); // Dwarven Stone House 2
    placeBuildingFootprint(tiles, 27, 14, 3, 2); // Dwarven Runeforge Shop
    placeBuildingFootprint(tiles, 36, 23, 3, 2); // Ironpeak Exchange Shop

    // Watchtowers
    placeBuildingFootprint(tiles, 15, 3, 2, 2);
    placeBuildingFootprint(tiles, 47, 3, 2, 2);
    placeBuildingFootprint(tiles, 15, 27, 2, 2);
    placeBuildingFootprint(tiles, 47, 27, 2, 2);

    // Outer Border Quarry Village West (y 29..36, x 6..13)
    drawRect(tiles, 6, 30, 9, 6, 'path');
    placeBuildingFootprint(tiles, 8, 29, 2, 2);

    map = {
      id: 'ironpeak',
      tiles,
      portals: [
        { x: 32, y: 42, targetZone: 'solgard', targetX: 31, targetY: 2, label: 'South Road: Solgard Capital', color: '#fbbf24' },
      ],
      stations: [
        { id: 'iron_smith', x: 29, y: 17, kind: 'blacksmith', label: 'Dwarven Runeforge' },
        { id: 'iron_market', x: 36, y: 22, kind: 'market', label: 'Ironpeak Exchange' },
        { id: 'iron_waystone', x: 27, y: 22, kind: 'waystone', label: 'Ironpeak Waystone' },
      ],
      nodes: [
        { id: 'iron_o1', x: 7, y: 6, itemId: 'iron_ore', kind: 'ore', label: 'Iron Vein' },
        { id: 'iron_o2', x: 56, y: 6, itemId: 'iron_ore', kind: 'ore', label: 'Iron Vein' },
        { id: 'iron_o3', x: 8, y: 39, itemId: 'mythril_ore', kind: 'ore', label: 'Mythril Seam' },
        { id: 'iron_o4', x: 56, y: 38, itemId: 'mythril_ore', kind: 'ore', label: 'Mythril Seam' },
      ],
      // ALL Golems/Shamans OUTSIDE the Dwarven Bastion walls!
      spawns: [
        { templateId: 'golem', x: 8, y: 10 },
        { templateId: 'golem', x: 55, y: 12 },
        { templateId: 'golem', x: 54, y: 32 },
        { templateId: 'golem', x: 22, y: 37 },
        { templateId: 'goblin_shaman', x: 43, y: 37 },
      ],
      chests: [
        {
          id: 'chest_ironpeak_1',
          x: 7,
          y: 13,
          tier: 'Epic',
          gold: 320,
          items: [{ itemId: 'mythril_ore', qty: 3 }, { itemId: 'higher_warden_mail', qty: 1 }],
          label: 'Outer Mine Chest',
        },
      ],
      traps: [],
      props: [
        { x: 15, y: 3, kind: 'castle_tower', color: '#d97706' },
        { x: 47, y: 3, kind: 'castle_tower', color: '#d97706' },
        { x: 15, y: 27, kind: 'castle_tower', color: '#d97706' },
        { x: 47, y: 27, kind: 'castle_tower', color: '#d97706' },
        { x: 30, y: 5, kind: 'throne', color: '#f59e0b' },
        { x: 34, y: 5, kind: 'throne', color: '#fbbf24' },
        { x: 25, y: 6, kind: 'brazier', color: '#f97316' },
        { x: 38, y: 6, kind: 'brazier', color: '#f97316' },
        { x: 18, y: 6, kind: 'house_manor', color: '#b45309' },
        { x: 43, y: 6, kind: 'house_manor', color: '#1d4ed8' },
        { x: 18, y: 23, kind: 'house_cottage', color: '#57534e' },
        { x: 44, y: 23, kind: 'house_cottage', color: '#57534e' },
        { x: 8, y: 29, kind: 'house_cottage', color: '#78350f' },
        { x: 27, y: 14, kind: 'shop_forge', color: '#b45309' },
        { x: 36, y: 23, kind: 'shop_market', color: '#d97706' },
        { x: 20, y: 15, kind: 'dummy' },
        { x: 20, y: 17, kind: 'dummy' },
      ],
    };
  } else if (zoneId === 'aurelia') {
    const tiles = createEmptyGrid('ground');
    addBorder(tiles, 'water');
    drawRect(tiles, 3, 2, 58, 35, 'ground');
    drawRect(tiles, 2, 36, 60, 7, 'water');
    drawRect(tiles, 13, 36, 4, 6, 'bridge');
    drawRect(tiles, 30, 36, 4, 6, 'bridge');

    // === WALLED PORT CITY OF AURELIA (x 11..44, y 4..32) ===
    drawRect(tiles, 11, 4, 34, 29, 'floor');
    drawCityRamparts(tiles, 11, 4, 34, 29, { north: 30, south: 30, west: 20, east: 20 });

    drawRect(tiles, 30, 2, 4, 34, 'path');
    drawRect(tiles, 4, 20, 56, 4, 'path');

    // Doge's Marble Palace North-West inside walls + Corner Watchtowers
    drawWalledRoom(tiles, 13, 5, 13, 10, 'floor', 'south');
    drawRect(tiles, 16, 6, 7, 7, 'carpet');
    placeBuildingFootprint(tiles, 11, 4, 2, 2);
    placeBuildingFootprint(tiles, 43, 4, 2, 2);
    placeBuildingFootprint(tiles, 11, 31, 2, 2);
    placeBuildingFootprint(tiles, 43, 31, 2, 2);
    placeBuildingFootprint(tiles, 36, 6, 3, 2); // Merchant Guildhouse
    placeBuildingFootprint(tiles, 14, 26, 2, 2); // Sailor Cottage
    placeBuildingFootprint(tiles, 35, 24, 3, 2); // Harbor Market Shop
    placeBuildingFootprint(tiles, 25, 25, 3, 2); // Harbor Apothecary Shop
    placeBuildingFootprint(tiles, 39, 15, 3, 2); // Harbor Tavern

    // West Dock Border Village
    drawRect(tiles, 4, 28, 7, 6, 'path');
    placeBuildingFootprint(tiles, 6, 28, 2, 2);

    map = {
      id: 'aurelia',
      tiles,
      portals: [
        { x: 32, y: 2, targetZone: 'solgard', targetX: 31, targetY: 39, label: 'North Road: Solgard Capital', color: '#fbbf24' },
        { x: 59, y: 22, targetZone: 'dungeon_crypt', targetX: 32, targetY: 37, label: 'Dungeon: Sunken Crypt', color: '#a78bfa' },
      ],
      stations: [
        { id: 'aur_market', x: 30, y: 19, kind: 'market', label: 'Aurelian Harbor Market' },
        { id: 'aur_alch', x: 26, y: 24, kind: 'alchemist', label: 'Harbor Apothecary' },
        { id: 'aur_waystone', x: 37, y: 19, kind: 'waystone', label: 'Aurelia Waystone' },
      ],
      nodes: [
        { id: 'aur_h1', x: 6, y: 16, itemId: 'sunleaf', kind: 'herb', label: 'Coastal Herb' },
        { id: 'aur_h2', x: 50, y: 7, itemId: 'moonbloom', kind: 'herb', label: 'Tidepetal' },
        { id: 'aur_h3', x: 54, y: 31, itemId: 'crimson_lotus', kind: 'herb', label: 'Sea Lotus' },
      ],
      // ALL Corsairs OUTSIDE the East Harbor Wall (x >= 47)!
      spawns: [
        { templateId: 'corsair', x: 48, y: 11 },
        { templateId: 'corsair_gunner', x: 54, y: 14 },
        { templateId: 'corsair', x: 49, y: 29 },
        { templateId: 'corsair_gunner', x: 55, y: 32 },
        { templateId: 'corsair', x: 53, y: 25 },
      ],
      chests: [
        {
          id: 'chest_aurelia_1',
          x: 56,
          y: 7,
          tier: 'Epic',
          gold: 380,
          items: [{ itemId: 'trade_silk', qty: 2 }, { itemId: 'gift_wine', qty: 1 }],
          label: 'Smuggler Cove Chest',
        },
      ],
      traps: [],
      props: [
        { x: 11, y: 4, kind: 'castle_tower', color: '#0284c7' },
        { x: 43, y: 4, kind: 'castle_tower', color: '#0284c7' },
        { x: 11, y: 31, kind: 'castle_tower', color: '#0284c7' },
        { x: 43, y: 31, kind: 'castle_tower', color: '#0284c7' },
        { x: 17, y: 6, kind: 'throne', color: '#0284c7' },
        { x: 36, y: 6, kind: 'house_manor', color: '#0369a1' },
        { x: 14, y: 26, kind: 'house_cottage', color: '#0ea5e9' },
        { x: 6, y: 28, kind: 'house_cottage', color: '#78350f' },
        { x: 35, y: 24, kind: 'shop_market', color: '#0284c7' },
        { x: 25, y: 25, kind: 'shop_alchemy', color: '#0ea5e9' },
        { x: 39, y: 15, kind: 'shop_tavern', color: '#0369a1' },
      ],
    };
  } else if (zoneId === 'ashen') {
    const tiles = createEmptyGrid('ground');
    addBorder(tiles, 'lava');

    // === WALLED DRAKARI OBSIDIAN CITADEL (x 12..40, y 5..27) ===
    drawRect(tiles, 12, 5, 29, 23, 'floor');
    drawCityRamparts(tiles, 12, 5, 29, 23, { north: 30, south: 24, west: 20, east: 20 });

    drawRect(tiles, 2, 20, 60, 4, 'path');
    drawRect(tiles, 30, 3, 4, 20, 'path');
    drawRect(tiles, 44, 6, 4, 32, 'lava');
    drawRect(tiles, 43, 20, 6, 4, 'bridge');
    drawRect(tiles, 6, 30, 14, 4, 'lava');
    drawRect(tiles, 12, 29, 3, 6, 'bridge');

    // Obsidian Throne Court inside Citadel + Watchtowers
    drawWalledRoom(tiles, 15, 6, 14, 9, 'floor', 'south');
    drawRect(tiles, 19, 7, 6, 6, 'carpet');
    placeBuildingFootprint(tiles, 12, 5, 2, 2);
    placeBuildingFootprint(tiles, 39, 5, 2, 2);
    placeBuildingFootprint(tiles, 14, 22, 2, 2); // Drakari Forge Cottage
    placeBuildingFootprint(tiles, 26, 15, 3, 2); // Ashen Relic Bazaar
    placeBuildingFootprint(tiles, 35, 14, 3, 2); // Astral Rift Emporium

    map = {
      id: 'ashen',
      tiles,
      portals: [
        { x: 2, y: 22, targetZone: 'solgard', targetX: 59, targetY: 22, label: 'West Road: Solgard Capital', color: '#fbbf24' },
        { x: 60, y: 22, targetZone: 'dungeon_spire', targetX: 32, targetY: 37, label: 'Dungeon: Obsidian Spire', color: '#fb7185' },
        { x: 32, y: 3, targetZone: 'daily_raid', targetX: 32, targetY: 37, label: 'Daily Raid: Abyssal Sanctum', color: '#c084fc' },
      ],
      stations: [
        { id: 'ash_market', x: 29, y: 18, kind: 'market', label: 'Ashen Relic Trader' },
        { id: 'ash_waystone', x: 36, y: 18, kind: 'waystone', label: 'Ashen Waystone' },
      ],
      nodes: [
        { id: 'ash_o1', x: 6, y: 26, itemId: 'obsidian_shard', kind: 'ore', label: 'Obsidian Vein' },
        { id: 'ash_o2', x: 54, y: 10, itemId: 'obsidian_shard', kind: 'ore', label: 'Obsidian Vein' },
        { id: 'ash_o3', x: 55, y: 33, itemId: 'astral_crystal', kind: 'ore', label: 'Astral Rift Crystal' },
        { id: 'ash_h1', x: 52, y: 6, itemId: 'soul_dew', kind: 'herb', label: 'Soul Dew Bloom' },
      ],
      // ALL Drakes, Pyromancers & Wyverns OUTSIDE the Citadel Walls!
      spawns: [
        { templateId: 'drake', x: 9, y: 37 },
        { templateId: 'ash_pyromancer', x: 22, y: 35 },
        { templateId: 'drake', x: 52, y: 15 },
        { templateId: 'ash_pyromancer', x: 54, y: 28 },
        { templateId: 'spire_wyvern', x: 34, y: 36 },
      ],
      chests: [
        {
          id: 'chest_ashen_1',
          x: 57,
          y: 37,
          tier: 'Unique',
          gold: 640,
          items: [{ itemId: 'astral_crystal', qty: 2 }, { itemId: 'titan_flask', qty: 1 }],
          label: 'Riftbound Strongbox',
        },
        {
          id: 'chest_ashen_2',
          x: 7,
          y: 38,
          tier: 'Epic',
          gold: 480,
          items: [{ itemId: 'obsidian_shard', qty: 3 }, { itemId: 'soul_dew', qty: 2 }],
          label: 'Volcanic Cache',
        },
      ],
      traps: [],
      props: [
        { x: 12, y: 5, kind: 'castle_tower', color: '#dc2626' },
        { x: 39, y: 5, kind: 'castle_tower', color: '#dc2626' },
        { x: 20, y: 7, kind: 'throne', color: '#dc2626' },
        { x: 24, y: 7, kind: 'throne', color: '#9333ea' },
        { x: 17, y: 9, kind: 'brazier', color: '#f97316' },
        { x: 26, y: 9, kind: 'brazier', color: '#f97316' },
        { x: 14, y: 22, kind: 'house_cottage', color: '#7f1d1d' },
        { x: 26, y: 15, kind: 'shop_market', color: '#9f1239' },
        { x: 35, y: 14, kind: 'shop_magic', color: '#6b21a8' },
      ],
    };
  } else if (zoneId === 'housing') {
    const tiles = createEmptyGrid('ground');
    addBorder(tiles, 'tree');
    drawWalledRoom(tiles, 14, 8, 36, 26, 'floor', 'south');
    drawRect(tiles, 20, 12, 24, 16, 'carpet');
    drawRect(tiles, 30, 34, 4, 4, 'path');

    map = {
      id: 'housing',
      tiles,
      portals: [
        { x: 32, y: 36, targetZone: 'solgard', targetX: 44, targetY: 12, label: 'Exit to Solgard', color: '#fbbf24' },
      ],
      stations: [
        { id: 'home_board', x: 32, y: 13, kind: 'housing_board', label: 'Customize House & Furniture' },
        { id: 'home_smith', x: 18, y: 20, kind: 'blacksmith', label: 'Home Forge' },
        { id: 'home_alch', x: 45, y: 20, kind: 'alchemist', label: 'Home Alchemy Table' },
        { id: 'home_way', x: 32, y: 29, kind: 'waystone', label: 'Home Waystone' },
      ],
      nodes: [
        { id: 'home_h1', x: 8, y: 20, itemId: 'sunleaf', kind: 'herb', label: 'Estate Garden' },
      ],
      spawns: [],
      chests: [],
      traps: [],
      props: [
        { x: 21, y: 12, kind: 'brazier', color: '#f59e0b' },
        { x: 42, y: 12, kind: 'brazier', color: '#f59e0b' },
      ],
    };
  } else if (zoneId === 'guild_castle') {
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 10, 4, 44, 36, 'floor');
    drawRect(tiles, 22, 8, 20, 28, 'carpet');

    map = {
      id: 'guild_castle',
      tiles,
      portals: [
        { x: 32, y: 38, targetZone: 'solgard', targetX: 49, targetY: 12, label: 'Exit to Solgard', color: '#fbbf24' },
        { x: 32, y: 6, targetZone: 'daily_raid', targetX: 32, targetY: 37, label: 'Enter Daily Raid Sanctum', color: '#c084fc' },
      ],
      stations: [
        { id: 'guild_board', x: 32, y: 21, kind: 'guild_board', label: 'Guild Castle War Table' },
        { id: 'guild_raid', x: 32, y: 10, kind: 'raid_gate', label: 'Daily Raid Briefing' },
        { id: 'guild_smith', x: 16, y: 21, kind: 'blacksmith', label: 'Guild Runeforge' },
        { id: 'guild_alch', x: 48, y: 21, kind: 'alchemist', label: 'Guild Alchemy Lab' },
      ],
      nodes: [],
      spawns: [],
      chests: [],
      traps: [],
      props: [
        { x: 24, y: 10, kind: 'pillar' },
        { x: 40, y: 10, kind: 'pillar' },
        { x: 24, y: 20, kind: 'pillar' },
        { x: 40, y: 20, kind: 'pillar' },
        { x: 24, y: 30, kind: 'banner', color: '#7c3aed' },
        { x: 40, y: 30, kind: 'banner', color: '#7c3aed' },
      ],
    };
  } else if (zoneId === 'dungeon_warren') {
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 25, 33, 14, 8, 'floor');
    drawRect(tiles, 30, 26, 4, 8, 'path');
    drawRect(tiles, 7, 19, 50, 8, 'floor');
    drawRect(tiles, 30, 12, 4, 8, 'path');
    drawRect(tiles, 19, 3, 26, 10, 'floor');

    map = {
      id: 'dungeon_warren',
      tiles,
      portals: [
        { x: 32, y: 39, targetZone: 'solgard', targetX: 10, targetY: 36, label: 'Exit Warren to Solgard', color: '#34d399' },
      ],
      stations: [],
      nodes: [
        { id: 'dw_o1', x: 11, y: 25, itemId: 'iron_ore', kind: 'ore', label: 'Warren Iron Vein' },
        { id: 'dw_o2', x: 52, y: 25, itemId: 'iron_ore', kind: 'ore', label: 'Warren Iron Vein' },
      ],
      spawns: [
        { templateId: 'goblin_raider', x: 22, y: 23 },
        { templateId: 'goblin_shaman', x: 14, y: 22 },
        { templateId: 'goblin_raider', x: 42, y: 23 },
        { templateId: 'goblin_shaman', x: 50, y: 22 },
        { templateId: 'goblin_raider', x: 26, y: 10 },
        { templateId: 'goblin_shaman', x: 38, y: 10 },
        { templateId: 'goblin_boss', x: 32, y: 6 },
      ],
      chests: [
        {
          id: 'chest_warren_west',
          x: 8,
          y: 21,
          tier: 'Higher',
          gold: 240,
          items: [{ itemId: 'goblin_fang', qty: 3 }, { itemId: 'greater_hp_pot', qty: 2 }],
          label: 'Warren Armory Chest',
        },
        {
          id: 'chest_warren_east',
          x: 55,
          y: 21,
          tier: 'Higher',
          gold: 260,
          items: [{ itemId: 'iron_ore', qty: 4 }, { itemId: 'mana_tonic', qty: 2 }],
          label: 'Shaman Stash Chest',
        },
      ],
      traps: [
        { x: 31, y: 29, kind: 'spikes', period: 3.2, phase: 0 },
        { x: 32, y: 29, kind: 'spikes', period: 3.2, phase: 0 },
        { x: 18, y: 22, kind: 'spikes', period: 3.0, phase: 1.5 },
        { x: 45, y: 22, kind: 'spikes', period: 3.0, phase: 1.5 },
        { x: 31, y: 15, kind: 'spikes', period: 2.8, phase: 0.8 },
        { x: 32, y: 15, kind: 'spikes', period: 2.8, phase: 0.8 },
      ],
      props: [
        { x: 22, y: 5, kind: 'brazier', color: '#84cc16' },
        { x: 42, y: 5, kind: 'brazier', color: '#84cc16' },
      ],
    };
  } else if (zoneId === 'dungeon_crypt') {
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 25, 33, 14, 8, 'floor');
    drawRect(tiles, 30, 26, 4, 8, 'path');
    drawRect(tiles, 7, 18, 50, 9, 'floor');
    drawRect(tiles, 30, 12, 4, 7, 'path');
    drawRect(tiles, 18, 3, 28, 10, 'carpet');

    map = {
      id: 'dungeon_crypt',
      tiles,
      portals: [
        { x: 32, y: 39, targetZone: 'aurelia', targetX: 57, targetY: 22, label: 'Exit Crypt to Aurelia', color: '#38bdf8' },
      ],
      stations: [],
      nodes: [
        { id: 'dc_h1', x: 11, y: 25, itemId: 'crimson_lotus', kind: 'herb', label: 'Crypt Lotus' },
      ],
      spawns: [
        { templateId: 'crypt_wraith', x: 21, y: 22 },
        { templateId: 'crypt_necro', x: 13, y: 21 },
        { templateId: 'crypt_wraith', x: 42, y: 22 },
        { templateId: 'crypt_necro', x: 51, y: 21 },
        { templateId: 'crypt_wraith', x: 25, y: 9 },
        { templateId: 'crypt_necro', x: 39, y: 9 },
        { templateId: 'lich_boss', x: 32, y: 6 },
      ],
      chests: [
        {
          id: 'chest_crypt_west',
          x: 8,
          y: 20,
          tier: 'Epic',
          gold: 460,
          items: [{ itemId: 'crypt_essence', qty: 3 }, { itemId: 'epic_hp_pot', qty: 2 }],
          label: 'Reliquary Chest',
        },
        {
          id: 'chest_crypt_east',
          x: 55,
          y: 20,
          tier: 'Epic',
          gold: 500,
          items: [{ itemId: 'crimson_lotus', qty: 4 }, { itemId: 'mythril_ore', qty: 3 }],
          label: 'Necropolis Sarcophagus',
        },
      ],
      traps: [
        { x: 31, y: 29, kind: 'cursed', period: 3.0, phase: 0 },
        { x: 32, y: 29, kind: 'cursed', period: 3.0, phase: 0 },
        { x: 25, y: 22, kind: 'cursed', period: 2.8, phase: 1.2 },
        { x: 39, y: 22, kind: 'cursed', period: 2.8, phase: 1.2 },
        { x: 31, y: 15, kind: 'cursed', period: 2.6, phase: 0.6 },
        { x: 32, y: 15, kind: 'cursed', period: 2.6, phase: 0.6 },
      ],
      props: [
        { x: 21, y: 5, kind: 'brazier', color: '#a855f7' },
        { x: 43, y: 5, kind: 'brazier', color: '#a855f7' },
      ],
    };
  } else if (zoneId === 'dungeon_spire') {
    const tiles = createEmptyGrid('lava');
    drawRect(tiles, 25, 33, 14, 8, 'floor');
    drawRect(tiles, 30, 26, 4, 8, 'bridge');
    drawRect(tiles, 7, 18, 50, 9, 'floor');
    drawRect(tiles, 30, 12, 4, 7, 'bridge');
    drawRect(tiles, 18, 3, 28, 10, 'floor');

    map = {
      id: 'dungeon_spire',
      tiles,
      portals: [
        { x: 32, y: 39, targetZone: 'ashen', targetX: 58, targetY: 22, label: 'Exit Spire to Ashen Wastes', color: '#fb7185' },
      ],
      stations: [],
      nodes: [
        { id: 'ds_o1', x: 11, y: 25, itemId: 'obsidian_shard', kind: 'ore', label: 'Spire Obsidian' },
        { id: 'ds_o2', x: 52, y: 25, itemId: 'astral_crystal', kind: 'ore', label: 'Spire Astral Crystal' },
      ],
      spawns: [
        { templateId: 'spire_wyvern', x: 21, y: 22 },
        { templateId: 'ash_pyromancer', x: 13, y: 21 },
        { templateId: 'spire_wyvern', x: 42, y: 22 },
        { templateId: 'ash_pyromancer', x: 51, y: 21 },
        { templateId: 'drake', x: 25, y: 9 },
        { templateId: 'drake', x: 39, y: 9 },
        { templateId: 'dragon_boss', x: 32, y: 6 },
      ],
      chests: [
        {
          id: 'chest_spire_west',
          x: 8,
          y: 20,
          tier: 'Unique',
          gold: 880,
          items: [{ itemId: 'dragonheart_gem', qty: 1 }, { itemId: 'titan_flask', qty: 1 }],
          label: 'Dragonfire Coffer',
        },
        {
          id: 'chest_spire_east',
          x: 55,
          y: 20,
          tier: 'Unique',
          gold: 940,
          items: [{ itemId: 'soul_dew', qty: 3 }, { itemId: 'obsidian_shard', qty: 4 }],
          label: 'Wyrmhoard Vault',
        },
      ],
      traps: [
        { x: 31, y: 29, kind: 'flame', period: 2.6, phase: 0 },
        { x: 32, y: 29, kind: 'flame', period: 2.6, phase: 0 },
        { x: 26, y: 22, kind: 'flame', period: 2.5, phase: 1.1 },
        { x: 38, y: 22, kind: 'flame', period: 2.5, phase: 1.1 },
        { x: 31, y: 15, kind: 'flame', period: 2.4, phase: 0.5 },
        { x: 32, y: 15, kind: 'flame', period: 2.4, phase: 0.5 },
      ],
      props: [
        { x: 21, y: 5, kind: 'brazier', color: '#f97316' },
        { x: 43, y: 5, kind: 'brazier', color: '#f97316' },
      ],
    };
  } else {
    // daily_raid
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 12, 5, 40, 35, 'floor');
    drawRect(tiles, 18, 9, 28, 25, 'carpet');

    map = {
      id: 'daily_raid',
      tiles,
      portals: [
        { x: 32, y: 38, targetZone: 'guild_castle', targetX: 32, targetY: 8, label: 'Return to Guild Castle', color: '#a78bfa' },
      ],
      stations: [],
      nodes: [],
      spawns: [
        { templateId: 'spire_wyvern', x: 22, y: 21 },
        { templateId: 'ash_pyromancer', x: 42, y: 21 },
        { templateId: 'raid_titan', x: 32, y: 13 },
      ],
      chests: [
        {
          id: 'chest_raid_vault',
          x: 32,
          y: 7,
          tier: 'Legendary',
          gold: 1800,
          items: [{ itemId: 'astral_crystal', qty: 3 }, { itemId: 'titan_flask', qty: 2 }],
          label: 'Sanctum Relic Vault',
        },
      ],
      traps: [
        { x: 25, y: 16, kind: 'cursed', period: 3.0, phase: 0 },
        { x: 39, y: 16, kind: 'cursed', period: 3.0, phase: 0 },
        { x: 25, y: 27, kind: 'cursed', period: 3.0, phase: 1.5 },
        { x: 39, y: 27, kind: 'cursed', period: 3.0, phase: 1.5 },
      ],
      props: [
        { x: 20, y: 10, kind: 'pillar' },
        { x: 44, y: 10, kind: 'pillar' },
        { x: 20, y: 31, kind: 'pillar' },
        { x: 44, y: 31, kind: 'pillar' },
      ],
    };
  }

  zoneCache.set(zoneId, map);
  return map;
}
