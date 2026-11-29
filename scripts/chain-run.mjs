#!/usr/bin/env node
/**
 * Drive one full Abyss Bounty run on Sui Testnet through the deployed
 * `run_map` package, so the on-chain loop can be validated without the browser.
 *
 * Usage:
 *   PK=<suiprivkey...> node scripts/chain-run.mjs [classId] [dungeon]
 *
 * The key must own enough SUI for ~25 transactions. Reads use the Sui CLI
 * (JSON content), writes use @mysten/sui so vector arguments stay typed.
 */
import { execFileSync } from 'node:child_process';
import { Transaction } from '@mysten/sui/transactions';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { decodeSuiPrivateKey } from '@mysten/sui/cryptography';
import { SuiGrpcClient } from '@mysten/sui/grpc';

const PKG = process.env.RUN_MAP_PACKAGE_ID ?? '0x35e4724a635fee743ffa2e9bf5083dca4ca50f1e44a43b45c1d01184636e1263';
const REGISTRY = process.env.BADGE_REGISTRY_ID ?? '0xad1feaf347a18ef4446f0e05b35b007a4a5f2c2c0f470e259df9ed1f308cbe15';
const SUI = process.env.SUI_BIN ?? '/tmp/sui-bin/sui';
const SUI_HOME = process.env.SUI_HOME ?? '/tmp/sui-home';
const CLOCK = '0x8';
const RPC = 'https://fullnode.testnet.sui.io:443';

const ACTION_ATTACK = 2;
const ACTION_SKILL = 3;
const ACTION_ITEM = 4;
const ACTION_REVEAL = 1;
const ACTION_TALENT = 6;
const TILE_CHEST = 3;
const TILE_EGG = 4;
const TILE_MONSTER = 5;
const SKILL_MP = 8;
const SKILL_INDEX = 1;
const SKILL_MULT = 10;

const pk = process.env.PK;
if (!pk) throw new Error('PK (suiprivkey...) is required');
const { secretKey } = decodeSuiPrivateKey(pk);
const keypair = Ed25519Keypair.fromSecretKey(secretKey);
const sender = keypair.toSuiAddress();
const client = new SuiGrpcClient({ network: 'testnet', baseUrl: RPC });

const num = (v) => (typeof v === 'string' ? Number(v) : Number(v ?? 0));
const min = (a, b) => (a < b ? a : b);

function cli(args) {
  return execFileSync(SUI, args, { env: { ...process.env, HOME: SUI_HOME }, encoding: 'utf8' });
}
function readRun(id) {
  return JSON.parse(cli(['client', 'object', id, '--json'])).content;
}
function createdRunMap(digest) {
  const tx = JSON.parse(cli(['client', 'tx-block', digest, '--json']));
  const created = (tx.objectChanges ?? []).find(
    (c) => c.type === 'created' && String(c.objectType ?? '').includes('::run_map::RunMap'),
  );
  if (!created) throw new Error(`no RunMap created in ${digest}`);
  return created.objectId;
}

async function send(tx) {
  tx.setSender(sender);
  tx.setGasBudgetIfNotSet(100_000_000);
  const res = await client.signAndExecuteTransaction({ signer: keypair, transaction: tx });
  const digest = res.digest ?? res.Transaction?.digest;
  return { digest, res };
}

function dmg(raw, res) {
  const d = Math.floor((raw * (100 - res)) / 100);
  return d === 0 ? 1 : d;
}

/** Build one floor's replay: talents, safe reveals, heal, skills, then exact attacks. */
function planFloor(run) {
  const kinds = [];
  const targets = [];
  const values = [];
  const push = (k, t, v = 0) => { kinds.push(k); targets.push(t); values.push(v); };

  const maxHp = num(run.max_hp);
  const physRes = num(run.phys_res);
  const atk = num(run.atk);
  let hp = num(run.hp);
  let mp = num(run.mp);
  let potions = num(run.potions);
  const healPotion = () => {
    potions -= 1;
    hp = Math.min(maxHp, hp + Math.floor((maxHp * 45) / 100));
    push(ACTION_ITEM, 0, 0);
  };
  const counterDmg = Math.max(1, Math.floor((10 * (100 - physRes)) / 100));

  if (run.pending_talent) push(ACTION_TALENT, 1);

  // Reveal only reachable chest/egg tiles: free resources, no monster damage.
  const tiles = (run.tiles ?? []).map((t) => ({ ...t, kind: num(t.kind), revealed: Boolean(t.revealed), monster: num(t.monster) }));
  const revealed = tiles.map((t) => t.revealed);
  const aliveMonsters = new Set((run.monsters ?? []).map((m, i) => (m.alive ? i : -1)).filter((i) => i >= 0));
  const monsterTiles = new Set(tiles.map((t, i) => (t.kind === TILE_MONSTER && aliveMonsters.has(t.monster) ? i : -1)).filter((i) => i >= 0));
  const blocked = (idx) => {
    const x = idx % 5, y = Math.floor(idx / 5);
    for (const t of monsterTiles) {
      if (!revealed[t]) continue;
      const tx = t % 5, ty = Math.floor(t / 5);
      if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) === 1) return true;
    }
    return false;
  };
  const neighborRevealed = (idx) => {
    const x = idx % 5, y = Math.floor(idx / 5);
    return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([nx, ny]) => {
      if (nx < 0 || ny < 0 || nx > 4 || ny > 5) return false;
      return revealed[ny * 5 + nx];
    });
  };
  for (let guard = 0; guard < 40; guard += 1) {
    const next = tiles.findIndex((t, i) => !revealed[i] && (t.kind === TILE_CHEST || t.kind === TILE_EGG) && !blocked(i) && neighborRevealed(i));
    if (next < 0) break;
    push(ACTION_REVEAL, next);
    revealed[next] = true;
  }

  if (hp * 100 < maxHp * 80 && potions > 0) healPotion();

  // Splash skills one-shot most targets and skip their counterattack.
  const monsters = (run.monsters ?? []).map((m, i) => ({ i, alive: Boolean(m.alive), hp: num(m.hp), res: num(m.phys_res) }));
  const byRes = monsters.filter((m) => m.alive).sort((a, b) => b.res - a.res);
  for (const m of byRes) {
    if (mp < SKILL_MP) break;
    mp -= SKILL_MP;
    push(ACTION_SKILL, m.i, SKILL_INDEX);
    const dmg = Math.max(1, Math.floor((atk * SKILL_MULT * (100 - m.res)) / 100));
    if (dmg >= m.hp) m.alive = false; else m.hp -= dmg;
  }

  for (const m of byRes.filter((x) => x.alive).sort((a, b) => a.res - b.res)) {
    const per = Math.max(1, Math.floor((atk * (100 - m.res)) / 100));
    while (m.alive) {
      push(ACTION_ATTACK, m.i);
      if (per >= m.hp) { m.alive = false; break; }
      m.hp -= per;
      hp -= counterDmg;
      if (hp < maxHp * 0.35 && potions > 0) healPotion();
    }
  }

  if (kinds.length === 0) push(ACTION_ATTACK, 0);
  return { kinds, targets, values };
}

