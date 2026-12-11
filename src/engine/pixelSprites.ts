import { CLASSES, RACES, TIER_COLORS } from '../data/worldData';
import { CombatClassId, Gender, ItemTier, MountTier, RaceId, SocialRank } from '../types/game';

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

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function compositeWithOutline(
  w: number,
  h: number,
  drawShadow: (ctx: CanvasRenderingContext2D) => void,
  drawBody: (ctx: CanvasRenderingContext2D) => void,
  outlineHex = '#0a0e17',
): HTMLCanvasElement {
  const [finalCanvas, finalCtx] = makeCanvas(w, h);
  const [bodyCanvas, bodyCtx] = makeCanvas(w, h);

  drawShadow(finalCtx);
  drawBody(bodyCtx);

  const img = bodyCtx.getImageData(0, 0, w, h);
  const data = img.data;
  const out = new Uint8ClampedArray(data);
  const r = parseInt(outlineHex.slice(1, 3), 16);
  const g = parseInt(outlineHex.slice(3, 5), 16);
  const b = parseInt(outlineHex.slice(5, 7), 16);

  const isOpaque = (x: number, y: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return false;
    return data[(y * w + x) * 4 + 3] >= 180;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (data[idx + 3] < 32) {
        if (isOpaque(x - 1, y) || isOpaque(x + 1, y) || isOpaque(x, y - 1) || isOpaque(x, y + 1)) {
          out[idx] = r;
          out[idx + 1] = g;
          out[idx + 2] = b;
          out[idx + 3] = 255;
        }
      }
    }
  }

  bodyCtx.putImageData(new ImageData(out, w, h), 0, 0);
  finalCtx.drawImage(bodyCanvas, 0, 0);
  return finalCanvas;
}

