// Copyright (c) Abyss Bounty
// Full 5x6 map state + deterministic action replay.
//
// The client (`src/game/turn.ts`) is the rule engine; this module is its on-chain
// mirror. Every random draw has to happen in the same order on both sides, so a
// floor replays to the same state from the same seed and action list. The draw
// table lives in MOVE_REPLAY_ARCHITECTURE §6.2 — read it before touching a rule.

module bounty_hunter::run_map;

use bounty_hunter::badge::{Self, BadgeRegistry};
use bounty_hunter::equipment::{Self, Equipment};

use sui::clock::Clock;
use sui::event;
use sui::random::{Self, Random};

const MAX_FLOOR: u8 = 20;
const SEASON: u64 = 1;
const BOSS_BADGE_KIND: u16 = 3;
const TILE_COUNT: u64 = 30;
const MONSTER_COUNT: u64 = 4;
const MAX_ACTIONS: u64 = 1024;

// Class ids, in the order `CLASSES` lists them in the client.
const CLASS_BLADE: u8 = 0;
const CLASS_RANGER: u8 = 1;
const CLASS_WARLOCK: u8 = 2;

const STATUS_ACTIVE: u8 = 0;
const STATUS_FINISHED: u8 = 1;

// RunMap packs its small booleans and status into one byte to stay under the
// VM's 32-field limit; `loadout` uses the space that frees up.
const FLAG_VICTORY: u8 = 1;
const FLAG_DEFEAT: u8 = 2;
const FLAG_BOSS: u8 = 4;
const FLAG_ELITE: u8 = 8;
const FLAG_PASSIVE_USED: u8 = 16;
const FLAG_PENDING_TALENT: u8 = 32;

// Boss affix bits (BOSS_ENCOUNTERS §7.2). Only the ones a single-phase boss can
// express are applied on chain: corrosion, stronger counters and elemental affinity.
const AFFIX_CORROSION: u8 = 3;
const AFFIX_COUNTER: u8 = 4;
const AFFIX_ELEMENT: u8 = 5;

const TILE_EMPTY: u8 = 0;
const TILE_START: u8 = 1;
const TILE_STAIRS: u8 = 2;
const TILE_CHEST: u8 = 3;
const TILE_EGG: u8 = 4;
const TILE_MONSTER: u8 = 5;

const ACTION_REVEAL: u8 = 1;
const ACTION_ATTACK: u8 = 2;
const ACTION_SKILL: u8 = 3;
const ACTION_ITEM: u8 = 4;
const ACTION_DESCEND: u8 = 5;
const ACTION_TALENT: u8 = 6;
const ACTION_SHOP: u8 = 7;
// Selection is not a turn: it only records which monster a later scroll or
// self-targeted skill refers to. The client sends it when the target dies,
// because the chain clears `selected` on a kill while the UI keeps showing it.
const ACTION_SELECT: u8 = 8;

// `item` value 0 is the potion; values 1..N index the scroll bar.
const ITEM_POTION: u64 = 0;

// Talent card ids. The first six are base cards, the last three upgrade their
// base card, which is why the pool is three cards deep at every pick.
const TALENT_POWER: u8 = 0;
const TALENT_VITALITY: u8 = 1;
const TALENT_FOCUS: u8 = 2;
const TALENT_GUARD: u8 = 3;
const TALENT_PRECISION: u8 = 4;
const TALENT_ALCHEMY: u8 = 5;
const TALENT_POWER2: u8 = 6;
const TALENT_VITALITY2: u8 = 7;
const TALENT_FOCUS2: u8 = 8;
const TALENT_COUNT: u8 = 9;

// Temporary gear: four slots, two templates each, drawn off the run rng when an
// elite or boss dies. `gear` stores template + 1 so 0 means "empty slot".

const SHOP_PRICE: u64 = 18;

const EInvalidAction: u64 = 1;
const EInvalidTile: u64 = 2;
const EInvalidTarget: u64 = 3;
const EDeadTarget: u64 = 4;
const ENoMp: u64 = 5;
const EPlayerDead: u64 = 6;
const ENotCleared: u64 = 7;
const EWrongPlayer: u64 = 8;
const EFinished: u64 = 9;
const ETooManyActions: u64 = 10;
const EBlocked: u64 = 12;
const ENoItem: u64 = 13;
const ENoGold: u64 = 14;
const EBagFull: u64 = 15;
const EAlreadyBought: u64 = 16;
const ETalentUnavailable: u64 = 17;

public struct Action has copy, drop, store {
    kind: u8,
    target: u8,
    value: u64,
}

public struct Tile has copy, drop, store {
    kind: u8,
    revealed: bool,
    monster: u8,
    gold: u64,
    potion: bool,
}

public struct Monster has copy, drop, store {
    hp: u64,
    max_hp: u64,
    atk: u64,
    phys_res: u64,
    magic_res: u64,
    kind: u8, // 0 normal, 1 ranged, 2 elite, 3 boss
    alive: bool,
    active: bool,
    stunned: u8,
    burn: u8,
    has_key: bool,
    interval: u8,
    next_turn: u8,
    counter_rate: u64,
    attack_type: u8, // 0 physical, 1 magic, 2 true
}

fun has_flag(run: &RunMap, flag: u8): bool { (run.flags & flag) != 0 }
fun set_flag(run: &mut RunMap, flag: u8, on: bool) {
    if (on) run.flags = run.flags | flag else run.flags = run.flags & (255 ^ flag);
}

public struct RunMap has key {
    id: UID,
    player: address,
    floor: u8,
    seed: u64,
    rng: u64,
    class: u8,
    hp: u64,
    max_hp: u64,
    mp: u64,
    max_mp: u64,
    atk: u64,
    mag: u64,
    phys_res: u64,
    magic_res: u64,
    gold: u64,
    potions: u64,
    keys: u64,
    shield: u64,
    flags: u8,
    tiles: vector<Tile>,
    monsters: vector<Monster>,
    selected: u8,
    kills: u64,
    floor_kills: u64,
    turns: u64,
    talents: vector<u8>,
    scrolls: vector<u8>,
    shop_bought: vector<u8>,
    loadout: u16,
    boss_affixes: u16,
    // Appended when the combat rng was ported; base stats are in `class_stats`.
    heat: u8,
    crit: u64,
    gear: u32,
    basic_count: u8,
}

public struct FloorStarted has copy, drop {
    run_id: ID,
    floor: u8,
    seed: u64,
}

public struct FloorCompleted has copy, drop {
    run_id: ID,
    floor: u8,
    kills: u64,
    turns: u64,
    next_floor: u8,
    seed: u64,
}

#[allow(lint(public_random))]
public fun start_run(class: u8, target_dungeon: u8, random: &Random, ctx: &mut TxContext) {
    let seed = random::new_generator(random, ctx).generate_u64();
    start_run_with_seed(class, target_dungeon, seed, ctx);
}

/// Boss gear keeps its bonuses on the RunMap. A Programmable Transaction cannot
/// pass `vector<Equipment>` by value, so each loadout size gets its own entry.
public fun start_run_with_equipment(
    class: u8,
    target_dungeon: u8,
    a: Equipment,
    random: &Random,
    ctx: &mut TxContext,
) {
    let seed = random::new_generator(random, ctx).generate_u64();
    let mut run = new_run_checked(class, target_dungeon, seed, ctx);
    apply_equipment(&mut run, a, ctx);
    transfer::transfer(run, tx_context::sender(ctx));
}

