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
  addFactionGuildXp,
  addItemToInventory,
  damagePlayerDurability,
  evaluateGuardEntry,
  findZoneRoute,
  getDayPhaseInfo,
  getDerivedStats,
  getDurabilityRatio,
  getHighestGuildRank,
  getNpcScheduleStatus,
  getPlayerPowerAndAuthority,
  isBuildingLockedByRaid,
  maybeUpdateWorldEvent,
  tickMarketPrices,
  updateQuestProgressOnKill,
} from '../utils/rpgLogic';
import { getEnemySprite, getHeroSprite, getMountSprite, getNpcSprite } from './pixelSprites';
import { getZoneMap, MAP_COLS, MAP_ROWS, TILE_SIZE, ZoneMapData, ZoneStation } from './worldMaps';
import { GUILD_RANK_ORDER } from '../data/worldData';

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
  dodgeCooldown: number;
  buffTimer: number;
  interactPrompt: { label: string; kind: string } | null;
  bossBar: { name: string; tier: ItemTier; hp: number; maxHp: number } | null;
  worldTimeSeconds: number;
  dayNumber: number;
  playerDead: boolean;
  objectiveHint: string;
  mounted: boolean;
  mountType: PlayerState['mount'];
  minDurabilityPct: number;
  worldEvent: WorldState['worldEvent'];
}

export interface GameEngineHandle {
  triggerAttack: () => void;
  triggerSkill: (slot: 1 | 2 | 3 | 4) => void;
  triggerDodge: () => void;
  triggerInteract: () => void;
  teleportToZone: (zone: ZoneId, tx?: number, ty?: number) => void;
  respawnPlayer: (inPlace?: boolean) => void;
  setTouchMoveVector: (vx: number, vy: number) => void;
}

