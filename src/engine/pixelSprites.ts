import { CLASSES, RACES, TIER_COLORS } from '../data/worldData';
import { CombatClassId, ItemTier, RaceId } from '../types/game';

const spriteCache = new Map<string, HTMLCanvasElement>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function getHeroSprite(
  raceId: RaceId,
  classId: CombatClassId,
  tier: ItemTier,
  frame: 0 | 1,
  dir: 'down' | 'up' | 'left' | 'right',
): HTMLCanvasElement {
  const key = `hero_${raceId}_${classId}_${tier}_${frame}_${dir}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(16, 16);
  const race = RACES[raceId];
  const cls = CLASSES[classId];
  const tierColor = TIER_COLORS[tier].hex;

  // Shadow
  px(ctx, 4, 14, 'rgba(0,0,0,0.4)', 8, 2);

  // Legs (animated walk)
  const legOffset = frame === 1 ? 1 : 0;
  px(ctx, 5, 11 + legOffset, '#1e293b', 2, 3);
  px(ctx, 9, 12 - legOffset, '#1e293b', 2, 3);

  // Torso / Armor
  px(ctx, 4, 7, cls.primaryColor, 8, 5);
  px(ctx, 5, 8, cls.accentColor, 6, 2);
  if (tier !== 'Lower') {
    // Tier shoulder pauldrons
    px(ctx, 3, 7, tierColor, 2, 2);
    px(ctx, 11, 7, tierColor, 2, 2);
  }

  // Head
  px(ctx, 5, 2, race.skinColor, 6, 5);
  // Hair / Helm
  px(ctx, 5, 1, race.hairColor, 6, 2);
  if (raceId === 'elf') {
    px(ctx, 4, 4, race.skinColor, 1, 1);
    px(ctx, 11, 4, race.skinColor, 1, 1);
  } else if (raceId === 'dwarf') {
    px(ctx, 5, 6, race.hairColor, 6, 2); // Beard
  } else if (raceId === 'drakari') {
    px(ctx, 4, 0, '#fb7185', 1, 2); // Horns
    px(ctx, 11, 0, '#fb7185', 1, 2);
  }

  // Eyes
  if (dir !== 'up') {
    const ex = dir === 'left' ? 5 : dir === 'right' ? 8 : 6;
    px(ctx, ex, 4, '#0f172a', 1, 1);
    if (dir === 'down') px(ctx, 9, 4, '#0f172a', 1, 1);
  }

  // Class Weapon
  if (classId === 'warrior') {
    px(ctx, 12, 5, '#e2e8f0', 2, 6);
    px(ctx, 11, 9, tierColor, 4, 1);
  } else if (classId === 'mage') {
    px(ctx, 13, 3, '#78350f', 1, 10);
    px(ctx, 12, 2, tierColor, 3, 2);
  } else if (classId === 'rogue') {
    px(ctx, 2, 8, '#cbd5e1', 2, 3);
    px(ctx, 12, 8, '#cbd5e1', 2, 3);
  } else if (classId === 'healer') {
    px(ctx, 13, 3, '#fde047', 1, 10);
    px(ctx, 12, 2, '#fef08a', 3, 2);
    px(ctx, 6, 0, '#fbbf24', 4, 1); // Halo
  }

  // Legendary/Unique crown glint
  if (tier === 'Unique' || tier === 'Legendary') {
    px(ctx, 6, 0, tierColor, 4, 1);
  }

  spriteCache.set(key, c);
  return c;
}

export function getNpcSprite(
  npcId: string,
  shirtColor: string,
  hairColor: string,
  skinColor: string,
  raceId: RaceId,
  frame: 0 | 1,
): HTMLCanvasElement {
  const key = `npc_${npcId}_${frame}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(16, 16);
  px(ctx, 4, 14, 'rgba(0,0,0,0.35)', 8, 2);
  const legShift = frame === 1 ? 1 : 0;
  px(ctx, 5, 11 + legShift, '#334155', 2, 3);
  px(ctx, 9, 12 - legShift, '#334155', 2, 3);

  px(ctx, 4, 7, shirtColor, 8, 5);
  px(ctx, 5, 2, skinColor, 6, 5);
  px(ctx, 5, 1, hairColor, 6, 2);
  if (raceId === 'elf') {
    px(ctx, 4, 4, skinColor, 1, 1);
    px(ctx, 11, 4, skinColor, 1, 1);
  } else if (raceId === 'dwarf') {
    px(ctx, 5, 6, hairColor, 6, 2);
  } else if (raceId === 'drakari') {
    px(ctx, 4, 0, '#c084fc', 1, 2);
    px(ctx, 11, 0, '#c084fc', 1, 2);
  }
  px(ctx, 6, 4, '#0f172a', 1, 1);
  px(ctx, 9, 4, '#0f172a', 1, 1);

  spriteCache.set(key, c);
  return c;
}