public fun start_run_with_seed_and_equipment2(
    class: u8,
    target_dungeon: u8,
    a: Equipment,
    b: Equipment,
    seed: u64,
    ctx: &mut TxContext,
) {
    let mut run = new_run_checked(class, target_dungeon, seed, ctx);
    apply_equipment(&mut run, a, ctx);
    apply_equipment(&mut run, b, ctx);
    transfer::transfer(run, tx_context::sender(ctx));
}

public fun start_run_with_equipment2(
    class: u8,
    target_dungeon: u8,
    a: Equipment,
    b: Equipment,
    random: &Random,
    ctx: &mut TxContext,
) {
    let seed = random::new_generator(random, ctx).generate_u64();
    let mut run = new_run_checked(class, target_dungeon, seed, ctx);
    apply_equipment(&mut run, a, ctx);
    apply_equipment(&mut run, b, ctx);
    transfer::transfer(run, tx_context::sender(ctx));
}

public fun start_run_with_equipment3(
    class: u8,
    target_dungeon: u8,
    a: Equipment,
    b: Equipment,
    c: Equipment,
    random: &Random,
    ctx: &mut TxContext,
) {
    let seed = random::new_generator(random, ctx).generate_u64();
    let mut run = new_run_checked(class, target_dungeon, seed, ctx);
    apply_equipment(&mut run, a, ctx);
    apply_equipment(&mut run, b, ctx);
    apply_equipment(&mut run, c, ctx);
    transfer::transfer(run, tx_context::sender(ctx));
}

fun new_run_checked(class: u8, target_dungeon: u8, seed: u64, ctx: &mut TxContext): RunMap {
    assert!(class < 3, EInvalidAction);
    assert!(target_dungeon < 3, EInvalidAction);
    new_run(class, target_dungeon, seed, ctx)
}

/// Mirrors the forged-equipment bonuses in `TurnGame.forgeBonus`; crit has no
/// RunMap field, so a crit-only trinket contributes nothing on chain.
fun equipment_bonus(slot: u8, item: u8): (u64, u64, u64, u64, u64) {
    if (slot == 0 && item == 0) (6, 0, 0, 0, 0)
    else if (slot == 0 && item == 1) (4, 2, 0, 0, 0)
    else if (slot == 1 && item == 0) (0, 0, 18, 5, 0)
    else if (slot == 1 && item == 1) (0, 0, 0, 0, 8)
    else if (slot == 2 && item == 1) (0, 4, 0, 0, 0)
    else (0, 0, 0, 0, 0)
}

fun apply_equipment(run: &mut RunMap, item_nft: Equipment, _ctx: &mut TxContext) {
    let slot = equipment::slot(&item_nft);
    let item = equipment::item(&item_nft);
    let (atk, mag, hp, pr, mr) = equipment_bonus(slot, item);
    run.atk = run.atk + atk;
    run.mag = run.mag + mag;
    run.max_hp = run.max_hp + hp;
    run.hp = run.hp + hp;
    run.phys_res = run.phys_res + pr;
    run.magic_res = run.magic_res + mr;
    let shift: u8 = slot * 4;
    run.loadout = run.loadout | ((((item as u16) + 1) << shift));
    equipment::give_back(item_nft, tx_context::sender(_ctx));
}

public fun start_run_with_seed(class: u8, target_dungeon: u8, seed: u64, ctx: &mut TxContext) {
    assert!(class < 3, EInvalidAction);
    assert!(target_dungeon < 3, EInvalidAction);
    let run = new_run(class, target_dungeon, seed, ctx);
    transfer::transfer(run, tx_context::sender(ctx));
}

fun new_run(class: u8, target_dungeon: u8, seed: u64, ctx: &mut TxContext): RunMap {
    let (hp, mp, atk, mag, phys_res, magic_res, crit) = class_stats(class);
    // Two distinct affixes from the eight in BOSS_ENCOUNTERS, drawn off a separate
    // stream so floor generation stays byte-identical to the TS parity digest.
    let affix_rng = floor_seed(seed, 201);
    let a0 = (affix_rng % 8) as u8;
    let mut a1 = ((affix_rng / 8) % 8) as u8;
    while (a1 == a0) { a1 = (a1 + 1) % 8; };
    let one: u16 = 1;
    let low: u16 = one << (a0 as u8);
    let high: u16 = one << (a1 as u8);
    let affixes: u16 = low | high;
    let mut run = RunMap {
        id: object::new(ctx),
        player: tx_context::sender(ctx),
        floor: 1,
        seed,
        rng: floor_seed(seed, 1),
        class: class + target_dungeon * 16,
        hp,
        max_hp: hp,
        mp,
        max_mp: mp,
        atk,
        mag,
        phys_res,
        magic_res,
        gold: 40,
        potions: 3,
        keys: 0,
        shield: 0,
        flags: 0,
        tiles: vector[],
        monsters: vector[],
        selected: 255,
        kills: 0,
        floor_kills: 0,
        turns: 0,
        talents: vector[],
        scrolls: vector[],
        shop_bought: vector[],
        loadout: 0,
        boss_affixes: affixes,
        heat: 0,
        crit,
        gear: 0,
        basic_count: 0,
    };
    create_tiles(&mut run, 1);
    run
}

/// Base stats including crit in basis points, matching `CLASSES` in `turn.ts`.
fun class_stats(class: u8): (u64, u64, u64, u64, u64, u64, u64) {
    if (class == 0) { (136, 32, 17, 8, 10, 5, 800) }
    else if (class == 1) { (110, 38, 14, 10, 6, 5, 2000) }
    else { (106, 66, 12, 18, 4, 10, 1000) }
}

// LCG matching the TypeScript engine.
fun next_u32(run: &mut RunMap): u64 {
    let mask: u128 = 0xFFFFFFFF;
    let value = ((run.rng as u128) * 1664525 + 1013904223) & mask;
    run.rng = value as u64;
    value as u64
}

fun next_float(run: &mut RunMap): u64 {
    (next_u32(run) * 1000000) / 4294967296
}

fun pick(run: &mut RunMap, len: u64): u64 {
    (next_float(run) * len) / 1000000
}

fun floor_seed(seed: u64, floor: u8): u64 {
    let mask: u128 = 0xFFFFFFFF;
    let mut h = ((seed as u128) ^ ((floor as u128) * 0x9e3779b1)) & mask;
    h = ((h ^ (h >> 16)) * 0x85ebca6b) & mask;
    h = ((h ^ (h >> 13)) * 0xc2b2ae35) & mask;
    h = (h ^ (h >> 16)) & mask;
    h as u64
}

