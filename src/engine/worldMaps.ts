import { ItemTier, ZoneId } from '../types/game';

export const TILE_SIZE = 32;
export const MAP_COLS = 88;
export const MAP_ROWS = 58;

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
  kind:
    | 'blacksmith'
    | 'alchemist'
    | 'market'
    | 'waystone'
    | 'housing_board'
    | 'guild_board'
    | 'raid_gate'
    | 'repair_anvil'
    | 'carriage_post'
    | 'faction_guild'
    | 'weekly_dungeon';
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
  if (doorSide === 'south') drawRect(grid, mx - 2, y + h - 1, 4, 1, 'path');
  if (doorSide === 'north') drawRect(grid, mx - 2, y, 4, 1, 'path');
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

interface CapitalConfig {
  id: ZoneId;
  borderTile: TileKind;
  moatWater?: boolean;
  southHarbor?: boolean;
  eastLavaMoat?: boolean;
  bannerColor: string;
  wallTowerColor: string;
  palaceZone: ZoneId;
  palaceLabel: string;
  palaceColor: string;
  portals: ZonePortal[];
  stations: ZoneStation[];
  extraBuildings?: (tiles: TileKind[][]) => void;
  extraProps?: ZonePropDef[];
}

function buildCapitalMap(cfg: CapitalConfig): ZoneMapData {
  const tiles = createEmptyGrid('ground');
  addBorder(tiles, cfg.borderTile);

  if (cfg.moatWater) {
    drawRect(tiles, 8, 5, 72, 48, 'water');
  }
  if (cfg.southHarbor) {
    drawRect(tiles, 2, 51, 84, 6, 'water');
  }
  if (cfg.eastLavaMoat) {
    drawRect(tiles, 79, 5, 3, 48, 'lava');
  }

  // Walled Citadel Interior (c=10..77, r=7..50)
  drawRect(tiles, 10, 7, 68, 44, 'floor');
  drawCityRamparts(tiles, 10, 7, 68, 44, { north: 42, south: 42, west: 27, east: 27 });

  // Main Boulevards
  drawRect(tiles, 42, 1, 4, 56, 'path');
  drawRect(tiles, 1, 27, 86, 4, 'path');

  if (cfg.moatWater) {
    drawRect(tiles, 42, 4, 4, 4, 'bridge');
    drawRect(tiles, 42, 50, 4, 4, 'bridge');
    drawRect(tiles, 7, 27, 4, 4, 'bridge');
    drawRect(tiles, 77, 27, 4, 4, 'bridge');
  }
  if (cfg.southHarbor) {
    drawRect(tiles, 42, 50, 4, 7, 'bridge');
    drawRect(tiles, 20, 50, 3, 5, 'bridge');
    drawRect(tiles, 65, 50, 3, 5, 'bridge');
  }
  if (cfg.eastLavaMoat) {
    drawRect(tiles, 78, 27, 5, 4, 'bridge');
  }

  // Royal Palace Facade (Kings/Queens remain strictly inside palace_*)
  drawWalledRoom(tiles, 35, 8, 18, 7, 'floor', 'south');
  placeBuildingFootprint(tiles, 36, 9, 16, 4);
  drawRect(tiles, 42, 13, 4, 3, 'path');

  // Grand Civic Plaza (c=32..55, r=21..36)
  drawRect(tiles, 32, 21, 24, 16, 'floor');
  drawRect(tiles, 43, 24, 2, 2, 'water');

  // West Shop Wing (Apothecary & Market Pavilion)
  placeBuildingFootprint(tiles, 20, 20, 4, 3);
  placeBuildingFootprint(tiles, 20, 32, 4, 3);
  placeBuildingFootprint(tiles, 16, 12, 4, 3);

  // East Shop Wing (Tavern & Blacksmith)
  placeBuildingFootprint(tiles, 60, 20, 4, 3);
  placeBuildingFootprint(tiles, 60, 32, 4, 3);

  // Inner Residential & Artisan Districts (leaving NPC coordinates clean!)
  placeBuildingFootprint(tiles, 14, 38, 3, 2);
  placeBuildingFootprint(tiles, 14, 43, 3, 2);
  placeBuildingFootprint(tiles, 68, 40, 3, 2);
  placeBuildingFootprint(tiles, 55, 11, 3, 2);
  placeBuildingFootprint(tiles, 28, 11, 3, 2);

  // Corner Citadel Towers
  placeBuildingFootprint(tiles, 10, 7, 2, 2);
  placeBuildingFootprint(tiles, 76, 7, 2, 2);
  placeBuildingFootprint(tiles, 10, 49, 2, 2);
  placeBuildingFootprint(tiles, 76, 49, 2, 2);

  if (cfg.extraBuildings) cfg.extraBuildings(tiles);

  if (cfg.borderTile === 'tree') {
    scatterTrees(tiles, [
      [3, 4], [6, 10], [4, 20], [5, 36], [4, 49], [82, 5], [84, 16], [82, 37], [83, 50], [28, 54], [58, 54],
    ]);
  }

  const baseProps: ZonePropDef[] = [
    { x: 10, y: 7, kind: 'castle_tower', color: cfg.wallTowerColor },
    { x: 76, y: 7, kind: 'castle_tower', color: cfg.wallTowerColor },
    { x: 10, y: 49, kind: 'castle_tower', color: cfg.wallTowerColor },
    { x: 76, y: 49, kind: 'castle_tower', color: cfg.wallTowerColor },
    { x: 36, y: 9, kind: 'castle_tower', color: cfg.palaceColor },
    { x: 50, y: 9, kind: 'castle_tower', color: cfg.palaceColor },
    { x: 42, y: 10, kind: 'house_manor', color: cfg.bannerColor },
    { x: 39, y: 15, kind: 'banner', color: cfg.bannerColor },
    { x: 48, y: 15, kind: 'banner', color: cfg.bannerColor },
    { x: 16, y: 12, kind: 'shop_magic', color: '#312e81' },
    { x: 20, y: 20, kind: 'shop_alchemy', color: '#059669' },
    { x: 20, y: 32, kind: 'shop_market', color: '#ca8a04' },
    { x: 60, y: 20, kind: 'shop_tavern', color: '#b45309' },
    { x: 60, y: 32, kind: 'shop_forge', color: '#ea580c' },
    { x: 14, y: 38, kind: 'house_cottage', color: '#92400e' },
    { x: 14, y: 43, kind: 'house_cottage', color: '#78350f' },
    { x: 68, y: 40, kind: 'house_cottage', color: '#92400e' },
    { x: 55, y: 11, kind: 'house_manor', color: cfg.bannerColor },
    { x: 28, y: 11, kind: 'house_manor', color: '#334155' },
    { x: 32, y: 42, kind: 'well' },
    { x: 55, y: 42, kind: 'well' },
    { x: 29, y: 44, kind: 'crops' },
    { x: 31, y: 44, kind: 'crops' },
    { x: 65, y: 45, kind: 'crops' },
    { x: 41, y: 18, kind: 'lamp' },
    { x: 46, y: 18, kind: 'lamp' },
    { x: 41, y: 34, kind: 'lamp' },
    { x: 46, y: 34, kind: 'lamp' },
    { x: 33, y: 26, kind: 'lamp' },
    { x: 54, y: 26, kind: 'lamp' },
    { x: 24, y: 25, kind: 'lamp' },
    { x: 24, y: 36, kind: 'lamp' },
    { x: 58, y: 25, kind: 'lamp' },
    { x: 58, y: 36, kind: 'lamp' },
    ...(cfg.extraProps || []),
  ];

  const defaultBuildingStations: ZoneStation[] = [
    { id: `${cfg.id}_fguild`, x: 18, y: 16, kind: 'faction_guild', label: 'Faction Guild Hall & Ranks' },
    { id: `${cfg.id}_tavern_st`, x: 62, y: 24, kind: 'market', label: 'Tavern Provisions & Trade' },
    { id: `${cfg.id}_repair_st`, x: 62, y: 36, kind: 'repair_anvil', label: cfg.id === 'ironpeak' ? 'Dwarven Master Repair Anvil' : 'Blacksmith Repair Anvil' },
    { id: `${cfg.id}_carriage_st`, x: 34, y: 35, kind: 'carriage_post', label: 'Stables & Royal Carriage Post' },
  ];
  if (!cfg.stations.some((s) => s.kind === 'alchemist')) {
    defaultBuildingStations.push({ id: `${cfg.id}_def_alch`, x: 22, y: 24, kind: 'alchemist', label: 'Apothecary Lab' });
  }
  if (!cfg.stations.some((s) => s.kind === 'market')) {
    defaultBuildingStations.push({ id: `${cfg.id}_def_mkt`, x: 22, y: 36, kind: 'market', label: 'Grand Bazaar' });
  }
  if (!cfg.stations.some((s) => s.kind === 'blacksmith')) {
    defaultBuildingStations.push({ id: `${cfg.id}_def_smith`, x: 58, y: 35, kind: 'blacksmith', label: 'City Forge' });
  }

  return {
    id: cfg.id,
    tiles,
    portals: [
      { x: 44, y: 14, targetZone: cfg.palaceZone, targetX: 44, targetY: 47, label: cfg.palaceLabel, color: cfg.palaceColor },
      ...cfg.portals,
    ],
    stations: [...cfg.stations, ...defaultBuildingStations],
    nodes: [],
    spawns: [], // ZERO monsters inside any Kingdom Capital!
    chests: [],
    traps: [],
    props: baseProps,
  };
}