function drawRaceHead32(
  ctx: CanvasRenderingContext2D,
  raceId: RaceId,
  skinColor: string,
  hairColor: string,
  yOff: number,
  dir: 'down' | 'up' | 'left' | 'right' = 'down',
  gender: Gender = 'male',
  isQueen = false,
) {
  const headW = raceId === 'dwarf' ? 12 : 10;
  const headX = raceId === 'dwarf' ? 10 : 11;
  const headY = 6 + yOff;
  const skinLight = shadeHex(skinColor, 1.12);
  const skinDark = shadeHex(skinColor, 0.8);
  const hairLight = shadeHex(hairColor, 1.18);
  const hairDark = shadeHex(hairColor, 0.72);
  const longHair = gender === 'female' || isQueen;

  // Drakari scaled tail + dorsal spines behind torso
  if (raceId === 'drakari') {
    px(ctx, 6, 20 + yOff, '#6b21a8', 4, 2);
    px(ctx, 3, 18 + yOff, '#7e22ce', 4, 2);
    px(ctx, 2, 16 + yOff, '#fb7185', 2, 2);
    px(ctx, 5, 19 + yOff, '#e879f9', 1, 1);
  }

  // Head base + 3-tone shading
  px(ctx, headX, headY, skinColor, headW, 8);
  px(ctx, headX + 1, headY + 1, skinLight, headW - 3, 2);
  px(ctx, headX, headY + 6, skinDark, headW, 2);

  // Hair base & highlights
  px(ctx, headX, headY - 2, hairColor, headW, 3);
  px(ctx, headX + 2, headY - 2, hairLight, headW - 4, 1);
  if (longHair) {
    px(ctx, headX - 2, headY, hairColor, 2, 10);
    px(ctx, headX + headW, headY, hairColor, 2, 10);
    px(ctx, headX - 2, headY + 7, hairDark, 2, 3);
    px(ctx, headX + headW, headY + 7, hairDark, 2, 3);
    // Subtle hair ribbon accent for female silhouettes
    px(ctx, headX + 1, headY - 2, '#f472b6', 2, 1);
  } else {
    px(ctx, headX, headY, hairDark, 2, 3);
    px(ctx, headX + headW - 2, headY, hairDark, 2, 3);
  }

  // Distinct Racial Silhouettes
  if (raceId === 'elf') {
    px(ctx, headX - 3, headY + 3, skinColor, 3, 2);
    px(ctx, headX - 4, headY + 2, skinLight, 2, 1);
    px(ctx, headX + headW, headY + 3, skinColor, 3, 2);
    px(ctx, headX + headW + 2, headY + 2, skinLight, 2, 1);
  } else if (raceId === 'dwarf') {
    px(ctx, headX + 1, headY + 2, hairLight, 4, 1);
    px(ctx, headX + headW - 5, headY + 2, hairLight, 4, 1);
    if (gender === 'male') {
      px(ctx, headX, headY + 6, hairColor, headW, 5);
      px(ctx, headX + 2, headY + 11, hairDark, headW - 4, 4);
      px(ctx, headX + 5, headY + 12, '#fbbf24', 2, 2);
    } else {
      // Female dwarf braided side-locks instead of long beard
      px(ctx, headX - 1, headY + 6, hairDark, 2, 7);
      px(ctx, headX + headW - 1, headY + 6, hairDark, 2, 7);
      px(ctx, headX - 1, headY + 12, '#fbbf24', 2, 1);
      px(ctx, headX + headW - 1, headY + 12, '#fbbf24', 2, 1);
    }
  } else if (raceId === 'drakari') {
    px(ctx, headX - 1, headY - 2, '#1e293b', 2, 3);
    px(ctx, headX - 3, headY - 5, '#e11d48', 2, 4);
    px(ctx, headX - 2, headY - 6, '#fda4af', 2, 1);
    px(ctx, headX + headW - 1, headY - 2, '#1e293b', 2, 3);
    px(ctx, headX + headW + 1, headY - 5, '#e11d48', 2, 4);
    px(ctx, headX + headW, headY - 6, '#fda4af', 2, 1);
  }

  // Expressive Eyes
  if (dir !== 'up') {
    const eyeColor = raceId === 'drakari' ? '#fde047' : '#0f172a';
    const white = raceId === 'drakari' ? '#7f1d1d' : '#f8fafc';
    const ex1 = dir === 'left' ? headX + 1 : dir === 'right' ? headX + headW - 5 : headX + 2;
    const ex2 = dir === 'left' ? headX + 5 : dir === 'right' ? headX + headW - 3 : headX + headW - 4;
    px(ctx, ex1, headY + 3, white, 2, 2);
    px(ctx, ex1 + (dir === 'right' ? 1 : 0), headY + 4, eyeColor, 1, 1);
    if (dir === 'down' || raceId !== 'human') {
      px(ctx, ex2, headY + 3, white, 2, 2);
      px(ctx, ex2 + (dir === 'right' ? 1 : 0), headY + 4, eyeColor, 1, 1);
    }
    if (gender === 'female') {
      px(ctx, headX + 1, headY + 5, '#fda4af', 2, 1);
      px(ctx, headX + headW - 3, headY + 5, '#fda4af', 2, 1);
    }
  } else {
    px(ctx, headX, headY, hairColor, headW, 7);
    px(ctx, headX + 2, headY + 1, hairLight, headW - 4, 2);
  }
}