fun create_tiles(run: &mut RunMap, floor: u8) {
    // The layout is drawn from the run's own rng, not from a private stream: the
    // client generates the floor with `seed`, and replaying the generation with
    // the run rng is what makes both engines agree on every block. It also means
    // no roll is skipped between the previous floor's last action and the first
    // action of this one.
    run.rng = floor_seed(run.seed, floor);
    run.tiles = vector[];
    run.monsters = vector[];
    run.selected = 255;
    let mut i: u64 = 0;
    while (i < TILE_COUNT) {
        vector::push_back(&mut run.tiles, Tile {
            kind: TILE_EMPTY,
            revealed: false,
            monster: 255,
            gold: 0,
            potion: false,
        });
        i = i + 1;
    };
    let start = 25;
    set_tile_kind(run, start, TILE_START);
    set_revealed(run, start, true);

    // stairs
    let mut stairs = pick(run, TILE_COUNT);
    while (stairs == start) { stairs = pick(run, TILE_COUNT); };
    set_tile_kind(run, stairs, TILE_STAIRS);

    // chest, avoid stairs/start
    let mut chest = pick(run, TILE_COUNT);
    while (chest == start || chest == stairs) { chest = pick(run, TILE_COUNT); };
    set_tile_kind(run, chest, TILE_CHEST);
    set_tile_gold(run, chest, 12 + (floor as u64) * 2);

    // egg, avoiding used tiles
    let mut egg = pick(run, TILE_COUNT);
    while (egg == start || egg == stairs || egg == chest) { egg = pick(run, TILE_COUNT); };
    set_tile_kind(run, egg, TILE_EGG);
    set_tile_gold(run, egg, 8 + (floor as u64) * 3);

    // 4 monsters outside Chebyshev distance 2 from start
    let mut m: u64 = 0;
    while (m < MONSTER_COUNT) {
        let mut idx = pick(run, TILE_COUNT);
        let mut tries: u64 = 0;
        while ((idx == start || idx == stairs || idx == chest || idx == egg
            || tile_kind_at(run, idx) != TILE_EMPTY
            || chebyshev(idx, start) <= 2) && tries < 200) {
            idx = pick(run, TILE_COUNT);
            tries = tries + 1;
        };
        if (tries < 200) {
            let kind: u8 = if (floor == 10 && m == 0) 2 else if (m == 1) 1 else 0;
            let hp = if (kind == 2) 110 + (floor as u64) * 6 else 40 + (floor as u64 % 4) * 12;
            vector::push_back(&mut run.monsters, Monster {
                hp,
                max_hp: hp,
                atk: if (kind == 2) 18 + (floor as u64) else 12 + (floor as u64) * 7 / 10,
                phys_res: if (kind == 2) 35 else (m % 3) * 15,
                magic_res: if (kind == 2) 15 else ((m + 1) % 3) * 15,
                kind,
                alive: true,
                active: false,
                stunned: 0,
                burn: 0,
                has_key: m == 0 || (kind == 1 && floor % 3 == 0),
                interval: if (kind == 1) 2 else 0,
                next_turn: 0,
                counter_rate: if (kind == 2) 75 else 55,
                attack_type: if (m % 4 == 1) 1 else 0,
            });
            set_tile_monster(run, idx, m as u8);
            set_tile_kind(run, idx, TILE_MONSTER);
        };
        m = m + 1;
    };
    run.floor_kills = 0;
    event::emit(FloorStarted { run_id: object::id(run), floor, seed: run.seed });
}

fun chebyshev(a: u64, b: u64): u64 {
    let ax = a % 5;
    let ay = a / 5;
    let bx = b % 5;
    let by = b / 5;
    let dx = if (ax > bx) ax - bx else bx - ax;
    let dy = if (ay > by) ay - by else by - ay;
    if (dx > dy) dx else dy
}

fun monster_len(run: &RunMap): u64 { vector::length(&run.monsters) }

fun tile_kind_at(run: &RunMap, idx: u64): u8 {
    vector::borrow(&run.tiles, idx).kind
}

fun set_tile_kind(run: &mut RunMap, idx: u64, kind: u8) {
    let tile = vector::borrow_mut(&mut run.tiles, idx);
    tile.kind = kind;
}

fun set_revealed(run: &mut RunMap, idx: u64, value: bool) {
    let tile = vector::borrow_mut(&mut run.tiles, idx);
    tile.revealed = value;
}

fun set_tile_monster(run: &mut RunMap, idx: u64, monster: u8) {
    let tile = vector::borrow_mut(&mut run.tiles, idx);
    tile.monster = monster;
}

fun set_tile_gold(run: &mut RunMap, idx: u64, gold: u64) {
    let tile = vector::borrow_mut(&mut run.tiles, idx);
    tile.gold = gold;
}

fun has_revealed_neighbor(run: &RunMap, idx: u64): bool {
    let x = idx % 5;
    let y = idx / 5;
    let mut i: u64 = 0;
    while (i < TILE_COUNT) {
        let t = vector::borrow(&run.tiles, i);
        if (t.revealed) {
            let tx = i % 5;
            let ty = i / 5;
            let dx = if (x > tx) x - tx else tx - x;
            let dy = if (y > ty) y - ty else ty - y;
            if (dx + dy == 1) return true;
        };
        i = i + 1;
    };
    false
}

/// Debug: the first revealed tile holding a living monster beside `idx`, or 255.
#[test_only]
public fun blocking_tile_for_testing(run: &RunMap, idx: u64): u64 {
    let x = idx % 5;
    let y = idx / 5;
    let mut i: u64 = 0;
    let mlen = monster_len(run);
    while (i < mlen) {
        let m = vector::borrow(&run.monsters, i);
        if (m.alive) {
            let mut t: u64 = 0;
            while (t < TILE_COUNT) {
                let tile = vector::borrow(&run.tiles, t);
                if (tile.revealed && tile.monster == (i as u8)) {
                    let tx = t % 5;
                    let ty = t / 5;
                    let dx = if (x > tx) x - tx else tx - x;
                    let dy = if (y > ty) y - ty else ty - y;
                    if ((if (dx > dy) dx else dy) == 1) return t;
                };
                t = t + 1;
            };
        };
        i = i + 1;
    };
    255
}

fun is_blocked(run: &RunMap, idx: u64): bool {
    let x = idx % 5;
    let y = idx / 5;
    let mut i: u64 = 0;
    let mlen = monster_len(run);
    while (i < mlen) {
        let m = vector::borrow(&run.monsters, i);
        if (m.alive) {
            let mut t: u64 = 0;
            while (t < TILE_COUNT) {
                let tile = vector::borrow(&run.tiles, t);
                if (tile.revealed && tile.monster == i as u8) {
                    let tx = t % 5;
                    let ty = t / 5;
                    let dx = if (x > tx) x - tx else tx - x;
                    let dy = if (y > ty) y - ty else ty - y;
                    if ((if (dx > dy) dx else dy) == 1) return true;
                };
                t = t + 1;
            };
        };
        i = i + 1;
    };
    false
}

fun can_reveal(run: &RunMap, idx: u64): bool {
    let tile = vector::borrow(&run.tiles, idx);
    !tile.revealed && has_revealed_neighbor(run, idx) && !is_blocked(run, idx)
}

fun reveal(run: &mut RunMap, idx: u64) {
    assert!(idx < TILE_COUNT, EInvalidTile);
    assert!(can_reveal(run, idx), if (vector::borrow(&run.tiles, idx).revealed) EInvalidTile else EBlocked);
    set_revealed(run, idx, true);
    let tile = *vector::borrow(&run.tiles, idx);
    if (tile.kind == TILE_MONSTER) {
        run.selected = tile.monster;
        let m = vector::borrow_mut(&mut run.monsters, tile.monster as u64);
        m.active = true;
        m.next_turn = (run.turns as u8) + m.interval;
    } else if (tile.kind == TILE_CHEST) {
        run.gold = run.gold + tile.gold;
        // Chest draws: the potion chance, then the scroll chance and index. The
        // chance is drawn even when the scroll bar is full, exactly like the client.
        if (pick(run, 10000) < 3500) run.potions = run.potions + 1;
        if (pick(run, 10000) < 4500 && (vector::length(&run.scrolls) as u64) < 4) {
            let scroll = pick(run, 4);
            vector::push_back(&mut run.scrolls, (scroll as u8));
        };
        set_tile_kind(run, idx, TILE_EMPTY);
    } else if (tile.kind == TILE_EGG) {
        run.gold = run.gold + tile.gold;
        if (pick(run, 10000) < 5000) {
            let gain = pick(run, 4);
            run.mp = min(run.max_mp, run.mp + gain);
        };
        if (pick(run, 10000) < 5000 && (vector::length(&run.scrolls) as u64) < 4) {
            let scroll = pick(run, 4);
            vector::push_back(&mut run.scrolls, (scroll as u8));
        };
        set_tile_kind(run, idx, TILE_EMPTY);
    };
    advance_turn(run);
}