interface FiefConfig {
  id: ZoneId;
  borderTile: TileKind;
  towerColor: string;
  manorColor: string;
  shopKind: 'shop_market' | 'shop_alchemy' | 'shop_forge';
  stationKind: 'market' | 'alchemist' | 'blacksmith';
  stationLabel: string;
  portals: ZonePortal[];
}

function buildFiefMap(cfg: FiefConfig): ZoneMapData {
  const tiles = createEmptyGrid('ground');
  addBorder(tiles, cfg.borderTile);

  if (cfg.borderTile === 'water') {
    drawRect(tiles, 2, 52, 84, 5, 'water');
  }

  // Walled Noble Fief Estate (c=10..77, r=7..50)
  drawRect(tiles, 10, 7, 68, 44, 'floor');
  drawCityRamparts(tiles, 10, 7, 68, 44, { north: 42, south: 42, west: 27, east: 27 });

  // Central Carriage Boulevard & Estate Roads
  drawRect(tiles, 1, 27, 86, 5, 'path');
  drawRect(tiles, 42, 1, 4, 56, 'path');
  if (cfg.borderTile === 'water') {
    drawRect(tiles, 42, 50, 4, 7, 'bridge');
  }

  // Grand Noble Manor Keep (c=39..48, r=10..13)
  placeBuildingFootprint(tiles, 39, 10, 10, 4);
  // Lady/Chancellor Residence & Estate Shop
  placeBuildingFootprint(tiles, 24, 14, 5, 3);
  placeBuildingFootprint(tiles, 56, 17, 5, 3);
  placeBuildingFootprint(tiles, 18, 36, 4, 3);
  placeBuildingFootprint(tiles, 64, 36, 4, 3);
  placeBuildingFootprint(tiles, 10, 7, 2, 2);
  placeBuildingFootprint(tiles, 76, 7, 2, 2);

  if (cfg.borderTile === 'tree') {
    scatterTrees(tiles, [[4, 8], [6, 44], [82, 9], [83, 45]]);
  }

  return {
    id: cfg.id,
    tiles,
    portals: cfg.portals,
    stations: [
      { id: `${cfg.id}_station`, x: 58, y: 21, kind: cfg.stationKind, label: cfg.stationLabel },
      { id: `${cfg.id}_market`, x: 34, y: 24, kind: 'market', label: 'Estate Tariff Exchange' },
      { id: `${cfg.id}_repair`, x: 60, y: 22, kind: 'repair_anvil', label: cfg.id === 'fief_goldvein' ? 'Dwarven Smelter Repair' : 'Estate Anvil Repair' },
      { id: `${cfg.id}_carriage`, x: 34, y: 32, kind: 'carriage_post', label: 'Noble Carriage & Stables' },
      { id: `${cfg.id}_waystone`, x: 44, y: 34, kind: 'waystone', label: 'Estate Waystone' },
    ],
    nodes: [],
    spawns: [], // ZERO monsters inside Noble Estates!
    chests: [],
    traps: [],
    props: [
      { x: 10, y: 7, kind: 'castle_tower', color: cfg.towerColor },
      { x: 76, y: 7, kind: 'castle_tower', color: cfg.towerColor },
      { x: 40, y: 10, kind: 'house_manor', color: cfg.manorColor },
      { x: 46, y: 10, kind: 'house_manor', color: cfg.manorColor },
      { x: 24, y: 14, kind: 'house_manor', color: cfg.towerColor },
      { x: 56, y: 17, kind: cfg.shopKind, color: cfg.towerColor },
      { x: 18, y: 36, kind: 'house_cottage', color: '#92400e' },
      { x: 64, y: 36, kind: 'house_cottage', color: '#78350f' },
      { x: 26, y: 40, kind: 'crops' },
      { x: 28, y: 40, kind: 'crops' },
      { x: 58, y: 40, kind: 'crops' },
      { x: 43, y: 23, kind: 'fountain' },
      { x: 26, y: 26, kind: 'lamp' },
      { x: 60, y: 26, kind: 'lamp' },
      { x: 41, y: 40, kind: 'lamp' },
      { x: 46, y: 40, kind: 'lamp' },
    ],
  };
}

interface ForestConfig {
  id: ZoneId;
  borderTile: TileKind;
  biomeRiver?: TileKind;
  villageColor: string;
  portals: ZonePortal[];
  nodes: ResourceNodeDef[];
  spawns: EnemySpawnDef[];
  chests: ZoneChestDef[];
  extraProps?: ZonePropDef[];
  trees: [number, number][];
}

function buildForestMap(cfg: ForestConfig): ZoneMapData {
  const tiles = createEmptyGrid('ground');
  addBorder(tiles, cfg.borderTile);

  // Winding overland wilderness trails linking N, S, W, E, SE dungeon & NE chasm
  drawRect(tiles, 42, 1, 4, 56, 'path');
  drawRect(tiles, 1, 27, 86, 4, 'path');
  // SE Dungeon Cave Road & NE Clearing Road
  drawRect(tiles, 44, 44, 32, 3, 'path');
  drawRect(tiles, 72, 10, 4, 39, 'path');
  drawRect(tiles, 44, 11, 30, 3, 'path');

  // Optional River / Lava Channel cleanly bridged on roads
  if (cfg.biomeRiver) {
    drawRect(tiles, 56, 4, 3, 50, cfg.biomeRiver);
    drawRect(tiles, 55, 27, 5, 4, 'bridge');
    drawRect(tiles, 55, 44, 5, 3, 'bridge');
    drawRect(tiles, 55, 11, 5, 3, 'bridge');
  }

  // === SAFE PALISADED BORDER VILLAGE CORNER (NW: c=10..29, r=10..25, ZERO monsters inside!) ===
  drawRect(tiles, 10, 10, 20, 16, 'floor');
  drawCityRamparts(tiles, 10, 10, 20, 16, { south: 18, east: 18 });
  drawRect(tiles, 18, 25, 4, 3, 'path'); // connects south to main EW road
  drawRect(tiles, 29, 18, 14, 3, 'path'); // connects east to main NS road

  // Village Market Building & Inn Cottage inside safe hamlet
  placeBuildingFootprint(tiles, 13, 12, 4, 3);
  placeBuildingFootprint(tiles, 22, 12, 4, 3);

  scatterTrees(tiles, cfg.trees);

  return {
    id: cfg.id,
    tiles,
    portals: cfg.portals,
    stations: [
      { id: `${cfg.id}_mkt`, x: 18, y: 19, kind: 'market', label: 'Village Material Market' },
      { id: `${cfg.id}_way`, x: 23, y: 19, kind: 'waystone', label: 'Village Atlas Stone' },
    ],
    nodes: cfg.nodes,
    spawns: cfg.spawns,
    chests: cfg.chests,
    traps: [],
    props: [
      { x: 13, y: 12, kind: 'shop_market', color: cfg.villageColor },
      { x: 22, y: 12, kind: 'shop_tavern', color: '#92400e' },
      { x: 10, y: 10, kind: 'castle_tower', color: cfg.villageColor },
      { x: 28, y: 10, kind: 'castle_tower', color: cfg.villageColor },
      { x: 16, y: 22, kind: 'lamp' },
      { x: 24, y: 22, kind: 'lamp' },
      { x: 28, y: 17, kind: 'lamp' },
      { x: 28, y: 21, kind: 'lamp' },
      { x: 16, y: 17, kind: 'well' },
      ...(cfg.extraProps || []),
    ],
  };
}