interface GameCanvasProps {
  playerRef: React.MutableRefObject<PlayerState>;
  worldRef: React.MutableRefObject<WorldState>;
  paused: boolean;
  onHudSync: (snapshot: HudSnapshot) => void;
  onStateMutated: () => void;
  onOpenNpc: (npcId: string) => void;
  onOpenStation: (kind: ZoneStation['kind']) => void;
  onGuardGateChallenge?: (portalTarget: { targetZone: ZoneId; targetX: number; targetY: number; label: string }) => void;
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
  chargeWindup: number;
  chargeDash: number;
  chargeAngle: number;
  chargeHitDealt: boolean;
  bossEnraged: boolean;
  bossVolleyCd: number;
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

interface NpcMotionState {
  x: number;
  y: number;
  dir: 1 | -1;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  axis: 'x' | 'y';
  speed: number;
  pauseTimer: number;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  playerRef,
  worldRef,
  paused,
  onHudSync,
  onStateMutated,
  onOpenNpc,
  onOpenStation,
  onGuardGateChallenge,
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
    npcMotion: Record<string, NpcMotionState>;
    cooldowns: [number, number, number, number];
    dodgeCooldown: number;
    dodgeTimer: number;
    dodgeAngle: number;
    invulnTimer: number;
    trapDamageCd: number;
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
    npcMotion: {},
    cooldowns: [0, 0, 0, 0],
    dodgeCooldown: 0,
    dodgeTimer: 0,
    dodgeAngle: 0,
    invulnTimer: 0,
    trapDamageCd: 0,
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
        aoeRadius: 76,
        chargeWindup: 0,
        chargeDash: 0,
        chargeAngle: 0,
        chargeHitDealt: false,
        bossEnraged: false,
        bossVolleyCd: 2.5,
        vx: 0,
        vy: 0,
        wanderTimer: Math.random() * 2,
      };
    });

    // Dynamic World Event Spawns (Monster Raid waves & Ultra-Rare Abyss Raid)
    const ev = worldRef.current.worldEvent;
    const addDynamicSpawn = (uid: string, templateId: string, tx: number, ty: number) => {
      const tmpl = ENEMY_TEMPLATES[templateId];
      if (!tmpl) return;
      sim.enemies.push({
        uid,
        templateId,
        x: tx * TILE_SIZE + 16,
        y: ty * TILE_SIZE + 16,
        spawnX: tx * TILE_SIZE + 16,
        spawnY: ty * TILE_SIZE + 16,
        hp: tmpl.hp,
        maxHp: tmpl.hp,
        alive: true,
        respawnTimer: 999999,
        hitFlash: 0,
        windupTimer: 0,
        windupMax: 0.45,
        attackCooldown: 0.8,
        aoeWindup: 0,
        aoeX: 0,
        aoeY: 0,
        aoeRadius: 78,
        chargeWindup: 0,
        chargeDash: 0,
        chargeAngle: 0,
        chargeHitDealt: false,
        bossEnraged: false,
        bossVolleyCd: 2.4,
        vx: 0,
        vy: 0,
        wanderTimer: Math.random() * 2,
      });
    };

    if (ev?.active && ev.kind === 'monster_raid' && ev.targetZone === zoneId && ev.raidWavesRemaining > 0) {
      const bossWave = ev.raidWavesRemaining === 1;
      addDynamicSpawn('raid_invader_1', 'direwolf', 36, 46);
      addDynamicSpawn('raid_invader_2', 'goblin_archer', 52, 46);
      addDynamicSpawn('raid_invader_3', 'rock_golem', 58, 36);
      addDynamicSpawn('raid_invader_4', bossWave ? 'orc_warlord' : 'frost_troll', 44, 48);
    } else if (ev?.active && ev.kind === 'abyss_raid' && (zoneId === 'forest_ashen_wastes' || zoneId === 'daily_raid')) {
      addDynamicSpawn('abyss_event_1', 'abyssal_stalker', 32, 34);
      addDynamicSpawn('abyss_event_2', 'abyssal_stalker', 56, 34);
      if (zoneId === 'forest_ashen_wastes') {
        addDynamicSpawn('abyss_event_boss', 'abyssal_overlord', 45, 22);
      }
    }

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

    // Real named NPCs, Patrolling Guards, Merchant Wagons & Gilded Noble Carriages
    sim.npcMotion = {};
    Object.values(NPCS).forEach((npc) => {
      if (npc.zone !== zoneId) return;
      const hx = npc.homeX * TILE_SIZE + 16;
      const hy = npc.homeY * TILE_SIZE + 16;
      const beat = npc.patrolBeat;
      const dx = beat?.dx || 0;
      const dy = beat?.dy || 0;
      sim.npcMotion[npc.id] = {
        x: hx,
        y: hy,
        dir: 1,
        minX: Math.min(hx, hx + dx * TILE_SIZE),
        maxX: Math.max(hx, hx + dx * TILE_SIZE),
        minY: Math.min(hy, hy + dy * TILE_SIZE),
        maxY: Math.max(hy, hy + dy * TILE_SIZE),
        axis: Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y',
        speed: beat?.speed || 0,
        pauseTimer: 0,
      };
    });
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

  const hurtPlayer = (rawDmg: number, big = false) => {
    const sim = simRef.current;
    const p = playerRef.current;
    if (sim.dead) return;
    if (sim.invulnTimer > 0) {
      addFloatText(p.x, p.y - 24, 'DODGED!', '#38bdf8');
      return;
    }
    const stats = getDerivedStats(p, worldRef.current);
    const taken = Math.max(2, Math.round(rawDmg - stats.def * 0.52));
    p.hp -= taken;

    // Durability degradation on taking hits (3x in Abyss Raids & Dragon's Den!)
    const wearMult =
      sim.zoneId === 'dragons_den' || worldRef.current.worldEvent?.kind === 'abyss_raid' ? 2.4 : 0.7;
    const prevWeaponRatio = getDurabilityRatio(p.durability?.weapon ?? 85, p.durability?.weaponMax ?? 85);
    const prevArmorRatio = getDurabilityRatio(p.durability?.armor ?? 85, p.durability?.armorMax ?? 85);
    p.durability = damagePlayerDurability(p, wearMult);
    const nextArmorRatio = getDurabilityRatio(p.durability.armor, p.durability.armorMax);
    if ((prevWeaponRatio >= 0.5 && getDurabilityRatio(p.durability.weapon, p.durability.weaponMax) < 0.5) ||
        (prevArmorRatio >= 0.5 && nextArmorRatio < 0.5)) {
      onToast('Equipment worn below 50% durability (-20% stats)! Visit a Blacksmith.', 'danger');
    } else if (prevArmorRatio >= 0.2 && nextArmorRatio < 0.2) {
      onToast('CRITICAL: Gear below 20% durability (-50% stats)! Seek repairs immediately!', 'danger');
    }

    soundEngine.playHurt();
    sim.shake = Math.max(sim.shake, big ? 8 : 4);
    addFloatText(p.x, p.y - 20, `-${taken}`, big ? '#fb7185' : '#ef4444', big);
    if (p.hp <= 0) {
      p.hp = 0;
      sim.dead = true;
    }
  };

  const grantRewards = (expGain: number, goldGain: number, drops: { itemId: string; qty: number }[]) => {
    const p = playerRef.current;
    const w = worldRef.current;
    const stats = getDerivedStats(p, w);

    const finalExp = Math.round(expGain * stats.expMult);
    const mIdx = w.factionGuilds?.merchant?.joined
      ? GUILD_RANK_ORDER.indexOf(w.factionGuilds.merchant.rank)
      : 0;
    const finalGold = goldGain > 0 ? Math.round(goldGain * (1 + mIdx * 0.05)) : 0;

    p.exp += finalExp;
    if (finalGold > 0) {
      p.gold += finalGold;
    }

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

    drops.forEach((d, idx) => {
      p.inventory = addItemToInventory(p.inventory, d.itemId, d.qty);
      const item = ITEMS[d.itemId];
      if (item) {
        addFloatText(p.x, p.y - 38 - idx * 14, `+${d.qty} ${item.name}`, TIER_COLORS[item.tier].hex);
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
      const kx = enemy.x + Math.cos(knockAngle) * 14;
      const ky = enemy.y + Math.sin(knockAngle) * 14;
      if (!isSolidAt(kx, ky, simRef.current.map)) {
        enemy.x = kx;
        enemy.y = ky;
      }
    }

    // Trigger Phase 2 Enrage on Boss < 50% HP!
    if (tmpl.isBoss && !enemy.bossEnraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.bossEnraged = true;
      soundEngine.playAscend();
      simRef.current.shake = Math.max(simRef.current.shake, 9);
      spawnBurst(enemy.x, enemy.y, '#ef4444', 24, 180);
      addFloatText(enemy.x, enemy.y - 34, `${tmpl.name} ENRAGED!`, '#fb7185', true);
      onToast(`${tmpl.name} entered Phase 2 Enrage!`, 'danger');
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

      const drops: { itemId: string; qty: number }[] = [];
      const hunterIdx = w.factionGuilds?.hunter?.joined
        ? GUILD_RANK_ORDER.indexOf(w.factionGuilds.hunter.rank)
        : 0;
      const luckBonus = hunterIdx * 0.025;
      tmpl.drops.forEach((d) => {
        if (Math.random() <= d.chance + luckBonus) {
          drops.push({ itemId: d.itemId, qty: d.qty });
        }
      });

      // Weapon durability wear on strike (3x during Abyss Raid & Dragon's Den)
      const atkWear = simRef.current.zoneId === 'dragons_den' || w.worldEvent?.kind === 'abyss_raid' ? 0.9 : 0.28;
      p.durability = damagePlayerDurability(p, atkWear);

      // Monsters never drop raw Gold — only materials & loot to sell at any market!
      grantRewards(tmpl.exp, 0, drops);
      w.enemiesSlain += 1;

      const qRes = updateQuestProgressOnKill(w, tmpl.id);
      worldRef.current = qRes.nextWorld;
      qRes.newlyCompletedTitles.forEach((title) => {
        onToast(`Quest Completed: ${title}!`, 'gold');
        soundEngine.playAscend();
      });

      // Handle Monster Raid Wave Defense progression
      if (enemy.uid.startsWith('raid_invader_') && worldRef.current.worldEvent?.kind === 'monster_raid') {
        const remainingInWave = simRef.current.enemies.filter((x) => x.uid.startsWith('raid_invader_') && x.alive).length;
        if (remainingInWave === 0) {
          const evNow = worldRef.current.worldEvent;
          if (evNow.raidWavesRemaining > 1) {
            evNow.raidWavesRemaining -= 1;
            onToast(`Raid Wave Repelled! ${evNow.raidWavesRemaining} wave(s) left — brace yourself!`, 'gold');
            populateZone(simRef.current.zoneId);
          } else {
            const targetKey = evNow.targetZone.replace('fief_montfort', 'solgard');
            worldRef.current.localReputation = {
              ...(worldRef.current.localReputation || {}),
              [evNow.targetZone]: (worldRef.current.localReputation?.[evNow.targetZone] || 0) + 25,
              [targetKey]: (worldRef.current.localReputation?.[targetKey] || 0) + 25,
            };
            if (worldRef.current.factionGuilds?.hunter?.joined) {
              worldRef.current = addFactionGuildXp(worldRef.current, 'hunter', 120);
            }
            worldRef.current.worldEvent = null;
            worldRef.current.lastEventCooldownUntilDay = worldRef.current.dayNumber + 6;
            soundEngine.playAscend();
            onToast(`VICTORY! Monster Raid on ${ZONES[simRef.current.zoneId].name} defeated (+25 Local Rep)! Buildings unlocked!`, 'legend');
          }
        }
      }

      if (tmpl.isBoss) {
        worldRef.current.dungeonsCleared += 1;
        if (tmpl.id === 'abyssal_overlord' && worldRef.current.worldEvent?.kind === 'abyss_raid') {
          worldRef.current.worldEvent = null;
          worldRef.current.lastEventCooldownUntilDay = worldRef.current.dayNumber + 7;
          if (worldRef.current.factionGuilds?.hunter?.joined) {
            worldRef.current = addFactionGuildXp(worldRef.current, 'hunter', 220);
          }
          onToast(`ABYSSAL RIFT SEALED! ${tmpl.name} vanquished!`, 'legend');
        } else if (tmpl.id === 'raid_titan') {
          worldRef.current.lastDailyRaidDay = worldRef.current.dayNumber;
          worldRef.current.dailyRaidClears += 1;
          onToast(`SANCTUM CLEARED! Abyssal Titan Malakor vanquished!`, 'legend');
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
    let bestDist = 300;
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

  const performDodge = () => {
    const sim = simRef.current;
    if (sim.dead || pausedRef.current || sim.dodgeCooldown > 0 || sim.dodgeTimer > 0) return;

    const p = playerRef.current;
    const keys = keysRef.current;
    let mx = touchVecRef.current.x;
    let my = touchVecRef.current.y;
    if (keys['w'] || keys['arrowup']) my -= 1;
    if (keys['s'] || keys['arrowdown']) my += 1;
    if (keys['a'] || keys['arrowleft']) mx -= 1;
    if (keys['d'] || keys['arrowright']) mx += 1;

    const mag = Math.hypot(mx, my);
    sim.dodgeAngle = mag > 0.1 ? Math.atan2(my, mx) : sim.aimAngle;
    sim.dodgeTimer = 0.24;
    sim.invulnTimer = 0.36;
    sim.dodgeCooldown = 2.0;
    soundEngine.playSwing();
    spawnBurst(p.x, p.y, '#38bdf8', 10, 110);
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
        vx: Math.cos(angle) * 430,
        vy: Math.sin(angle) * 430,
        radius: 6,
        damage: dmg,
        color: cls.primaryColor,
        life: 0.78,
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
        if (dist <= 92) damageEnemy(e, power, Math.atan2(e.y - p.y, e.x - p.x));
      });
    } else if (skill.type === 'projectile') {
      soundEngine.playCast();
      sim.projectiles.push({
        x: p.x + Math.cos(angle) * 16,
        y: p.y + Math.sin(angle) * 16,
        vx: Math.cos(angle) * 470,
        vy: Math.sin(angle) * 470,
        radius: 10,
        damage: power,
        color: skill.color,
        life: 0.9,
        aoeRadius: 72,
      });
    } else if (skill.type === 'dash') {
      soundEngine.playSwing();
      sim.invulnTimer = Math.max(sim.invulnTimer, 0.35);
      const dashDist = 115;
      const targetX = p.x + Math.cos(angle) * dashDist;
      const targetY = p.y + Math.sin(angle) * dashDist;
      if (!isSolidAt(targetX, targetY, sim.map)) {
        p.x = targetX;
        p.y = targetY;
      }
      spawnBurst(p.x, p.y, skill.color, 16, 150);
      sim.enemies.forEach((e) => {
        if (!e.alive) return;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 88) {
          damageEnemy(e, power, angle);
        }
      });
    } else if (skill.type === 'aoe_self') {
      soundEngine.playCast();
      sim.shake = Math.max(sim.shake, 7);
      spawnBurst(p.x, p.y, skill.color, 26, 200);
      sim.slashes.push({ x: p.x, y: p.y, angle: 0, radius: 115, color: skill.color, life: 0.28, maxLife: 0.28 });
      sim.enemies.forEach((e) => {
        if (!e.alive) return;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 130) {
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

    // NPCs in zone (plus Married Spouse inside Housing, respecting real Day/Night sleep schedules!)
    Object.values(NPCS).forEach((npc) => {
      const inZone = npc.zone === sim.zoneId || (sim.zoneId === 'housing' && w.marriedNpcId === npc.id);
      if (!inZone) return;
      const sched = getNpcScheduleStatus(npc, w.worldTimeSeconds);
      const mot = sim.zoneId === 'housing' ? undefined : sim.npcMotion[npc.id];
      const nx = !sched.isAwake
        ? (sim.zoneId === 'housing' ? 48 : npc.homeX) * TILE_SIZE + 16
        : mot
        ? mot.x
        : (sim.zoneId === 'housing' ? 48 : npc.homeX) * TILE_SIZE + 16;
      const ny = !sched.isAwake
        ? (sim.zoneId === 'housing' ? 22 : npc.homeY) * TILE_SIZE + 16
        : mot
        ? mot.y
        : (sim.zoneId === 'housing' ? 22 : npc.homeY) * TILE_SIZE + 16;
      const d = Math.hypot(p.x - nx, p.y - ny);
      const isVehicle = sched.isAwake && (npc.transport === 'carriage' || npc.transport === 'wagon');
      const prompt = !sched.isAwake
        ? `Knock (${npc.name} · Zzz ${sched.sleepHoursText})`
        : npc.transport === 'carriage'
        ? `Hail ${npc.name}'s Carriage`
        : npc.transport === 'wagon'
        ? `Browse ${npc.name}'s Wagon`
        : `Talk to ${npc.name}`;
      consider(d, isVehicle ? 78 : 64, prompt, 'npc', () => onOpenNpc(npc.id));
    });

    // Treasure Chests
    const opened = w.openedChests || [];
    sim.map.chests.forEach((ch) => {
      if (opened.includes(ch.id)) return;
      const cx = ch.x * TILE_SIZE + 16;
      const cy = ch.y * TILE_SIZE + 16;
      consider(Math.hypot(p.x - cx, p.y - cy), 58, `Open ${ch.label}`, 'chest', () => {
        w.openedChests = [...(w.openedChests || []), ch.id];
        p.gold += ch.gold;
        ch.items.forEach((it) => {
          p.inventory = addItemToInventory(p.inventory, it.itemId, it.qty);
        });
        soundEngine.playAscend();
        spawnBurst(cx, cy, TIER_COLORS[ch.tier].hex, 24, 150);
        addFloatText(cx, cy - 18, `+${ch.gold} G!`, '#fbbf24', true);
        onToast(`Looted ${ch.label}: +${ch.gold} G & ${ch.items.map((i) => `${i.qty}x ${ITEMS[i.itemId]?.name}`).join(', ')}`, 'legend');
        onStateMutated();
      });
    });

    // Stations (locked during active Monster Raid!)
    sim.map.stations.forEach((st) => {
      const sx = st.x * TILE_SIZE + 16;
      const sy = st.y * TILE_SIZE + 16;
      const locked =
        isBuildingLockedByRaid(w, sim.zoneId) &&
        st.kind !== 'waystone' &&
        st.kind !== 'faction_guild' &&
        st.kind !== 'raid_gate' &&
        st.kind !== 'weekly_dungeon';
      consider(
        Math.hypot(p.x - sx, p.y - sy),
        62,
        locked ? `${st.label} (Siege Locked)` : st.label,
        'station',
        () => {
          if (locked) {
            onToast('Town buildings are barricaded during the active Monster Raid! Defeat the raiders outside!', 'danger');
            return;
          }
          onOpenStation(st.kind);
        }
      );
    });

    // Portals (Smart Guard Gate Checks & Hidden Dragon's Den)
    sim.map.portals.forEach((pt) => {
      const px = pt.x * TILE_SIZE + 16;
      const py = pt.y * TILE_SIZE + 16;
      consider(Math.hypot(p.x - px, p.y - py), 58, pt.label, 'portal', () => {
        if (pt.targetZone === 'dragons_den' && !w.discoveredDragonsDen) {
          const hIdx = w.factionGuilds?.hunter?.joined
            ? GUILD_RANK_ORDER.indexOf(w.factionGuilds.hunter.rank)
            : -1;
          if (hIdx >= 2 || Math.random() < 0.25) {
            w.discoveredDragonsDen = true;
            soundEngine.playAscend();
            onToast("Discovered the Hidden Dragon's Den! Scorching magma rifts await.", 'legend');
            teleportToZone(pt.targetZone, pt.targetX, pt.targetY);
          } else {
            onToast("Ancient volcanic seals bar the Dragon's Den. Reach Silver Rank in the Monster Hunter Guild or keep scouting Ashwood.", 'danger');
          }
          return;
        }
        if (pt.targetZone.startsWith('palace_') || pt.targetZone.startsWith('fief_')) {
          const check = evaluateGuardEntry(p, w, pt.targetZone);
          if (!check.allowed) {
            if (onGuardGateChallenge) {
              onGuardGateChallenge({
                targetZone: pt.targetZone,
                targetX: pt.targetX,
                targetY: pt.targetY,
                label: pt.label,
              });
            } else {
              onToast(check.reason, 'danger');
            }
            return;
          }
          onToast(check.reason, 'info');
        }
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

  const teleportToZone = (zoneId: ZoneId, tx = 44, ty = 31) => {
    const p = playerRef.current;
    const w = worldRef.current;
    p.zone = zoneId;
    p.x = tx * TILE_SIZE + 16;
    p.y = ty * TILE_SIZE + 16;
    const zDef = ZONES[zoneId];
    if (p.mounted && (zDef.type === 'palace' || zDef.type === 'fief' || zoneId === 'housing' || zoneId === 'guild_castle')) {
      p.mounted = false;
    }
    if (zoneId === 'forest_ashen_wastes' && !w.discoveredDragonsDen) {
      const hIdx = w.factionGuilds?.hunter?.joined
        ? GUILD_RANK_ORDER.indexOf(w.factionGuilds.hunter.rank)
        : -1;
      if (hIdx >= 2) {
        w.discoveredDragonsDen = true;
        onToast("Hunter Guild Silver Clue: Hidden Dragon's Den revealed in Northeast Ashwood!", 'legend');
      }
    }
    if (!p.discoveredWaystones.includes(zoneId)) {
      p.discoveredWaystones.push(zoneId);
    }
    const arrivedAtTracked = w.trackedZoneId === zoneId;
    if (arrivedAtTracked) {
      w.trackedZoneId = null;
    }
    populateZone(zoneId);
    soundEngine.playCast();
    if (arrivedAtTracked) {
      onToast(`Arrived at tracked destination: ${zDef.name}!`, 'gold');
    } else if (zDef.type === 'dungeon' || zDef.type === 'raid') {
      onToast(`Entered ${zDef.name} — No Auto-Regen! Watch equipment durability.`, 'danger');
    } else if (zDef.type === 'forest') {
      onToast(`Entered ${zDef.name} — Safe Village NW, Monsters roam the wilds!`, 'info');
    } else {
      onToast(`Entered ${zDef.name}`, 'info');
    }
    onStateMutated();
  };

  const respawnPlayer = (inPlace = false) => {
    const p = playerRef.current;
    const stats = getDerivedStats(p, worldRef.current);
    p.hp = stats.maxHp;
    p.mp = stats.maxMp;
    simRef.current.dead = false;
    simRef.current.invulnTimer = 2.5;
    if (!inPlace) {
      teleportToZone('solgard', 44, 31);
    }
  };

  useImperativeHandle(engineRef, () => ({
    triggerAttack: performBasicAttack,
    triggerSkill: performSkill,
    triggerDodge: performDodge,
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
    return t === 'wall' || t === 'water' || t === 'lava' || t === 'tree';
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
      } else if (k === 'shift') {
        performDodge();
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
      const timeSec = now / 1000;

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
          w.worldTimeSeconds += dt * 4;
          if (w.worldTimeSeconds >= 1440) {
            w.worldTimeSeconds -= 1440;
            w.dayNumber += 1;
            const hasPlanter = w.housingSlots.some((s) => s.furnitureId === 'furn_garden');
            if (hasPlanter) {
              p.inventory = addItemToInventory(p.inventory, 'moonbloom', 2);
              onToast('New Day! Your Homestead Planter yielded 2 Moonbloom.', 'gold');
            }
            if (w.marriedNpcId && w.lastSpouseGiftDay < w.dayNumber) {
              w.lastSpouseGiftDay = w.dayNumber;
              const spouseNpc = NPCS[w.marriedNpcId];
              if (w.marriedNpcId === 'lyra') p.inventory = addItemToInventory(p.inventory, 'greater_hp_pot', 1);
              else if (w.marriedNpcId === 'seraphina') p.gold += 80;
              else if (spouseNpc?.socialRank === 'queen' || spouseNpc?.socialRank === 'king') p.gold += 280;
              else if (spouseNpc?.socialRank === 'noble') p.gold += 140;
              else p.gold += 45;
              onToast(`Day ${w.dayNumber}: ${spouseNpc?.name || 'Your spouse'} shared daily household provisions!`, 'gold');
            }
            // Rare World Event Scheduler (3%-5% per 7-day cycle + cooldown)
            const evRes = maybeUpdateWorldEvent(w);
            worldRef.current = evRes.nextWorld;
            if (evRes.announcement) {
              onToast(evRes.announcement, evRes.nextWorld.worldEvent ? 'danger' : 'info');
              if (evRes.nextWorld.worldEvent?.targetZone === sim.zoneId) {
                populateZone(sim.zoneId);
              }
            }
            onStateMutated();
          }

          sim.marketAcc += dt;
          if (sim.marketAcc >= 18) {
            sim.marketAcc = 0;
            w.marketPrices = tickMarketPrices(w.marketPrices);
          }

          // Cooldowns & Regen
          sim.basicAtkCd = Math.max(0, sim.basicAtkCd - dt);
          sim.dodgeCooldown = Math.max(0, sim.dodgeCooldown - dt);
          sim.invulnTimer = Math.max(0, sim.invulnTimer - dt);
          sim.trapDamageCd = Math.max(0, sim.trapDamageCd - dt);
          for (let i = 0; i < 4; i++) sim.cooldowns[i] = Math.max(0, sim.cooldowns[i] - dt);
          if (sim.buffTimer > 0) {
            sim.buffTimer -= dt;
            if (sim.buffTimer <= 0) sim.buffAtkPct = 0;
          }
          if (sim.zoneId === 'housing') {
            p.hp = Math.min(stats.maxHp, p.hp + stats.hpRegenPerSec * dt);
            p.mp = Math.min(stats.maxMp, p.mp + stats.mpRegenPerSec * dt);
          }
          p.maxHp = stats.maxHp;
          p.maxMp = stats.maxMp;

          // Movement (Dodge Roll override or Normal Move)
          if (sim.dodgeTimer > 0) {
            sim.dodgeTimer -= dt;
            const dashSpd = stats.speed * 2.7;
            const nx = p.x + Math.cos(sim.dodgeAngle) * dashSpd * dt;
            const ny = p.y + Math.sin(sim.dodgeAngle) * dashSpd * dt;
            if (!isSolidAt(nx, p.y, sim.map)) p.x = nx;
            if (!isSolidAt(p.x, ny, sim.map)) p.y = ny;
          } else {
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
          }

          // Floor Traps Collision
          if (sim.trapDamageCd <= 0 && sim.map.traps.length > 0) {
            const pCol = Math.floor(p.x / TILE_SIZE);
            const pRow = Math.floor(p.y / TILE_SIZE);
            for (const tr of sim.map.traps) {
              if (tr.x === pCol && tr.y === pRow) {
                const cycle = ((timeSec + tr.phase) % tr.period) / tr.period;
                if (cycle >= 0.72) {
                  sim.trapDamageCd = 0.65;
                  hurtPlayer(Math.round(stats.maxHp * 0.14 + 12), true);
                  break;
                }
              }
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
                hurtPlayer(pr.damage);
                hit = true;
              }
            }
            if (hit) sim.projectiles.splice(i, 1);
          }

          // Enemies AI (Melee, Ranged, Charger, Phase 2 Bosses!)
          sim.enemies.forEach((e) => {
            const tmpl = ENEMY_TEMPLATES[e.templateId];
            if (!e.alive) {
              e.respawnTimer -= dt;
              if (e.respawnTimer <= 0) {
                e.alive = true;
                e.hp = e.maxHp;
                e.bossEnraged = false;
                e.chargeWindup = 0;
                e.chargeDash = 0;
                e.aoeWindup = 0;
                e.x = e.spawnX;
                e.y = e.spawnY;
              }
              return;
            }
            e.hitFlash = Math.max(0, e.hitFlash - dt);
            e.attackCooldown = Math.max(0, e.attackCooldown - dt);
            e.bossVolleyCd = Math.max(0, e.bossVolleyCd - dt);

            const distToPlayer = Math.hypot(p.x - e.x, p.y - e.y);
            const hourNow = (w.worldTimeSeconds % 1440) / 60;
            const nightMonsterMult = hourNow >= 22 || hourNow < 5 ? 1.15 : 1.0;
            const speedMult = (e.bossEnraged ? 1.24 : 1.0) * nightMonsterMult;

            // Boss Radial Volley in Phase 2 (Enraged!)
            if (tmpl.isBoss && e.bossEnraged && distToPlayer < 380 && e.bossVolleyCd <= 0) {
              e.bossVolleyCd = 3.8;
              const bolts = 10;
              for (let k = 0; k < bolts; k++) {
                const ang = (Math.PI * 2 * k) / bolts + (timeSec % 1);
                sim.projectiles.push({
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(ang) * 230,
                  vy: Math.sin(ang) * 230,
                  radius: 7,
                  damage: tmpl.atk * 0.85 * nightMonsterMult,
                  color: tmpl.projectileColor || tmpl.accent,
                  life: 1.8,
                  fromEnemy: true,
                });
              }
              spawnBurst(e.x, e.y, tmpl.accent, 14, 150);
            }

            // Boss Telegraphed AoE Slam
            if (tmpl.isBoss && e.aoeWindup > 0) {
              e.aoeWindup -= dt;
              if (e.aoeWindup <= 0) {
                spawnBurst(e.aoeX, e.aoeY, '#c084fc', 28, 210);
                sim.shake = Math.max(sim.shake, 9);
                if (Math.hypot(p.x - e.aoeX, p.y - e.aoeY) <= e.aoeRadius) {
                  hurtPlayer(tmpl.atk * (e.bossEnraged ? 1.65 : 1.45) * nightMonsterMult, true);
                }
              }
              return;
            }

            // Charger Active Dash
            if (e.chargeDash > 0) {
              e.chargeDash -= dt;
              const dashSpd = tmpl.speed * 3.1 * speedMult;
              const nx = e.x + Math.cos(e.chargeAngle) * dashSpd * dt;
              const ny = e.y + Math.sin(e.chargeAngle) * dashSpd * dt;
              if (!isSolidAt(nx, e.y, sim.map)) e.x = nx;
              if (!isSolidAt(e.x, ny, sim.map)) e.y = ny;
              if (!e.chargeHitDealt && Math.hypot(p.x - e.x, p.y - e.y) <= tmpl.radius + 18) {
                e.chargeHitDealt = true;
                hurtPlayer(tmpl.atk * 1.35 * nightMonsterMult, true);
              }
              return;
            }

            // Charger Telegraph Windup
            if (e.chargeWindup > 0) {
              e.chargeWindup -= dt;
              if (e.chargeWindup <= 0) {
                e.chargeDash = 0.28;
                e.chargeHitDealt = false;
                e.attackCooldown = 2.6;
              }
              return;
            }

            // Melee / Ranged Attack Windup
            if (e.windupTimer > 0) {
              e.windupTimer -= dt;
              if (e.windupTimer <= 0) {
                if (tmpl.behavior === 'ranged') {
                  const ang = Math.atan2(p.y - e.y, p.x - e.x);
                  const shots = tmpl.isBoss ? [-0.22, 0, 0.22] : [0];
                  shots.forEach((off) => {
                    sim.projectiles.push({
                      x: e.x + Math.cos(ang + off) * 14,
                      y: e.y + Math.sin(ang + off) * 14,
                      vx: Math.cos(ang + off) * 270,
                      vy: Math.sin(ang + off) * 270,
                      radius: 6,
                      damage: tmpl.atk * nightMonsterMult,
                      color: tmpl.projectileColor || '#fb923c',
                      life: 1.5,
                      fromEnemy: true,
                    });
                  });
                  e.attackCooldown = tmpl.isBoss ? 1.7 : 2.1;
                } else {
                  if (distToPlayer <= tmpl.radius + 42) {
                    hurtPlayer(tmpl.atk * nightMonsterMult);
                  }
                  e.attackCooldown = tmpl.isBoss ? 1.25 : 1.1;
                }
              }
              return;
            }

            const aggroRange = tmpl.isBoss ? 360 : 270;
            if (distToPlayer < aggroRange) {
              // Boss AoE Slam decision
              if (tmpl.isBoss && e.attackCooldown <= 0 && Math.random() < (e.bossEnraged ? 0.045 : 0.025)) {
                e.aoeWindup = e.bossEnraged ? 0.85 : 1.05;
                e.aoeX = p.x;
                e.aoeY = p.y;
                e.aoeRadius = e.bossEnraged ? 88 : 78;
                e.attackCooldown = e.bossEnraged ? 2.4 : 3.2;
                return;
              }

              // Ranged AI
              if (tmpl.behavior === 'ranged') {
                if (distToPlayer < 120) {
                  // Kite away slightly
                  const ang = Math.atan2(e.y - p.y, e.x - p.x);
                  const nx = e.x + Math.cos(ang) * tmpl.speed * nightMonsterMult * dt;
                  const ny = e.y + Math.sin(ang) * tmpl.speed * nightMonsterMult * dt;
                  if (!isSolidAt(nx, e.y, sim.map)) e.x = nx;
                  if (!isSolidAt(e.x, ny, sim.map)) e.y = ny;
                } else if (distToPlayer <= 260 && e.attackCooldown <= 0) {
                  e.windupTimer = 0.55;
                  e.windupMax = 0.55;
                  return;
                } else if (distToPlayer > 250) {
                  const ang = Math.atan2(p.y - e.y, p.x - e.x);
                  const nx = e.x + Math.cos(ang) * tmpl.speed * nightMonsterMult * dt;
                  const ny = e.y + Math.sin(ang) * tmpl.speed * nightMonsterMult * dt;
                  if (!isSolidAt(nx, e.y, sim.map)) e.x = nx;
                  if (!isSolidAt(e.x, ny, sim.map)) e.y = ny;
                }
              } else {
                // Charger decision
                if (tmpl.behavior === 'charger' && distToPlayer > 80 && distToPlayer <= 215 && e.attackCooldown <= 0 && Math.random() < 0.03) {
                  e.chargeWindup = 0.7;
                  e.chargeAngle = Math.atan2(p.y - e.y, p.x - e.x);
                  return;
                }

                if (distToPlayer <= tmpl.radius + 26 && e.attackCooldown <= 0) {
                  e.windupTimer = 0.42;
                  e.windupMax = 0.42;
                } else if (distToPlayer > tmpl.radius + 20) {
                  const ang = Math.atan2(p.y - e.y, p.x - e.x);
                  const nx = e.x + Math.cos(ang) * tmpl.speed * speedMult * dt;
                  const ny = e.y + Math.sin(ang) * tmpl.speed * speedMult * dt;
                  if (!isSolidAt(nx, e.y, sim.map)) e.x = nx;
                  if (!isSolidAt(e.x, ny, sim.map)) e.y = ny;
                }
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
              if (Math.hypot(nx - e.spawnX, ny - e.spawnY) < 95 && !isSolidAt(nx, ny, sim.map)) {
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

          // Named Citizens, Gate Guards, Merchant Wagons & Gilded Noble Carriages
          Object.values(NPCS).forEach((npc) => {
            if (npc.zone !== sim.zoneId) return;
            if (!getNpcScheduleStatus(npc, w.worldTimeSeconds).isAwake) return;
            const mot = sim.npcMotion[npc.id];
            if (!mot || mot.speed <= 0) return;
            const distToPlayer = Math.hypot(p.x - mot.x, p.y - mot.y);
            if (distToPlayer < 78) {
              mot.pauseTimer = 0.65;
              return;
            }
            if (mot.pauseTimer > 0) {
              mot.pauseTimer -= dt;
              return;
            }
            if (mot.axis === 'x') {
              const nx = mot.x + mot.dir * mot.speed * dt;
              if (nx >= mot.maxX) {
                mot.x = mot.maxX;
                mot.dir = -1;
                mot.pauseTimer = 0.8;
              } else if (nx <= mot.minX) {
                mot.x = mot.minX;
                mot.dir = 1;
                mot.pauseTimer = 0.8;
              } else if (!isSolidAt(nx, mot.y, sim.map)) {
                mot.x = nx;
              } else {
                mot.dir = mot.dir === 1 ? -1 : 1;
              }
            } else {
              const ny = mot.y + mot.dir * mot.speed * dt;
              if (ny >= mot.maxY) {
                mot.y = mot.maxY;
                mot.dir = -1;
                mot.pauseTimer = 0.8;
              } else if (ny <= mot.minY) {
                mot.y = mot.minY;
                mot.dir = 1;
                mot.pauseTimer = 0.8;
              } else if (!isSolidAt(mot.x, ny, sim.map)) {
                mot.y = ny;
              } else {
                mot.dir = mot.dir === 1 ? -1 : 1;
              }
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
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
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

      // Cull visible tiles for silky 60fps across 88x58 maps
      const minC = Math.max(0, Math.floor(sim.camX / TILE_SIZE) - 1);
      const maxC = Math.min(MAP_COLS - 1, Math.ceil((sim.camX + cw) / TILE_SIZE) + 1);
      const minR = Math.max(0, Math.floor(sim.camY / TILE_SIZE) - 1);
      const maxR = Math.min(MAP_ROWS - 1, Math.ceil((sim.camY + ch) / TILE_SIZE) + 1);
      const isSnowZone = sim.zoneId === 'kingdom_frostwatch' || sim.zoneId === 'forest_ironpass' || sim.zoneId === 'palace_frostwatch';
      const isDesertZone = sim.zoneId === 'kingdom_sunspire' || sim.zoneId === 'palace_sunspire' || sim.zoneId === 'fief_devries' || sim.zoneId === 'aurelia' || sim.zoneId === 'forest_corsair_cove';
      const isAshenZone = sim.zoneId === 'ashen' || sim.zoneId === 'palace_ashen' || sim.zoneId === 'fief_valerius' || sim.zoneId === 'forest_ashen_wastes' || sim.zoneId === 'dungeon_spire' || sim.zoneId === 'daily_raid' || sim.zoneId === 'dragons_den';

      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const t = sim.map.tiles[r][c];
          const tx = c * TILE_SIZE;
          const ty = r * TILE_SIZE;
          const checker = (r + c) % 2 === 0;
          const hash = ((c * 73856093) ^ (r * 19349663)) >>> 0;

          if (t === 'ground' || t === 'tree') {
            ctx.fillStyle = zoneDef.groundColor;
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            if (checker) {
              ctx.fillStyle = 'rgba(255,255,255,0.035)';
              ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            }
            // Deterministic biome ground micro-detail
            if (isSnowZone) {
              if (hash % 5 === 0) {
                ctx.fillStyle = 'rgba(224,242,254,0.28)';
                ctx.fillRect(tx + 6 + (hash % 12), ty + 10 + ((hash >> 4) % 10), 6, 3);
              }
            } else if (isDesertZone) {
              if (hash % 4 === 0) {
                ctx.fillStyle = 'rgba(180,83,9,0.22)';
                ctx.fillRect(tx + 4, ty + 14 + (hash % 8), 18, 2);
              }
            } else if (isAshenZone) {
              if (hash % 6 === 0) {
                ctx.fillStyle = 'rgba(249,115,22,0.2)';
                ctx.fillRect(tx + 8 + (hash % 10), ty + 8 + ((hash >> 3) % 10), 4, 2);
              }
            } else {
              if (hash % 4 === 0) {
                ctx.fillStyle = 'rgba(134,239,172,0.18)';
                ctx.fillRect(tx + 7 + (hash % 14), ty + 9 + ((hash >> 3) % 12), 2, 4);
                ctx.fillRect(tx + 10 + (hash % 14), ty + 10 + ((hash >> 3) % 12), 2, 3);
              }
              if (hash % 19 === 0) {
                ctx.fillStyle = hash % 2 === 0 ? '#fde047' : '#f472b6';
                ctx.fillRect(tx + 12, ty + 16, 3, 3);
              }
            }

            if (t === 'tree') {
              const sway = Math.round(Math.sin(timeSec * 1.9 + r * 0.7 + c * 0.5) * 1.3);
              ctx.fillStyle = 'rgba(0,0,0,0.36)';
              ctx.beginPath();
              ctx.ellipse(tx + 16, ty + 27, 13, 4, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#451a03';
              ctx.fillRect(tx + 12, ty + 16, 8, 12);
              ctx.fillStyle = '#78350f';
              ctx.fillRect(tx + 14, ty + 17, 3, 10);

              if (isSnowZone) {
                ctx.fillStyle = '#0f5132';
                ctx.fillRect(tx + 3 + sway, ty + 11, 26, 9);
                ctx.fillStyle = '#15803d';
                ctx.fillRect(tx + 6 + sway, ty + 5, 20, 8);
                ctx.fillStyle = '#e0f2fe';
                ctx.fillRect(tx + 7 + sway, ty + 2, 18, 5);
                ctx.fillRect(tx + 11 + sway, ty - 1, 10, 4);
              } else if (isAshenZone) {
                ctx.fillStyle = '#292524';
                ctx.fillRect(tx + 4 + sway, ty + 9, 24, 11);
                ctx.fillStyle = '#7c2d12';
                ctx.fillRect(tx + 7 + sway, ty + 4, 18, 8);
                ctx.fillStyle = '#f97316';
                ctx.fillRect(tx + 10 + sway, ty + 5, 10, 4);
                ctx.fillStyle = '#fde047';
                ctx.fillRect(tx + 13 + sway, ty + 6, 4, 2);
              } else if (isDesertZone) {
                ctx.fillStyle = '#15803d';
                ctx.fillRect(tx + 1 + sway, ty + 7, 30, 7);
                ctx.fillStyle = '#22c55e';
                ctx.fillRect(tx + 5 + sway, ty + 2, 22, 7);
                ctx.fillStyle = '#86efac';
                ctx.fillRect(tx + 10 + sway, ty + 2, 10, 3);
              } else {
                const darkLeaf = sim.zoneId === 'verdant' || sim.zoneId === 'forest_whisperwood' ? '#14532d' : '#166534';
                const midLeaf = sim.zoneId === 'verdant' || sim.zoneId === 'forest_whisperwood' ? '#15803d' : '#16a34a';
                const hiLeaf = '#4ade80';
                ctx.fillStyle = darkLeaf;
                ctx.beginPath();
                ctx.arc(tx + 16 + sway, ty + 13, 12, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = midLeaf;
                ctx.beginPath();
                ctx.arc(tx + 15 + sway, ty + 9, 9.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = hiLeaf;
                ctx.fillRect(tx + 10 + sway, ty + 3, 9, 4);
              }
            }
          } else if (t === 'path') {
            ctx.fillStyle = '#786248';
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = checker ? '#69533b' : '#856e52';
            ctx.fillRect(tx + 3, ty + 4, 10, 6);
            ctx.fillRect(tx + 17, ty + 18, 10, 6);
            if (hash % 3 === 0) {
              ctx.fillStyle = '#a8a29e';
              ctx.fillRect(tx + 18, ty + 6, 4, 3);
            }
          } else if (t === 'bridge') {
            ctx.fillStyle = '#92400e';
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(tx, ty + 7, TILE_SIZE, 2);
            ctx.fillRect(tx, ty + 17, TILE_SIZE, 2);
            ctx.fillRect(tx, ty + 27, TILE_SIZE, 2);
            ctx.fillStyle = '#b45309';
            ctx.fillRect(tx, ty, 3, TILE_SIZE);
            ctx.fillRect(tx + TILE_SIZE - 3, ty, 3, TILE_SIZE);
          } else if (t === 'floor') {
            ctx.fillStyle = zoneDef.accentTileColor;
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = checker ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
            ctx.fillRect(tx + 2, ty + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            ctx.strokeStyle = 'rgba(0,0,0,0.28)';
            ctx.lineWidth = 1;
            ctx.strokeRect(tx + 0.5, ty + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
          } else if (t === 'carpet') {
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = '#991b1b';
            ctx.fillRect(tx + 4, ty + 4, TILE_SIZE - 8, TILE_SIZE - 8);
            ctx.fillStyle = '#d97706';
            if ((r + c) % 2 === 0) {
              ctx.fillRect(tx + 2, ty + 2, 3, 3);
              ctx.fillRect(tx + TILE_SIZE - 5, ty + TILE_SIZE - 5, 3, 3);
            }
          } else if (t === 'wall') {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = isAshenZone ? '#3f1d24' : '#334155';
            ctx.fillRect(tx + 1, ty + 1, TILE_SIZE - 2, 14);
            ctx.fillStyle = isAshenZone ? '#5c2832' : '#475569';
            ctx.fillRect(tx + 2, ty + 2, TILE_SIZE - 4, 4);
            ctx.fillStyle = isAshenZone ? '#271216' : '#1e293b';
            ctx.fillRect(tx + 1, ty + 16, TILE_SIZE - 2, 15);
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(tx + 15, ty + 1, 2, 14);
          } else if (t === 'water') {
            ctx.fillStyle = '#0369a1';
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = '#0284c7';
            ctx.fillRect(tx, ty + (checker ? 0 : 16), TILE_SIZE, 16);
            const wave = Math.sin(timeSec * 3 + c * 0.9 + r * 0.5) * 3;
            ctx.fillStyle = '#7dd3fc';
            ctx.fillRect(tx + 6 + wave, ty + 11, 12, 2);
            if (r > 0 && sim.map.tiles[r - 1][c] !== 'water') {
              ctx.fillStyle = '#bae6fd';
              ctx.fillRect(tx, ty, TILE_SIZE, 2);
            }
          } else if (t === 'lava') {
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
            const pulse = Math.sin(timeSec * 3.5 + r + c);
            ctx.fillStyle = pulse > 0 ? '#ea580c' : '#f59e0b';
            ctx.fillRect(tx + 4, ty + 6, 22, 16);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(tx + 10 + pulse * 2, ty + 10, 8, 6);
          }
        }
      }

      // Draw Architecture Props (Castles, Houses, Manors, Thrones, Wells, Lamps, Crops)
      sim.map.props.forEach((pr) => {
        const px = pr.x * TILE_SIZE;
        const py = pr.y * TILE_SIZE;
        if (pr.kind === 'castle_tower') {
          // 2x2 fortified stone watchtower with battlements & waving flag
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(px + 2, py + 58, 60, 8);
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + 4, py - 4, 56, 66);
          ctx.fillStyle = '#64748b';
          ctx.fillRect(px + 8, py, 48, 56);
          // Battlement crenels
          ctx.fillStyle = '#334155';
          for (let b = 0; b < 4; b++) {
            ctx.fillRect(px + 4 + b * 15, py - 10, 10, 8);
          }
          // Arrow slits & arched oak door
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(px + 18, py + 12, 4, 12);
          ctx.fillRect(px + 42, py + 12, 4, 12);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 24, py + 42, 16, 20);
          ctx.fillStyle = '#451a03';
          ctx.fillRect(px + 26, py + 44, 12, 18);
          // Kingdom banner & roof flagpole
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(px + 31, py - 24, 2, 16);
          const wave = Math.sin(timeSec * 4 + pr.x) > 0 ? 1 : 0;
          ctx.fillStyle = pr.color || '#dc2626';
          ctx.fillRect(px + 33, py - 24 + wave, 14, 9);
        } else if (pr.kind === 'house_manor') {
          // 3x2 grand Noble Stone Manor
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(px + 2, py + 58, 92, 8);
          // Stone facade
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(px + 4, py + 24, 88, 38);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(px + 4, py + 54, 88, 8);
          // Pitched noble slate roof
          ctx.fillStyle = pr.color || '#4338ca';
          ctx.fillRect(px, py + 4, 96, 22);
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.fillRect(px + 6, py - 2, 84, 8);
          // Chimney
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + 74, py - 10, 10, 14);
          // Arched grand door & warm glowing windows
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 40, py + 38, 16, 24);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(px + 44, py + 48, 3, 3);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(px + 14, py + 34, 14, 12);
          ctx.fillRect(px + 68, py + 34, 14, 12);
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + 20, py + 34, 2, 12);
          ctx.fillRect(px + 74, py + 34, 2, 12);
        } else if (pr.kind === 'house_cottage') {
          // 2x2 cozy timber-and-plaster Commoner Cottage
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(px + 2, py + 58, 60, 7);
          // Timber & plaster walls
          ctx.fillStyle = '#e7e5e4';
          ctx.fillRect(px + 4, py + 26, 56, 36);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 4, py + 26, 4, 36);
          ctx.fillRect(px + 56, py + 26, 4, 36);
          ctx.fillRect(px + 4, py + 42, 56, 3);
          // Sloped roof
          ctx.fillStyle = pr.color || '#b45309';
          ctx.fillRect(px + 1, py + 8, 62, 20);
          ctx.fillStyle = 'rgba(0,0,0,0.15)';
          ctx.fillRect(px + 1, py + 24, 62, 4);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 48, py - 2, 8, 12); // Chimney
          // Door & glowing window
          ctx.fillStyle = '#92400e';
          ctx.fillRect(px + 14, py + 42, 12, 20);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(px + 38, py + 38, 10, 10);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 42, py + 38, 2, 10);
        } else if (pr.kind === 'well') {
          ctx.fillStyle = '#64748b';
          ctx.fillRect(px + 5, py + 14, 22, 14);
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(px + 8, py + 16, 16, 6);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 6, py + 4, 3, 14);
          ctx.fillRect(px + 23, py + 4, 3, 14);
          ctx.fillStyle = '#92400e';
          ctx.fillRect(px + 4, py + 2, 24, 5);
        } else if (pr.kind === 'lamp') {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px + 14, py + 10, 4, 20);
          ctx.fillRect(px + 11, py + 27, 10, 3);
          ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
          ctx.beginPath();
          ctx.arc(px + 16, py + 9, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.fillRect(px + 12, py + 5, 8, 8);
        } else if (pr.kind === 'crops') {
          ctx.fillStyle = '#451a03';
          ctx.fillRect(px + 2, py + 4, 28, 24);
          ctx.fillStyle = '#eab308';
          for (let r = 0; r < 3; r++) {
            ctx.fillRect(px + 5, py + 6 + r * 8, 4, 5);
            ctx.fillRect(px + 14, py + 6 + r * 8, 4, 5);
            ctx.fillRect(px + 23, py + 6 + r * 8, 4, 5);
          }
        } else if (pr.kind === 'throne') {
          ctx.fillStyle = pr.color || '#fbbf24';
          ctx.fillRect(px + 6, py + 2, 20, 24);
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(px + 9, py + 10, 14, 12);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(px + 13, py + 4, 6, 4);
        } else if (pr.kind === 'pillar') {
          ctx.fillStyle = '#64748b';
          ctx.fillRect(px + 8, py + 2, 16, 28);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(px + 6, py + 2, 20, 5);
          ctx.fillRect(px + 6, py + 25, 20, 5);
        } else if (pr.kind === 'banner') {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 6, py + 4, 20, 3);
          ctx.fillStyle = pr.color || '#dc2626';
          ctx.fillRect(px + 8, py + 7, 16, 20);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(px + 13, py + 12, 6, 6);
        } else if (pr.kind === 'brazier') {
          ctx.fillStyle = '#334155';
          ctx.fillRect(px + 8, py + 14, 16, 12);
          ctx.fillStyle = Math.sin(timeSec * 10 + pr.x) > 0 ? (pr.color || '#f97316') : '#fde047';
          ctx.fillRect(px + 10, py + 5, 12, 10);
        } else if (pr.kind === 'tent') {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 2, py + 10, 4, 20);
          ctx.fillRect(px + 26, py + 10, 4, 20);
          ctx.fillStyle = pr.color || '#ca8a04';
          ctx.fillRect(px, py + 2, 32, 12);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(px + 8, py + 2, 6, 12);
          ctx.fillRect(px + 20, py + 2, 6, 12);
        } else if (
          pr.kind === 'shop_market' ||
          pr.kind === 'shop_forge' ||
          pr.kind === 'shop_alchemy' ||
          pr.kind === 'shop_magic' ||
          pr.kind === 'shop_tavern'
        ) {
          // 3x2 Multi-Tile Specialized Shop Building with awnings, signboards & goods
          ctx.fillStyle = 'rgba(0,0,0,0.32)';
          ctx.fillRect(px + 2, py + 58, 92, 8);

          // Main Timber & Stone Shop Walls
          ctx.fillStyle = pr.kind === 'shop_forge' ? '#475569' : '#f1f5f9';
          ctx.fillRect(px + 4, py + 22, 88, 40);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 4, py + 22, 5, 40);
          ctx.fillRect(px + 87, py + 22, 5, 40);
          ctx.fillRect(px + 4, py + 56, 88, 6);

          // Pitched Shingle Roof
          const roofCol =
            pr.color ||
            (pr.kind === 'shop_forge'
              ? '#b91c1c'
              : pr.kind === 'shop_alchemy'
              ? '#047857'
              : pr.kind === 'shop_magic'
              ? '#4338ca'
              : pr.kind === 'shop_tavern'
              ? '#92400e'
              : '#b45309');
          ctx.fillStyle = roofCol;
          ctx.fillRect(px, py + 2, 96, 22);
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.fillRect(px + 5, py - 3, 86, 6);

          // Chimney & animated smoke for Forge / Tavern / Alchemy
          if (pr.kind === 'shop_forge' || pr.kind === 'shop_tavern' || pr.kind === 'shop_alchemy') {
            ctx.fillStyle = '#334155';
            ctx.fillRect(px + 72, py - 10, 11, 14);
            const drift = Math.sin(timeSec * 3 + pr.x) * 3;
            ctx.fillStyle = pr.kind === 'shop_alchemy' ? 'rgba(52, 211, 153, 0.45)' : 'rgba(203, 213, 225, 0.42)';
            ctx.fillRect(px + 74 + drift, py - 18, 7, 6);
            ctx.fillRect(px + 75 - drift, py - 26, 5, 5);
          }

          // Striped Market Awning over storefront
          const stripeA =
            pr.kind === 'shop_alchemy'
              ? '#10b981'
              : pr.kind === 'shop_magic'
              ? '#6366f1'
              : pr.kind === 'shop_forge'
              ? '#ea580c'
              : pr.kind === 'shop_tavern'
              ? '#d97706'
              : '#f59e0b';
          const stripeB = '#fef3c7';
          for (let s = 0; s < 6; s++) {
            ctx.fillStyle = s % 2 === 0 ? stripeA : stripeB;
            ctx.fillRect(px + 6 + s * 14, py + 24, 14, 10);
          }
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(px + 6, py + 34, 84, 3);

          // Storefront Door & Hanging Display Window
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 14, py + 40, 14, 22);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(px + 24, py + 50, 2, 3);

          // Front Open Counter Display Table
          ctx.fillStyle = '#92400e';
          ctx.fillRect(px + 34, py + 42, 50, 14);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(px + 32, py + 40, 54, 4);

          // Thematic Wares on Counter & Roof Signboard
          if (pr.kind === 'shop_market') {
            // Spices, silk bolts, gold scales
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(px + 38, py + 35, 8, 5);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(px + 50, py + 35, 8, 5);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(px + 64, py + 34, 10, 6);
          } else if (pr.kind === 'shop_forge') {
            // Glowing embers + steel blade rack
            ctx.fillStyle = '#f97316';
            ctx.fillRect(px + 38, py + 34, 12, 6);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(px + 58, py + 30, 3, 11);
            ctx.fillRect(px + 66, py + 30, 3, 11);
            ctx.fillRect(px + 74, py + 30, 3, 11);
          } else if (pr.kind === 'shop_alchemy') {
            // Glowing emerald, crimson & sapphire flasks
            ctx.fillStyle = '#34d399';
            ctx.fillRect(px + 38, py + 33, 6, 7);
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(px + 50, py + 34, 6, 6);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(px + 62, py + 32, 6, 8);
          } else if (pr.kind === 'shop_magic') {
            // Hovering rune orb & grimoires
            const bob = Math.sin(timeSec * 4) * 2;
            ctx.fillStyle = '#818cf8';
            ctx.fillRect(px + 40, py + 33, 10, 7);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(px + 64, py + 30 + bob, 8, 8);
          } else if (pr.kind === 'shop_tavern') {
            // Warm glowing tavern window + ale kegs
            ctx.fillStyle = '#fde047';
            ctx.fillRect(px + 38, py + 32, 16, 8);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(px + 62, py + 34, 10, 8);
            ctx.fillRect(px + 74, py + 34, 10, 8);
          }

          // Hanging Signboard Badge on Roof
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px + 30, py + 6, 36, 12);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 30, py + 6, 36, 12);
          ctx.fillStyle = '#fef3c7';
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'center';
          const shopBadge =
            pr.kind === 'shop_forge'
              ? 'FORGE'
              : pr.kind === 'shop_alchemy'
              ? 'POTIONS'
              : pr.kind === 'shop_magic'
              ? 'ARCANA'
              : pr.kind === 'shop_tavern'
              ? 'TAVERN'
              : 'MARKET';
          ctx.fillText(shopBadge, px + 48, py + 15);
        } else if (pr.kind === 'dummy') {
          // Wooden Swordmaster Training Dummy
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(px + 8, py + 26, 16, 4);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 14, py + 12, 4, 16);
          ctx.fillRect(px + 6, py + 14, 20, 4);
          ctx.fillStyle = '#d97706';
          ctx.fillRect(px + 10, py + 4, 12, 12);
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(px + 12, py + 6, 8, 6);
        }
      });

      // Draw Floor Traps
      sim.map.traps.forEach((tr) => {
        const tx = tr.x * TILE_SIZE;
        const ty = tr.y * TILE_SIZE;
        const cycle = ((timeSec + tr.phase) % tr.period) / tr.period;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(tx + 4, ty + 4, 24, 24);
        if (cycle >= 0.72) {
          ctx.fillStyle = tr.kind === 'flame' ? '#f97316' : tr.kind === 'cursed' ? '#a855f7' : '#e2e8f0';
          ctx.fillRect(tx + 6, ty + 6, 8, 8);
          ctx.fillRect(tx + 18, ty + 6, 8, 8);
          ctx.fillRect(tx + 6, ty + 18, 8, 8);
          ctx.fillRect(tx + 18, ty + 18, 8, 8);
        } else if (cycle >= 0.52) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.strokeRect(tx + 3, ty + 3, 26, 26);
        }
      });

      // Draw Treasure Chests
      const openedChests = w.openedChests || [];
      sim.map.chests.forEach((ch) => {
        const cx = ch.x * TILE_SIZE;
        const cy = ch.y * TILE_SIZE;
        const isOpened = openedChests.includes(ch.id);
        ctx.fillStyle = isOpened ? '#44403c' : '#92400e';
        ctx.fillRect(cx + 4, cy + 8, 24, 18);
        ctx.fillStyle = isOpened ? '#78716c' : TIER_COLORS[ch.tier].hex;
        ctx.fillRect(cx + 4, cy + (isOpened ? 5 : 8), 24, 5);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(cx + 13, cy + 13, 6, 5);
        if (!isOpened) {
          ctx.fillStyle = '#fef08a';
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Chest', cx + 16, cy + 3);
        }
      });

      // Draw Placed Housing Furniture inside Player Homestead
      if (sim.zoneId === 'housing') {
        const slotPositions = [
          { x: 30, y: 18 },
          { x: 36, y: 18 },
          { x: 52, y: 18 },
          { x: 57, y: 18 },
          { x: 30, y: 32 },
          { x: 57, y: 32 },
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

      // Draw Detailed Pixel-Art Workstations & Service Counters (No square dots!)
      sim.map.stations.forEach((st) => {
        const sx = st.x * TILE_SIZE;
        const sy = st.y * TILE_SIZE;
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(sx + 2, sy + 24, 28, 6);

        if (st.kind === 'blacksmith' || st.kind === 'repair_anvil') {
          // Forge Hearth + Anvil + Hammer + Embers
          ctx.fillStyle = '#334155';
          ctx.fillRect(sx + 4, sy + 14, 24, 12);
          ctx.fillStyle = '#64748b';
          ctx.fillRect(sx + 2, sy + 10, 28, 6);
          ctx.fillStyle = Math.sin(timeSec * 8 + sx) > 0 ? '#f97316' : '#fbbf24';
          ctx.fillRect(sx + 8, sy + 6, 8, 5);
          ctx.fillStyle = st.kind === 'repair_anvil' ? '#38bdf8' : '#cbd5e1';
          ctx.fillRect(sx + 18, sy + 4, 9, 5);
        } else if (st.kind === 'alchemist') {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(sx + 5, sy + 11, 22, 16);
          ctx.fillStyle = '#334155';
          ctx.fillRect(sx + 4, sy + 9, 24, 4);
          ctx.fillStyle = Math.sin(timeSec * 6 + sx) > 0 ? '#10b981' : '#34d399';
          ctx.fillRect(sx + 8, sy + 7, 16, 4);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(sx + 12, sy + 3, 4, 4);
        } else if (st.kind === 'market') {
          ctx.fillStyle = '#92400e';
          ctx.fillRect(sx + 2, sy + 14, 28, 14);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(sx + 2, sy + 4, 10, 7);
          ctx.fillRect(sx + 20, sy + 4, 10, 7);
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(sx + 12, sy + 4, 8, 7);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(sx + 8, sy + 12, 6, 4);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(sx + 18, sy + 12, 6, 4);
        } else if (st.kind === 'carriage_post') {
          // Timber Stagecoach Signpost & Lantern
          ctx.fillStyle = '#78350f';
          ctx.fillRect(sx + 13, sy + 4, 6, 24);
          ctx.fillStyle = '#d97706';
          ctx.fillRect(sx + 4, sy + 7, 24, 7);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(sx + 22, sy + 13, 5, 6);
        } else if (st.kind === 'faction_guild') {
          // Crest Banner & Registration Lectern
          ctx.fillStyle = '#4c1d95';
          ctx.fillRect(sx + 4, sy + 4, 24, 22);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(sx + 12, sy + 8, 8, 10);
        } else if (st.kind === 'weekly_dungeon') {
          const pulse = Math.sin(timeSec * 4) * 2;
          ctx.fillStyle = '#312e81';
          ctx.fillRect(sx + 4, sy + 4, 24, 24);
          ctx.fillStyle = '#a855f7';
          ctx.fillRect(sx + 8, sy + 8 + pulse * 0.5, 16, 16);
        } else if (st.kind === 'waystone') {
          const hover = Math.sin(timeSec * 4) * 2;
          ctx.fillStyle = '#334155';
          ctx.fillRect(sx + 6, sy + 20, 20, 8);
          ctx.fillStyle = '#0ea5e9';
          ctx.fillRect(sx + 10, sy + 4 + hover, 12, 16);
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(sx + 13, sy + 7 + hover, 6, 10);
        } else {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(sx + 5, sy + 14, 4, 14);
          ctx.fillRect(sx + 23, sy + 14, 4, 14);
          ctx.fillStyle = '#92400e';
          ctx.fillRect(sx + 3, sy + 4, 26, 16);
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(sx + 6, sy + 7, 9, 10);
          ctx.fillStyle = st.kind === 'raid_gate' ? '#ef4444' : '#a78bfa';
          ctx.fillRect(sx + 17, sy + 7, 9, 10);
        }

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(st.label, sx + 16, sy - 4);
      });

      // Draw Detailed Multi-Layered Resource Nodes (Ores & Botanical Plants)
      sim.nodes.forEach((n) => {
        if (!n.available) return;
        const glint = Math.sin(timeSec * 4 + n.x) > 0.65;
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(n.x, n.y + 9, 12, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        if (n.kind === 'ore') {
          const crystalColor = ITEMS[n.itemId]?.color || '#fbbf24';
          ctx.fillStyle = '#475569';
          ctx.beginPath();
          ctx.arc(n.x, n.y + 2, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#64748b';
          ctx.fillRect(n.x - 9, n.y - 3, 18, 9);
          // Gleaming multi-shard veins
          ctx.fillStyle = crystalColor;
          ctx.fillRect(n.x - 6, n.y - 8, 5, 9);
          ctx.fillRect(n.x + 1, n.y - 10, 6, 11);
          ctx.fillRect(n.x - 2, n.y - 2, 5, 6);
          ctx.fillStyle = glint ? '#ffffff' : 'rgba(255,255,255,0.45)';
          ctx.fillRect(n.x + 2, n.y - 9, 2, 4);
        } else {
          const sway = Math.round(Math.sin(timeSec * 2.5 + n.x) * 1.2);
          const petalColor = ITEMS[n.itemId]?.color || '#4ade80';
          ctx.fillStyle = '#14532d';
          ctx.fillRect(n.x - 6, n.y + 1, 12, 5);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(n.x - 1, n.y - 6, 2, 10);
          ctx.fillRect(n.x - 7, n.y - 1, 5, 3);
          ctx.fillRect(n.x + 2, n.y - 1, 5, 3);
          ctx.fillStyle = petalColor;
          ctx.fillRect(n.x - 5 + sway, n.y - 10, 4, 4);
          ctx.fillRect(n.x + 1 + sway, n.y - 10, 4, 4);
          ctx.fillRect(n.x - 2 + sway, n.y - 12, 4, 5);
          if (glint) {
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(n.x - 1 + sway, n.y - 9, 2, 2);
          }
        }
      });

      const animFrame = (Math.floor(timeSec * 3) % 2) as 0 | 1;
      const playerAuth = getPlayerPowerAndAuthority(p, w);
      const dayPhase = getDayPhaseInfo(w.worldTimeSeconds);

      // Draw Named NPCs, Shopkeepers, Gate Guards, Merchant Wagons & Gilded Noble Carriages
      Object.values(NPCS).forEach((npc) => {
        const inZone = npc.zone === sim.zoneId || (sim.zoneId === 'housing' && w.marriedNpcId === npc.id);
        if (!inZone) return;
        const sched = getNpcScheduleStatus(npc, w.worldTimeSeconds);
        const mot = sim.zoneId === 'housing' ? undefined : sim.npcMotion[npc.id];
        const nx = !sched.isAwake
          ? (sim.zoneId === 'housing' ? 48 : npc.homeX) * TILE_SIZE + 16
          : mot
          ? mot.x
          : (sim.zoneId === 'housing' ? 48 : npc.homeX) * TILE_SIZE + 16;
        const ny = !sched.isAwake
          ? (sim.zoneId === 'housing' ? 22 : npc.homeY) * TILE_SIZE + 16
          : mot
          ? mot.y
          : (sim.zoneId === 'housing' ? 22 : npc.homeY) * TILE_SIZE + 16;
        const authLocked = npc.requiredAuthority > playerAuth.authorityRank;

        if (!sched.isAwake) {
          // Citizen / Noble / Royal resting indoors at night: draw quiet Zzz & warm hearth lantern
          const bob = Math.sin(timeSec * 2.5 + nx) * 2.5;
          ctx.save();
          const grad = ctx.createRadialGradient(nx, ny, 4, nx, ny, 28);
          grad.addColorStop(0, 'rgba(99, 102, 241, 0.25)');
          grad.addColorStop(1, 'rgba(99, 102, 241, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(nx, ny, 28, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.arc(nx, ny, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#818cf8';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.font = 'bold 10px monospace';
          ctx.fillStyle = '#c7d2fe';
          ctx.fillText('Zzz', nx + 12, ny - 10 + bob);
          ctx.font = 'bold 9px sans-serif';
          ctx.fillStyle = '#94a3b8';
          ctx.fillText(`${npc.name} (Resting)`, nx, ny + 21);
          ctx.restore();
          return;
        }

        // Guard Lantern Aura during Evening & Night
        if (npc.socialRank === 'guard' && (dayPhase.isNight || dayPhase.isLanternsLit)) {
          const guardAlpha = Math.max(0.16, Math.min(0.32, dayPhase.lanternIntensity * 0.85));
          const lanternGrad = ctx.createRadialGradient(nx, ny, 6, nx, ny, 48);
          lanternGrad.addColorStop(0, `rgba(251, 191, 36, ${guardAlpha})`);
          lanternGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = lanternGrad;
          ctx.beginPath();
          ctx.arc(nx, ny, 48, 0, Math.PI * 2);
          ctx.fill();
        }

        const isMoving = !!mot && mot.speed > 0 && mot.pauseTimer <= 0;
        const wheelSpin = isMoving ? timeSec * 8 : 0;

        if (npc.transport === 'carriage') {
          const dir = mot ? mot.dir : 1;
          ctx.save();
          ctx.translate(Math.round(nx), Math.round(ny));
          ctx.scale(dir, 1);

          // Ground shadow under carriage & warhorse
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.fillRect(-30, 10, 74, 8);

          // Warhorse in front (+16 to +40)
          const trot = isMoving ? Math.sin(timeSec * 12) * 3 : 0;
          ctx.fillStyle = '#451a03';
          ctx.fillRect(16, -8, 18, 12); // barrel torso
          ctx.fillRect(28, -16, 8, 10); // arched neck
          ctx.fillRect(30, -19, 10, 6); // head/muzzle
          ctx.fillStyle = '#78350f'; // tail
          ctx.fillRect(12, -7, 4, 8);
          ctx.fillStyle = '#fbbf24'; // gilded barding / bridle
          ctx.fillRect(28, -15, 3, 8);
          ctx.fillRect(18, -8, 14, 3);
          // Horse hooves
          ctx.fillStyle = '#292524';
          ctx.fillRect(18, 4 + trot * 0.4, 3, 8);
          ctx.fillRect(23, 4 - trot * 0.4, 3, 8);
          ctx.fillRect(29, 4 - trot * 0.4, 3, 8);
          ctx.fillRect(33, 4 + trot * 0.4, 3, 8);

          // Hitch shafts
          ctx.fillStyle = '#78350f';
          ctx.fillRect(8, -2, 14, 3);

          // Gilded Coach Cabin (-28 to +10)
          ctx.fillStyle = npc.shirtColor || '#7e22ce';
          ctx.fillRect(-26, -20, 36, 22);
          ctx.fillStyle = npc.accentColor || '#fbbf24';
          ctx.fillRect(-28, -23, 40, 4); // gilded roof trim
          ctx.fillRect(-26, 0, 36, 3);   // gold chassis trim
          ctx.fillRect(-22, -26, 28, 3); // roof crown rail
          // Arched Velvet Coach Window with passenger silhouette
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(-17, -16, 18, 11);
          ctx.fillStyle = npc.skinColor || '#f1c27d';
          ctx.fillRect(-11, -13, 6, 5);
          ctx.fillStyle = npc.accentColor || '#fbbf24';
          ctx.fillRect(-10, -15, 4, 2); // miniature coronet inside carriage
          // Lantern glow at coachman post
          ctx.fillStyle = '#fde047';
          ctx.fillRect(9, -15, 4, 4);

          // Two Spoked Gilded Wheels
          [-18, 2].forEach((wx) => {
            ctx.fillStyle = '#451a03';
            ctx.beginPath();
            ctx.arc(wx, 7, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(wx, 7, 6.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(wx + Math.cos(wheelSpin) * 5, 7 + Math.sin(wheelSpin) * 5);
            ctx.lineTo(wx - Math.cos(wheelSpin) * 5, 7 - Math.sin(wheelSpin) * 5);
            ctx.moveTo(wx - Math.sin(wheelSpin) * 5, 7 + Math.cos(wheelSpin) * 5);
            ctx.lineTo(wx + Math.sin(wheelSpin) * 5, 7 - Math.cos(wheelSpin) * 5);
            ctx.stroke();
          });

          ctx.restore();

          ctx.textAlign = 'center';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillStyle = '#e879f9';
          ctx.fillText(`♛ ${npc.name}'s Carriage${authLocked ? ' 🔒' : ''}`, nx, ny - 33);
          ctx.font = 'bold 9px monospace';
          ctx.fillStyle = authLocked ? '#fb923c' : '#fde68a';
          ctx.fillText(`Lv ${npc.level} · ${(npc.wealthGold || 0).toLocaleString()}G${authLocked ? ` · Auth ${npc.requiredAuthority}` : ''}`, nx, ny - 23);
        } else if (npc.transport === 'wagon') {
          const dir = mot ? mot.dir : 1;
          ctx.save();
          ctx.translate(Math.round(nx), Math.round(ny));
          ctx.scale(dir, 1);

          // Ground shadow
          ctx.fillStyle = 'rgba(0,0,0,0.32)';
          ctx.fillRect(-26, 10, 62, 7);

          // Pack mule / pony in front
          const trot = isMoving ? Math.sin(timeSec * 10) * 2.5 : 0;
          ctx.fillStyle = '#78350f';
          ctx.fillRect(14, -7, 15, 10);
          ctx.fillRect(25, -13, 6, 8);
          ctx.fillRect(27, -15, 7, 5);
          ctx.fillStyle = '#292524';
          ctx.fillRect(15, 3 + trot * 0.4, 3, 7);
          ctx.fillRect(20, 3 - trot * 0.4, 3, 7);
          ctx.fillRect(26, 3 + trot * 0.4, 3, 7);

          // Hitch bar
          ctx.fillStyle = '#92400e';
          ctx.fillRect(6, -1, 12, 3);

          // Covered Supply Wagon Bed & Canvas Canopy
          ctx.fillStyle = '#78350f';
          ctx.fillRect(-24, -6, 32, 9);
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(-22, -20, 26, 15);
          ctx.fillStyle = '#d97706';
          ctx.fillRect(-22, -20, 26, 2); // rope strapping
          ctx.fillRect(-13, -20, 2, 15);
          // Crates/sacks visible at back
          ctx.fillStyle = '#b45309';
          ctx.fillRect(-24, -12, 6, 6);

          // Spinning Wooden Wheels
          [-16, 2].forEach((wx) => {
            ctx.strokeStyle = '#92400e';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(wx, 6, 6, 0, Math.PI * 2);
            ctx.stroke();
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(wx + Math.cos(wheelSpin) * 5, 6 + Math.sin(wheelSpin) * 5);
            ctx.lineTo(wx - Math.cos(wheelSpin) * 5, 6 - Math.sin(wheelSpin) * 5);
            ctx.stroke();
          });

          ctx.restore();

          ctx.textAlign = 'center';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillStyle = '#fde047';
          ctx.fillText(`🛒 ${npc.name}'s Wagon`, nx, ny - 30);
          ctx.font = 'bold 9px monospace';
          ctx.fillStyle = '#94a3b8';
          ctx.fillText(`${npc.occupation || 'Supply Caravan'} · Lv ${npc.level}`, nx, ny - 20);
        } else {
          const isMonarch = npc.socialRank === 'king' || npc.socialRank === 'queen';
          const isMaster = npc.socialRank === 'swordmaster' || npc.socialRank === 'archmage';
          const isChild =
            npc.familyRole === 'child' ||
            npc.familyRole === 'prince' ||
            npc.familyRole === 'princess' ||
            npc.familyRole === 'noble_heir';
          const drawSz = isChild ? 28 : isMonarch || isMaster ? 42 : 36;
          const spr = getNpcSprite(
            npc.id,
            npc.shirtColor,
            npc.hairColor,
            npc.skinColor,
            npc.race,
            npc.socialRank,
            animFrame,
            npc.accentColor,
            npc.gender || 'male',
            isChild
          );
          ctx.drawImage(spr, Math.round(nx - drawSz / 2), Math.round(ny - drawSz / 2 - 4), drawSz, drawSz);

          ctx.textAlign = 'center';
          ctx.font = isMonarch || isMaster ? 'bold 11px sans-serif' : 'bold 10px sans-serif';
          ctx.fillStyle =
            w.marriedNpcId === npc.id
              ? '#fb7185'
              : isMonarch
              ? '#fbbf24'
              : npc.socialRank === 'swordmaster'
              ? '#f87171'
              : npc.socialRank === 'archmage'
              ? '#38bdf8'
              : npc.socialRank === 'guard'
              ? '#93c5fd'
              : npc.socialRank === 'noble'
              ? '#c084fc'
              : npc.socialRank === 'commoner'
              ? '#cbd5e1'
              : '#fde047';
          const crownMark =
            npc.socialRank === 'king'
              ? '♔ '
              : npc.socialRank === 'queen'
              ? '♕ '
              : npc.socialRank === 'swordmaster'
              ? '⚔ '
              : npc.socialRank === 'archmage'
              ? '✦ '
              : npc.socialRank === 'guard'
              ? '🛡 '
              : '';
          const sexMark = npc.gender === 'female' ? '♀' : '♂';
          const lockMark = authLocked ? ' 🔒' : '';
          const tag = w.marriedNpcId === npc.id ? `♥ ${npc.name}` : `${crownMark}${npc.name} ${sexMark}${lockMark}`;
          ctx.fillText(tag, nx, ny - (isChild ? 23 : 28));

          ctx.font = 'bold 9px monospace';
          ctx.fillStyle = authLocked ? '#fb923c' : '#94a3b8';
          const occLabel = npc.occupation ? npc.occupation.split(' ')[0] : '';
          ctx.fillText(
            `Lv ${npc.level}${authLocked ? ` · Auth ${npc.requiredAuthority}` : occLabel ? ` · ${occLabel}` : ''}`,
            nx,
            ny - (isChild ? 14 : 18)
          );
        }
      });

      // Draw Enemies & Telegraphs
      let activeBoss: HudSnapshot['bossBar'] = null;
      sim.enemies.forEach((e) => {
        if (!e.alive) return;
        const tmpl = ENEMY_TEMPLATES[e.templateId];

        if (tmpl.isBoss) {
          activeBoss = { name: `${tmpl.name}${e.bossEnraged ? ' (Enraged)' : ''}`, tier: tmpl.tier, hp: Math.max(0, e.hp), maxHp: e.maxHp };
        }

        // Boss Enrage Aura
        if (e.bossEnraged) {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(e.x, e.y, tmpl.radius + 10 + Math.sin(timeSec * 8) * 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Boss AoE Telegraph Ring
        if (e.aoeWindup > 0) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
          ctx.beginPath();
          ctx.arc(e.aoeX, e.aoeY, e.aoeRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Charger Telegraph Lane
        if (e.chargeWindup > 0) {
          ctx.save();
          ctx.translate(e.x, e.y);
          ctx.rotate(e.chargeAngle);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
          ctx.fillRect(0, -16, 175, 32);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.strokeRect(0, -16, 175, 32);
          ctx.restore();
        }

        // Melee/Ranged windup ring
        if (e.windupTimer > 0) {
          ctx.strokeStyle = tmpl.behavior === 'ranged' ? (tmpl.projectileColor || '#f97316') : '#fbbf24';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, tmpl.radius + 8, 0, Math.PI * 2);
          ctx.stroke();
        }

        const size = tmpl.isBoss ? 54 : 36;
        const spr = getEnemySprite(e.templateId, tmpl.color, tmpl.accent, !!tmpl.isBoss, animFrame);
        ctx.drawImage(spr, Math.round(e.x - size / 2), Math.round(e.y - size / 2), size, size);

        if (e.hitFlash > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fillRect(Math.round(e.x - size / 2), Math.round(e.y - size / 2), size, size);
        }

        // HP Bar
        const bw = tmpl.isBoss ? 52 : 30;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(e.x - bw / 2, e.y - size / 2 - 8, bw, 4);
        ctx.fillStyle = TIER_COLORS[tmpl.tier].hex;
        ctx.fillRect(e.x - bw / 2, e.y - size / 2 - 8, bw * Math.max(0, e.hp / e.maxHp), 4);
      });

      // Draw Player Hero (+ Mount when riding overland)
      const pFrame = (Math.floor(sim.walkPhase) % 2) as 0 | 1;
      const isRidingOverland =
        p.mounted &&
        p.mount !== 'none' &&
        zoneDef.type !== 'palace' &&
        zoneDef.type !== 'fief' &&
        sim.zoneId !== 'housing' &&
        sim.zoneId !== 'guild_castle';
      const heroSpr = getHeroSprite(p.race, p.classId, p.classTier, pFrame, sim.facing, p.gender || 'male');
      if (sim.invulnTimer > 0) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
        ctx.stroke();
      } else if (sim.buffTimer > 0) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.save();
      if (sim.dodgeTimer > 0) ctx.globalAlpha = 0.65;
      if (isRidingOverland) {
        const mountSpr = getMountSprite(p.mount, pFrame, sim.facing);
        if (mountSpr) ctx.drawImage(mountSpr, Math.round(p.x - 22), Math.round(p.y - 20), 44, 44);
        ctx.drawImage(heroSpr, Math.round(p.x - 18), Math.round(p.y - 29), 36, 36);
      } else {
        ctx.drawImage(heroSpr, Math.round(p.x - 18), Math.round(p.y - 22), 36, 36);
      }
      ctx.restore();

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

      // Ambient World Biome Motes (fireflies, snowflakes, embers) + Warm Lantern Lighting
      const phaseInfo = getDayPhaseInfo(w.worldTimeSeconds);
      const isNightOrEvening = phaseInfo.phase === 'Night' || phaseInfo.phase === 'Evening';
      const lightIntensity = Math.max(0.06, phaseInfo.lanternIntensity);
      if (lightIntensity > 0.06 || phaseInfo.isLanternsLit) {
        const flicker = Math.sin(timeSec * 5.2) * 0.018;
        const lampAlpha = Math.max(0.04, Math.min(0.42, lightIntensity + flicker));
        sim.map.props.forEach((pr) => {
          if (pr.kind !== 'lamp' && pr.kind !== 'brazier' && pr.kind !== 'shop_forge' && pr.kind !== 'shop_tavern') return;
          const lx = pr.x * TILE_SIZE + (pr.kind.startsWith('shop_') ? 48 : 16);
          const ly = pr.y * TILE_SIZE + (pr.kind.startsWith('shop_') ? 40 : 12);
          if (lx < sim.camX - 140 || lx > sim.camX + cw + 140 || ly < sim.camY - 140 || ly > sim.camY + ch + 140) return;
          const rad = pr.kind === 'brazier' || pr.kind.startsWith('shop_') ? 96 : 72;
          const g = ctx.createRadialGradient(lx, ly, 6, lx, ly, rad);
          g.addColorStop(0, `rgba(251, 191, 36, ${lampAlpha})`);
          g.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(lx, ly, rad, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Ambient drifting motes in visible camera area (pollen, evening/night fireflies, snow, embers, Abyss purple rift particles)
      const isAbyssEventNow = Boolean(w.worldEvent?.active && w.worldEvent.kind === 'abyss_raid');
      const isDragonDen = sim.zoneId === 'dragons_den';
      const moteColor = isAbyssEventNow
        ? 'rgba(192,132,252,0.72)'
        : isDragonDen || isAshenZone
        ? 'rgba(251,146,60,0.72)'
        : isSnowZone
        ? 'rgba(224,242,254,0.68)'
        : isNightOrEvening
        ? 'rgba(190,242,100,0.62)'
        : 'rgba(253,224,71,0.45)';
      for (let m = 0; m < 22; m++) {
        const mx = sim.camX + (((m * 197 + Math.floor(timeSec * (isSnowZone ? 22 : isAbyssEventNow ? 24 : 14) * (m % 2 === 0 ? 1 : -0.6))) % Math.max(1, Math.floor(cw))) + Math.floor(cw)) % Math.max(1, Math.floor(cw));
        const my = sim.camY + (((m * 113 + Math.floor(timeSec * (isAshenZone || isDragonDen ? -28 : isSnowZone ? 34 : 10))) % Math.max(1, Math.floor(ch))) + Math.floor(ch)) % Math.max(1, Math.floor(ch));
        ctx.fillStyle = moteColor;
        ctx.fillRect(Math.round(mx), Math.round(my), isSnowZone || isDragonDen ? 3 : 2, isSnowZone || isDragonDen ? 3 : 2);
      }

      // Overland Compass Routing & Objective Guide Arrow around hero
      let guideTarget: { x: number; y: number } | null = null;
      let objectiveHint = 'Explore 88x58 Realms, Hunt Forests/Dungeons & Sell Materials at Markets (M)';

      if (w.trackedZoneId && w.trackedZoneId !== sim.zoneId) {
        const route = findZoneRoute(sim.zoneId, w.trackedZoneId);
        if (route.length >= 2) {
          const nextHop = route[1];
          const nextPortal = sim.map.portals.find((pt) => pt.targetZone === nextHop);
          if (nextPortal) {
            guideTarget = { x: nextPortal.x * TILE_SIZE + 16, y: nextPortal.y * TILE_SIZE + 16 };
            objectiveHint = `Compass → ${ZONES[w.trackedZoneId].name} (${route.length - 1} ${route.length === 2 ? 'leg' : 'legs'}: ${nextPortal.label})`;
          }
        }
      } else if (w.enemiesSlain < 4) {
        objectiveHint = `Travel to Heartland Woods or a Dungeon to hunt monsters for materials (${w.enemiesSlain}/4)`;
        let bestD = Infinity;
        sim.enemies.forEach((e) => {
          if (!e.alive) return;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bestD) {
            bestD = d;
            guideTarget = { x: e.x, y: e.y };
          }
        });
        if (!guideTarget) {
          const forestPortal = sim.map.portals.find((pt) => pt.targetZone === 'forest_solgard') || sim.map.portals[0];
          if (forestPortal) {
            guideTarget = { x: forestPortal.x * TILE_SIZE + 16, y: forestPortal.y * TILE_SIZE + 16 };
          }
        }
      } else if (p.classTier === 'Lower') {
        const warrenDone = w.activeQuests['ascend_higher']?.completed || w.activeQuests['ascend_higher']?.claimed;
        if (!warrenDone) {
          objectiveHint =
            sim.zoneId === 'dungeon_warren'
              ? `Defeat Goblins & Warlord Skrag (${w.activeQuests['ascend_higher']?.progress || 0}/5)`
              : p.level < 4
              ? `Reach Lv 4 (${p.level}/4) & walk through Heartland Woods to Goblin Warren`
              : 'Walk through Heartland Woods into Goblin Warren for Higher Class Trial';
          const route = findZoneRoute(sim.zoneId, 'dungeon_warren');
          const nextPortal = route.length >= 2 ? sim.map.portals.find((pt) => pt.targetZone === route[1]) : undefined;
          if (nextPortal) guideTarget = { x: nextPortal.x * TILE_SIZE + 16, y: nextPortal.y * TILE_SIZE + 16 };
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
          ctx.fillStyle = w.trackedZoneId ? '#38bdf8' : '#fbbf24';
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(-4, -5);
          ctx.lineTo(-2, 0);
          ctx.lineTo(-4, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Smooth 5-phase Morning / Noon / Afternoon / Evening / Night atmospheric lighting (indoors stay warmly candlelit)
      const isBrightInterior = zoneDef.type === 'palace' || sim.zoneId === 'housing' || sim.zoneId === 'guild_castle';
      ctx.fillStyle = isBrightInterior ? phaseInfo.interiorTintColor : phaseInfo.tintColor;
      ctx.fillRect(0, 0, cw + 2, ch + 2);

      if (!isBrightInterior && zoneDef.type !== 'dungeon' && zoneDef.type !== 'raid') {
        const sunX =
          phaseInfo.phase === 'Morning'
            ? cw * 0.18
            : phaseInfo.phase === 'Noon'
            ? cw * 0.5
            : phaseInfo.phase === 'Afternoon'
            ? cw * 0.78
            : phaseInfo.phase === 'Evening'
            ? cw * 0.88
            : cw * 0.25;
        const sunY = phaseInfo.phase === 'Noon' ? -ch * 0.1 : ch * 0.04;
        const skyGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, Math.max(cw, ch) * 0.75);
        skyGrad.addColorStop(0, phaseInfo.skyGlowColor);
        skyGrad.addColorStop(1, phaseInfo.skyGlowEdgeColor);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, cw + 2, ch + 2);
      }

      // Sync HUD at ~15Hz
      sim.hudTimer += dt;
      if (sim.hudTimer >= 0.07) {
        sim.hudTimer = 0;
        const near = findNearestInteractable();
        const dur = p.durability || { weapon: 85, weaponMax: 85, armor: 85, armorMax: 85, ring: 85, ringMax: 85 };
        const minDurPct = Math.round(
          Math.min(
            getDurabilityRatio(dur.weapon, dur.weaponMax),
            getDurabilityRatio(dur.armor, dur.armorMax),
            getDurabilityRatio(dur.ring, dur.ringMax)
          ) * 100
        );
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
          dodgeCooldown: sim.dodgeCooldown,
          buffTimer: sim.buffTimer,
          interactPrompt: near ? { label: near.label, kind: near.kind } : null,
          bossBar: activeBoss,
          worldTimeSeconds: w.worldTimeSeconds,
          dayNumber: w.dayNumber,
          playerDead: sim.dead,
          objectiveHint,
          mounted: Boolean(p.mounted && p.mount !== 'none'),
          mountType: p.mount || 'none',
          minDurabilityPct: minDurPct,
          worldEvent: w.worldEvent || null,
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
