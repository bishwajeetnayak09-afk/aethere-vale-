import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  CLASSES,
  ENEMY_TEMPLATES,
  expForLevel,
  ITEMS,
  NPCS,
  TIER_COLORS,
  ZONES,
} from '../data/worldData';
import {
  ActiveSkillDef,
  ItemTier,
  PlayerState,
  WorldState,
  ZoneId,
} from '../types/game';
import {
  addItemToInventory,
  getDerivedStats,
  tickMarketPrices,
  updateQuestProgressOnKill,
} from '../utils/rpgLogic';
import { getEnemySprite, getHeroSprite, getNpcSprite } from './pixelSprites';
import { getZoneMap, MAP_COLS, MAP_ROWS, TILE_SIZE, ZoneMapData } from './worldMaps';

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  exp: number;
  expToNext: number;
  level: number;
  gold: number;
  zone: ZoneId;
  cooldowns: [number, number, number, number];
  buffTimer: number;
  interactPrompt: { label: string; kind: string } | null;
  bossBar: { name: string; tier: ItemTier; hp: number; maxHp: number } | null;
  worldTimeSeconds: number;
  dayNumber: number;
  playerDead: boolean;
  objectiveHint: string;
}

export interface GameEngineHandle {
  triggerAttack: () => void;
  triggerSkill: (slot: 1 | 2 | 3 | 4) => void;
  triggerInteract: () => void;
  teleportToZone: (zone: ZoneId, tx?: number, ty?: number) => void;
  respawnPlayer: () => void;
  setTouchMoveVector: (vx: number, vy: number) => void;
}

interface GameCanvasProps {
  playerRef: React.MutableRefObject<PlayerState>;
  worldRef: React.MutableRefObject<WorldState>;
  paused: boolean;
  onHudSync: (snapshot: HudSnapshot) => void;
  onStateMutated: () => void;
  onOpenNpc: (npcId: string) => void;
  onOpenStation: (kind: 'blacksmith' | 'alchemist' | 'market' | 'waystone' | 'housing_board' | 'guild_board' | 'raid_gate') => void;
  onToast: (msg: string, tone?: 'info' | 'gold' | 'legend' | 'danger') => void;
  engineRef: React.RefObject<GameEngineHandle | null>;
}

interface ActiveEnemy {
  uid: string;
  templateId: string;
  x: number;
  y: number;
  spawnX: number;
  spawnY: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  hitFlash: number;
  windupTimer: number;
  windupMax: number;
  attackCooldown: number;
  aoeWindup: number;
  aoeX: number;
  aoeY: number;
  aoeRadius: number;
  vx: number;
  vy: number;
  wanderTimer: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
  aoeRadius?: number;
  fromEnemy?: boolean;
}

interface SlashArc {
  x: number;
  y: number;
  angle: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  big?: boolean;
}

interface ActiveNode {
  id: string;
  x: number;
  y: number;
  itemId: string;
  kind: 'ore' | 'herb';
  label: string;
  available: boolean;
  respawnTimer: number;
}

interface AmbientWalker {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  timer: number;
  shirt: string;
  hair: string;
  skin: string;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  playerRef,
  worldRef,
  paused,
  onHudSync,
  onStateMutated,
  onOpenNpc,
  onOpenStation,
  onToast,
  engineRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const simRef = useRef<{
    zoneId: ZoneId;
    map: ZoneMapData;
    enemies: ActiveEnemy[];
    nodes: ActiveNode[];
    projectiles: Projectile[];
    slashes: SlashArc[];
    particles: Particle[];
    texts: FloatingText[];
    walkers: AmbientWalker[];
    cooldowns: [number, number, number, number];
    basicAtkCd: number;
    stepTimer: number;
    buffAtkPct: number;
    buffTimer: number;
    hitstop: number;
    shake: number;
    facing: 'down' | 'up' | 'left' | 'right';
    aimAngle: number;
    walkPhase: number;
    dead: boolean;
    camX: number;
    camY: number;
    hudTimer: number;
    marketAcc: number;
  }>({
    zoneId: playerRef.current.zone,
    map: getZoneMap(playerRef.current.zone),
    enemies: [],
    nodes: [],
    projectiles: [],
    slashes: [],
    particles: [],
    texts: [],
    walkers: [],
    cooldowns: [0, 0, 0, 0],
    basicAtkCd: 0,
    stepTimer: 0,
    buffAtkPct: 0,
    buffTimer: 0,
    hitstop: 0,
    shake: 0,
    facing: 'down',
    aimAngle: 0,
    walkPhase: 0,
    dead: false,
    camX: 0,
    camY: 0,
    hudTimer: 0,
    marketAcc: 0,
  });

