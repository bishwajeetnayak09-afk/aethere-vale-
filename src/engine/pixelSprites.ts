import { CLASSES, RACES, TIER_COLORS } from '../data/worldData';
import { CombatClassId, ItemTier, RaceId, SocialRank } from '../types/game';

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
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawRaceHeadAndEars(
  ctx: CanvasRenderingContext2D,
  raceId: RaceId,
  skinColor: string,
  hairColor: string,
  yOff: number,
  dir: 'down' | 'up' | 'left' | 'right' = 'down',
  isQueen = false,
) {
  const headW = raceId === 'dwarf' ? 10 : 8;
  const headX = raceId === 'dwarf' ? 7 : 8;
  const headY = 5 + yOff;

  // Tail behind torso for Drakari
  if (raceId === 'drakari') {
    px(ctx, 4, 15 + yOff, '#7e22ce', 3, 2);
    px(ctx, 2, 14 + yOff, '#9333ea', 3, 2);
    px(ctx, 1, 13 + yOff, '#fb7185', 2, 2);
  }

  // Head base
  px(ctx, headX, headY, skinColor, headW, 6);
  // Subtle chin/jaw shading
  px(ctx, headX, headY + 5, 'rgba(0,0,0,0.16)', headW, 1);

  // Hair
  px(ctx, headX, headY - 1, hairColor, headW, 2);
  if (isQueen) {
    px(ctx, headX - 1, headY, hairColor, 2, 7);
    px(ctx, headX + headW - 1, headY, hairColor, 2, 7);
  } else {
    px(ctx, headX, headY, hairColor, 2, 2);
    px(ctx, headX + headW - 2, headY, hairColor, 2, 2);
  }

  // Distinct Racial Silhouettes
  if (raceId === 'elf') {
    // Long pointed diagonal Sylvan ears
    px(ctx, headX - 2, headY + 2, skinColor, 2, 2);
    px(ctx, headX - 3, headY + 1, skinColor, 2, 1);
    px(ctx, headX + headW, headY + 2, skinColor, 2, 2);
    px(ctx, headX + headW + 1, headY + 1, skinColor, 2, 1);
  } else if (raceId === 'dwarf') {
    // Bushy eyebrows + Thick long braided beard with gold clasp
    px(ctx, headX + 1, headY + 2, hairColor, 3, 1);
    px(ctx, headX + headW - 4, headY + 2, hairColor, 3, 1);
    px(ctx, headX, headY + 5, hairColor, headW, 4);
    px(ctx, headX + 2, headY + 9, hairColor, headW - 4, 3);
    px(ctx, headX + 4, headY + 10, '#fbbf24', 2, 1); // Gold beard clasp
  } else if (raceId === 'drakari') {
    // Bold sweeping obsidian/crimson curved ram horns
    px(ctx, headX - 1, headY - 2, '#1e293b', 2, 3);
    px(ctx, headX - 3, headY - 4, '#fb7185', 2, 3);
    px(ctx, headX - 2, headY - 5, '#fda4af', 2, 1);
    px(ctx, headX + headW - 1, headY - 2, '#1e293b', 2, 3);
    px(ctx, headX + headW + 1, headY - 4, '#fb7185', 2, 3);
    px(ctx, headX + headW, headY - 5, '#fda4af', 2, 1);
  }

  // Eyes
  if (dir !== 'up') {
    const eyeColor = raceId === 'drakari' ? '#fde047' : '#0f172a';
    const ex1 = dir === 'left' ? headX + 1 : dir === 'right' ? headX + headW - 4 : headX + 2;
    const ex2 = dir === 'left' ? headX + 4 : dir === 'right' ? headX + headW - 2 : headX + headW - 3;
    px(ctx, ex1, headY + 3, eyeColor, 1, 1);
    if (dir === 'down' || raceId !== 'human') {
      px(ctx, ex2, headY + 3, eyeColor, 1, 1);
    }
  }
}