/// End-of-action upkeep. Order matters on both sides: burn ticks, then the world
/// acts (ranged / elite / boss), then the warlock's passive regeneration.
fun advance_turn(run: &mut RunMap) {
    if (has_flag(run, FLAG_VICTORY) || has_flag(run, FLAG_DEFEAT)) return;
    run.turns = run.turns + 1;
    if (run.class % 16 == CLASS_WARLOCK) run.mp = min(run.max_mp, run.mp + 1);
    // 焚魂: each stack burns 6% of the monster's max HP at the end of the turn.
    let mut i = 0;
    let mlen = monster_len(run);
    while (i < mlen) {
        let m = vector::borrow(&run.monsters, i);
        if (m.burn > 0 && m.alive) {
            let amount = m.max_hp * 6 / 100;
            let m = vector::borrow_mut(&mut run.monsters, i);
            m.hp = if (amount >= m.hp) 0 else m.hp - amount;
            m.burn = m.burn - 1;
            if (m.hp == 0) kill_monster(run, (i as u8));
        };
        i = i + 1;
    };
    i = 0;
    while (i < mlen) {
        let m = vector::borrow(&run.monsters, i);
        if (m.alive && m.active && m.kind != 0 && run.turns >= (m.next_turn as u64)) {
            let kind = m.kind;
            let atk = m.atk;
            let attack_type = m.attack_type;
            let special = kind == 3 && run.turns % 3 == 0;
            let raw = if (special) 21 else 11;
            damage_player(run, atk * raw, attack_type);
            let gap: u8 = if (kind == 3) 3 else 2;
            vector::borrow_mut(&mut run.monsters, i).next_turn = (run.turns as u8) + gap;
            if (has_flag(run, FLAG_DEFEAT)) return;
        };
        i = i + 1;
    };
}

fun enter_floor(run: &mut RunMap, floor: u8) {
    let is_elite = floor == 10;
    let is_boss = floor == 20;
    set_flag(run, FLAG_ELITE, is_elite);
    set_flag(run, FLAG_BOSS, is_boss);
    if (floor == 10) { create_elite_arena(run); }
    else if (floor == 20) { create_boss_arena(run); }
    else { create_tiles(run, floor); }
}

/// The floor-10 arena: one elite that attacks every third turn, full-ish heal.
fun create_elite_arena(run: &mut RunMap) {
    run.tiles = vector[];
    run.monsters = vector[];
    run.hp = min(run.max_hp, run.hp + (run.max_hp * 25) / 100);
    run.potions = run.potions + 1;
    let hp = 180;
    vector::push_back(&mut run.monsters, Monster {
        hp, max_hp: hp, atk: 28, phys_res: 35, magic_res: 15, kind: 2,
        alive: true, active: true, stunned: 0, burn: 0, has_key: false,
        interval: 3, next_turn: 3, counter_rate: 75, attack_type: 0,
    });
    run.selected = 0;
    run.floor_kills = 0;
    event::emit(FloorStarted { run_id: object::id(run), floor: run.floor, seed: run.seed });
}

/// The boss floor: one target at full health. The elemental affix reshapes its
/// resistance profile; other affixes act elsewhere.
fun create_boss_arena(run: &mut RunMap) {
    run.tiles = vector[];
    run.monsters = vector[];
    run.hp = run.max_hp;
    run.potions = run.potions + 1;
    let one: u16 = 1;
    let element: u16 = one << AFFIX_ELEMENT;
    let mut phys: u64 = 25;
    let mut magic: u64 = 20;
    if ((run.boss_affixes & element) != 0) {
        phys = phys + 15;
        magic = magic - 10;
    };
    let hp = 520;
    vector::push_back(&mut run.monsters, Monster {
        hp, max_hp: hp, atk: 34, phys_res: phys, magic_res: magic, kind: 3,
        alive: true, active: true, stunned: 0, burn: 0, has_key: false,
        interval: 3, next_turn: 3, counter_rate: 100, attack_type: 1,
    });
    run.selected = 0;
    run.floor_kills = 0;
    event::emit(FloorStarted { run_id: object::id(run), floor: run.floor, seed: run.seed });
}

// ---------------------------------------------------------------------------
// Random streams
// ---------------------------------------------------------------------------

/// `pick_bps` is the one comparison the client and the chain share for chances:
/// the roll is 0..9999 and the threshold is the percentage in basis points.
fun pick_bps(run: &mut RunMap, bps: u64): bool {
    assert!(bps <= 10000, EInvalidAction);
    (pick(run, 10000) < bps)
}

// ---------------------------------------------------------------------------
// Player damage / healing
// ---------------------------------------------------------------------------

/// Damage to the player. Shield absorbs first; the blade passive is checked after,
/// so a hit that reaches 0 kills the player before any shield can appear.
fun damage_player(run: &mut RunMap, raw: u64, attack_type: u8) {
    let res = if (attack_type == 1) run.magic_res else run.phys_res;
    let mut dmg = damage(raw, min(res, 100));
    if (run.shield > 0) {
        let absorbed = min(run.shield, dmg);
        run.shield = run.shield - absorbed;
        dmg = dmg - absorbed;
    };
    run.hp = if (dmg >= run.hp) 0 else run.hp - dmg;
    if (run.hp == 0) {
        set_flag(run, FLAG_DEFEAT, true);
        return
    };
    if (run.class % 16 == CLASS_BLADE && !has_flag(run, FLAG_PASSIVE_USED) && run.hp * 100 < run.max_hp * 35) {
        set_flag(run, FLAG_PASSIVE_USED, true);
        run.shield = run.shield + run.max_hp * 25 / 100;
    };
}

/// 炼金配比：药剂与治疗卷轴效果提升（每级 +10%）。
fun potion_scale(run: &RunMap): u64 {
    let mut level: u64 = 0;
    let mut i = 0;
    let count = vector::length(&run.talents);
    while (i < count) {
        let card = *vector::borrow(&run.talents, i);
        if (card == TALENT_ALCHEMY) level = level + 1;
        i = i + 1;
    };
    100 + level * 10
}

fun heal_player(run: &mut RunMap, pct: u64) {
    let amount = run.max_hp * heal_pct(run, pct) / 100 * potion_scale(run) / 100;
    run.hp = min(run.max_hp, run.hp + amount);
}

// ---------------------------------------------------------------------------
// Monster side
// ---------------------------------------------------------------------------

/// Player damage against one monster. Draws: the crit roll, then the loot stream
/// if the hit kills. A killing attempt never draws a counter roll — see `attack`.
fun player_hit(run: &mut RunMap, target: u8, raw: u64, magic: bool, crit_bps: u64) {
    let crit = pick_bps(run, crit_bps);
    let (hp, res) = {
        let m = vector::borrow(&run.monsters, target as u64);
        (m.hp, if (magic) m.magic_res else m.phys_res)
    };
    let dmg = damage(if (crit) raw * 180 / 100 else raw, min(res, 100));
    if (crit) run.heat = if (run.heat == 255) 255 else run.heat + 1;
    if (dmg >= hp) {
        kill_monster(run, target);
    } else {
        vector::borrow_mut(&mut run.monsters, target as u64).hp = hp - dmg;
    };
}