const zoneCache = new Map<ZoneId, ZoneMapData>();

export function getZoneMap(zoneId: ZoneId): ZoneMapData {
  const existing = zoneCache.get(zoneId);
  if (existing) return existing;

  let map: ZoneMapData;

  if (zoneId === 'solgard') {
    map = buildCapitalMap({
      id: 'solgard',
      borderTile: 'tree',
      bannerColor: '#dc2626',
      wallTowerColor: '#dc2626',
      palaceZone: 'palace_solgard',
      palaceLabel: 'Enter Solgard Crown Palace',
      palaceColor: '#fbbf24',
      portals: [
        { x: 4, y: 28, targetZone: 'fief_montfort', targetX: 80, targetY: 28, label: 'West Road: Duchy of Montfort', color: '#eab308' },
        { x: 44, y: 3, targetZone: 'forest_ironpass', targetX: 44, targetY: 51, label: 'North Road: Ironpass Ridge & Cragwatch', color: '#94a3b8' },
        { x: 44, y: 54, targetZone: 'forest_solgard', targetX: 44, targetY: 6, label: 'South Road: Heartland Woods & Oakhaven', color: '#22c55e' },
        { x: 83, y: 28, targetZone: 'forest_ashen_wastes', targetX: 7, targetY: 28, label: 'East Road: Cinderbrook & Ashwood', color: '#fb7185' },
        { x: 69, y: 28, targetZone: 'housing', targetX: 44, targetY: 46, label: 'Enter Your Homestead', color: '#f59e0b' },
        { x: 69, y: 17, targetZone: 'guild_castle', targetX: 44, targetY: 46, label: 'Enter Guild Castle', color: '#a78bfa' },
      ],
      stations: [
        { id: 'sol_alch', x: 27, y: 25, kind: 'alchemist', label: 'Apothecary Cauldron' },
        { id: 'sol_market', x: 28, y: 35, kind: 'market', label: 'Solgard Grand Market' },
        { id: 'sol_smith', x: 58, y: 35, kind: 'blacksmith', label: 'Royal Forge Anvil' },
        { id: 'sol_waystone', x: 44, y: 29, kind: 'waystone', label: 'Kingdom Atlas Stone' },
        { id: 'sol_home_board', x: 67, y: 30, kind: 'housing_board', label: 'Homestead Charter' },
        { id: 'sol_guild_board', x: 67, y: 19, kind: 'guild_board', label: 'Guild Rank & War Table' },
        { id: 'sol_weekly_gate', x: 52, y: 20, kind: 'weekly_dungeon', label: 'Weekly Dungeon Gate' },
      ],
      extraBuildings: (tiles) => {
        placeBuildingFootprint(tiles, 68, 25, 4, 3); // Homestead Door Building
        placeBuildingFootprint(tiles, 68, 13, 4, 3); // Guild Castle Door Building
        drawRect(tiles, 56, 17, 15, 3, 'path');
        drawRect(tiles, 56, 27, 15, 3, 'path');
      },
      extraProps: [
        { x: 68, y: 25, kind: 'house_manor', color: '#d97706' },
        { x: 68, y: 13, kind: 'castle_tower', color: '#7c3aed' },
        { x: 52, y: 18, kind: 'dummy' },
        { x: 54, y: 18, kind: 'dummy' },
      ],
    });
  } else if (zoneId === 'verdant') {
    map = buildCapitalMap({
      id: 'verdant',
      borderTile: 'tree',
      moatWater: true,
      bannerColor: '#10b981',
      wallTowerColor: '#10b981',
      palaceZone: 'palace_verdant',
      palaceLabel: 'Enter Leafcrown Royal Palace',
      palaceColor: '#34d399',
      portals: [
        { x: 83, y: 28, targetZone: 'forest_whisperwood', targetX: 7, targetY: 28, label: 'East Road: Whisperwood & Birchvale', color: '#34d399' },
        { x: 44, y: 3, targetZone: 'fief_starbough', targetX: 44, targetY: 51, label: 'North Road: Starbough Marches', color: '#10b981' },
        { x: 44, y: 54, targetZone: 'forest_corsair_cove', targetX: 44, targetY: 6, label: 'South Road: Tidewatch Grove', color: '#38bdf8' },
      ],
      stations: [
        { id: 'ver_alch', x: 27, y: 25, kind: 'alchemist', label: 'Moonwell Alchemy Grove' },
        { id: 'ver_market', x: 28, y: 35, kind: 'market', label: 'Sylvan Trade Bazaar' },
        { id: 'ver_waystone', x: 44, y: 29, kind: 'waystone', label: 'Verdant Atlas Stone' },
      ],
    });
  } else if (zoneId === 'ironpeak') {
    map = buildCapitalMap({
      id: 'ironpeak',
      borderTile: 'wall',
      bannerColor: '#d97706',
      wallTowerColor: '#d97706',
      palaceZone: 'palace_ironpeak',
      palaceLabel: 'Enter Ironpeak High Palace',
      palaceColor: '#f59e0b',
      portals: [
        { x: 44, y: 3, targetZone: 'kingdom_frostwatch', targetX: 44, targetY: 51, label: 'North Pass: Frostwatch Kingdom', color: '#38bdf8' },
        { x: 83, y: 28, targetZone: 'fief_goldvein', targetX: 7, targetY: 28, label: 'East Road: Goldvein Barony', color: '#fbbf24' },
        { x: 44, y: 54, targetZone: 'forest_ironpass', targetX: 44, targetY: 6, label: 'South Pass: Ironpass Ridge', color: '#94a3b8' },
      ],
      stations: [
        { id: 'iron_market', x: 28, y: 35, kind: 'market', label: 'Ironpeak Exchange' },
        { id: 'iron_smith', x: 58, y: 35, kind: 'blacksmith', label: 'Dwarven Runeforge' },
        { id: 'iron_waystone', x: 44, y: 29, kind: 'waystone', label: 'Ironpeak Atlas Stone' },
      ],
      extraProps: [
        { x: 39, y: 15, kind: 'brazier', color: '#f97316' },
        { x: 48, y: 15, kind: 'brazier', color: '#f97316' },
      ],
    });
  } else if (zoneId === 'aurelia') {
    map = buildCapitalMap({
      id: 'aurelia',
      borderTile: 'water',
      southHarbor: true,
      bannerColor: '#0284c7',
      wallTowerColor: '#0284c7',
      palaceZone: 'palace_aurelia',
      palaceLabel: "Enter Doge's Marble Palazzo",
      palaceColor: '#38bdf8',
      portals: [
        { x: 44, y: 3, targetZone: 'forest_solgard', targetX: 44, targetY: 51, label: 'North Road: Heartland Woods', color: '#22c55e' },
        { x: 4, y: 28, targetZone: 'fief_devries', targetX: 80, targetY: 28, label: 'West Coast: Duchy of De Vries', color: '#0ea5e9' },
        { x: 44, y: 54, targetZone: 'kingdom_sunspire', targetX: 44, targetY: 6, label: 'South Highway: Sunspire Emirate', color: '#f59e0b' },
      ],
      stations: [
        { id: 'aur_alch', x: 27, y: 25, kind: 'alchemist', label: 'Harbor Apothecary' },
        { id: 'aur_market', x: 28, y: 35, kind: 'market', label: 'Aurelian Harbor Market' },
        { id: 'aur_waystone', x: 44, y: 29, kind: 'waystone', label: 'Aurelia Atlas Stone' },
      ],
    });
  } else if (zoneId === 'ashen') {
    map = buildCapitalMap({
      id: 'ashen',
      borderTile: 'lava',
      eastLavaMoat: true,
      bannerColor: '#dc2626',
      wallTowerColor: '#991b1b',
      palaceZone: 'palace_ashen',
      palaceLabel: 'Enter Obsidian Overlord Keep',
      palaceColor: '#ef4444',
      portals: [
        { x: 4, y: 28, targetZone: 'forest_ashen_wastes', targetX: 80, targetY: 28, label: 'West Road: Cinderbrook Ashwood', color: '#fb7185' },
        { x: 83, y: 28, targetZone: 'fief_valerius', targetX: 7, targetY: 28, label: 'East Bridge: March of Valerius', color: '#fb7185' },
      ],
      stations: [
        { id: 'ash_market', x: 28, y: 35, kind: 'market', label: 'Ashen Relic Trader' },
        { id: 'ash_smith', x: 58, y: 35, kind: 'blacksmith', label: 'Obsidian Rift Forge' },
        { id: 'ash_waystone', x: 44, y: 29, kind: 'waystone', label: 'Ashen Atlas Stone' },
      ],
      extraProps: [
        { x: 39, y: 15, kind: 'brazier', color: '#f97316' },
        { x: 48, y: 15, kind: 'brazier', color: '#f97316' },
      ],
    });
  } else if (zoneId === 'kingdom_frostwatch') {
    map = buildCapitalMap({
      id: 'kingdom_frostwatch',
      borderTile: 'tree',
      bannerColor: '#0284c7',
      wallTowerColor: '#38bdf8',
      palaceZone: 'palace_frostwatch',
      palaceLabel: 'Enter Frostwatch Ice Citadel',
      palaceColor: '#38bdf8',
      portals: [
        { x: 44, y: 54, targetZone: 'ironpeak', targetX: 44, targetY: 6, label: 'South Pass: Ironpeak Citadel', color: '#f59e0b' },
      ],
      stations: [
        { id: 'fw_market', x: 28, y: 35, kind: 'market', label: 'Fjord Fur & Material Market' },
        { id: 'fw_smith', x: 58, y: 35, kind: 'blacksmith', label: 'Frost-Iron Smithy' },
        { id: 'fw_waystone', x: 44, y: 29, kind: 'waystone', label: 'Frostwatch Atlas Stone' },
      ],
    });
  } else if (zoneId === 'kingdom_sunspire') {
    map = buildCapitalMap({
      id: 'kingdom_sunspire',
      borderTile: 'wall',
      bannerColor: '#d97706',
      wallTowerColor: '#f59e0b',
      palaceZone: 'palace_sunspire',
      palaceLabel: 'Enter Sunspire Sapphire Palace',
      palaceColor: '#fbbf24',
      portals: [
        { x: 44, y: 3, targetZone: 'aurelia', targetX: 44, targetY: 51, label: 'North Highway: Port Aurelia', color: '#38bdf8' },
      ],
      stations: [
        { id: 'sun_alch', x: 27, y: 25, kind: 'alchemist', label: 'Sunspire Essence Lab' },
        { id: 'sun_market', x: 28, y: 35, kind: 'market', label: 'Saffron & Silk Grand Bazaar' },
        { id: 'sun_waystone', x: 44, y: 29, kind: 'waystone', label: 'Sunspire Atlas Stone' },
      ],
    });
  } else if (
    zoneId === 'palace_solgard' ||
    zoneId === 'palace_verdant' ||
    zoneId === 'palace_ironpeak' ||
    zoneId === 'palace_aurelia' ||
    zoneId === 'palace_ashen' ||
    zoneId === 'palace_frostwatch' ||
    zoneId === 'palace_sunspire'
  ) {
    const palaceMeta: Record<string, { ret: ZoneId; label: string; color: string; throne: string }> = {
      palace_solgard: { ret: 'solgard', label: 'Exit to Solgard Capital', color: '#fbbf24', throne: '#fbbf24' },
      palace_verdant: { ret: 'verdant', label: 'Exit to Verdant Reach', color: '#34d399', throne: '#34d399' },
      palace_ironpeak: { ret: 'ironpeak', label: 'Exit to Ironpeak Citadel', color: '#f59e0b', throne: '#f59e0b' },
      palace_aurelia: { ret: 'aurelia', label: 'Exit to Port Aurelia', color: '#38bdf8', throne: '#38bdf8' },
      palace_ashen: { ret: 'ashen', label: 'Exit to Ashen Citadel', color: '#ef4444', throne: '#ef4444' },
      palace_frostwatch: { ret: 'kingdom_frostwatch', label: 'Exit to Frostwatch City', color: '#38bdf8', throne: '#93c5fd' },
      palace_sunspire: { ret: 'kingdom_sunspire', label: 'Exit to Sunspire City', color: '#f59e0b', throne: '#fbbf24' },
    };
    const pm = palaceMeta[zoneId];
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 12, 6, 64, 46, 'floor');
    drawRect(tiles, 40, 9, 8, 42, 'carpet');
    drawRect(tiles, 32, 8, 24, 7, 'carpet');
    drawRect(tiles, 12, 26, 16, 2, 'wall');
    drawRect(tiles, 60, 26, 16, 2, 'wall');
    placeBuildingFootprint(tiles, 14, 9, 4, 3);
    placeBuildingFootprint(tiles, 70, 9, 4, 3);

    map = {
      id: zoneId,
      tiles,
      portals: [
        { x: 44, y: 50, targetZone: pm.ret, targetX: 44, targetY: 17, label: pm.label, color: pm.color },
      ],
      stations: [
        { id: `${zoneId}_way`, x: 35, y: 45, kind: 'waystone', label: 'Palace Atlas Stone' },
      ],
      nodes: [],
      spawns: [],
      chests: [],
      traps: [],
      props: [
        { x: 41, y: 9, kind: 'throne', color: pm.throne },
        { x: 46, y: 9, kind: 'throne', color: pm.throne },
        { x: 30, y: 9, kind: 'banner', color: pm.color },
        { x: 57, y: 9, kind: 'banner', color: pm.color },
        { x: 35, y: 16, kind: 'pillar' },
        { x: 52, y: 16, kind: 'pillar' },
        { x: 35, y: 26, kind: 'pillar' },
        { x: 52, y: 26, kind: 'pillar' },
        { x: 35, y: 36, kind: 'pillar' },
        { x: 52, y: 36, kind: 'pillar' },
        { x: 34, y: 10, kind: 'brazier', color: '#f97316' },
        { x: 53, y: 10, kind: 'brazier', color: '#f97316' },
        { x: 14, y: 9, kind: 'house_manor', color: '#334155' },
        { x: 70, y: 9, kind: 'house_manor', color: pm.color },
      ],
    };
  } else if (zoneId === 'fief_montfort') {
    map = buildFiefMap({
      id: 'fief_montfort',
      borderTile: 'tree',
      towerColor: '#ca8a04',
      manorColor: '#7e22ce',
      shopKind: 'shop_market',
      stationKind: 'market',
      stationLabel: 'Montfort Vintner Exchange',
      portals: [
        { x: 83, y: 28, targetZone: 'solgard', targetX: 7, targetY: 28, label: 'East Road: Solgard Capital', color: '#fbbf24' },
        { x: 4, y: 28, targetZone: 'forest_whisperwood', targetX: 80, targetY: 28, label: 'West Road: Whisperwood & Birchvale', color: '#34d399' },
      ],
    });
  } else if (zoneId === 'fief_starbough') {
    map = buildFiefMap({
      id: 'fief_starbough',
      borderTile: 'tree',
      towerColor: '#10b981',
      manorColor: '#047857',
      shopKind: 'shop_alchemy',
      stationKind: 'alchemist',
      stationLabel: 'Starbough Moonwell Press',
      portals: [
        { x: 44, y: 54, targetZone: 'verdant', targetX: 44, targetY: 6, label: 'South Road: Verdant Reach', color: '#34d399' },
        { x: 83, y: 28, targetZone: 'forest_whisperwood', targetX: 44, targetY: 6, label: 'East Trail: Whisperwood Forest', color: '#10b981' },
      ],
    });
  } else if (zoneId === 'fief_goldvein') {
    map = buildFiefMap({
      id: 'fief_goldvein',
      borderTile: 'wall',
      towerColor: '#d97706',
      manorColor: '#b45309',
      shopKind: 'shop_forge',
      stationKind: 'blacksmith',
      stationLabel: 'Goldvein Smelter Forge',
      portals: [
        { x: 4, y: 28, targetZone: 'ironpeak', targetX: 80, targetY: 28, label: 'West Road: Ironpeak Citadel', color: '#f59e0b' },
        { x: 44, y: 54, targetZone: 'forest_ironpass', targetX: 80, targetY: 28, label: 'South Trail: Ironpass Ridge', color: '#94a3b8' },
        { x: 83, y: 28, targetZone: 'forest_ashen_wastes', targetX: 44, targetY: 6, label: 'East Pass: Cinderbrook Ashwood', color: '#fb7185' },
      ],
    });
  } else if (zoneId === 'fief_devries') {
    map = buildFiefMap({
      id: 'fief_devries',
      borderTile: 'water',
      towerColor: '#0284c7',
      manorColor: '#be123c',
      shopKind: 'shop_market',
      stationKind: 'market',
      stationLabel: 'De Vries Silk Exchange',
      portals: [
        { x: 83, y: 28, targetZone: 'aurelia', targetX: 7, targetY: 28, label: 'East Coast: Port Aurelia', color: '#38bdf8' },
        { x: 44, y: 3, targetZone: 'forest_corsair_cove', targetX: 44, targetY: 51, label: 'North Road: Tidewatch Grove', color: '#0ea5e9' },
      ],
    });
  } else if (zoneId === 'fief_valerius') {
    map = buildFiefMap({
      id: 'fief_valerius',
      borderTile: 'lava',
      towerColor: '#dc2626',
      manorColor: '#9f1239',
      shopKind: 'shop_forge',
      stationKind: 'blacksmith',
      stationLabel: 'Basalt Rift Forge',
      portals: [
        { x: 4, y: 28, targetZone: 'ashen', targetX: 80, targetY: 28, label: 'West Bridge: Ashen Citadel', color: '#fb7185' },
        { x: 83, y: 28, targetZone: 'dungeon_spire', targetX: 13, targetY: 43, label: 'East Lava Arch: Obsidian Dragon Spire', color: '#ef4444' },
      ],
    });
  } else if (zoneId === 'forest_solgard') {
    map = buildForestMap({
      id: 'forest_solgard',
      borderTile: 'tree',
      biomeRiver: 'water',
      villageColor: '#65a30d',
      portals: [
        { x: 44, y: 3, targetZone: 'solgard', targetX: 44, targetY: 51, label: 'North Gate: Solgard Capital', color: '#fbbf24' },
        { x: 4, y: 28, targetZone: 'forest_corsair_cove', targetX: 80, targetY: 28, label: 'West Trail: Tidewatch Grove', color: '#38bdf8' },
        { x: 44, y: 54, targetZone: 'aurelia', targetX: 44, targetY: 6, label: 'South Highway: Port Aurelia', color: '#38bdf8' },
        { x: 74, y: 48, targetZone: 'dungeon_warren', targetX: 14, targetY: 47, label: 'Dungeon Cavern: Goblin Warren', color: '#ef4444' },
      ],
      nodes: [
        { id: 'fsol_h1', x: 35, y: 12, itemId: 'sunleaf', kind: 'herb', label: 'Wild Sunleaf' },
        { id: 'fsol_h2', x: 18, y: 44, itemId: 'sunleaf', kind: 'herb', label: 'Meadow Sunleaf' },
        { id: 'fsol_o1', x: 64, y: 18, itemId: 'copper_ore', kind: 'ore', label: 'Forest Copper Vein' },
        { id: 'fsol_o2', x: 68, y: 36, itemId: 'iron_ore', kind: 'ore', label: 'Boulder Iron Seam' },
      ],
      spawns: [
        { templateId: 'slime', x: 36, y: 38 },
        { templateId: 'slime', x: 24, y: 42 },
        { templateId: 'slime', x: 16, y: 36 },
        { templateId: 'wolf', x: 63, y: 20 },
        { templateId: 'wolf', x: 68, y: 14 },
        { templateId: 'goblin_raider', x: 62, y: 36 },
        { templateId: 'goblin_raider', x: 69, y: 42 },
        { templateId: 'goblin_shaman', x: 64, y: 49 },
      ],
      chests: [
        { id: 'chest_forest_sol1', x: 80, y: 11, tier: 'Lower', gold: 120, items: [{ itemId: 'minor_hp_pot', qty: 3 }, { itemId: 'copper_ore', qty: 4 }], label: 'Forester Supply Box' },
        { id: 'chest_forest_sol2', x: 12, y: 49, tier: 'Higher', gold: 190, items: [{ itemId: 'greater_hp_pot', qty: 2 }, { itemId: 'iron_ore', qty: 3 }], label: 'Old Hollow Cache' },
      ],
      trees: [
        [6, 6], [8, 38], [33, 6], [37, 20], [34, 48], [63, 7], [79, 20], [80, 38], [62, 52],
      ],
    });
  } else if (zoneId === 'forest_whisperwood') {
    map = buildForestMap({
      id: 'forest_whisperwood',
      borderTile: 'tree',
      biomeRiver: 'water',
      villageColor: '#059669',
      portals: [
        { x: 83, y: 28, targetZone: 'fief_montfort', targetX: 7, targetY: 28, label: 'East Road: Duchy of Montfort', color: '#eab308' },
        { x: 4, y: 28, targetZone: 'verdant', targetX: 80, targetY: 28, label: 'West Road: Verdant Reach', color: '#34d399' },
        { x: 44, y: 3, targetZone: 'fief_starbough', targetX: 80, targetY: 28, label: 'North Trail: Starbough Marches', color: '#10b981' },
      ],
      nodes: [
        { id: 'fwh_h1', x: 35, y: 42, itemId: 'moonbloom', kind: 'herb', label: 'Glade Moonbloom' },
        { id: 'fwh_h2', x: 66, y: 18, itemId: 'moonbloom', kind: 'herb', label: 'Dew Moonbloom' },
        { id: 'fwh_h3', x: 20, y: 46, itemId: 'sunleaf', kind: 'herb', label: 'Fern Sunleaf' },
        { id: 'fwh_o1', x: 74, y: 38, itemId: 'iron_ore', kind: 'ore', label: 'Mossy Iron Seam' },
      ],
      spawns: [
        { templateId: 'slime', x: 16, y: 38 },
        { templateId: 'wolf', x: 36, y: 38 },
        { templateId: 'wolf', x: 64, y: 18 },
        { templateId: 'wolf', x: 70, y: 38 },
        { templateId: 'wolf', x: 26, y: 47 },
        { templateId: 'goblin_raider', x: 66, y: 46 },
        { templateId: 'goblin_shaman', x: 74, y: 48 },
        { templateId: 'goblin_raider', x: 51, y: 17 },
      ],
      chests: [
        { id: 'chest_forest_whisp1', x: 79, y: 49, tier: 'Higher', gold: 210, items: [{ itemId: 'moonbloom', qty: 4 }, { itemId: 'mana_tonic', qty: 2 }], label: 'Sylvan Cache' },
      ],
      trees: [
        [7, 7], [6, 44], [34, 6], [38, 36], [64, 6], [78, 16], [80, 42], [22, 50],
      ],
    });
  } else if (zoneId === 'forest_ironpass') {
    map = buildForestMap({
      id: 'forest_ironpass',
      borderTile: 'wall',
      villageColor: '#b45309',
      portals: [
        { x: 44, y: 54, targetZone: 'solgard', targetX: 44, targetY: 6, label: 'South Descent: Solgard Capital', color: '#fbbf24' },
        { x: 44, y: 3, targetZone: 'ironpeak', targetX: 44, targetY: 51, label: 'North Ascent: Ironpeak Citadel', color: '#f59e0b' },
        { x: 83, y: 28, targetZone: 'fief_goldvein', targetX: 44, targetY: 51, label: 'East Pass: Goldvein Barony', color: '#fbbf24' },
      ],
      nodes: [
        { id: 'fir_o1', x: 36, y: 16, itemId: 'copper_ore', kind: 'ore', label: 'Ridge Copper Vein' },
        { id: 'fir_o2', x: 64, y: 18, itemId: 'iron_ore', kind: 'ore', label: 'Pass Iron Seam' },
        { id: 'fir_o_sil', x: 50, y: 14, itemId: 'silver_ore', kind: 'ore', label: 'Glacial Silver Seam' },
        { id: 'fir_o3', x: 68, y: 40, itemId: 'mythril_ore', kind: 'ore', label: 'Crag Mythril Seam' },
        { id: 'fir_o4', x: 18, y: 46, itemId: 'iron_ore', kind: 'ore', label: 'Western Quarry Ore' },
      ],
      spawns: [
        { templateId: 'wolf', x: 18, y: 38 },
        { templateId: 'goblin_raider', x: 35, y: 39 },
        { templateId: 'goblin_shaman', x: 28, y: 46 },
        { templateId: 'golem', x: 62, y: 16 },
        { templateId: 'frost_troll', x: 68, y: 34 },
        { templateId: 'golem', x: 68, y: 38 },
        { templateId: 'frost_troll', x: 64, y: 48 },
        { templateId: 'golem', x: 50, y: 20 },
        { templateId: 'goblin_raider', x: 74, y: 44 },
      ],
      chests: [
        { id: 'chest_forest_iron1', x: 78, y: 12, tier: 'Higher', gold: 280, items: [{ itemId: 'iron_ore', qty: 5 }, { itemId: 'silver_ore', qty: 2 }], label: 'Highland Miner Chest' },
      ],
      trees: [
        [6, 6], [6, 48], [34, 48], [79, 8], [80, 48],
      ],
    });
  } else if (zoneId === 'forest_corsair_cove') {
    map = buildForestMap({
      id: 'forest_corsair_cove',
      borderTile: 'water',
      biomeRiver: 'water',
      villageColor: '#0284c7',
      portals: [
        { x: 44, y: 3, targetZone: 'verdant', targetX: 44, targetY: 51, label: 'North Road: Verdant Reach', color: '#34d399' },
        { x: 83, y: 28, targetZone: 'forest_solgard', targetX: 7, targetY: 28, label: 'East Trail: Heartland Woods', color: '#22c55e' },
        { x: 44, y: 54, targetZone: 'fief_devries', targetX: 44, targetY: 6, label: 'South Road: Duchy of De Vries', color: '#0ea5e9' },
        { x: 74, y: 48, targetZone: 'dungeon_crypt', targetX: 14, targetY: 47, label: 'Tomb Ruins: Sunken Crypt', color: '#a78bfa' },
      ],
      nodes: [
        { id: 'fcc_h1', x: 35, y: 40, itemId: 'moonbloom', kind: 'herb', label: 'Coastal Moonbloom' },
        { id: 'fcc_h2', x: 66, y: 18, itemId: 'crimson_lotus', kind: 'herb', label: 'Tidal Crimson Lotus' },
        { id: 'fcc_o1', x: 64, y: 38, itemId: 'silver_ore', kind: 'ore', label: 'Sea-Cave Silver Seam' },
        { id: 'fcc_o2', x: 72, y: 36, itemId: 'mythril_ore', kind: 'ore', label: 'Sea-Cave Mythril' },
      ],
      spawns: [
        { templateId: 'corsair', x: 35, y: 38 },
        { templateId: 'sand_scorpion', x: 26, y: 40 },
        { templateId: 'corsair', x: 62, y: 18 },
        { templateId: 'corsair_gunner', x: 68, y: 21 },
        { templateId: 'sand_scorpion', x: 61, y: 42 },
        { templateId: 'corsair', x: 63, y: 38 },
        { templateId: 'corsair_gunner', x: 69, y: 42 },
        { templateId: 'crypt_wraith', x: 64, y: 49 },
        { templateId: 'wolf', x: 20, y: 44 },
        { templateId: 'corsair_gunner', x: 52, y: 47 },
      ],
      chests: [
        { id: 'chest_forest_cove1', x: 80, y: 13, tier: 'Epic', gold: 340, items: [{ itemId: 'trade_silk', qty: 2 }, { itemId: 'crimson_lotus', qty: 3 }], label: 'Tidewatch Wreck Box' },
      ],
      trees: [
        [6, 7], [7, 45], [34, 7], [63, 7], [80, 18], [62, 51],
      ],
    });
  } else if (zoneId === 'forest_ashen_wastes') {
    map = buildForestMap({
      id: 'forest_ashen_wastes',
      borderTile: 'lava',
      biomeRiver: 'lava',
      villageColor: '#9f1239',
      portals: [
        { x: 4, y: 28, targetZone: 'solgard', targetX: 80, targetY: 28, label: 'West Road: Solgard Capital', color: '#fbbf24' },
        { x: 44, y: 3, targetZone: 'fief_goldvein', targetX: 80, targetY: 28, label: 'North Trail: Goldvein Barony', color: '#f59e0b' },
        { x: 83, y: 28, targetZone: 'ashen', targetX: 7, targetY: 28, label: 'East Gate: Ashen Citadel', color: '#fb7185' },
        { x: 74, y: 48, targetZone: 'dungeon_spire', targetX: 13, targetY: 47, label: 'Spire Road: Obsidian Dragon Spire', color: '#ef4444' },
        { x: 79, y: 38, targetZone: 'dragons_den', targetX: 12, targetY: 46, label: "Hidden Cavern: Ignis-Vael's Dragon's Den", color: '#f97316' },
        { x: 74, y: 12, targetZone: 'daily_raid', targetX: 14, targetY: 47, label: 'Rift Chasm: Abyssal Daily Raid', color: '#c084fc' },
      ],
      nodes: [
        { id: 'fas_o1', x: 35, y: 17, itemId: 'obsidian_shard', kind: 'ore', label: 'Ashwood Obsidian Vein' },
        { id: 'fas_o_gold', x: 50, y: 16, itemId: 'gold_ore', kind: 'ore', label: 'Magma Gold Vein' },
        { id: 'fas_o2', x: 64, y: 20, itemId: 'obsidian_shard', kind: 'ore', label: 'Cinder Obsidian Vein' },
        { id: 'fas_o3', x: 68, y: 40, itemId: 'astral_crystal', kind: 'ore', label: 'Rift Astral Crystal' },
        { id: 'fas_h1', x: 63, y: 38, itemId: 'soul_dew', kind: 'herb', label: 'Scorched Soul Dew' },
      ],
      spawns: [
        { templateId: 'drake', x: 35, y: 38 },
        { templateId: 'ash_pyromancer', x: 24, y: 45 },
        { templateId: 'drake', x: 63, y: 17 },
        { templateId: 'ash_pyromancer', x: 68, y: 21 },
        { templateId: 'drake', x: 64, y: 37 },
        { templateId: 'spire_wyvern', x: 68, y: 43 },
        { templateId: 'ash_pyromancer', x: 64, y: 49 },
        { templateId: 'spire_wyvern', x: 52, y: 48 },
      ],
      chests: [
        { id: 'chest_forest_ash1', x: 80, y: 49, tier: 'Epic', gold: 520, items: [{ itemId: 'obsidian_shard', qty: 3 }, { itemId: 'gold_ore', qty: 2 }], label: 'Ashwood Legion Chest' },
      ],
      extraProps: [
        { x: 70, y: 12, kind: 'brazier', color: '#a855f7' },
        { x: 77, y: 12, kind: 'brazier', color: '#a855f7' },
        { x: 70, y: 48, kind: 'brazier', color: '#f97316' },
      ],
      trees: [],
    });
  } else if (zoneId === 'housing') {
    const tiles = createEmptyGrid('ground');
    addBorder(tiles, 'tree');
    drawWalledRoom(tiles, 20, 10, 48, 38, 'floor', 'south');
    drawRect(tiles, 28, 15, 32, 24, 'carpet');
    drawRect(tiles, 42, 47, 4, 5, 'path');

    map = {
      id: 'housing',
      tiles,
      portals: [
        { x: 44, y: 49, targetZone: 'solgard', targetX: 69, targetY: 31, label: 'Exit to Solgard', color: '#fbbf24' },
      ],
      stations: [
        { id: 'home_board', x: 44, y: 17, kind: 'housing_board', label: 'Customize House & Furniture' },
        { id: 'home_smith', x: 25, y: 28, kind: 'blacksmith', label: 'Home Forge' },
        { id: 'home_alch', x: 62, y: 28, kind: 'alchemist', label: 'Home Alchemy Table' },
        { id: 'home_way', x: 44, y: 42, kind: 'waystone', label: 'Home Atlas Stone' },
      ],
      nodes: [
        { id: 'home_h1', x: 12, y: 24, itemId: 'sunleaf', kind: 'herb', label: 'Estate Herb Garden' },
        { id: 'home_h2', x: 75, y: 24, itemId: 'moonbloom', kind: 'herb', label: 'Moonbloom Planter' },
      ],
      spawns: [],
      chests: [],
      traps: [],
      props: [
        { x: 30, y: 15, kind: 'brazier', color: '#f59e0b' },
        { x: 57, y: 15, kind: 'brazier', color: '#f59e0b' },
        { x: 38, y: 12, kind: 'lamp' },
        { x: 49, y: 12, kind: 'lamp' },
      ],
    };
  } else if (zoneId === 'guild_castle') {
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 14, 7, 60, 44, 'floor');
    drawRect(tiles, 34, 12, 20, 34, 'carpet');
    drawRect(tiles, 42, 49, 4, 2, 'path');

    map = {
      id: 'guild_castle',
      tiles,
      portals: [
        { x: 44, y: 49, targetZone: 'solgard', targetX: 69, targetY: 20, label: 'Exit to Solgard', color: '#fbbf24' },
      ],
      stations: [
        { id: 'guild_board', x: 44, y: 21, kind: 'guild_board', label: 'Faction Guilds & Contract Board' },
        { id: 'guild_market', x: 34, y: 26, kind: 'market', label: 'Guild Material Exchange' },
        { id: 'guild_smith', x: 55, y: 26, kind: 'blacksmith', label: 'Guild Runeforge' },
        { id: 'guild_repair', x: 55, y: 21, kind: 'repair_anvil', label: 'Guild Armory Repair' },
        { id: 'guild_alch', x: 55, y: 34, kind: 'alchemist', label: 'Guild Alchemy Lab' },
        { id: 'guild_carriage', x: 34, y: 34, kind: 'carriage_post', label: 'Guild Express Carriage' },
        { id: 'guild_raid_info', x: 44, y: 13, kind: 'raid_gate', label: 'World Events & Raid Briefing' },
        { id: 'guild_weekly', x: 49, y: 13, kind: 'weekly_dungeon', label: 'Weekly Dungeon Gate' },
        { id: 'guild_waystone', x: 44, y: 38, kind: 'waystone', label: 'Guild Atlas Stone' },
      ],
      nodes: [],
      spawns: [],
      chests: [],
      traps: [],
      props: [
        { x: 35, y: 13, kind: 'pillar' },
        { x: 52, y: 13, kind: 'pillar' },
        { x: 35, y: 23, kind: 'pillar' },
        { x: 52, y: 23, kind: 'pillar' },
        { x: 35, y: 35, kind: 'banner', color: '#7c3aed' },
        { x: 52, y: 35, kind: 'banner', color: '#7c3aed' },
        { x: 38, y: 10, kind: 'brazier', color: '#7c3aed' },
        { x: 49, y: 10, kind: 'brazier', color: '#7c3aed' },
      ],
    };
  } else if (zoneId === 'dungeon_warren') {
    const tiles = createEmptyGrid('wall');
    // SW Entrance Hall -> Central Hall -> East Gallery -> NE Boss Vault
    drawRect(tiles, 6, 40, 16, 11, 'floor');
    drawRect(tiles, 20, 42, 16, 4, 'path');
    drawRect(tiles, 34, 24, 18, 22, 'floor');
    drawRect(tiles, 12, 12, 18, 14, 'floor');
    drawRect(tiles, 28, 20, 8, 5, 'path');
    drawRect(tiles, 50, 28, 12, 4, 'path');
    drawRect(tiles, 58, 10, 24, 24, 'floor');
    drawRect(tiles, 62, 13, 16, 16, 'carpet');

    map = {
      id: 'dungeon_warren',
      tiles,
      portals: [
        { x: 10, y: 47, targetZone: 'forest_solgard', targetX: 72, targetY: 45, label: 'Exit Warren to Heartland Woods', color: '#34d399' },
      ],
      stations: [],
      nodes: [
        { id: 'dw_o1', x: 15, y: 14, itemId: 'iron_ore', kind: 'ore', label: 'Warren Iron Vein' },
        { id: 'dw_o2', x: 48, y: 42, itemId: 'iron_ore', kind: 'ore', label: 'Deep Iron Seam' },
      ],
      spawns: [
        { templateId: 'goblin_raider', x: 38, y: 39 },
        { templateId: 'goblin_shaman', x: 46, y: 36 },
        { templateId: 'goblin_raider', x: 40, y: 28 },
        { templateId: 'goblin_shaman', x: 24, y: 18 },
        { templateId: 'goblin_raider', x: 16, y: 20 },
        { templateId: 'goblin_raider', x: 63, y: 26 },
        { templateId: 'goblin_shaman', x: 75, y: 26 },
        { templateId: 'goblin_boss', x: 70, y: 18 },
      ],
      chests: [
        { id: 'chest_warren_west', x: 14, y: 14, tier: 'Higher', gold: 240, items: [{ itemId: 'goblin_fang', qty: 3 }, { itemId: 'greater_hp_pot', qty: 2 }], label: 'Warren Armory Chest' },
        { id: 'chest_warren_east', x: 77, y: 13, tier: 'Higher', gold: 280, items: [{ itemId: 'iron_ore', qty: 4 }, { itemId: 'mana_tonic', qty: 2 }], label: 'Warlord Stash Chest' },
      ],
      traps: [
        { x: 28, y: 44, kind: 'spikes', period: 3.2, phase: 0 },
        { x: 42, y: 33, kind: 'spikes', period: 3.0, phase: 1.5 },
        { x: 56, y: 30, kind: 'spikes', period: 2.8, phase: 0.8 },
      ],
      props: [
        { x: 62, y: 13, kind: 'brazier', color: '#84cc16' },
        { x: 77, y: 13, kind: 'brazier', color: '#84cc16' },
      ],
    };
  } else if (zoneId === 'dungeon_crypt') {
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 6, 40, 16, 11, 'floor');
    drawRect(tiles, 20, 42, 16, 4, 'path');
    drawRect(tiles, 34, 24, 18, 22, 'floor');
    drawRect(tiles, 12, 12, 18, 14, 'floor');
    drawRect(tiles, 28, 20, 8, 5, 'path');
    drawRect(tiles, 50, 28, 12, 4, 'path');
    drawRect(tiles, 58, 10, 24, 24, 'carpet');

    map = {
      id: 'dungeon_crypt',
      tiles,
      portals: [
        { x: 10, y: 47, targetZone: 'forest_corsair_cove', targetX: 72, targetY: 45, label: 'Exit Crypt to Tidewatch Grove', color: '#38bdf8' },
      ],
      stations: [],
      nodes: [
        { id: 'dc_h1', x: 15, y: 15, itemId: 'crimson_lotus', kind: 'herb', label: 'Crypt Lotus' },
        { id: 'dc_o1', x: 48, y: 42, itemId: 'mythril_ore', kind: 'ore', label: 'Tomb Mythril' },
      ],
      spawns: [
        { templateId: 'crypt_wraith', x: 38, y: 39 },
        { templateId: 'crypt_necro', x: 46, y: 35 },
        { templateId: 'crypt_wraith', x: 40, y: 27 },
        { templateId: 'crypt_necro', x: 22, y: 19 },
        { templateId: 'crypt_wraith', x: 16, y: 21 },
        { templateId: 'crypt_wraith', x: 63, y: 26 },
        { templateId: 'crypt_necro', x: 75, y: 26 },
        { templateId: 'lich_boss', x: 70, y: 18 },
      ],
      chests: [
        { id: 'chest_crypt_west', x: 14, y: 14, tier: 'Epic', gold: 460, items: [{ itemId: 'crypt_essence', qty: 3 }, { itemId: 'epic_hp_pot', qty: 2 }], label: 'Reliquary Chest' },
        { id: 'chest_crypt_east', x: 77, y: 13, tier: 'Epic', gold: 520, items: [{ itemId: 'crimson_lotus', qty: 4 }, { itemId: 'mythril_ore', qty: 3 }], label: 'Necropolis Sarcophagus' },
      ],
      traps: [
        { x: 28, y: 44, kind: 'cursed', period: 3.0, phase: 0 },
        { x: 42, y: 33, kind: 'cursed', period: 2.8, phase: 1.2 },
        { x: 56, y: 30, kind: 'cursed', period: 2.6, phase: 0.6 },
      ],
      props: [
        { x: 62, y: 13, kind: 'brazier', color: '#a855f7' },
        { x: 77, y: 13, kind: 'brazier', color: '#a855f7' },
      ],
    };
  } else if (zoneId === 'dungeon_spire') {
    const tiles = createEmptyGrid('lava');
    drawRect(tiles, 6, 40, 16, 11, 'floor');
    drawRect(tiles, 22, 42, 14, 4, 'bridge');
    drawRect(tiles, 34, 24, 18, 22, 'floor');
    drawRect(tiles, 12, 12, 18, 14, 'floor');
    drawRect(tiles, 30, 20, 5, 5, 'bridge');
    drawRect(tiles, 52, 28, 8, 4, 'bridge');
    drawRect(tiles, 58, 10, 24, 24, 'floor');

    map = {
      id: 'dungeon_spire',
      tiles,
      portals: [
        { x: 10, y: 47, targetZone: 'forest_ashen_wastes', targetX: 72, targetY: 45, label: 'Exit Spire to Ashwood Frontier', color: '#fb7185' },
        { x: 10, y: 43, targetZone: 'fief_valerius', targetX: 79, targetY: 28, label: 'West Arch: March of Valerius', color: '#fb7185' },
      ],
      stations: [],
      nodes: [
        { id: 'ds_o1', x: 15, y: 15, itemId: 'obsidian_shard', kind: 'ore', label: 'Spire Obsidian' },
        { id: 'ds_o2', x: 48, y: 42, itemId: 'astral_crystal', kind: 'ore', label: 'Spire Astral Crystal' },
      ],
      spawns: [
        { templateId: 'spire_wyvern', x: 38, y: 39 },
        { templateId: 'ash_pyromancer', x: 46, y: 35 },
        { templateId: 'spire_wyvern', x: 40, y: 27 },
        { templateId: 'ash_pyromancer', x: 22, y: 19 },
        { templateId: 'drake', x: 63, y: 26 },
        { templateId: 'drake', x: 75, y: 26 },
        { templateId: 'dragon_boss', x: 70, y: 18 },
      ],
      chests: [
        { id: 'chest_spire_west', x: 14, y: 14, tier: 'Unique', gold: 880, items: [{ itemId: 'dragonheart_gem', qty: 1 }, { itemId: 'titan_flask', qty: 1 }], label: 'Dragonfire Coffer' },
        { id: 'chest_spire_east', x: 77, y: 13, tier: 'Unique', gold: 960, items: [{ itemId: 'soul_dew', qty: 3 }, { itemId: 'obsidian_shard', qty: 4 }], label: 'Wyrmhoard Vault' },
      ],
      traps: [
        { x: 42, y: 34, kind: 'flame', period: 2.6, phase: 0 },
        { x: 44, y: 34, kind: 'flame', period: 2.6, phase: 0 },
        { x: 56, y: 30, kind: 'flame', period: 2.4, phase: 0.5 },
      ],
      props: [
        { x: 62, y: 13, kind: 'brazier', color: '#f97316' },
        { x: 77, y: 13, kind: 'brazier', color: '#f97316' },
      ],
    };
  } else if (zoneId === 'dragons_den') {
    const tiles = createEmptyGrid('lava');
    drawRect(tiles, 6, 38, 16, 12, 'floor');
    drawRect(tiles, 22, 41, 14, 4, 'bridge');
    drawRect(tiles, 34, 24, 18, 22, 'floor');
    drawRect(tiles, 38, 18, 10, 6, 'bridge');
    drawRect(tiles, 50, 10, 30, 32, 'floor');
    drawRect(tiles, 56, 14, 18, 20, 'carpet');

    map = {
      id: 'dragons_den',
      tiles,
      portals: [
        { x: 10, y: 46, targetZone: 'forest_ashen_wastes', targetX: 77, targetY: 36, label: 'Exit Cavern to Ashwood', color: '#f97316' },
      ],
      stations: [],
      nodes: [
        { id: 'dd_g1', x: 36, y: 26, itemId: 'gold_ore', kind: 'ore', label: 'Wyrmhoard Gold Vein' },
        { id: 'dd_g2', x: 52, y: 38, itemId: 'gold_ore', kind: 'ore', label: 'Deep Gold Seam' },
        { id: 'dd_ac1', x: 76, y: 14, itemId: 'astral_crystal', kind: 'ore', label: 'Ignis Astral Crystal' },
      ],
      spawns: [
        { templateId: 'drake', x: 40, y: 34 },
        { templateId: 'spire_wyvern', x: 46, y: 30 },
        { templateId: 'spire_wyvern', x: 56, y: 28 },
        { templateId: 'drake', x: 74, y: 28 },
        { templateId: 'dragon_den_lord', x: 65, y: 20 },
      ],
      chests: [
        { id: 'chest_dragons_den_hoard', x: 65, y: 12, tier: 'Mythic', gold: 2400, items: [{ itemId: 'wyrm_ember_core', qty: 1 }, { itemId: 'gold_ore', qty: 5 }], label: 'Ignis-Vael Apex Hoard' },
      ],
      traps: [
        { x: 43, y: 32, kind: 'flame', period: 2.5, phase: 0 },
        { x: 58, y: 24, kind: 'flame', period: 2.3, phase: 0.7 },
        { x: 72, y: 24, kind: 'flame', period: 2.3, phase: 1.4 },
      ],
      props: [
        { x: 56, y: 14, kind: 'brazier', color: '#f97316' },
        { x: 73, y: 14, kind: 'brazier', color: '#f97316' },
        { x: 56, y: 32, kind: 'brazier', color: '#ef4444' },
        { x: 73, y: 32, kind: 'brazier', color: '#ef4444' },
      ],
    };
  } else {
    // daily_raid
    const tiles = createEmptyGrid('wall');
    drawRect(tiles, 6, 38, 16, 13, 'floor');
    drawRect(tiles, 22, 41, 8, 5, 'path');
    drawRect(tiles, 28, 10, 48, 38, 'floor');
    drawRect(tiles, 34, 14, 36, 30, 'carpet');

    map = {
      id: 'daily_raid',
      tiles,
      portals: [
        { x: 10, y: 47, targetZone: 'forest_ashen_wastes', targetX: 72, targetY: 16, label: 'Exit Raid to Ashwood Frontier', color: '#c084fc' },
      ],
      stations: [],
      nodes: [],
      spawns: [
        { templateId: 'spire_wyvern', x: 40, y: 30 },
        { templateId: 'ash_pyromancer', x: 64, y: 30 },
        { templateId: 'spire_wyvern', x: 40, y: 20 },
        { templateId: 'raid_titan', x: 52, y: 22 },
      ],
      chests: [
        { id: 'chest_raid_vault', x: 52, y: 12, tier: 'Legendary', gold: 1800, items: [{ itemId: 'astral_crystal', qty: 3 }, { itemId: 'titan_flask', qty: 2 }], label: 'Sanctum Relic Vault' },
      ],
      traps: [
        { x: 40, y: 25, kind: 'cursed', period: 3.0, phase: 0 },
        { x: 64, y: 25, kind: 'cursed', period: 3.0, phase: 0 },
        { x: 40, y: 37, kind: 'cursed', period: 3.0, phase: 1.5 },
        { x: 64, y: 37, kind: 'cursed', period: 3.0, phase: 1.5 },
      ],
      props: [
        { x: 36, y: 15, kind: 'pillar' },
        { x: 68, y: 15, kind: 'pillar' },
        { x: 36, y: 42, kind: 'pillar' },
        { x: 68, y: 42, kind: 'pillar' },
        { x: 49, y: 12, kind: 'brazier', color: '#a855f7' },
        { x: 55, y: 12, kind: 'brazier', color: '#a855f7' },
      ],
    };
  }

  zoneCache.set(zoneId, map);
  return map;
}