export function getHeroSprite(
  raceId: RaceId,
  classId: CombatClassId,
  tier: ItemTier,
  frame: 0 | 1,
  dir: 'down' | 'up' | 'left' | 'right',
): HTMLCanvasElement {
  const key = `hero24_${raceId}_${classId}_${tier}_${frame}_${dir}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(24, 24);
  const race = RACES[raceId];
  const cls = CLASSES[classId];
  const tierColor = TIER_COLORS[tier].hex;
  const yOff = raceId === 'dwarf' ? 1 : 0;
  const legOffset = frame === 1 ? 1 : 0;

  // Ground shadow
  px(ctx, 6, 21, 'rgba(0,0,0,0.45)', 12, 2);

  // Legs / Boots
  px(ctx, 8, 17 + legOffset, '#1e293b', 3, 4);
  px(ctx, 13, 18 - legOffset, '#1e293b', 3, 4);

  // Class Cape on Higher+ tiers
  if (tier !== 'Lower') {
    px(ctx, 6, 11 + yOff, cls.primaryColor, 12, 7);
    px(ctx, 7, 17 + yOff, tierColor, 10, 1);
  }

  // Torso
  const torsoX = raceId === 'dwarf' ? 6 : 7;
  const torsoW = raceId === 'dwarf' ? 12 : 10;
  px(ctx, torsoX, 11 + yOff, cls.primaryColor, torsoW, 7);
  px(ctx, torsoX + 1, 12 + yOff, cls.accentColor, torsoW - 2, 3);
  px(ctx, torsoX, 16 + yOff, '#0f172a', torsoW, 1); // Belt
  px(ctx, 11, 16 + yOff, tierColor, 2, 1);

  if (tier !== 'Lower') {
    px(ctx, torsoX - 1, 11 + yOff, tierColor, 3, 3);
    px(ctx, torsoX + torsoW - 2, 11 + yOff, tierColor, 3, 3);
  }

  drawRaceHeadAndEars(ctx, raceId, race.skinColor, race.hairColor, yOff, dir);

  // Class Weapons
  if (classId === 'warrior') {
    px(ctx, 19, 6 + yOff, '#e2e8f0', 2, 10);
    px(ctx, 18, 14 + yOff, tierColor, 4, 2);
  } else if (classId === 'mage') {
    px(ctx, 20, 5 + yOff, '#78350f', 1, 15);
    px(ctx, 19, 3 + yOff, tierColor, 3, 3);
    px(ctx, 20, 4 + yOff, '#ffffff', 1, 1);
  } else if (classId === 'rogue') {
    px(ctx, 4, 13 + yOff, '#cbd5e1', 2, 5);
    px(ctx, 18, 13 + yOff, '#cbd5e1', 2, 5);
  } else if (classId === 'healer') {
    px(ctx, 20, 5 + yOff, '#eab308', 1, 15);
    px(ctx, 19, 3 + yOff, '#fef08a', 3, 3);
    px(ctx, 9, 1 + yOff, '#fbbf24', 6, 1); // Halo
  }

  // Unique / Legendary Crown Accent
  if (tier === 'Unique' || tier === 'Legendary') {
    px(ctx, 9, 2 + yOff, tierColor, 6, 1);
    px(ctx, 10, 1 + yOff, tierColor, 1, 1);
    px(ctx, 13, 1 + yOff, tierColor, 1, 1);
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
  socialRank: SocialRank = 'commoner',
  frame: 0 | 1 = 0,
  accentColor = '#fbbf24',
): HTMLCanvasElement {
  const key = `npc24_${npcId}_${raceId}_${socialRank}_${frame}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(24, 24);
  const yOff = raceId === 'dwarf' ? 1 : 0;
  const legShift = frame === 1 ? 1 : 0;

  // Shadow
  px(ctx, 6, 21, 'rgba(0,0,0,0.42)', 12, 2);

  // 1. Back Layers (Capes & Packs)
  if (socialRank === 'king' || socialRank === 'queen') {
    // Sweeping royal crimson/velvet cape with white ermine trim
    px(ctx, 4, 11 + yOff, '#7f1d1d', 16, 9);
    px(ctx, 4, 11 + yOff, '#f8fafc', 2, 9);
    px(ctx, 18, 11 + yOff, '#f8fafc', 2, 9);
    px(ctx, 4, 19 + yOff, '#f8fafc', 16, 2);
    px(ctx, 5, 13 + yOff, '#0f172a', 1, 1);
    px(ctx, 18, 16 + yOff, '#0f172a', 1, 1);
  } else if (socialRank === 'noble') {
    // Short satin cape
    px(ctx, 5, 12 + yOff, '#312e81', 14, 6);
  } else if (socialRank === 'swordmaster') {
    // Flowing crimson duel-cloak & crossed twin greatswords behind back
    px(ctx, 5, 12 + yOff, '#7f1d1d', 14, 7);
    px(ctx, 3, 4 + yOff, '#e2e8f0', 2, 12);
    px(ctx, 19, 4 + yOff, '#e2e8f0', 2, 12);
    px(ctx, 2, 7 + yOff, '#fbbf24', 4, 1);
    px(ctx, 18, 7 + yOff, '#fbbf24', 4, 1);
  } else if (socialRank === 'archmage') {
    // Arcane astral mantle behind shoulders
    px(ctx, 4, 11 + yOff, '#1e1b4b', 16, 8);
    px(ctx, 5, 18 + yOff, '#38bdf8', 14, 1);
  } else if (socialRank === 'merchant') {
    // Heavy pack
    px(ctx, 5, 11 + yOff, '#78350f', 3, 6);
  }

  // 2. Legs / Gown
  if (socialRank === 'queen') {
    // Flowing flared royal gown
    px(ctx, 7, 15 + yOff, shirtColor, 10, 6);
    px(ctx, 6, 17 + yOff, shirtColor, 12, 4);
    px(ctx, 10, 15 + yOff, accentColor, 4, 6);
    px(ctx, 6, 20 + yOff, accentColor, 12, 1);
  } else {
    px(ctx, 8, 17 + legShift, '#1e293b', 3, 4);
    px(ctx, 13, 18 - legShift, '#1e293b', 3, 4);
  }

  // 3. Torso / Social Rank Attire
  const torsoX = raceId === 'dwarf' ? 6 : 7;
  const torsoW = raceId === 'dwarf' ? 12 : 10;

  if (socialRank === 'guard') {
    // Gleaming Steel Armor + Tabard
    px(ctx, torsoX, 11 + yOff, '#94a3b8', torsoW, 7);
    px(ctx, torsoX + 2, 11 + yOff, shirtColor, torsoW - 4, 6);
    px(ctx, torsoX - 1, 11 + yOff, '#cbd5e1', 3, 3);
    px(ctx, torsoX + torsoW - 2, 11 + yOff, '#cbd5e1', 3, 3);
  } else {
    px(ctx, torsoX, 11 + yOff, shirtColor, torsoW, 6);
  }

  if (socialRank === 'king') {
    // Gold Chest Crest & Royal Sash
    px(ctx, torsoX + 1, 11 + yOff, '#f8fafc', torsoW - 2, 1); // Ermine collar
    px(ctx, 10, 12 + yOff, '#fbbf24', 4, 4);
    px(ctx, 11, 13 + yOff, '#ef4444', 2, 2); // Ruby crest
  } else if (socialRank === 'noble') {
    // White Ruffled Collar & Gold Chain
    px(ctx, 9, 11 + yOff, '#f8fafc', 6, 2);
    px(ctx, 10, 13 + yOff, accentColor, 4, 1);
    px(ctx, torsoX, 15 + yOff, '#fbbf24', torsoW, 1);
  } else if (socialRank === 'merchant') {
    // Gold Coin Pouch Belt & Sash
    px(ctx, torsoX, 15 + yOff, '#78350f', torsoW, 2);
    px(ctx, 14, 15 + yOff, '#fbbf24', 3, 2);
  } else if (socialRank === 'swordmaster') {
    // Reinforced Duelist Breastplate & Sash
    px(ctx, torsoX, 11 + yOff, '#334155', torsoW, 6);
    px(ctx, 9, 12 + yOff, '#cbd5e1', 6, 3);
    px(ctx, torsoX, 15 + yOff, '#dc2626', torsoW, 2);
  } else if (socialRank === 'archmage') {
    // Star-woven Arcane Robes
    px(ctx, 8, 12 + yOff, '#38bdf8', 8, 1);
    px(ctx, 11, 13 + yOff, '#fbbf24', 2, 4);
    px(ctx, 6, 17 + yOff, shirtColor, 12, 4);
  } else if (socialRank === 'commoner') {
    // Crisp Linen Work Apron — unmistakable commoner look!
    px(ctx, 9, 12 + yOff, accentColor || '#fef3c7', 6, 6);
    px(ctx, 9, 12 + yOff, '#94a3b8', 6, 1);
  }

  // 4. Head & Racial Silhouette
  drawRaceHeadAndEars(ctx, raceId, skinColor, hairColor, yOff, 'down', socialRank === 'queen');

  // 5. Headgear / Rank Crown & Held Props
  if (socialRank === 'king') {
    const crownCol = raceId === 'drakari' ? '#f59e0b' : raceId === 'elf' ? '#fde047' : '#fbbf24';
    const crownX = raceId === 'dwarf' ? 7 : 8;
    const crownW = raceId === 'dwarf' ? 10 : 8;
    // Tall 3-point Sovereign Crown
    px(ctx, crownX, 3 + yOff, crownCol, crownW, 2);
    px(ctx, crownX, 1 + yOff, crownCol, 2, 2);
    px(ctx, crownX + Math.floor(crownW / 2) - 1, 1 + yOff, crownCol, 2, 2);
    px(ctx, crownX + crownW - 2, 1 + yOff, crownCol, 2, 2);
    px(ctx, crownX + Math.floor(crownW / 2) - 1, 3 + yOff, '#ef4444', 2, 1); // Ruby
    // Royal Gold Scepter in right hand
    px(ctx, 20, 7 + yOff, '#b45309', 1, 13);
    px(ctx, 19, 5 + yOff, '#fbbf24', 3, 3);
    px(ctx, 20, 6 + yOff, '#38bdf8', 1, 1);
  } else if (socialRank === 'queen') {
    // Jeweled Tiara
    px(ctx, 8, 3 + yOff, '#fde047', 8, 2);
    px(ctx, 11, 2 + yOff, '#fde047', 2, 2);
    px(ctx, 11, 3 + yOff, '#f43f5e', 2, 1);
  } else if (socialRank === 'noble') {
    // Plumed Aristocrat Hat
    px(ctx, 6, 3 + yOff, '#1e1b4b', 12, 2);
    px(ctx, 8, 1 + yOff, '#312e81', 8, 2);
    px(ctx, 15, 0 + yOff, '#fb7185', 3, 3); // Feather plume!
  } else if (socialRank === 'guard') {
    // Steel Helm + Crimson Plume + Shield + Halberd
    px(ctx, 7, 3 + yOff, '#cbd5e1', 10, 3);
    px(ctx, 10, 1 + yOff, '#dc2626', 4, 2); // Plume
    // Kite shield on left arm
    px(ctx, 2, 11 + yOff, '#94a3b8', 4, 6);
    px(ctx, 3, 12 + yOff, shirtColor, 2, 4);
    // Tall Halberd on right
    px(ctx, 20, 2 + yOff, '#78350f', 1, 19);
    px(ctx, 19, 1 + yOff, '#e2e8f0', 3, 4);
  } else if (socialRank === 'merchant') {
    // Merchant Velvet Cap
    px(ctx, 7, 3 + yOff, '#92400e', 10, 2);
    px(ctx, 9, 2 + yOff, '#fbbf24', 2, 1);
  } else if (socialRank === 'swordmaster') {
    // Crimson Headband + Drawn Gleaming Katana/Blade
    px(ctx, 7, 4 + yOff, '#dc2626', 10, 2);
    px(ctx, 17, 4 + yOff, '#ef4444', 3, 3);
    px(ctx, 20, 6 + yOff, '#f8fafc', 2, 12);
    px(ctx, 19, 15 + yOff, '#fbbf24', 4, 2);
  } else if (socialRank === 'archmage') {
    // Tall Pointed Arcane Wizard Hat + Glowing Crystal Staff
    px(ctx, 5, 4 + yOff, '#1e1b4b', 14, 2);
    px(ctx, 7, 2 + yOff, '#312e81', 10, 2);
    px(ctx, 9, 0 + yOff, '#4338ca', 6, 2);
    px(ctx, 11, 2 + yOff, '#38bdf8', 2, 1);
    px(ctx, 20, 5 + yOff, '#78350f', 1, 15);
    px(ctx, 19, 2 + yOff, '#38bdf8', 3, 3);
    px(ctx, 20, 3 + yOff, '#ffffff', 1, 1);
  } else if (socialRank === 'commoner') {
    // Wide Straw Hat / Worker Cap
    px(ctx, 6, 4 + yOff, '#eab308', 12, 1);
    px(ctx, 8, 2 + yOff, '#ca8a04', 8, 2);
  }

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
  const key = `enemy24_${enemyId}_${frame}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const size = isBoss ? 32 : 24;
  const [c, ctx] = makeCanvas(size, size);
  const bounce = frame === 1 ? -1 : 0;

  if (enemyId === 'slime') {
    px(ctx, 5, 20, 'rgba(0,0,0,0.4)', 14, 2);
    px(ctx, 5, 10 + bounce, color, 14, 10);
    px(ctx, 7, 7 + bounce, color, 10, 3);
    px(ctx, 7, 11 + bounce, accent, 4, 3);
    px(ctx, 8, 14 + bounce, '#0f172a', 2, 2);
    px(ctx, 14, 14 + bounce, '#0f172a', 2, 2);
  } else if (enemyId === 'wolf') {
    px(ctx, 4, 20, 'rgba(0,0,0,0.4)', 16, 2);
    px(ctx, 4, 11 + bounce, color, 13, 7);
    px(ctx, 14, 7 + bounce, color, 6, 6);
    px(ctx, 15, 5 + bounce, accent, 2, 2);
    px(ctx, 18, 9 + bounce, '#ef4444', 2, 1);
    px(ctx, 5, 18, accent, 3, 3);
    px(ctx, 13, 18, accent, 3, 3);
  } else if (isBoss) {
    px(ctx, 5, 28, 'rgba(0,0,0,0.5)', 22, 3);
    px(ctx, 7, 11 + bounce, color, 18, 15);
    px(ctx, 10, 4 + bounce, color, 12, 8);
    // Boss Horns/Crown
    px(ctx, 6, 1 + bounce, accent, 4, 5);
    px(ctx, 22, 1 + bounce, accent, 4, 5);
    px(ctx, 13, 2 + bounce, accent, 6, 2);
    // Glowing eyes
    px(ctx, 12, 7 + bounce, '#fef08a', 2, 2);
    px(ctx, 18, 7 + bounce, '#fef08a', 2, 2);
    // Massive Pauldrons & Claws
    px(ctx, 4, 12 + bounce, accent, 4, 10);
    px(ctx, 24, 12 + bounce, accent, 4, 10);
    px(ctx, 9, 26, '#0f172a', 4, 3);
    px(ctx, 19, 26, '#0f172a', 4, 3);
  } else {
    // Detailed Humanoid / Caster / Golem / Drake Enemy
    px(ctx, 5, 21, 'rgba(0,0,0,0.4)', 14, 2);
    px(ctx, 7, 9 + bounce, color, 10, 9);
    px(ctx, 8, 4 + bounce, color, 8, 5);
    px(ctx, 7, 2 + bounce, accent, 2, 3);
    px(ctx, 15, 2 + bounce, accent, 2, 3);
    px(ctx, 9, 6 + bounce, '#fde047', 2, 1);
    px(ctx, 13, 6 + bounce, '#fde047', 2, 1);
    px(ctx, 8, 18, '#1e293b', 3, 3);
    px(ctx, 13, 18, '#1e293b', 3, 3);

    // Caster / Gunner weapon indicator
    if (enemyId === 'goblin_shaman' || enemyId === 'crypt_necro' || enemyId === 'ash_pyromancer') {
      px(ctx, 19, 5 + bounce, '#78350f', 1, 15);
      px(ctx, 18, 3 + bounce, accent, 3, 3);
    } else if (enemyId === 'corsair_gunner') {
      px(ctx, 16, 12 + bounce, '#451a03', 6, 2);
      px(ctx, 19, 11 + bounce, '#94a3b8', 4, 1);
    }
  }

  spriteCache.set(key, c);
  return c;
}