/// Every kill goes through here: key, gold, loot, then the perfect-clear bonus.
fun kill_monster(run: &mut RunMap, target: u8) {
    let (kind, has_key) = {
        let m = vector::borrow(&run.monsters, target as u64);
        (m.kind, m.has_key)
    };
    {
        let m = vector::borrow_mut(&mut run.monsters, target as u64);
        m.alive = false;
        m.hp = 0;
    };
    run.kills = run.kills + 1;
    run.floor_kills = run.floor_kills + 1;
    if (run.selected == target) run.selected = 255;
    if (has_key) run.keys = run.keys + 1;
    run.gold = run.gold + 8 + (run.floor as u64);
    if (kind == 2 || kind == 3) drop_gear(run);
    if (kind == 3) run.gold = run.gold + 10 + (run.floor as u64);
    let mut any_alive = false;
    let mut i = 0;
    let count = monster_len(run);
    while (i < count) {
        if (vector::borrow(&run.monsters, i).alive) any_alive = true;
        i = i + 1;
    };
    if (!any_alive) perfect_clear(run);
}

/// All monsters on the floor are dead. The boss floor is the win condition, not a
/// clear bonus; everywhere else the reward is gold and health.
fun perfect_clear(run: &mut RunMap) {
    if (has_flag(run, FLAG_BOSS)) {
        set_flag(run, FLAG_VICTORY, true);
        return
    };
    run.gold = run.gold + 20 + (run.floor as u64) * 2;
    run.hp = min(run.max_hp, run.hp + run.max_hp * 10 / 100);
}

/// Elite/boss loot. The drop stream is part of the replay contract: clear the crit
/// counter, roll the slot, roll the template, then roll the scroll chance.
fun drop_gear(run: &mut RunMap) {
    run.heat = 0;
    // Three slots: weapon, armor, trinket.
    let slot = (pick(run, 3) as u8);
    let shift = (slot as u8) * 8;
    let byte_mask: u32 = 255;
    let mask: u32 = byte_mask << shift;
    if ((run.gear & mask) == 0) {
        let id = (pick(run, 2) as u8);
        run.gear = run.gear | (((id as u32) + 1) << shift);
        apply_gear(run, slot, id);
    };
    if (pick(run, 10000) < 5000 && (vector::length(&run.scrolls) as u64) < 4) {
        let scroll = pick(run, 4);
        vector::push_back(&mut run.scrolls, (scroll as u8));
    };
}

/// Temporary gear templates, 2 per slot; the ids match `GEAR` in `turn.ts`.
fun gear_bonus(slot: u8, id: u8): (u64, u64, u64, u64, u64, u64, u64) {
    if (slot == 0 && id == 0) (3, 0, 0, 0, 0, 0, 0)            // 锈蚀短刃
    else if (slot == 0 && id == 1) (5, 0, 0, 0, 0, 0, 200)     // 余烬锋刃
    else if (slot == 1 && id == 0) (0, 0, 10, 3, 0, 0, 0)      // 拼接甲片
    else if (slot == 1 && id == 1) (0, 0, 0, 0, 4, 0, 0)       // 影纹斗篷
    else if (slot == 2 && id == 0) (0, 0, 0, 0, 0, 0, 300)     // 骨制护符
    else if (slot == 2 && id == 1) (0, 3, 0, 0, 0, 4, 0)       // 微光法珠
    else (0, 0, 0, 0, 0, 0, 0)
}

fun apply_gear(run: &mut RunMap, slot: u8, id: u8) {
    let (atk, mag, hp, phys, magic, max_mp, crit) = gear_bonus(slot, id);
    run.atk = run.atk + atk;
    run.mag = run.mag + mag;
    run.max_hp = run.max_hp + hp;
    run.hp = if (hp > 0) run.hp + hp else run.hp;
    run.phys_res = run.phys_res + phys;
    run.magic_res = run.magic_res + magic;
    run.max_mp = run.max_mp + max_mp;
    run.mp = if (max_mp > 0) min(run.max_mp, run.mp + max_mp) else run.mp;
    run.crit = run.crit + crit;
}

// ---------------------------------------------------------------------------
// Talents
// ---------------------------------------------------------------------------

fun talent_level(run: &RunMap, base: u8): u64 {
    let mut level: u64 = 0;
    let mut i = 0;
    let count = vector::length(&run.talents);
    while (i < count) {
        let card = *vector::borrow(&run.talents, i);
        if (card == base) level = level + 1;
        i = i + 1;
    };
    level
}

/// Card ids the player may still take: unpicked base cards, plus the upgrade of a
/// base card once it has been taken. There are always at least three until the
/// sixth pick, which is why every pick offers three cards (DESIGN_CONFLICTS C6).
fun talent_pool(run: &RunMap): vector<u8> {
    let mut pool = vector[];
    let mut i: u8 = 0;
    while (i < 6) {
        if (talent_level(run, i) == 0) vector::push_back(&mut pool, i);
        i = i + 1;
    };
    let mut j: u8 = 0;
    while (j < 3) {
        if (talent_level(run, j) > 0) vector::push_back(&mut pool, (j + 6));
        j = j + 1;
    };
    pool
}