export function getHeroSprite(
  raceId: RaceId,
  classId: CombatClassId,
  tier: ItemTier,
  frame: 0 | 1,
  dir: 'down' | 'up' | 'left' | 'right',
  gender: Gender = 'male',
): HTMLCanvasElement {
  const key = `hero32_${raceId}_${classId}_${tier}_${frame}_${dir}_${gender}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const race = RACES[raceId];
  const cls = CLASSES[classId];
  const tierColor = TIER_COLORS[tier].hex;
  const priLight = shadeHex(cls.primaryColor, 1.2);
  const priDark = shadeHex(cls.primaryColor, 0.72);
  const yOff = raceId === 'dwarf' ? 1 : 0;
  const legOffset = frame === 1 ? 1 : 0;

  const sprite = compositeWithOutline(
    32,
    32,
    (ctx) => {
      px(ctx, 8, 28, 'rgba(0,0,0,0.45)', 16, 3);
      px(ctx, 10, 27, 'rgba(0,0,0,0.28)', 12, 4);
    },
    (ctx) => {
      // Legs / Armored Greaves or Battle Skirt
      if (gender === 'female' && (classId === 'mage' || classId === 'healer')) {
        px(ctx, 9, 21 + yOff, cls.primaryColor, 14, 7);
        px(ctx, 11, 22 + yOff, cls.accentColor, 10, 5);
        px(ctx, 11, 27 + legOffset, '#1e293b', 3, 2);
        px(ctx, 18, 27 - legOffset, '#1e293b', 3, 2);
      } else {
        px(ctx, 11, 22 + legOffset, '#1e293b', 4, 6);
        px(ctx, 11, 26 + legOffset, '#475569', 4, 2);
        px(ctx, 17, 23 - legOffset, '#1e293b', 4, 6);
        px(ctx, 17, 27 - legOffset, '#475569', 4, 2);
      }

      if (tier !== 'Lower') {
        px(ctx, 8, 14 + yOff, priDark, 16, 10);
        px(ctx, 9, 23 + yOff, tierColor, 14, 2);
      }

      const torsoX = raceId === 'dwarf' ? 9 : gender === 'female' ? 11 : 10;
      const torsoW = raceId === 'dwarf' ? 14 : gender === 'female' ? 10 : 12;
      px(ctx, torsoX, 14 + yOff, cls.primaryColor, torsoW, 9);
      px(ctx, torsoX + 1, 15 + yOff, priLight, Math.max(4, torsoW - 4), 3);
      px(ctx, torsoX + 2, 16 + yOff, cls.accentColor, Math.max(4, torsoW - 4), 4);
      px(ctx, torsoX, 21 + yOff, '#0f172a', torsoW, 2);
      px(ctx, 15, 21 + yOff, tierColor, 2, 2);

      if (tier !== 'Lower') {
        px(ctx, torsoX - 2, 14 + yOff, tierColor, 4, 4);
        px(ctx, torsoX + torsoW - 2, 14 + yOff, tierColor, 4, 4);
        px(ctx, torsoX - 1, 14 + yOff, '#ffffff', 2, 1);
        px(ctx, torsoX + torsoW - 1, 14 + yOff, '#ffffff', 2, 1);
      }

      drawRaceHead32(ctx, raceId, race.skinColor, race.hairColor, yOff, dir, gender);

      if (classId === 'warrior') {
        px(ctx, 24, 7 + yOff, '#e2e8f0', 2, 14);
        px(ctx, 25, 7 + yOff, '#f8fafc', 1, 13);
        px(ctx, 22, 19 + yOff, tierColor, 6, 2);
        px(ctx, 24, 21 + yOff, '#78350f', 2, 3);
      } else if (classId === 'mage') {
        px(ctx, 25, 6 + yOff, '#78350f', 2, 20);
        px(ctx, 24, 3 + yOff, tierColor, 4, 4);
        px(ctx, 25, 4 + yOff, '#ffffff', 2, 2);
      } else if (classId === 'rogue') {
        px(ctx, 5, 17 + yOff, '#cbd5e1', 2, 7);
        px(ctx, 4, 18 + yOff, tierColor, 4, 2);
        px(ctx, 25, 17 + yOff, '#cbd5e1', 2, 7);
        px(ctx, 24, 18 + yOff, tierColor, 4, 2);
      } else if (classId === 'healer') {
        px(ctx, 25, 6 + yOff, '#d97706', 2, 20);
        px(ctx, 24, 3 + yOff, '#fef08a', 4, 4);
        px(ctx, 12, 1 + yOff, '#fbbf24', 8, 1);
      }

      if (tier === 'Unique' || tier === 'Legendary' || tier === 'Mythic') {
        px(ctx, 12, 2 + yOff, tierColor, 8, 2);
        px(ctx, 13, 1 + yOff, tierColor, 2, 1);
        px(ctx, 17, 1 + yOff, tierColor, 2, 1);
      }
    },
  );

  spriteCache.set(key, sprite);
  return sprite;
}

export function getMountSprite(mountTier: MountTier, frame: 0 | 1, dir: 'down' | 'up' | 'left' | 'right'): HTMLCanvasElement | null {
  if (mountTier === 'none') return null;
  const key = `mount40_${mountTier}_${frame}_${dir}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const coat = mountTier === 'royal_steed' ? '#f8fafc' : mountTier === 'warhorse' ? '#334155' : '#92400e';
  const coatDark = shadeHex(coat, 0.72);
  const barding = mountTier === 'royal_steed' ? '#fbbf24' : mountTier === 'warhorse' ? '#dc2626' : '#78350f';
  const step = frame === 1 ? 2 : 0;

  const sprite = compositeWithOutline(
    40,
    36,
    (ctx) => {
      px(ctx, 7, 31, 'rgba(0,0,0,0.42)', 26, 4);
    },
    (ctx) => {
      // Horse barrel & legs
      px(ctx, 9, 16, coat, 22, 10);
      px(ctx, 10, 23, coatDark, 20, 3);
      // Legs
      px(ctx, 10, 26 - step, coatDark, 3, 7);
      px(ctx, 15, 25 + step, coat, 3, 7);
      px(ctx, 22, 26 + step, coatDark, 3, 7);
      px(ctx, 27, 25 - step, coat, 3, 7);
      // Saddle / Barding
      px(ctx, 13, 15, barding, 14, 7);
      px(ctx, 15, 16, '#fbbf24', 10, 2);
      // Neck & Head
      const hx = dir === 'left' ? 5 : dir === 'right' ? 27 : 26;
      px(ctx, hx, 9, coat, 7, 10);
      px(ctx, dir === 'left' ? 3 : 28, 10, coatDark, 6, 5);
      px(ctx, hx + 2, 7, barding, 3, 3);
      // Tail
      px(ctx, dir === 'left' ? 31 : 5, 17, '#1e293b', 4, 8);
    },
  );

  spriteCache.set(key, sprite);
  return sprite;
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
  gender: Gender = 'male',
  isChild = false,
): HTMLCanvasElement {
  const key = `npc32_${npcId}_${raceId}_${socialRank}_${frame}_${gender}_${isChild ? 'c' : 'a'}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const yOff = raceId === 'dwarf' ? 1 : 0;
  const legShift = frame === 1 ? 1 : 0;
  const shirtLight = shadeHex(shirtColor, 1.18);
  const shirtDark = shadeHex(shirtColor, 0.72);

  const sprite = compositeWithOutline(
    32,
    32,
    (ctx) => {
      px(ctx, isChild ? 10 : 8, 28, 'rgba(0,0,0,0.42)', isChild ? 12 : 16, 3);
    },
    (ctx) => {
      if (isChild) {
        // Smaller, youthful 24px proportioned sprite inside 32x32 tile
        const bob = frame === 1 ? -1 : 0;
        px(ctx, 12, 23 + legShift, '#334155', 3, 5);
        px(ctx, 17, 24 - legShift, '#334155', 3, 5);
        px(ctx, 11, 17 + bob, shirtColor, 10, 7);
        px(ctx, 12, 18 + bob, shirtLight, 8, 2);
        if (gender === 'female') {
          px(ctx, 10, 21 + bob, shirtDark, 12, 3);
        }
        // Small head
        px(ctx, 12, 10 + bob, skinColor, 8, 7);
        px(ctx, 12, 8 + bob, hairColor, 8, 3);
        if (gender === 'female') {
          px(ctx, 10, 10 + bob, hairColor, 2, 7);
          px(ctx, 20, 10 + bob, hairColor, 2, 7);
        }
        px(ctx, 13, 13 + bob, '#0f172a', 2, 2);
        px(ctx, 17, 13 + bob, '#0f172a', 2, 2);
        return;
      }

      if (socialRank === 'king' || socialRank === 'queen') {
        px(ctx, 5, 14 + yOff, '#7f1d1d', 22, 12);
        px(ctx, 5, 14 + yOff, '#f8fafc', 3, 12);
        px(ctx, 24, 14 + yOff, '#f8fafc', 3, 12);
        px(ctx, 5, 25 + yOff, '#f8fafc', 22, 2);
      } else if (socialRank === 'noble') {
        px(ctx, 6, 15 + yOff, '#312e81', 20, 9);
        px(ctx, 7, 23 + yOff, accentColor, 18, 1);
      } else if (socialRank === 'swordmaster') {
        px(ctx, 6, 15 + yOff, '#7f1d1d', 20, 10);
        px(ctx, 4, 5 + yOff, '#e2e8f0', 2, 15);
        px(ctx, 26, 5 + yOff, '#e2e8f0', 2, 15);
        px(ctx, 3, 9 + yOff, '#fbbf24', 4, 2);
        px(ctx, 25, 9 + yOff, '#fbbf24', 4, 2);
      } else if (socialRank === 'archmage') {
        px(ctx, 5, 14 + yOff, '#1e1b4b', 22, 11);
        px(ctx, 6, 24 + yOff, '#38bdf8', 20, 1);
      } else if (socialRank === 'merchant') {
        px(ctx, 6, 14 + yOff, '#78350f', 4, 8);
        px(ctx, 7, 15 + yOff, '#b45309', 2, 5);
      }

      // Legs or Gown (all female nobles/queens/commoners get subtle skirt/gown cue!)
      if (socialRank === 'queen' || (gender === 'female' && socialRank !== 'guard')) {
        px(ctx, 9, 20 + yOff, shirtColor, 14, 8);
        px(ctx, 8, 23 + yOff, shirtDark, 16, 5);
        px(ctx, 13, 20 + yOff, accentColor, 6, 8);
        px(ctx, 8, 27 + yOff, accentColor, 16, 1);
      } else {
        px(ctx, 11, 22 + legShift, '#1e293b', 4, 6);
        px(ctx, 17, 23 - legShift, '#1e293b', 4, 6);
      }

      const torsoX = raceId === 'dwarf' ? 9 : gender === 'female' ? 11 : 10;
      const torsoW = raceId === 'dwarf' ? 14 : gender === 'female' ? 10 : 12;

      if (socialRank === 'guard') {
        px(ctx, torsoX, 14 + yOff, '#94a3b8', torsoW, 9);
        px(ctx, torsoX + 2, 15 + yOff, shirtColor, torsoW - 4, 7);
        px(ctx, torsoX - 2, 14 + yOff, '#cbd5e1', 4, 4);
        px(ctx, torsoX + torsoW - 2, 14 + yOff, '#cbd5e1', 4, 4);
      } else {
        px(ctx, torsoX, 14 + yOff, shirtColor, torsoW, 8);
        px(ctx, torsoX + 1, 15 + yOff, shirtLight, Math.max(4, torsoW - 4), 2);
      }

      if (socialRank === 'king') {
        px(ctx, torsoX + 1, 14 + yOff, '#f8fafc', torsoW - 2, 2);
        px(ctx, 13, 16 + yOff, '#fbbf24', 6, 5);
        px(ctx, 15, 17 + yOff, '#ef4444', 2, 3);
      } else if (socialRank === 'noble') {
        px(ctx, 12, 14 + yOff, '#f8fafc', 8, 2);
        px(ctx, 13, 17 + yOff, accentColor, 6, 2);
        px(ctx, torsoX, 20 + yOff, '#fbbf24', torsoW, 2);
      } else if (socialRank === 'merchant') {
        px(ctx, torsoX, 20 + yOff, '#78350f', torsoW, 2);
        px(ctx, 18, 19 + yOff, '#fbbf24', 4, 3);
      } else if (socialRank === 'swordmaster') {
        px(ctx, torsoX, 14 + yOff, '#334155', torsoW, 8);
        px(ctx, 12, 15 + yOff, '#cbd5e1', 8, 4);
        px(ctx, torsoX, 20 + yOff, '#dc2626', torsoW, 2);
      } else if (socialRank === 'archmage') {
        px(ctx, 11, 15 + yOff, '#38bdf8', 10, 2);
        px(ctx, 15, 17 + yOff, '#fbbf24', 2, 5);
      } else if (socialRank === 'commoner') {
        px(ctx, 12, 15 + yOff, accentColor || '#fef3c7', 8, 5);
      }

      drawRaceHead32(ctx, raceId, skinColor, hairColor, yOff, 'down', gender, socialRank === 'queen');

      if (socialRank === 'king') {
        const crownCol = raceId === 'drakari' ? '#f59e0b' : '#fbbf24';
        const crownX = raceId === 'dwarf' ? 10 : 11;
        const crownW = raceId === 'dwarf' ? 12 : 10;
        px(ctx, crownX, 3 + yOff, crownCol, crownW, 3);
        px(ctx, crownX, 1 + yOff, crownCol, 2, 2);
        px(ctx, crownX + Math.floor(crownW / 2) - 1, 0 + yOff, crownCol, 2, 3);
        px(ctx, crownX + crownW - 2, 1 + yOff, crownCol, 2, 2);
        px(ctx, crownX + Math.floor(crownW / 2) - 1, 4 + yOff, '#ef4444', 2, 1);
        px(ctx, 26, 9 + yOff, '#b45309', 2, 17);
        px(ctx, 25, 6 + yOff, '#fbbf24', 4, 4);
      } else if (socialRank === 'queen') {
        px(ctx, 11, 3 + yOff, '#fde047', 10, 3);
        px(ctx, 15, 1 + yOff, '#fde047', 2, 2);
        px(ctx, 15, 4 + yOff, '#f43f5e', 2, 1);
      } else if (socialRank === 'noble') {
        px(ctx, 8, 4 + yOff, '#1e1b4b', 16, 2);
        px(ctx, 11, 1 + yOff, '#312e81', 10, 3);
        px(ctx, 20, 0 + yOff, '#fb7185', 4, 4);
      } else if (socialRank === 'guard') {
        px(ctx, 10, 3 + yOff, '#cbd5e1', 12, 4);
        px(ctx, 14, 1 + yOff, '#dc2626', 4, 2);
        px(ctx, 3, 14 + yOff, '#94a3b8', 5, 9);
        px(ctx, 4, 16 + yOff, shirtColor, 3, 5);
        px(ctx, 26, 3 + yOff, '#78350f', 2, 24);
        px(ctx, 25, 1 + yOff, '#e2e8f0', 4, 5);
      } else if (socialRank === 'merchant') {
        px(ctx, 10, 4 + yOff, '#92400e', 12, 3);
        px(ctx, 13, 3 + yOff, '#fbbf24', 3, 1);
      } else if (socialRank === 'swordmaster') {
        px(ctx, 10, 5 + yOff, '#dc2626', 12, 2);
        px(ctx, 26, 7 + yOff, '#f8fafc', 2, 16);
      } else if (socialRank === 'archmage') {
        px(ctx, 7, 4 + yOff, '#1e1b4b', 18, 2);
        px(ctx, 10, 2 + yOff, '#312e81', 12, 2);
        px(ctx, 13, 0 + yOff, '#4338ca', 6, 2);
        px(ctx, 26, 6 + yOff, '#78350f', 2, 20);
        px(ctx, 25, 3 + yOff, '#38bdf8', 4, 4);
      }
    },
  );

  spriteCache.set(key, sprite);
  return sprite;
}

export function getEnemySprite(
  enemyId: string,
  color: string,
  accent: string,
  isBoss: boolean,
  frame: 0 | 1,
): HTMLCanvasElement {
  const key = `enemy32_${enemyId}_${frame}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const size = isBoss ? 48 : 32;
  const bounce = frame === 1 ? -1 : 0;
  const light = shadeHex(color, 1.22);
  const dark = shadeHex(color, 0.68);

  const sprite = compositeWithOutline(
    size,
    size,
    (ctx) => {
      if (isBoss) {
        px(ctx, 9, 42, 'rgba(0,0,0,0.48)', 30, 4);
      } else {
        px(ctx, 6, 28, 'rgba(0,0,0,0.42)', 20, 3);
      }
    },
    (ctx) => {
      if (enemyId === 'slime') {
        px(ctx, 6, 14 + bounce, color, 20, 13);
        px(ctx, 9, 10 + bounce, color, 14, 5);
        px(ctx, 8, 23 + bounce, dark, 16, 4);
        px(ctx, 10, 12 + bounce, accent, 5, 4);
        px(ctx, 11, 13 + bounce, '#ffffff', 2, 2);
        px(ctx, 10, 18 + bounce, '#0f172a', 3, 3);
        px(ctx, 19, 18 + bounce, '#0f172a', 3, 3);
      } else if (enemyId === 'wolf') {
        px(ctx, 5, 14 + bounce, color, 17, 9);
        px(ctx, 6, 15 + bounce, light, 12, 3);
        px(ctx, 18, 9 + bounce, color, 9, 8);
        px(ctx, 25, 13 + bounce, dark, 4, 3);
        px(ctx, 19, 6 + bounce, accent, 3, 3);
        px(ctx, 23, 6 + bounce, accent, 3, 3);
        px(ctx, 22, 11 + bounce, '#ef4444', 3, 2);
        px(ctx, 2, 13 + bounce, dark, 4, 3);
        px(ctx, 6, 23, accent, 4, 5 + (frame === 0 ? 1 : -1));
        px(ctx, 17, 23, accent, 4, 5 + (frame === 1 ? 1 : -1));
      } else if (enemyId === 'frost_troll') {
        px(ctx, 6, 10 + bounce, light, 20, 14);
        px(ctx, 8, 12 + bounce, color, 16, 10);
        px(ctx, 9, 4 + bounce, light, 14, 8);
        px(ctx, 11, 9 + bounce, '#f8fafc', 2, 3);
        px(ctx, 19, 9 + bounce, '#f8fafc', 2, 3);
        px(ctx, 12, 6 + bounce, '#0284c7', 2, 2);
        px(ctx, 18, 6 + bounce, '#0284c7', 2, 2);
        px(ctx, 3, 12 + bounce, color, 4, 12);
        px(ctx, 25, 8 + bounce, '#bae6fd', 4, 15);
        px(ctx, 10, 24, dark, 4, 5);
        px(ctx, 18, 24, dark, 4, 5);
      } else if (enemyId === 'sand_scorpion') {
        px(ctx, 8, 16 + bounce, color, 15, 9);
        px(ctx, 10, 18 + bounce, accent, 11, 5);
        // Pincers
        px(ctx, 3, 14 + bounce, dark, 5, 4);
        px(ctx, 3, 21 + bounce, dark, 5, 4);
        // Tail arcing up
        px(ctx, 22, 13 + bounce, color, 4, 6);
        px(ctx, 24, 8 + bounce, dark, 4, 6);
        px(ctx, 21, 5 + bounce, '#ef4444', 4, 3);
        px(ctx, 9, 25, dark, 3, 3);
        px(ctx, 14, 25, dark, 3, 3);
        px(ctx, 19, 25, dark, 3, 3);
      } else if (enemyId === 'abyssal_stalker') {
        px(ctx, 4, 8 + bounce, '#4c1d95', 5, 10);
        px(ctx, 23, 8 + bounce, '#4c1d95', 5, 10);
        px(ctx, 10, 12 + bounce, color, 12, 12);
        px(ctx, 11, 4 + bounce, color, 10, 8);
        px(ctx, 9, 1 + bounce, '#e879f9', 3, 5);
        px(ctx, 20, 1 + bounce, '#e879f9', 3, 5);
        px(ctx, 13, 7 + bounce, '#f472b6', 2, 2);
        px(ctx, 17, 7 + bounce, '#f472b6', 2, 2);
        px(ctx, 10, 24, dark, 4, 5);
        px(ctx, 18, 24, dark, 4, 5);
      } else if (enemyId === 'golem') {
        px(ctx, 6, 10 + bounce, dark, 20, 14);
        px(ctx, 8, 11 + bounce, color, 16, 11);
        px(ctx, 10, 12 + bounce, light, 10, 4);
        px(ctx, 10, 5 + bounce, color, 12, 7);
        px(ctx, 13, 8 + bounce, accent, 2, 2);
        px(ctx, 17, 8 + bounce, accent, 2, 2);
        px(ctx, 3, 12 + bounce, dark, 5, 13);
        px(ctx, 24, 12 + bounce, dark, 5, 13);
        px(ctx, 9, 24, '#334155', 5, 5);
        px(ctx, 18, 24, '#334155', 5, 5);
      } else if (enemyId === 'drake' || enemyId === 'spire_wyvern') {
        px(ctx, 3, 8 + bounce, dark, 7, 9);
        px(ctx, 22, 8 + bounce, dark, 7, 9);
        px(ctx, 10, 13 + bounce, color, 12, 11);
        px(ctx, 12, 15 + bounce, '#f59e0b', 8, 7);
        px(ctx, 11, 5 + bounce, color, 10, 8);
        px(ctx, 9, 2 + bounce, accent, 3, 4);
        px(ctx, 20, 2 + bounce, accent, 3, 4);
        px(ctx, 13, 8 + bounce, '#fef08a', 2, 2);
        px(ctx, 17, 8 + bounce, '#fef08a', 2, 2);
        px(ctx, 10, 24, dark, 4, 5);
        px(ctx, 18, 24, dark, 4, 5);
      } else if (isBoss && (enemyId === 'dragon_boss' || enemyId === 'dragon_den_lord')) {
        // Towering 48x48 Winged Apex Dragon
        const wingBeat = frame === 1 ? -2 : 1;
        px(ctx, 1, 9 + wingBeat, dark, 12, 16);
        px(ctx, 35, 9 + wingBeat, dark, 12, 16);
        px(ctx, 3, 11 + wingBeat, accent, 9, 3);
        px(ctx, 36, 11 + wingBeat, accent, 9, 3);
        px(ctx, 13, 17 + bounce, dark, 22, 21);
        px(ctx, 15, 18 + bounce, color, 18, 17);
        px(ctx, 18, 21 + bounce, '#fbbf24', 12, 11);
        px(ctx, 21, 24 + bounce, '#fef08a', 6, 5);
        // Snout & sweeping horns
        px(ctx, 16, 6 + bounce, color, 16, 12);
        px(ctx, 11, 2 + bounce, accent, 5, 6);
        px(ctx, 32, 2 + bounce, accent, 5, 6);
        px(ctx, 19, 10 + bounce, '#fef08a', 3, 3);
        px(ctx, 26, 10 + bounce, '#fef08a', 3, 3);
        px(ctx, 14, 38, '#1c1917', 6, 5);
        px(ctx, 28, 38, '#1c1917', 6, 5);
      } else if (isBoss) {
        // Towering 48x48 Dread Boss Silhouette
        px(ctx, 10, 17 + bounce, dark, 28, 21);
        px(ctx, 12, 18 + bounce, color, 24, 17);
        px(ctx, 15, 20 + bounce, light, 18, 6);
        px(ctx, 20, 22 + bounce, accent, 8, 8);
        px(ctx, 22, 24 + bounce, '#fef08a', 4, 4);
        px(ctx, 15, 7 + bounce, color, 18, 11);
        px(ctx, 17, 8 + bounce, light, 14, 3);
        px(ctx, 9, 2 + bounce, accent, 6, 8);
        px(ctx, 33, 2 + bounce, accent, 6, 8);
        px(ctx, 20, 3 + bounce, '#fbbf24', 8, 4);
        px(ctx, 18, 11 + bounce, '#fef08a', 4, 3);
        px(ctx, 26, 11 + bounce, '#fef08a', 4, 3);
        px(ctx, 5, 17 + bounce, accent, 6, 14);
        px(ctx, 37, 17 + bounce, accent, 6, 14);
        px(ctx, 13, 38, '#0f172a', 7, 5);
        px(ctx, 28, 38, '#0f172a', 7, 5);
      } else {
        px(ctx, 9, 13 + bounce, color, 14, 11);
        px(ctx, 11, 14 + bounce, light, 10, 4);
        px(ctx, 11, 5 + bounce, color, 10, 8);
        px(ctx, 9, 3 + bounce, accent, 3, 4);
        px(ctx, 20, 3 + bounce, accent, 3, 4);
        px(ctx, 12, 8 + bounce, '#fde047', 3, 2);
        px(ctx, 17, 8 + bounce, '#fde047', 3, 2);
        px(ctx, 10, 24, '#1e293b', 5, 5);
        px(ctx, 17, 24, '#1e293b', 5, 5);

        if (enemyId === 'goblin_shaman' || enemyId === 'crypt_necro' || enemyId === 'ash_pyromancer') {
          px(ctx, 25, 6 + bounce, '#78350f', 2, 20);
          px(ctx, 24, 3 + bounce, accent, 4, 4);
          px(ctx, 25, 4 + bounce, '#ffffff', 2, 2);
        } else if (enemyId === 'corsair_gunner') {
          px(ctx, 21, 16 + bounce, '#451a03', 8, 3);
          px(ctx, 25, 14 + bounce, '#cbd5e1', 5, 2);
        } else {
          px(ctx, 24, 10 + bounce, '#cbd5e1', 3, 11);
          px(ctx, 23, 18 + bounce, accent, 5, 2);
        }
      }
    },
  );

  spriteCache.set(key, sprite);
  return sprite;
}