export function getEnemySprite(
  enemyId: string,
  color: string,
  accent: string,
  isBoss: boolean,
  frame: 0 | 1,
): HTMLCanvasElement {
  const key = `enemy_${enemyId}_${frame}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const size = isBoss ? 24 : 16;
  const [c, ctx] = makeCanvas(size, size);
  const bounce = frame === 1 ? -1 : 0;

  if (enemyId === 'slime') {
    px(ctx, 3, 13, 'rgba(0,0,0,0.35)', 10, 2);
    px(ctx, 3, 6 + bounce, color, 10, 8);
    px(ctx, 5, 4 + bounce, color, 6, 2);
    px(ctx, 5, 7 + bounce, accent, 3, 2);
    px(ctx, 5, 9 + bounce, '#0f172a', 2, 2);
    px(ctx, 9, 9 + bounce, '#0f172a', 2, 2);
  } else if (enemyId === 'wolf') {
    px(ctx, 2, 13, 'rgba(0,0,0,0.35)', 12, 2);
    px(ctx, 3, 7 + bounce, color, 10, 5);
    px(ctx, 10, 4 + bounce, color, 4, 4);
    px(ctx, 11, 3 + bounce, accent, 1, 2);
    px(ctx, 12, 5 + bounce, '#ef4444', 1, 1);
    px(ctx, 4, 12, accent, 2, 2);
    px(ctx, 10, 12, accent, 2, 2);
  } else if (isBoss) {
    px(ctx, 4, 21, 'rgba(0,0,0,0.45)', 16, 3);
    px(ctx, 5, 8 + bounce, color, 14, 12);
    px(ctx, 7, 3 + bounce, color, 10, 6);
    px(ctx, 5, 1 + bounce, accent, 3, 4); // Boss horns/crown
    px(ctx, 16, 1 + bounce, accent, 3, 4);
    px(ctx, 9, 5 + bounce, '#fef08a', 2, 2);
    px(ctx, 13, 5 + bounce, '#fef08a', 2, 2);
    px(ctx, 3, 10 + bounce, accent, 2, 8);
    px(ctx, 19, 10 + bounce, accent, 2, 8);
  } else {
    // Humanoid / Drake / Golem monster
    px(ctx, 3, 14, 'rgba(0,0,0,0.35)', 10, 2);
    px(ctx, 4, 6 + bounce, color, 8, 7);
    px(ctx, 5, 2 + bounce, color, 6, 4);
    px(ctx, 4, 1 + bounce, accent, 2, 2);
    px(ctx, 10, 1 + bounce, accent, 2, 2);
    px(ctx, 6, 4 + bounce, '#fde047', 1, 1);
    px(ctx, 9, 4 + bounce, '#fde047', 1, 1);
    px(ctx, 5, 13, '#1e293b', 2, 2);
    px(ctx, 9, 13, '#1e293b', 2, 2);
  }

  spriteCache.set(key, c);
  return c;
}