fun apply_talent(run: &mut RunMap, card: u8) {
    assert!(card < TALENT_COUNT, ETalentUnavailable);
    assert!(vector::contains(&talent_pool(run), &card), ETalentUnavailable);
    vector::push_back(&mut run.talents, card);
    if (card == TALENT_POWER) { run.atk = run.atk + 2; run.mag = run.mag + 2; }
    else if (card == TALENT_VITALITY) { run.max_hp = run.max_hp + 18; run.hp = min(run.max_hp, run.hp + 18); }
    else if (card == TALENT_FOCUS) { run.max_mp = run.max_mp + 10; run.mp = min(run.max_mp, run.mp + 10); }
    else if (card == TALENT_GUARD) { run.phys_res = run.phys_res + 3; run.magic_res = run.magic_res + 3; }
    else if (card == TALENT_PRECISION) { run.crit = run.crit + 400; }
    else if (card == TALENT_POWER2) { run.atk = run.atk + 1; run.mag = run.mag + 1; }
    else if (card == TALENT_VITALITY2) { run.max_hp = run.max_hp + 10; run.hp = min(run.max_hp, run.hp + 10); }
    else if (card == TALENT_FOCUS2) { run.max_mp = run.max_mp + 6; run.mp = min(run.max_mp, run.mp + 6); };
    // `alchemy` only changes the heal scale, which reads the card list.
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

fun attack(run: &mut RunMap, target: u8) {
    assert!((target as u64) < monster_len(run), EInvalidTarget);
    assert!(vector::borrow(&run.monsters, target as u64).alive, EDeadTarget);
    let roll = next_u32(run);
    run.basic_count = if (run.basic_count == 255) 255 else run.basic_count + 1;
    let crit_bps = run.crit;
    let ranger_crit = run.class % 16 == CLASS_RANGER && run.basic_count % 3 == 0;
    let _crit = if (ranger_crit) true else pick_bps(run, crit_bps);
    let (hp, res) = {
        let m = vector::borrow(&run.monsters, target as u64);
        (m.hp, m.phys_res)
    };
    let base = run.atk;
    let dmg = damage(if (_crit) base * 180 / 100 else base, min(res, 100));
    if (_crit) run.heat = if (run.heat == 255) 255 else run.heat + 1;
    let killed = dmg >= hp;
    if (killed) {
        kill_monster(run, target);
    } else {
        vector::borrow_mut(&mut run.monsters, target as u64).hp = hp - dmg;
        // Counter: base 8, +1 per recent crit, jittered by the same `roll`, and
        // scaled by the boss affix.
        let mut counter = 8 + (run.heat as u64) + (roll % 4);
        if ((run.boss_affixes & (1 << AFFIX_COUNTER)) != 0) counter = counter * 110 / 100;
        damage_player(run, counter, 0);
    };
    advance_turn(run);
}

fun skill(run: &mut RunMap, target: u8, index: u64) {
    let class = run.class % 16;
    let (cost, mult, magic) = skill_stats(class, index);
    assert!(run.mp >= cost, ENoMp);
    assert!((target as u64) < monster_len(run), EInvalidTarget);
    assert!(vector::borrow(&run.monsters, target as u64).alive, EDeadTarget);
    let crit_bps = run.crit;
    run.mp = run.mp - cost;
    let raw = (if (magic) run.mag else run.atk) * mult / 10;
    player_hit(run, target, raw, magic, crit_bps);
    // 焚魂 burns over time; 冰封 / 盾击 stun the next action.
    if (class == CLASS_WARLOCK && index == 0 && vector::borrow(&run.monsters, target as u64).alive) {
        set_burn(run, target);
    } else if ((class == CLASS_WARLOCK || class == CLASS_BLADE) && index == 1 && vector::borrow(&run.monsters, target as u64).alive) {
        stun(run, target);
    };
    if (class == CLASS_WARLOCK) run.shield = run.shield + run.max_hp * 10 / 100;
    advance_turn(run);
}

fun stun(run: &mut RunMap, target: u8) {
    let m = vector::borrow_mut(&mut run.monsters, target as u64);
    m.stunned = if (m.stunned < 1) 1 else m.stunned;
}

/// 焚魂 stacks on the monster (`Monster.burn`), which is where the pre-port chain
/// code already kept it, so no RunMap field is needed.
fun set_burn(run: &mut RunMap, target: u8) {
    vector::borrow_mut(&mut run.monsters, target as u64).burn = 3;
}

/// (mp cost, multiplier in tenths, magic) per class and skill slot.
fun skill_stats(class: u8, index: u64): (u64, u64, bool) {
    if (class == 0 && index == 0) { (12, 22, false) }
    else if (class == 0) { (8, 10, false) }
    else if (class == 1 && index == 0) { (10, 18, false) }
    else if (class == 1) { (16, 12, false) }
    else if (index == 0) { (12, 22, true) }
    else { (12, 12, true) }
}

fun use_item(run: &mut RunMap, value: u64) {
    if (value == ITEM_POTION) {
        assert!(run.potions > 0, ENoItem);
        run.potions = run.potions - 1;
        heal_player(run, 45);
    } else {
        let idx = value - 1;
        assert!(idx < (vector::length(&run.scrolls) as u64), ENoItem);
        let scroll = *vector::borrow(&run.scrolls, idx);
        let (cost, mult, kind) = scroll_stats(scroll);
        // The scroll leaves the bar before its effect resolves, even when the cast
        // fails on MP; keeping it would let the client re-click forever.
        vector::remove(&mut run.scrolls, idx);
        assert!(run.mp >= cost, ENoMp);
        run.mp = run.mp - cost;
        if (kind == 2) {
            heal_player(run, mult);
        } else if (kind == 3) {
            run.shield = run.shield + run.max_hp * mult / 100;
        } else {
            let target = run.selected;
            assert!((target as u64) < monster_len(run), EInvalidTarget);
            assert!(vector::borrow(&run.monsters, target as u64).alive, EDeadTarget);
            // Scroll damage never crits, but the draw still happens.
            let power = run.mag;
            player_hit(run, target, power * mult / 100, true, 0);
            if (scroll == 1) stun(run, target);
            if (scroll == 0 && target < (monster_len(run) as u8)) {
                // 火球：命中后附加最大生命 6% 的真实伤害。
                let m = vector::borrow(&run.monsters, target as u64);
                let burn = run.max_hp * 6 / 100;
                if (m.alive) {
                    if (burn >= m.hp) { kill_monster(run, target); }
                    else { vector::borrow_mut(&mut run.monsters, target as u64).hp = m.hp - burn; };
                };
            };
        };
    };
    advance_turn(run);
}

/// (mp cost, multiplier in percent, 1 damage / 2 heal / 3 shield)
fun scroll_stats(scroll: u8): (u64, u64, u8) {
    if (scroll == 0) { (6, 160, 1) }
    else if (scroll == 1) { (6, 120, 1) }
    else if (scroll == 2) { (4, 35, 2) }
    else { (4, 25, 3) }
}

fun use_talent(run: &mut RunMap, talent: u8) {
    assert!(has_flag(run, FLAG_PENDING_TALENT), EInvalidAction);
    apply_talent(run, talent);
    set_flag(run, FLAG_PENDING_TALENT, false);
}

/// Selection is not a turn: it records which monster a later scroll or
/// self-targeted skill refers to. The client sends it when the aim changes.
fun select_target(run: &mut RunMap, target: u8) {
    assert!((target as u64) < monster_len(run), EInvalidTarget);
    run.selected = target;
}

fun shop_buy(run: &mut RunMap, index: u8) {
    assert!(index < 3, EInvalidAction);
    assert!(run.gold >= SHOP_PRICE, ENoGold);
    assert!(!vector::contains(&run.shop_bought, &index), EAlreadyBought);
    assert!((vector::length(&run.scrolls) as u64) < 4, EBagFull);
    run.gold = run.gold - SHOP_PRICE;
    vector::push_back(&mut run.scrolls, (index + run.floor) % 4);
    vector::push_back(&mut run.shop_bought, index);
}

/// One of the three replay segments of a floor. Segments carry no seed: the floor
/// only advances in `complete_floor_finish`.
public fun complete_floor_part(
    run: &mut RunMap,
    kinds: vector<u8>,
    targets: vector<u8>,
    values: vector<u64>,
    ctx: &TxContext,
) {
    apply_parts(run, kinds, targets, values, ctx);
}

#[allow(lint(public_random))]
public fun complete_floor_finish(run: &mut RunMap, random: &Random, ctx: &mut TxContext) {
    let next_seed = random::new_generator(random, ctx).generate_u64();
    finish_floor(run, next_seed, ctx);
}

/// A whole floor in one call; the client uses the three-part form to stay under
/// the transaction size limits, but the replay is identical.
#[allow(lint(public_random))]
public fun complete_floor(run: &mut RunMap, actions: vector<Action>, random: &Random, ctx: &mut TxContext) {
    let next_seed = random::new_generator(random, ctx).generate_u64();
    apply_actions(run, actions, ctx);
    finish_floor(run, next_seed, ctx);
}

/// Apply one segment of a floor's replay. Every action must be the one the player
/// actually took: unlike the removed `_safe` variants there is no "skip dead
/// monsters" fallback, because skipping would fork the rng and the state.
fun apply_actions(run: &mut RunMap, actions: vector<Action>, ctx: &TxContext) {
    assert!(run.player == tx_context::sender(ctx), EWrongPlayer);
    assert!(!has_flag(run, FLAG_VICTORY) && !has_flag(run, FLAG_DEFEAT), EFinished);
    assert!(vector::length(&actions) <= MAX_ACTIONS, ETooManyActions);

    let mut i = 0;
    while (i < vector::length(&actions)) {
        let a = actions[i];
        if (a.kind == ACTION_REVEAL) { reveal(run, a.target as u64); }
        else if (a.kind == ACTION_ATTACK) { attack(run, a.target); }
        else if (a.kind == ACTION_SKILL) { skill(run, a.target, a.value); }
        else if (a.kind == ACTION_ITEM) { use_item(run, a.value); }
        else if (a.kind == ACTION_TALENT) { use_talent(run, a.target); }
        else if (a.kind == ACTION_SHOP) { shop_buy(run, a.target); }
        else if (a.kind == ACTION_SELECT) { select_target(run, a.target); }
        else if (a.kind == ACTION_DESCEND) { descend(run); }
        else { abort EInvalidAction };
        assert!(run.hp > 0, EPlayerDead);
        i = i + 1;
    };
}

/// `descend` is validated, not executed: the floor only moves in `finish_floor`,
/// which is where the next seed exists. The player may only take the stairs once
/// the floor is clear and the stairs are on screen and unsealed.
fun descend(run: &RunMap) {
    let required = if (has_flag(run, FLAG_ELITE) || has_flag(run, FLAG_BOSS)) 1 else MONSTER_COUNT;
    assert!(run.floor_kills == required, ENotCleared);
    if (!has_flag(run, FLAG_ELITE) && !has_flag(run, FLAG_BOSS)) {
        assert!(run.stairs_revealed(), ENotCleared);
    };
}

fun stairs_revealed(run: &RunMap): bool {
    let mut i = 0;
    while (i < TILE_COUNT) {
        let t = vector::borrow(&run.tiles, i);
        if (t.kind == TILE_STAIRS && t.revealed && !is_blocked(run, i)) return true;
        i = i + 1;
    };
    false
}

fun apply_parts(run: &mut RunMap, kinds: vector<u8>, targets: vector<u8>, values: vector<u64>, ctx: &TxContext) {
    let len = vector::length(&kinds);
    assert!(len == vector::length(&targets) && len == vector::length(&values), EInvalidAction);
    let mut actions = vector[];
    let mut i = 0;
    while (i < len) {
        vector::push_back(&mut actions, Action {
            kind: *vector::borrow(&kinds, i),
            target: *vector::borrow(&targets, i),
            value: *vector::borrow(&values, i),
        });
        i = i + 1;
    };
    apply_actions(run, actions, ctx);
}

/// Close the floor: verify it is cleared, emit the event and roll the next one.
fun finish_floor(run: &mut RunMap, next_seed: u64, ctx: &TxContext) {
    assert!(run.player == tx_context::sender(ctx), EWrongPlayer);
    let required = if (has_flag(run, FLAG_ELITE) || has_flag(run, FLAG_BOSS)) 1 else MONSTER_COUNT;
    assert!(run.floor_kills == required, ENotCleared);
    assert!(!has_flag(run, FLAG_DEFEAT), EPlayerDead);
    event::emit(FloorCompleted {
        run_id: object::id(run),
        floor: run.floor,
        kills: run.kills,
        turns: run.turns,
        next_floor: if (run.floor == MAX_FLOOR) 0 else run.floor + 1,
        seed: next_seed,
    });

    if (run.floor == MAX_FLOOR) {
        set_flag(run, FLAG_VICTORY, true);
        run.seed = next_seed;
    } else {
        run.floor = run.floor + 1;
        run.seed = next_seed;
        run.rng = floor_seed(next_seed, run.floor);
        run.player_hp_heal();
        run.keys = 0;
        run.shield = 0;
        run.heat = 0;
        run.basic_count = 0;
        run.shop_bought = vector[];
        let next_talent = run.floor == 3 || run.floor == 6 || run.floor == 9
            || run.floor == 12 || run.floor == 15 || run.floor == 18;
        set_flag(run, FLAG_PENDING_TALENT, next_talent);
        let next_floor = run.floor;
        enter_floor(run, next_floor);
    };
}

/// Between-floor growth. `pct` is the heal as a percentage of max HP before the
/// corrosion affix, which applies to every heal.
fun player_hp_heal(run: &mut RunMap) {
    run.hp = min(run.max_hp, run.hp + run.max_hp * heal_pct(run, 28) / 100);
    run.max_hp = run.max_hp + 6;
    run.max_mp = run.max_mp + 2;
    run.atk = run.atk + 2;
    run.mag = run.mag + 2;
    set_flag(run, FLAG_PASSIVE_USED, false);
}

/// 腐蚀领域：所有治疗 -20%。
fun heal_pct(run: &RunMap, pct: u64): u64 {
    if ((run.boss_affixes & (1 << AFFIX_CORROSION)) != 0) pct * 80 / 100 else pct
}

fun damage(raw: u64, res: u64): u64 {
    let d = raw * (100 - res) / 100;
    if (d == 0) 1 else d
}

fun min(a: u64, b: u64): u64 { if (a < b) a else b }

public fun floor(run: &RunMap): u8 { run.floor }
public fun seed(run: &RunMap): u64 { run.seed }
public fun hp(run: &RunMap): u64 { run.hp }
public fun mp(run: &RunMap): u64 { run.mp }
public fun kills(run: &RunMap): u64 { run.kills }
public fun floor_kills(run: &RunMap): u64 { run.floor_kills }
public fun keys(run: &RunMap): u64 { run.keys }
public fun tile(run: &RunMap, idx: u64): Tile { *vector::borrow(&run.tiles, idx) }
public fun monster(run: &RunMap, idx: u64): Monster { *vector::borrow(&run.monsters, idx) }
public fun monster_kind(run: &RunMap, idx: u64): u8 { vector::borrow(&run.monsters, idx).kind }
public fun elite_arena(run: &RunMap): bool { has_flag(run, FLAG_ELITE) }
public fun boss_arena(run: &RunMap): bool { has_flag(run, FLAG_BOSS) }
#[allow(lint(unused_object_with_fields))]
public fun tile_count(_run: &RunMap): u64 { TILE_COUNT }
public fun tile_revealed(run: &RunMap, idx: u64): bool { vector::borrow(&run.tiles, idx).revealed }
public fun monster_count(run: &RunMap): u64 { monster_len(run) }
public fun status(run: &RunMap): u8 {
    if (has_flag(run, FLAG_VICTORY)) STATUS_FINISHED
    else if (has_flag(run, FLAG_DEFEAT)) 2
    else STATUS_ACTIVE
}

public fun reveal_action(target: u8): Action { Action { kind: ACTION_REVEAL, target, value: 0 } }
public fun attack_action(target: u8): Action { Action { kind: ACTION_ATTACK, target, value: 0 } }
public fun skill_action(target: u8, index: u64): Action { Action { kind: ACTION_SKILL, target, value: index } }
public fun item_action(value: u64): Action { Action { kind: ACTION_ITEM, target: 0, value } }
public fun descend_action(): Action { Action { kind: ACTION_DESCEND, target: 0, value: 0 } }
public fun talent_action(id: u8): Action { Action { kind: ACTION_TALENT, target: id, value: 0 } }
public fun shop_action(index: u8): Action { Action { kind: ACTION_SHOP, target: index, value: 0 } }
public fun scrolls(run: &RunMap): u64 { vector::length(&run.scrolls) }
public fun pending_talent(run: &RunMap): bool { has_flag(run, FLAG_PENDING_TALENT) }
public fun loadout(run: &RunMap): u16 { run.loadout }
public fun boss_affixes(run: &RunMap): u16 { run.boss_affixes }
public fun atk(run: &RunMap): u64 { run.atk }
public fun max_hp(run: &RunMap): u64 { run.max_hp }
public fun max_mp(run: &RunMap): u64 { run.max_mp }
public fun mag(run: &RunMap): u64 { run.mag }
public fun phys_res(run: &RunMap): u64 { run.phys_res }
public fun magic_res(run: &RunMap): u64 { run.magic_res }
public fun gold(run: &RunMap): u64 { run.gold }
public fun potions(run: &RunMap): u64 { run.potions }
public fun shield(run: &RunMap): u64 { run.shield }
public fun turns(run: &RunMap): u64 { run.turns }
public fun rng(run: &RunMap): u64 { run.rng }
public fun crit(run: &RunMap): u64 { run.crit }
public fun heat(run: &RunMap): u8 { run.heat }
public fun gear(run: &RunMap): u32 { run.gear }
public fun basic_count(run: &RunMap): u8 { run.basic_count }
public fun selected(run: &RunMap): u8 { run.selected }
public fun scroll_at(run: &RunMap, idx: u64): u8 { *vector::borrow(&run.scrolls, idx) }
public fun talent_at(run: &RunMap, idx: u64): u8 { *vector::borrow(&run.talents, idx) }
public fun talent_count(run: &RunMap): u64 { vector::length(&run.talents) }
public fun talent_pool_ids(run: &RunMap): vector<u8> { talent_pool(run) }
public fun monster_hp(run: &RunMap, idx: u64): u64 { vector::borrow(&run.monsters, idx).hp }
public fun monster_max_hp(run: &RunMap, idx: u64): u64 { vector::borrow(&run.monsters, idx).max_hp }
public fun monster_phys_res(run: &RunMap, idx: u64): u64 { vector::borrow(&run.monsters, idx).phys_res }
public fun monster_magic_res(run: &RunMap, idx: u64): u64 { vector::borrow(&run.monsters, idx).magic_res }
public fun monster_counter_rate(run: &RunMap, idx: u64): u64 { vector::borrow(&run.monsters, idx).counter_rate }
public fun monster_attack_type(run: &RunMap, idx: u64): u8 { vector::borrow(&run.monsters, idx).attack_type }
public fun monster_atk(run: &RunMap, idx: u64): u64 { vector::borrow(&run.monsters, idx).atk }
public fun monster_alive(run: &RunMap, idx: u64): bool { vector::borrow(&run.monsters, idx).alive }
public fun monster_burn(run: &RunMap, idx: u64): u8 { vector::borrow(&run.monsters, idx).burn }
public fun monster_stunned(run: &RunMap, idx: u64): u8 { vector::borrow(&run.monsters, idx).stunned }
public fun monster_interval(run: &RunMap, idx: u64): u8 { vector::borrow(&run.monsters, idx).interval }
public fun monster_next_turn(run: &RunMap, idx: u64): u8 { vector::borrow(&run.monsters, idx).next_turn }
public fun monster_has_key(run: &RunMap, idx: u64): bool { vector::borrow(&run.monsters, idx).has_key }
public fun monster_max_hp_field(run: &RunMap, idx: u64): u64 { vector::borrow(&run.monsters, idx).max_hp }
public fun tile_kind(run: &RunMap, idx: u64): u8 { vector::borrow(&run.tiles, idx).kind }
public fun tile_monster(run: &RunMap, idx: u64): u8 { vector::borrow(&run.tiles, idx).monster }
public fun tile_gold(run: &RunMap, idx: u64): u64 { vector::borrow(&run.tiles, idx).gold }

#[test_only]
public fun new_run_for_testing(class: u8, target_dungeon: u8, seed: u64, ctx: &mut TxContext): RunMap {
    new_run(class, target_dungeon, seed, ctx)
}

#[test_only]
public fun destroy_for_testing(run: RunMap) {
    let RunMap { id, .. } = run;
    object::delete(id);
}

/// Claim the floor-20 boss badge for a finished run.
///
/// Floor 20 only flips the run to `STATUS_FINISHED`; the badge is minted here so
/// the claim is a separate signature and the per-(player, boss, season) limit can
/// be enforced by `BadgeRegistry`. The run object is burned on success.
public fun finish_run(run: RunMap, registry: &mut BadgeRegistry, clock: &Clock, ctx: &mut TxContext) {
    assert!(run.player == tx_context::sender(ctx), EWrongPlayer);
    assert!(run.floor == MAX_FLOOR && has_flag(&run, FLAG_VICTORY), EFinished);
    badge::claim_badge(registry, BOSS_BADGE_KIND, run.class / 16, SEASON, run.player, clock, ctx);
    let RunMap { id, .. } = run;
    object::delete(id);
}

#[test_only]
public fun complete_floor_for_testing(run: &mut RunMap, actions: vector<Action>, next_seed: u64, ctx: &mut TxContext) {
    apply_actions(run, actions, ctx);
    finish_floor(run, next_seed, ctx);
}

/// Apply one replay segment without touching the seed; the parity test splits a
/// floor across three of these to mirror the client's PTB.
#[test_only]
public fun complete_floor_part_for_testing(run: &mut RunMap, kinds: vector<u8>, targets: vector<u8>, values: vector<u64>, ctx: &TxContext) {
    apply_parts(run, kinds, targets, values, ctx);
}


#[test_only]
public fun complete_floor_finish_for_testing(run: &mut RunMap, next_seed: u64, ctx: &mut TxContext) {
    finish_floor(run, next_seed, ctx);
}

#[test_only]
public fun enter_floor_for_testing(run: &mut RunMap, floor: u8) {
    run.floor = floor;
    enter_floor(run, floor);
}

#[test_only]
fun digest_mix(h: u64, v: u64): u64 {
    let m: u128 = 0xFFFFFFFFFFFFFFFF;
    (((h as u128) * 1099511628211 + (v as u128)) & m) as u64
}

/// Digest of the generated floor. Mirrors `floorDigest` in `src/game/moveMap.ts`;
/// the parity script compares both so a generator change cannot drift silently.
#[test_only]
public fun floor_digest_for_testing(run: &RunMap): u64 {
    let mut h: u64 = 1469598103934665603;
    let mut i = 0;
    while (i < vector::length(&run.tiles)) {
        let t = vector::borrow(&run.tiles, i);
        let v: u64 = ((t.kind as u64) << 16)
            | ((if (t.revealed) 1 else 0) << 15)
            | ((t.monster as u64) << 8)
            | ((t.gold as u64) & 0xff);
        h = digest_mix(h, v);
        i = i + 1;
    };
    let mut j = 0;
    while (j < vector::length(&run.monsters)) {
        let m = vector::borrow(&run.monsters, j);
        h = digest_mix(h, m.hp);
        h = digest_mix(h, m.atk);
        h = digest_mix(h, (m.phys_res * 16) + m.magic_res);
        h = digest_mix(h, ((m.kind as u64) * 4) + (m.interval as u64));
        j = j + 1;
    };
    h
}

#[test_only]
public fun can_reveal_for_testing(run: &RunMap, idx: u64): bool { can_reveal(run, idx) }

/// Debug: which monster sits on the revealed `tile` (255 when none).
#[test_only]
public fun monster_at_for_testing(run: &RunMap, tile: u64): u64 {
    (vector::borrow(&run.tiles, tile).monster as u64)
}

#[test_only]
public fun regen_floor_for_testing(run: &mut RunMap, seed: u64, floor: u8) {
    run.seed = seed;
    run.rng = floor_seed(seed, floor);
    run.floor = floor;
    enter_floor(run, floor);
}

#[test_only]
public fun set_monster_hp_for_testing(run: &mut RunMap, idx: u64, hp: u64) {
    let m = vector::borrow_mut(&mut run.monsters, idx);
    m.hp = hp;
    m.max_hp = hp;
}