function startTx(classId, dungeon) {
  const tx = new Transaction();
  tx.moveCall({
    target: `${PKG}::run_map::start_run`,
    arguments: [tx.pure.u8(classId), tx.pure.u8(dungeon), tx.object(CLOCK)],
  });
  return tx;
}

function finishTx(runId) {
  const tx = new Transaction();
  tx.moveCall({
    target: `${PKG}::run_map::finish_run`,
    arguments: [tx.object(runId), tx.object(REGISTRY), tx.object('0x6')],
  });
  return tx;
}

function createdBadge(digest) {
  const tx = JSON.parse(cli(['client', 'tx-block', digest, '--json']));
  const created = (tx.objectChanges ?? []).find(
    (c) => c.type === 'created' && String(c.objectType ?? '').includes('::badge::Badge'),
  );
  return created?.objectId;
}

function floorTx(runId, plan) {
  const tx = new Transaction();
  const run = tx.object(runId);
  const total = plan.kinds.length;
  const size = Math.max(1, Math.ceil(total / 3));
  for (let i = 0; i < 3; i += 1) {
    const from = i * size;
    const to = Math.min(total, (i + 1) * size);
    if (from >= to) continue;
    tx.moveCall({
      target: `${PKG}::run_map::complete_floor_part_safe`,
      arguments: [
        run,
        tx.pure.vector('u8', plan.kinds.slice(from, to)),
        tx.pure.vector('u8', plan.targets.slice(from, to)),
        tx.pure.vector('u64', plan.values.slice(from, to)),
      ],
    });
  }
  tx.moveCall({ target: `${PKG}::run_map::complete_floor_finish`, arguments: [run, tx.object(CLOCK)] });
  return tx;
}

const maxFloor = Number(process.env.MAX_FLOORS ?? 20);
const classId = Number(process.argv[2] ?? 0);
const dungeon = Number(process.argv[3] ?? 0);
console.log(`sender ${sender}`);
console.log(`package ${PKG} class ${classId} dungeon ${dungeon}`);

let runId = process.env.RUN_ID;
if (!runId) {
  const start = await send(startTx(classId, dungeon));
  console.log(`start_run digest ${start.digest}`);
  runId = createdRunMap(start.digest);
}
console.log(`run ${runId}`);

for (let attempt = 0; attempt < 80; attempt += 1) {
  const run = readRun(runId);
  const floor = num(run.floor);
  // RunMap packs victory/defeat/boss/elite into one flags byte.
  const flags = num(run.flags);
  const victory = (flags & 1) !== 0;
  const defeat = (flags & 2) !== 0;
  if (victory || defeat) {
    console.log(`finished: ${victory ? 'victory' : 'defeat'} floor ${floor} kills ${num(run.kills)}`);
    if (victory) {
      const claim = await send(finishTx(runId));
      const badgeId = createdBadge(claim.digest);
      console.log(`finish_run digest ${claim.digest} badge ${badgeId ?? 'none'}`);
    }
    break;
  }
  if (floor > maxFloor) {
    console.log(`stopping at floor ${floor} (MAX_FLOORS=${maxFloor})`);
    break;
  }
  const required = (flags & 12) !== 0 ? 1 : 4;
  if (num(run.floor_kills) >= required) {
    console.log(`floor ${floor} already cleared, waiting for replay`);
    continue;
  }
  const plan = planFloor(run);
  console.log(`floor ${floor} hp ${num(run.hp)}/${num(run.max_hp)} mp ${num(run.mp)} actions ${plan.kinds.length}`);
  try {
    const out = await send(floorTx(runId, plan));
    console.log(`  floor ${floor} ok ${out.digest}`);
  } catch (error) {
    const message = String(error?.message ?? error);
    console.log(`  floor ${floor} retry: ${message.slice(0, 220)}`);
  }
}

console.log(JSON.stringify({ runId }, null, 2));