  const keysRef = useRef<Record<string, boolean>>({});
  const touchVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const mouseWorldRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });

  const populateZone = (zoneId: ZoneId) => {
    const map = getZoneMap(zoneId);
    const sim = simRef.current;
    sim.zoneId = zoneId;
    sim.map = map;
    sim.projectiles = [];
    sim.slashes = [];
    sim.particles = [];

    sim.enemies = map.spawns.map((sp, idx) => {
      const tmpl = ENEMY_TEMPLATES[sp.templateId];
      return {
        uid: `${zoneId}_en_${idx}`,
        templateId: sp.templateId,
        x: sp.x * TILE_SIZE + 16,
        y: sp.y * TILE_SIZE + 16,
        spawnX: sp.x * TILE_SIZE + 16,
        spawnY: sp.y * TILE_SIZE + 16,
        hp: tmpl.hp,
        maxHp: tmpl.hp,
        alive: true,
        respawnTimer: 0,
        hitFlash: 0,
        windupTimer: 0,
        windupMax: 0.45,
        attackCooldown: 0.8,
        aoeWindup: 0,
        aoeX: 0,
        aoeY: 0,
        aoeRadius: 72,
        vx: 0,
        vy: 0,
        wanderTimer: Math.random() * 2,
      };
    });

    sim.nodes = map.nodes.map((n) => ({
      id: n.id,
      x: n.x * TILE_SIZE + 16,
      y: n.y * TILE_SIZE + 16,
      itemId: n.itemId,
      kind: n.kind,
      label: n.label,
      available: true,
      respawnTimer: 0,
    }));

    // Ambient townsfolk in kingdoms
    const zoneDef = ZONES[zoneId];
    if (zoneDef.type === 'kingdom') {
      const colors = ['#38bdf8', '#f59e0b', '#34d399', '#e879f9', '#fb7185'];
      sim.walkers = Array.from({ length: 5 }, (_, i) => ({
        id: `w_${i}`,
        x: (14 + (i * 3) % 12) * TILE_SIZE,
        y: (12 + (i * 2) % 6) * TILE_SIZE,
        vx: 0,
        vy: 0,
        timer: Math.random() * 2,
        shirt: colors[i % colors.length],
        hair: i % 2 === 0 ? '#334155' : '#92400e',
        skin: '#f1c27d',
      }));
    } else {
      sim.walkers = [];
    }
  };

  const spawnBurst = (x: number, y: number, color: string, count = 10, speed = 110) => {
    const sim = simRef.current;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      sim.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        color,
        size: 2 + Math.floor(Math.random() * 3),
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
  };

  const addFloatText = (x: number, y: number, text: string, color: string, big = false) => {
    simRef.current.texts.push({
      x: x + (Math.random() - 0.5) * 14,
      y,
      vy: -36,
      text,
      color,
      life: big ? 1.15 : 0.85,
      big,
    });
  };

  const grantRewards = (expGain: number, goldGain: number, drops: { itemId: string; qty: number }[]) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const stats = getDerivedStats(p, w);

    const finalExp = Math.round(expGain * stats.expMult);
    const treasuryLvl = w.guildBuildings.find((b) => b.id === 'treasury')?.level || 1;
    const finalGold = Math.round(goldGain * (1 + (treasuryLvl - 1) * 0.1));

    p.exp += finalExp;
    p.gold += finalGold;

    let leveled = false;
    while (p.exp >= p.expToNext) {
      p.exp -= p.expToNext;
      p.level += 1;
      p.skillPoints += 1;
      p.expToNext = expForLevel(p.level);
      leveled = true;
    }

    if (leveled) {
      const newStats = getDerivedStats(p, w);
      p.maxHp = newStats.maxHp;
      p.hp = newStats.maxHp;
      p.maxMp = newStats.maxMp;
      p.mp = newStats.maxMp;
      soundEngine.playLevelUp();
      addFloatText(p.x, p.y - 26, `LEVEL ${p.level}!`, '#fbbf24', true);
      spawnBurst(p.x, p.y, '#fbbf24', 22, 160);
      onToast(`Reached Level ${p.level}! (+1 Skill Point)`, 'gold');
    }

    drops.forEach((d) => {
      p.inventory = addItemToInventory(p.inventory, d.itemId, d.qty);
      const item = ITEMS[d.itemId];
      if (item) {
        addFloatText(p.x, p.y - 40, `+${d.qty} ${item.name}`, TIER_COLORS[item.tier].hex);
      }
    });
  };

  const damageEnemy = (enemy: ActiveEnemy, rawDamage: number, knockAngle: number) => {
    if (!enemy.alive) return;
    const p = playerRef.current;
    const w = worldRef.current;
    const stats = getDerivedStats(p, w);
    const tmpl = ENEMY_TEMPLATES[enemy.templateId];

    const isCrit = Math.random() * 100 < stats.crit;
    const dmg = Math.max(1, Math.round(rawDamage * (isCrit ? 1.75 : 1) * (0.92 + Math.random() * 0.16)));

    enemy.hp -= dmg;
    enemy.hitFlash = 0.14;
    if (!tmpl.isBoss) {
      enemy.x += Math.cos(knockAngle) * 14;
      enemy.y += Math.sin(knockAngle) * 14;
    }

    soundEngine.playHit(isCrit);
    spawnBurst(enemy.x, enemy.y, isCrit ? '#fbbf24' : '#f87171', isCrit ? 14 : 7, 130);
    addFloatText(enemy.x, enemy.y - 16, isCrit ? `CRIT ${dmg}!` : `${dmg}`, isCrit ? '#fbbf24' : '#f8fafc', isCrit);

    if (isCrit) {
      simRef.current.hitstop = 0.038;
      simRef.current.shake = Math.max(simRef.current.shake, 5);
    }

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.alive = false;
      enemy.respawnTimer = tmpl.isBoss ? 45 : 14;
      simRef.current.hitstop = 0.05;
      simRef.current.shake = Math.max(simRef.current.shake, tmpl.isBoss ? 10 : 5);
      spawnBurst(enemy.x, enemy.y, tmpl.accent, 22, 160);

      // Loot rolls
      const drops: { itemId: string; qty: number }[] = [];
      const raidLvl = w.guildBuildings.find((b) => b.id === 'raid_portal')?.level || 1;
      const luckBonus = (raidLvl - 1) * 0.08;
      tmpl.drops.forEach((d) => {
        if (Math.random() <= d.chance + luckBonus) {
          drops.push({ itemId: d.itemId, qty: d.qty });
        }
      });

      grantRewards(tmpl.exp, tmpl.gold, drops);
      w.enemiesSlain += 1;

      const qRes = updateQuestProgressOnKill(w, tmpl.id);
      worldRef.current = qRes.nextWorld;
      qRes.newlyCompletedTitles.forEach((title) => {
        onToast(`Quest Completed: ${title}!`, 'gold');
        soundEngine.playAscend();
      });

      if (tmpl.isBoss) {
        worldRef.current.dungeonsCleared += 1;
        if (tmpl.id === 'raid_titan') {
          worldRef.current.lastDailyRaidDay = worldRef.current.dayNumber;
          worldRef.current.dailyRaidClears += 1;
          onToast(`DAILY RAID CLEARED! Abyssal Titan Malakor vanquished!`, 'legend');
        } else {
          onToast(`Boss Defeated: ${tmpl.name}!`, 'legend');
        }
        soundEngine.playAscend();
      }
      onStateMutated();
    }
  };

  const getNearestTargetAngle = (preferCursor = false): number => {
    const p = playerRef.current;
    const sim = simRef.current;
    if (preferCursor && mouseWorldRef.current.active) {
      return Math.atan2(mouseWorldRef.current.y - p.y, mouseWorldRef.current.x - p.x);
    }
    let bestDist = 280;
    let bestAngle = sim.aimAngle;
    sim.enemies.forEach((e) => {
      if (!e.alive) return;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        bestAngle = Math.atan2(e.y - p.y, e.x - p.x);
      }
    });
    return bestAngle;
  };

  const performBasicAttack = (preferCursor = false) => {
    const sim = simRef.current;
    if (sim.dead || pausedRef.current || sim.basicAtkCd > 0) return;

    const p = playerRef.current;
    const w = worldRef.current;
    const cls = CLASSES[p.classId];
    const stats = getDerivedStats(p, w);
    const atkMult = 1 + sim.buffAtkPct;
    const dmg = stats.atk * atkMult;
    const angle = getNearestTargetAngle(preferCursor);
    sim.aimAngle = angle;

    sim.basicAtkCd = p.classId === 'rogue' ? 0.26 : 0.36;

    if (cls.attackType === 'melee') {
      soundEngine.playSwing();
      sim.slashes.push({
        x: p.x + Math.cos(angle) * 20,
        y: p.y + Math.sin(angle) * 20,
        angle,
        radius: cls.attackRange,
        color: cls.accentColor,
        life: 0.16,
        maxLife: 0.16,
      });
      sim.enemies.forEach((e) => {
        if (!e.alive) return;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const dist = Math.hypot(dx, dy);
        const tmpl = ENEMY_TEMPLATES[e.templateId];
        if (dist <= cls.attackRange + tmpl.radius) {
          damageEnemy(e, dmg, Math.atan2(dy, dx));
        }
      });
    } else {
      soundEngine.playCast();
      sim.projectiles.push({
        x: p.x + Math.cos(angle) * 14,
        y: p.y + Math.sin(angle) * 14,
        vx: Math.cos(angle) * 420,
        vy: Math.sin(angle) * 420,
        radius: 6,
        damage: dmg,
        color: cls.primaryColor,
        life: 0.75,
      });
    }
  };

  const performSkill = (slot: 1 | 2 | 3 | 4) => {
    const sim = simRef.current;
    if (sim.dead || pausedRef.current) return;
    const p = playerRef.current;
    const w = worldRef.current;
    const cls = CLASSES[p.classId];
    const skill: ActiveSkillDef | undefined = cls.activeSkills.find((s) => s.slot === slot);
    if (!skill) return;

    const tierIdx = ['Lower', 'Higher', 'Epic', 'Unique', 'Legendary'].indexOf(p.classTier);
    const reqIdx = ['Lower', 'Higher', 'Epic', 'Unique', 'Legendary'].indexOf(skill.unlockTier);
    if (tierIdx < reqIdx) {
      onToast(`${skill.name} unlocks at ${skill.unlockTier} Class Tier.`, 'info');
      return;
    }

    const cdIdx = slot - 1;
    if (sim.cooldowns[cdIdx] > 0) return;
    if (p.mp < skill.manaCost) {
      addFloatText(p.x, p.y - 20, 'Low MP', '#38bdf8');
      return;
    }

    const stats = getDerivedStats(p, w);
    const skillRankBonus = (p.skillRanks[cls.skillTree[3]?.id] || 0) * 0.12;
    const power = stats.atk * (1 + sim.buffAtkPct) * skill.powerMult * (1 + skillRankBonus);
    const angle = getNearestTargetAngle();

    p.mp -= skill.manaCost;
    sim.cooldowns[cdIdx] = skill.cooldown;

    if (skill.type === 'melee_arc') {
      soundEngine.playSwing();
      sim.slashes.push({ x: p.x + Math.cos(angle) * 24, y: p.y + Math.sin(angle) * 24, angle, radius: 74, color: skill.color, life: 0.22, maxLife: 0.22 });
      sim.enemies.forEach((e) => {
        if (!e.alive) return;
        const dist = Math.hypot(e.x - p.x, e.y - p.y);
        if (dist <= 88) damageEnemy(e, power, Math.atan2(e.y - p.y, e.x - p.x));
      });
    } else if (skill.type === 'projectile') {
      soundEngine.playCast();
      sim.projectiles.push({
        x: p.x + Math.cos(angle) * 16,
        y: p.y + Math.sin(angle) * 16,
        vx: Math.cos(angle) * 460,
        vy: Math.sin(angle) * 460,
        radius: 10,
        damage: power,
        color: skill.color,
        life: 0.9,
        aoeRadius: 68,
      });
    } else if (skill.type === 'dash') {
      soundEngine.playSwing();
      const dashDist = 110;
      const targetX = p.x + Math.cos(angle) * dashDist;
      const targetY = p.y + Math.sin(angle) * dashDist;
      if (!isSolidAt(targetX, targetY, sim.map)) {
        p.x = targetX;
        p.y = targetY;
      }
      spawnBurst(p.x, p.y, skill.color, 16, 150);
      sim.enemies.forEach((e) => {
        if (!e.alive) return;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 84) {
          damageEnemy(e, power, angle);
        }
      });
    } else if (skill.type === 'aoe_self') {
      soundEngine.playCast();
      sim.shake = Math.max(sim.shake, 7);
      spawnBurst(p.x, p.y, skill.color, 26, 200);
      sim.slashes.push({ x: p.x, y: p.y, angle: 0, radius: 112, color: skill.color, life: 0.28, maxLife: 0.28 });
      sim.enemies.forEach((e) => {
        if (!e.alive) return;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 125) {
          damageEnemy(e, power, Math.atan2(e.y - p.y, e.x - p.x));
        }
      });
      if (p.classId === 'healer') {
        const healAmt = Math.round(stats.maxHp * 0.15);
        p.hp = Math.min(stats.maxHp, p.hp + healAmt);
        addFloatText(p.x, p.y - 24, `+${healAmt} HP`, '#4ade80');
      }
      if (p.classId === 'rogue') {
        sim.buffAtkPct = 0.3;
        sim.buffTimer = 8;
      }
    } else if (skill.type === 'heal') {
      soundEngine.playHeal();
      const healAmt = Math.round(stats.maxHp * skill.powerMult * (1 + skillRankBonus));
      p.hp = Math.min(stats.maxHp, p.hp + healAmt);
      spawnBurst(p.x, p.y, '#4ade80', 18, 120);
      addFloatText(p.x, p.y - 24, `+${healAmt} HP`, '#4ade80', true);
    } else if (skill.type === 'buff') {
      soundEngine.playHeal();
      const healAmt = Math.round(stats.maxHp * skill.powerMult);
      p.hp = Math.min(stats.maxHp, p.hp + healAmt);
      sim.buffAtkPct = p.classId === 'warrior' ? 0.4 : 0.35;
      sim.buffTimer = 9;
      spawnBurst(p.x, p.y, '#fbbf24', 20, 140);
      addFloatText(p.x, p.y - 24, `BLESSING +ATK! +${healAmt}`, '#fbbf24', true);
    }
  };

  const findNearestInteractable = () => {
    const p = playerRef.current;
    const w = worldRef.current;
    const sim = simRef.current;
    let best: { dist: number; label: string; kind: string; action: () => void } | null = null;

    const consider = (dist: number, maxDist: number, label: string, kind: string, action: () => void) => {
      if (dist <= maxDist && (!best || dist < best.dist)) {
        best = { dist, label, kind, action };
      }
    };

    // NPCs in zone (plus Married Spouse inside Housing!)
    Object.values(NPCS).forEach((npc) => {
      const inZone = npc.zone === sim.zoneId || (sim.zoneId === 'housing' && w.marriedNpcId === npc.id);
      if (!inZone) return;
      const nx = (sim.zoneId === 'housing' ? 23 : npc.homeX) * TILE_SIZE + 16;
      const ny = (sim.zoneId === 'housing' ? 12 : npc.homeY) * TILE_SIZE + 16;
      const d = Math.hypot(p.x - nx, p.y - ny);
      consider(d, 64, `Talk to ${npc.name}`, 'npc', () => onOpenNpc(npc.id));
    });

    // Stations
    sim.map.stations.forEach((st) => {
      const sx = st.x * TILE_SIZE + 16;
      const sy = st.y * TILE_SIZE + 16;
      consider(Math.hypot(p.x - sx, p.y - sy), 62, st.label, 'station', () => onOpenStation(st.kind));
    });

    // Portals
    sim.map.portals.forEach((pt) => {
      const px = pt.x * TILE_SIZE + 16;
      const py = pt.y * TILE_SIZE + 16;
      consider(Math.hypot(p.x - px, p.y - py), 58, pt.label, 'portal', () => {
        teleportToZone(pt.targetZone, pt.targetX, pt.targetY);
      });
    });

    // Resource Nodes
    sim.nodes.forEach((node) => {
      if (!node.available) return;
      consider(Math.hypot(p.x - node.x, p.y - node.y), 54, `Gather ${node.label}`, 'node', () => {
        node.available = false;
        node.respawnTimer = 25;
        const qty = 1 + (Math.random() < 0.35 ? 1 : 0);
        p.inventory = addItemToInventory(p.inventory, node.itemId, qty);
        const prof = node.kind === 'ore' ? p.professions.blacksmith : p.professions.alchemist;
        prof.exp += 18;
        if (prof.exp >= prof.level * 100) {
          prof.exp -= prof.level * 100;
          prof.level += 1;
          onToast(`${node.kind === 'ore' ? 'Blacksmith' : 'Alchemist'} Lv ${prof.level}!`, 'gold');
        }
        soundEngine.playCraft();
        spawnBurst(node.x, node.y, node.kind === 'ore' ? '#fbbf24' : '#4ade80', 12, 95);
        addFloatText(node.x, node.y - 16, `+${qty} ${ITEMS[node.itemId]?.name || 'Material'}`, '#34d399');
        onStateMutated();
      });
    });

    return best as { dist: number; label: string; kind: string; action: () => void } | null;
  };

  const teleportToZone = (zoneId: ZoneId, tx = 20, ty = 15) => {
    const p = playerRef.current;
    p.zone = zoneId;
    p.x = tx * TILE_SIZE + 16;
    p.y = ty * TILE_SIZE + 16;
    if (!p.discoveredWaystones.includes(zoneId) && ZONES[zoneId].hasWaystone) {
      p.discoveredWaystones.push(zoneId);
    }
    populateZone(zoneId);
    soundEngine.playCast();
    onToast(`Entered ${ZONES[zoneId].name}`, 'info');
    onStateMutated();
  };

  const respawnPlayer = () => {
    const p = playerRef.current;
    const stats = getDerivedStats(p, worldRef.current);
    p.hp = stats.maxHp;
    p.mp = stats.maxMp;
    simRef.current.dead = false;
    teleportToZone('solgard', 20, 14);
  };

  useImperativeHandle(engineRef, () => ({
    triggerAttack: performBasicAttack,
    triggerSkill: performSkill,
    triggerInteract: () => {
      const target = findNearestInteractable();
      if (target) target.action();
    },
    teleportToZone,
    respawnPlayer,
    setTouchMoveVector: (vx: number, vy: number) => {
      touchVecRef.current = { x: vx, y: vy };
    },
  }));

  function isSolidAt(px: number, py: number, map: ZoneMapData): boolean {
    const col = Math.floor(px / TILE_SIZE);
    const row = Math.floor(py / TILE_SIZE);
    if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) return true;
    const t = map.tiles[row][col];
    return t === 'wall' || t === 'water' || t === 'lava';
  }

  useEffect(() => {
    populateZone(playerRef.current.zone);

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright' || k === ' ') {
        e.preventDefault();
      }
      keysRef.current[k] = true;

      if (pausedRef.current) return;

      if (k === ' ') {
        performBasicAttack(false);
      } else if (k === '1') {
        performSkill(1);
      } else if (k === '2') {
        performSkill(2);
      } else if (k === '3') {
        performSkill(3);
      } else if (k === '4') {
        performSkill(4);
      } else if (k === 'e') {
        const target = findNearestInteractable();
        if (target) target.action();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    const onBlur = () => {
      keysRef.current = {};
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) {
        canvas.width = Math.floor(cw * dpr);
        canvas.height = Math.floor(ch * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const sim = simRef.current;
      const p = playerRef.current;
      const w = worldRef.current;

      if (p.zone !== sim.zoneId) {
        populateZone(p.zone);
      }

      const stats = getDerivedStats(p, w);

      // === SIMULATION UPDATE ===
      if (!pausedRef.current) {
        if (sim.hitstop > 0) {
          sim.hitstop -= dt;
        } else if (!sim.dead) {
          // Real-time World Clock & Market Prices
          w.worldTimeSeconds += dt * 4; // 1 game hour every 15 real seconds
          if (w.worldTimeSeconds >= 1440) {
            w.worldTimeSeconds -= 1440;
            w.dayNumber += 1;
            // Daily Homestead & Spouse perks
            const hasPlanter = w.housingSlots.some((s) => s.furnitureId === 'furn_garden');
            if (hasPlanter) {
              p.inventory = addItemToInventory(p.inventory, 'moonbloom', 2);
              onToast('New Day! Your Homestead Planter yielded 2 Moonbloom.', 'gold');
            }
            if (w.marriedNpcId && w.lastSpouseGiftDay < w.dayNumber) {
              w.lastSpouseGiftDay = w.dayNumber;
              if (w.marriedNpcId === 'lyra') p.inventory = addItemToInventory(p.inventory, 'greater_hp_pot', 1);
              if (w.marriedNpcId === 'seraphina') p.gold += 80;
              onToast(`Day ${w.dayNumber}: ${NPCS[w.marriedNpcId]?.name || 'Your spouse'} left a morning gift for you!`, 'gold');
            }
          }

          sim.marketAcc += dt;
          if (sim.marketAcc >= 18) {
            sim.marketAcc = 0;
            w.marketPrices = tickMarketPrices(w.marketPrices);
          }

          // Cooldowns & Regen
          sim.basicAtkCd = Math.max(0, sim.basicAtkCd - dt);
          for (let i = 0; i < 4; i++) sim.cooldowns[i] = Math.max(0, sim.cooldowns[i] - dt);
          if (sim.buffTimer > 0) {
            sim.buffTimer -= dt;
            if (sim.buffTimer <= 0) sim.buffAtkPct = 0;
          }
          p.hp = Math.min(stats.maxHp, p.hp + stats.hpRegenPerSec * dt);
          p.mp = Math.min(stats.maxMp, p.mp + stats.mpRegenPerSec * dt);
          p.maxHp = stats.maxHp;
          p.maxMp = stats.maxMp;

          // Movement (Keyboard + Touch Joystick)
          let mx = touchVecRef.current.x;
          let my = touchVecRef.current.y;
          const keys = keysRef.current;
          if (keys['w'] || keys['arrowup']) my -= 1;
          if (keys['s'] || keys['arrowdown']) my += 1;
          if (keys['a'] || keys['arrowleft']) mx -= 1;
          if (keys['d'] || keys['arrowright']) mx += 1;

          const mag = Math.hypot(mx, my);
          if (mag > 0.08) {
            const scale = mag > 1 ? 1 / mag : 1;
            const vx = mx * scale;
            const vy = my * scale;
            const nx = p.x + vx * stats.speed * dt;
            const ny = p.y + vy * stats.speed * dt;
            if (!isSolidAt(nx, p.y, sim.map)) p.x = nx;
            if (!isSolidAt(p.x, ny, sim.map)) p.y = ny;

            if (Math.abs(vx) > Math.abs(vy)) {
              sim.facing = vx > 0 ? 'right' : 'left';
            } else {
              sim.facing = vy > 0 ? 'down' : 'up';
            }
            sim.aimAngle = Math.atan2(vy, vx);
            sim.walkPhase += dt * 9;
            sim.stepTimer -= dt;
            if (sim.stepTimer <= 0) {
              sim.stepTimer = 0.28;
              soundEngine.playStep();
            }
          }

          // Projectiles
          for (let i = sim.projectiles.length - 1; i >= 0; i--) {
            const pr = sim.projectiles[i];
            pr.x += pr.vx * dt;
            pr.y += pr.vy * dt;
            pr.life -= dt;

            let hit = pr.life <= 0 || isSolidAt(pr.x, pr.y, sim.map);

            if (!hit && !pr.fromEnemy) {
              for (const e of sim.enemies) {
                if (!e.alive) continue;
                const tmpl = ENEMY_TEMPLATES[e.templateId];
                if (Math.hypot(e.x - pr.x, e.y - pr.y) <= pr.radius + tmpl.radius) {
                  if (pr.aoeRadius) {
                    spawnBurst(pr.x, pr.y, pr.color, 18, 160);
                    sim.enemies.forEach((other) => {
                      if (other.alive && Math.hypot(other.x - pr.x, other.y - pr.y) <= pr.aoeRadius!) {
                        damageEnemy(other, pr.damage, Math.atan2(other.y - pr.y, other.x - pr.x));
                      }
                    });
                  } else {
                    damageEnemy(e, pr.damage, Math.atan2(pr.vy, pr.vx));
                  }
                  hit = true;
                  break;
                }
              }
            } else if (!hit && pr.fromEnemy) {
              if (Math.hypot(p.x - pr.x, p.y - pr.y) <= pr.radius + 14) {
                const taken = Math.max(2, Math.round(pr.damage - stats.def * 0.5));
                p.hp -= taken;
                soundEngine.playHurt();
                sim.shake = Math.max(sim.shake, 5);
                addFloatText(p.x, p.y - 20, `-${taken}`, '#ef4444');
                if (p.hp <= 0) {
                  p.hp = 0;
                  sim.dead = true;
                }
                hit = true;
              }
            }
            if (hit) sim.projectiles.splice(i, 1);
          }

          // Enemies AI
          sim.enemies.forEach((e) => {
            const tmpl = ENEMY_TEMPLATES[e.templateId];
            if (!e.alive) {
              e.respawnTimer -= dt;
              if (e.respawnTimer <= 0) {
                e.alive = true;
                e.hp = e.maxHp;
                e.x = e.spawnX;
                e.y = e.spawnY;
              }
              return;
            }
            e.hitFlash = Math.max(0, e.hitFlash - dt);
            e.attackCooldown = Math.max(0, e.attackCooldown - dt);

            const distToPlayer = Math.hypot(p.x - e.x, p.y - e.y);

            // Boss Telegraphed AoE Slam
            if (tmpl.isBoss && e.aoeWindup > 0) {
              e.aoeWindup -= dt;
              if (e.aoeWindup <= 0) {
                spawnBurst(e.aoeX, e.aoeY, '#c084fc', 26, 200);
                sim.shake = Math.max(sim.shake, 9);
                if (Math.hypot(p.x - e.aoeX, p.y - e.aoeY) <= e.aoeRadius) {
                  const taken = Math.max(6, Math.round(tmpl.atk * 1.45 - stats.def * 0.5));
                  p.hp -= taken;
                  soundEngine.playHurt();
                  addFloatText(p.x, p.y - 22, `-${taken}`, '#fb7185', true);
                  if (p.hp <= 0) {
                    p.hp = 0;
                    sim.dead = true;
                  }
                }
              }
              return;
            }

            // Windup attack
            if (e.windupTimer > 0) {
              e.windupTimer -= dt;
              if (e.windupTimer <= 0) {
                if (distToPlayer <= tmpl.radius + 40) {
                  const taken = Math.max(1, Math.round(tmpl.atk - stats.def * 0.55));
                  p.hp -= taken;
                  soundEngine.playHurt();
                  sim.shake = Math.max(sim.shake, 4);
                  addFloatText(p.x, p.y - 18, `-${taken}`, '#ef4444');
                  if (p.hp <= 0) {
                    p.hp = 0;
                    sim.dead = true;
                  }
                }
                e.attackCooldown = tmpl.isBoss ? 1.4 : 1.15;
              }
              return;
            }

            if (distToPlayer < (tmpl.isBoss ? 310 : 220)) {
              if (tmpl.isBoss && e.attackCooldown <= 0 && Math.random() < 0.025) {
                e.aoeWindup = 1.05;
                e.aoeX = p.x;
                e.aoeY = p.y;
                e.aoeRadius = 78;
                e.attackCooldown = 3.2;
                return;
              }

              if (distToPlayer <= tmpl.radius + 26 && e.attackCooldown <= 0) {
                e.windupTimer = 0.42;
                e.windupMax = 0.42;
              } else if (distToPlayer > tmpl.radius + 20) {
                const ang = Math.atan2(p.y - e.y, p.x - e.x);
                const nx = e.x + Math.cos(ang) * tmpl.speed * dt;
                const ny = e.y + Math.sin(ang) * tmpl.speed * dt;
                if (!isSolidAt(nx, e.y, sim.map)) e.x = nx;
                if (!isSolidAt(e.x, ny, sim.map)) e.y = ny;
              }
            } else {
              // Gentle patrol
              e.wanderTimer -= dt;
              if (e.wanderTimer <= 0) {
                e.wanderTimer = 1.8 + Math.random() * 2;
                const ang = Math.random() * Math.PI * 2;
                e.vx = Math.cos(ang) * 26;
                e.vy = Math.sin(ang) * 26;
              }
              const nx = e.x + e.vx * dt;
              const ny = e.y + e.vy * dt;
              if (Math.hypot(nx - e.spawnX, ny - e.spawnY) < 85 && !isSolidAt(nx, ny, sim.map)) {
                e.x = nx;
                e.y = ny;
              }
            }
          });

          // Resource node respawns
          sim.nodes.forEach((n) => {
            if (!n.available) {
              n.respawnTimer -= dt;
              if (n.respawnTimer <= 0) n.available = true;
            }
          });

          // Ambient Walkers
          sim.walkers.forEach((wk) => {
            wk.timer -= dt;
            if (wk.timer <= 0) {
              wk.timer = 1.5 + Math.random() * 2.5;
              const a = Math.random() * Math.PI * 2;
              wk.vx = Math.cos(a) * 32;
              wk.vy = Math.sin(a) * 32;
            }
            const nx = wk.x + wk.vx * dt;
            const ny = wk.y + wk.vy * dt;
            if (!isSolidAt(nx, ny, sim.map)) {
              wk.x = nx;
              wk.y = ny;
            } else {
              wk.vx *= -1;
              wk.vy *= -1;
            }
          });
        }

        // Particles & Texts
        for (let i = sim.slashes.length - 1; i >= 0; i--) {
          sim.slashes[i].life -= dt;
          if (sim.slashes[i].life <= 0) sim.slashes.splice(i, 1);
        }
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const pt = sim.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          if (pt.life <= 0) sim.particles.splice(i, 1);
        }
        for (let i = sim.texts.length - 1; i >= 0; i--) {
          const tx = sim.texts[i];
          tx.y += tx.vy * dt;
          tx.life -= dt;
          if (tx.life <= 0) sim.texts.splice(i, 1);
        }
        sim.shake = Math.max(0, sim.shake - dt * 22);
      }

      // === RENDER ===
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = false;

      const worldW = MAP_COLS * TILE_SIZE;
      const worldH = MAP_ROWS * TILE_SIZE;
      const targetCamX = Math.max(0, Math.min(worldW - cw, p.x - cw / 2));
      const targetCamY = Math.max(0, Math.min(worldH - ch, p.y - ch / 2));
      sim.camX = worldW <= cw ? -(cw - worldW) / 2 : targetCamX;
      sim.camY = worldH <= ch ? -(ch - worldH) / 2 : targetCamY;

      const shakeX = sim.shake > 0 ? (Math.random() - 0.5) * sim.shake * 2 : 0;
      const shakeY = sim.shake > 0 ? (Math.random() - 0.5) * sim.shake * 2 : 0;

      ctx.fillStyle = '#090d14';
      ctx.fillRect(0, 0, cw, ch);

      ctx.translate(-Math.round(sim.camX + shakeX), -Math.round(sim.camY + shakeY));

      const zoneDef = ZONES[sim.zoneId];
      const timeSec = now / 1000;

      // Draw Tiles
      for (let r = 0; r < MAP_ROWS; r++) {
        for (let c = 0; c < MAP_COLS; c++) {
          const t = sim.map.tiles[r][c];
          const tx = c * TILE_SIZE;
          const ty = r * TILE_SIZE;
          const checker = (r + c) % 2 === 0;

          if (t === 'ground') {
            ctx.fillStyle = zoneDef.groundColor;
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            if (checker) {
              ctx.fillStyle = 'rgba(255,255,255,0.03)';
              ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            }
          } else if (t === 'path') {
            ctx.fillStyle = '#786248';
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = checker ? '#69533b' : '#856e52';
            ctx.fillRect(tx + 4, ty + 4, 8, 6);
          } else if (t === 'floor') {
            ctx.fillStyle = zoneDef.accentTileColor;
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            ctx.strokeStyle = 'rgba(0,0,0,0.22)';
            ctx.strokeRect(tx + 0.5, ty + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
          } else if (t === 'carpet') {
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = '#991b1b';
            ctx.fillRect(tx + 4, ty + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          } else if (t === 'wall') {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = '#334155';
            ctx.fillRect(tx + 2, ty + 2, TILE_SIZE - 4, 14);
          } else if (t === 'water') {
            ctx.fillStyle = '#0369a1';
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            const wave = Math.sin(timeSec * 3 + c) * 3;
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(tx + 6 + wave, ty + 12, 12, 2);
          } else if (t === 'lava') {
            ctx.fillStyle = '#991b1b';
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = Math.sin(timeSec * 4 + r + c) > 0 ? '#f97316' : '#fbbf24';
            ctx.fillRect(tx + 8, ty + 8, 12, 10);
          }
        }
      }

      // Draw Placed Housing Furniture inside Player Homestead
      if (sim.zoneId === 'housing') {
        const slotPositions = [
          { x: 14, y: 11 },
          { x: 17, y: 11 },
          { x: 23, y: 11 },
          { x: 26, y: 11 },
          { x: 14, y: 17 },
          { x: 26, y: 17 },
        ];
        w.housingSlots.forEach((slot, i) => {
          if (!slot.furnitureId || !slotPositions[i]) return;
          const pos = slotPositions[i];
          const fx = pos.x * TILE_SIZE;
          const fy = pos.y * TILE_SIZE;
          const item = ITEMS[slot.furnitureId];
          ctx.fillStyle = item?.color || '#f59e0b';
          ctx.fillRect(fx + 4, fy + 4, 24, 24);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(fx + 8, fy + 8, 16, 16);
          ctx.fillStyle = '#fef08a';
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(item?.name.split(' ')[0] || 'Decor', fx + 16, fy - 2);
        });
      }

      // Draw Portals
      sim.map.portals.forEach((pt) => {
        const px = pt.x * TILE_SIZE + 16;
        const py = pt.y * TILE_SIZE + 16;
        const pulse = 14 + Math.sin(timeSec * 4) * 3;
        ctx.fillStyle = `${pt.color}44`;
        ctx.beginPath();
        ctx.arc(px, py, pulse + 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pt.label, px, py - 22);
      });

      // Draw Stations
      sim.map.stations.forEach((st) => {
        const sx = st.x * TILE_SIZE;
        const sy = st.y * TILE_SIZE;
        ctx.fillStyle =
          st.kind === 'blacksmith' ? '#ea580c' :
          st.kind === 'alchemist' ? '#10b981' :
          st.kind === 'market' ? '#eab308' :
          st.kind === 'waystone' ? '#38bdf8' : '#a78bfa';
        ctx.fillRect(sx + 4, sy + 4, 24, 24);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(sx + 8, sy + 8, 16, 16);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(st.label, sx + 16, sy - 4);
      });

      // Draw Resource Nodes
      sim.nodes.forEach((n) => {
        if (!n.available) return;
        ctx.fillStyle = n.kind === 'ore' ? '#64748b' : '#15803d';
        ctx.beginPath();
        ctx.arc(n.x, n.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ITEMS[n.itemId]?.color || '#fbbf24';
        ctx.fillRect(n.x - 4, n.y - 4, 8, 8);
      });

      // Draw Ambient Walkers
      const animFrame = (Math.floor(timeSec * 3) % 2) as 0 | 1;
      sim.walkers.forEach((wk) => {
        const spr = getNpcSprite(wk.id, wk.shirt, wk.hair, wk.skin, 'human', animFrame);
        ctx.drawImage(spr, Math.round(wk.x - 16), Math.round(wk.y - 16), 32, 32);
      });

      // Draw Named NPCs
      Object.values(NPCS).forEach((npc) => {
        const inZone = npc.zone === sim.zoneId || (sim.zoneId === 'housing' && w.marriedNpcId === npc.id);
        if (!inZone) return;
        const nx = (sim.zoneId === 'housing' ? 23 : npc.homeX) * TILE_SIZE + 16;
        const ny = (sim.zoneId === 'housing' ? 12 : npc.homeY) * TILE_SIZE + 16;
        const spr = getNpcSprite(npc.id, npc.shirtColor, npc.hairColor, npc.skinColor, npc.race, animFrame);
        ctx.drawImage(spr, Math.round(nx - 16), Math.round(ny - 16), 32, 32);

        ctx.fillStyle = w.marriedNpcId === npc.id ? '#fb7185' : '#fde047';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        const tag = w.marriedNpcId === npc.id ? `♥ ${npc.name}` : npc.name;
        ctx.fillText(tag, nx, ny - 20);
      });

      // Draw Enemies & Telegraphs
      let activeBoss: HudSnapshot['bossBar'] = null;
      sim.enemies.forEach((e) => {
        if (!e.alive) return;
        const tmpl = ENEMY_TEMPLATES[e.templateId];

        if (tmpl.isBoss) {
          activeBoss = { name: tmpl.name, tier: tmpl.tier, hp: Math.max(0, e.hp), maxHp: e.maxHp };
        }

        // Boss AoE Telegraph Ring
        if (e.aoeWindup > 0) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
          ctx.beginPath();
          ctx.arc(e.aoeX, e.aoeY, e.aoeRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Melee windup ring
        if (e.windupTimer > 0) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, tmpl.radius + 8, 0, Math.PI * 2);
          ctx.stroke();
        }

        const size = tmpl.isBoss ? 48 : 32;
        const spr = getEnemySprite(e.templateId, tmpl.color, tmpl.accent, !!tmpl.isBoss, animFrame);
        ctx.drawImage(spr, Math.round(e.x - size / 2), Math.round(e.y - size / 2), size, size);

        if (e.hitFlash > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fillRect(Math.round(e.x - size / 2), Math.round(e.y - size / 2), size, size);
        }

        // HP Bar
        const bw = tmpl.isBoss ? 44 : 28;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(e.x - bw / 2, e.y - size / 2 - 8, bw, 4);
        ctx.fillStyle = TIER_COLORS[tmpl.tier].hex;
        ctx.fillRect(e.x - bw / 2, e.y - size / 2 - 8, bw * Math.max(0, e.hp / e.maxHp), 4);
      });

      // Draw Player Hero
      const pFrame = (Math.floor(sim.walkPhase) % 2) as 0 | 1;
      const heroSpr = getHeroSprite(p.race, p.classId, p.classTier, pFrame, sim.facing);
      if (sim.buffTimer > 0) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.drawImage(heroSpr, Math.round(p.x - 16), Math.round(p.y - 16), 32, 32);

      // Slashes
      sim.slashes.forEach((sl) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sl.life / sl.maxLife);
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        if (sl.radius > 90) {
          ctx.arc(sl.x, sl.y, sl.radius, 0, Math.PI * 2);
        } else {
          ctx.arc(sl.x, sl.y, sl.radius * 0.7, sl.angle - 0.85, sl.angle + 0.85);
        }
        ctx.stroke();
        ctx.restore();
      });

      // Projectiles
      sim.projectiles.forEach((pr) => {
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      });

      // Particles
      sim.particles.forEach((pt) => {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      });
      ctx.globalAlpha = 1;

      // Floating Damage / Info Texts
      sim.texts.forEach((tx) => {
        ctx.globalAlpha = Math.min(1, tx.life * 1.4);
        ctx.font = tx.big ? 'bold 14px monospace' : 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000000';
        ctx.fillText(tx.text, Math.round(tx.x) + 1, Math.round(tx.y) + 1);
        ctx.fillStyle = tx.color;
        ctx.fillText(tx.text, Math.round(tx.x), Math.round(tx.y));
      });
      ctx.globalAlpha = 1;

      // First-Minute Visual Objective Compass Arrow around hero
      let guideTarget: { x: number; y: number } | null = null;
      let objectiveHint = 'Explore kingdoms, craft gear, or enter Dungeons & Daily Raid (M)';

      if (w.enemiesSlain < 4) {
        objectiveHint = `Hunt nearby monsters (${w.enemiesSlain}/4) — Attack with Space / Tap`;
        let bestD = Infinity;
        sim.enemies.forEach((e) => {
          if (!e.alive) return;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bestD) {
            bestD = d;
            guideTarget = { x: e.x, y: e.y };
          }
        });
      } else if (p.classTier === 'Lower') {
        const warrenDone = w.activeQuests['ascend_higher']?.completed || w.activeQuests['ascend_higher']?.claimed;
        if (!warrenDone) {
          objectiveHint =
            sim.zoneId === 'dungeon_warren'
              ? `Defeat Goblins & Warlord Skrag (${w.activeQuests['ascend_higher']?.progress || 0}/5)`
              : p.level < 4
              ? `Reach Lv 4 (${p.level}/4) & enter Goblin Warren for Higher Class`
              : 'Enter Goblin Warren to complete Higher Class Ascension Trial';
          const portal = sim.map.portals.find((pt) => pt.targetZone === 'dungeon_warren');
          if (portal) guideTarget = { x: portal.x * TILE_SIZE + 16, y: portal.y * TILE_SIZE + 16 };
        } else {
          objectiveHint = 'Open Class (K) to Ascend to Higher Rank!';
        }
      }

      if (guideTarget && !sim.dead) {
        const ang = Math.atan2(guideTarget.y - p.y, guideTarget.x - p.x);
        const dist = Math.hypot(guideTarget.x - p.x, guideTarget.y - p.y);
        if (dist > 48) {
          const ax = p.x + Math.cos(ang) * 34;
          const ay = p.y + Math.sin(ang) * 34;
          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(ang);
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.lineTo(-4, -5);
          ctx.lineTo(-2, 0);
          ctx.lineTo(-4, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore();

      // Day/Night subtle atmospheric tint (never obscures gameplay!)
      const hour = w.worldTimeSeconds / 60;
      if (hour >= 20 || hour < 5) {
        ctx.fillStyle = 'rgba(10, 15, 38, 0.22)';
        ctx.fillRect(0, 0, cw, ch);
      } else if (hour >= 17 && hour < 20) {
        ctx.fillStyle = 'rgba(180, 83, 9, 0.08)';
        ctx.fillRect(0, 0, cw, ch);
      }

      // Sync HUD at ~15Hz
      sim.hudTimer += dt;
      if (sim.hudTimer >= 0.07) {
        sim.hudTimer = 0;
        const near = findNearestInteractable();
        onHudSync({
          hp: Math.round(p.hp),
          maxHp: stats.maxHp,
          mp: Math.round(p.mp),
          maxMp: stats.maxMp,
          exp: Math.round(p.exp),
          expToNext: p.expToNext,
          level: p.level,
          gold: p.gold,
          zone: p.zone,
          cooldowns: [...sim.cooldowns] as [number, number, number, number],
          buffTimer: sim.buffTimer,
          interactPrompt: near ? { label: near.label, kind: near.kind } : null,
          bossBar: activeBoss,
          worldTimeSeconds: w.worldTimeSeconds,
          dayNumber: w.dayNumber,
          playerDead: sim.dead,
          objectiveHint,
        });
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sim = simRef.current;
    mouseWorldRef.current = {
      x: e.clientX - rect.left + sim.camX,
      y: e.clientY - rect.top + sim.camY,
      active: e.pointerType === 'mouse',
    };
    performBasicAttack(e.pointerType === 'mouse');
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== 'mouse') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sim = simRef.current;
    mouseWorldRef.current = {
      x: e.clientX - rect.left + sim.camX,
      y: e.clientY - rect.top + sim.camY,
      active: true,
    };
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      className="w-full h-full block pixelated cursor-crosshair"
    />
  );
};
