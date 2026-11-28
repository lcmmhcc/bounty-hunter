// Copyright (c) Abyss Bounty
// Single-floor replay skeleton + gas benchmark.
// Full content (5x6 map, boss/elite pools, scrolls, talents) is added incrementally.

module bounty_hunter::run;

use sui::event;
use sui::random::{Self, Random};

const MAX_FLOOR: u8 = 20;
const MONSTERS: u64 = 5;
const MAX_ACTIONS: u64 = 256;

const STATUS_ACTIVE: u8 = 0;
const STATUS_FINISHED: u8 = 1;

const ACTION_REVEAL: u8 = 1;
const ACTION_ATTACK: u8 = 2;
const ACTION_SKILL: u8 = 3;
const ACTION_ITEM: u8 = 4;

const EInvalidDungeon: u64 = 1;
const EInvalidAction: u64 = 2;
const EInvalidTarget: u64 = 3;
const EDeadTarget: u64 = 4;
const ENoMp: u64 = 5;
const EPlayerDead: u64 = 6;
const ENotCleared: u64 = 7;
const EWrongPlayer: u64 = 8;
const EFinished: u64 = 9;
const ETooManyActions: u64 = 10;

public struct Action has copy, drop, store {
    kind: u8,
    target: u8,
    value: u64,
}

public struct Run has key {
    id: UID,
    player: address,
    floor: u8,
    seed: u64,
    rng_state: u64,
    target_dungeon: u8,
    hp: u64,
    max_hp: u64,
    mp: u64,
    max_mp: u64,
    atk: u64,
    mag: u64,
    phys_res: u64,
    magic_res: u64,
    monster_hp: vector<u64>,
    monster_res: vector<u64>,
    kills: u64,
    floor_kills: u64,
    turns: u64,
    potions_used: u64,
    damage_taken: u64,
    perfect_floors: u64,
    status: u8,
}

public struct FloorCompleted has copy, drop {
    run_id: ID,
    player: address,
    floor: u8,
    kills: u64,
    turns: u64,
    perfect: bool,
    next_floor: u8,
    seed: u64,
}

#[allow(lint(public_random))]
public fun start_run(target_dungeon: u8, random: &Random, ctx: &mut TxContext) {
    let seed = random::new_generator(random, ctx).generate_u64();
    start_run_with_seed(target_dungeon, seed, ctx);
}

fun start_run_with_seed(target_dungeon: u8, seed: u64, ctx: &mut TxContext) {
    assert!(target_dungeon < 3, EInvalidDungeon);
    let run = new_run(target_dungeon, seed, ctx);
    transfer::transfer(run, tx_context::sender(ctx));
}

fun new_run(target_dungeon: u8, seed: u64, ctx: &mut TxContext): Run {
    Run {
        id: object::new(ctx),
        player: tx_context::sender(ctx),
        floor: 1,
        seed,
        rng_state: seed,
        target_dungeon,
        hp: 130,
        max_hp: 130,
        mp: 32,
        max_mp: 32,
        atk: 80,
        mag: 40,
        phys_res: 10,
        magic_res: 5,
        monster_hp: vector[45, 45, 45, 45, 45],
        monster_res: vector[0, 20, 40, 0, 20],
        kills: 0,
        floor_kills: 0,
        turns: 0,
        potions_used: 0,
        damage_taken: 0,
        perfect_floors: 0,
        status: STATUS_ACTIVE,
    }
}

#[allow(lint(public_random))]
public fun complete_floor(
    run: &mut Run,
    actions: vector<Action>,
    random: &Random,
    ctx: &mut TxContext,
) {
    let next_seed = random::new_generator(random, ctx).generate_u64();
    complete_floor_internal(run, actions, next_seed, ctx);
}

fun complete_floor_internal(
    run: &mut Run,
    actions: vector<Action>,
    next_seed: u64,
    ctx: &TxContext,
) {
    assert!(run.player == tx_context::sender(ctx), EWrongPlayer);
    assert!(run.status == STATUS_ACTIVE, EFinished);
    assert!(vector::length(&actions) <= MAX_ACTIONS, ETooManyActions);

    reset_monsters(run);

    let mut i = 0;
    let len = vector::length(&actions);
    while (i < len) {
        let a = actions[i];
        run.turns = run.turns + 1;

        if (a.kind == ACTION_REVEAL) {
            // no-op for the benchmark
        } else if (a.kind == ACTION_ATTACK) {
            basic_attack(run, a.target);
        } else if (a.kind == ACTION_SKILL) {
            skill(run, a.target);
        } else if (a.kind == ACTION_ITEM) {
            use_item(run);
        } else {
            abort EInvalidAction
        };

        assert!(run.hp > 0, EPlayerDead);
        i = i + 1;
    };

    assert!(run.floor_kills == MONSTERS, ENotCleared);
    run.perfect_floors = run.perfect_floors + 1;

    if (run.floor == MAX_FLOOR) {
        run.status = STATUS_FINISHED;
        run.seed = next_seed;
        event::emit(FloorCompleted {
            run_id: object::id(run),
            player: run.player,
            floor: run.floor,
            kills: run.kills,
            turns: run.turns,
            perfect: true,
            next_floor: 0,
            seed: next_seed,
        });
    } else {
        run.floor = run.floor + 1;
        run.seed = next_seed;
        run.rng_state = next_seed;
        run.mp = min(run.max_mp, run.mp + 5);
        reset_monsters(run);
        event::emit(FloorCompleted {
            run_id: object::id(run),
            player: run.player,
            floor: run.floor - 1,
            kills: run.kills,
            turns: run.turns,
            perfect: true,
            next_floor: run.floor,
            seed: next_seed,
        });
    };
}

fun reset_monsters(run: &mut Run) {
    run.floor_kills = 0;
    run.monster_hp = vector[45, 45, 45, 45, 45];
    run.monster_res = vector[0, 20, 40, 0, 20];
}

fun basic_attack(run: &mut Run, target: u8) {
    let t = target as u64;
    assert!(t < MONSTERS, EInvalidTarget);
    assert!(monster_hp_at(run, t) > 0, EDeadTarget);

    let roll = next_u64(&mut run.rng_state);
    let raw = run.atk + (roll % 6);
    let res = *vector::borrow(&run.monster_res, t);
    let dmg = damage(raw, res);
    let hp = monster_hp_at(run, t);
    if (dmg >= hp) {
        set_monster_hp(run, t, 0);
        run.kills = run.kills + 1;
        run.floor_kills = run.floor_kills + 1;
    } else {
        set_monster_hp(run, t, hp - dmg);
        let counter = 8 + (roll % 4);
        run.hp = if (counter >= run.hp) 0 else run.hp - counter;
        run.damage_taken = run.damage_taken + counter;
    };
}

fun skill(run: &mut Run, target: u8) {
    assert!(run.mp >= 10, ENoMp);
    let t = target as u64;
    assert!(t < MONSTERS, EInvalidTarget);
    assert!(monster_hp_at(run, t) > 0, EDeadTarget);

    run.mp = run.mp - 10;
    let roll = next_u64(&mut run.rng_state);
    let raw = run.mag + 10 + (roll % 5);
    let res = *vector::borrow(&run.monster_res, t);
    let dmg = damage(raw, res);
    let hp = monster_hp_at(run, t);
    if (dmg >= hp) {
        set_monster_hp(run, t, 0);
        run.kills = run.kills + 1;
        run.floor_kills = run.floor_kills + 1;
    } else {
        set_monster_hp(run, t, hp - dmg);
    };
}

fun use_item(run: &mut Run) {
    run.hp = min(run.max_hp, run.hp + 30);
    run.potions_used = run.potions_used + 1;
}

fun monster_hp_at(run: &Run, t: u64): u64 {
    *vector::borrow(&run.monster_hp, t)
}

fun set_monster_hp(run: &mut Run, t: u64, hp: u64) {
    *vector::borrow_mut(&mut run.monster_hp, t) = hp;
}

fun damage(raw: u64, res: u64): u64 {
    let dmg = raw * (100 - res) / 100;
    if (dmg == 0) 1 else dmg
}

fun min(a: u64, b: u64): u64 {
    if (a < b) a else b
}

fun next_u64(state: &mut u64): u64 {
    let mask: u128 = 0xFFFFFFFFFFFFFFFF;
    let mut t: u128 = (*state as u128) + 0x6D2B79F5;
    t = ((t ^ (t >> 15)) * (t | 1)) & mask;
    t = (t ^ (t + (((t ^ (t >> 7)) * (t | 61)) & mask))) & mask;
    let out = (t ^ (t >> 14)) & mask;
    *state = out as u64;
    out as u64
}


#[allow(lint(public_random))]
public fun bench_complete_floor_200(run: &mut Run, random: &Random, ctx: &mut TxContext) {
    let mut actions = vector[];
    let mut i: u64 = 0;
    while (i < 195) {
        vector::push_back(&mut actions, reveal());
        i = i + 1;
    };
    vector::push_back(&mut actions, attack(0));
    vector::push_back(&mut actions, attack(1));
    vector::push_back(&mut actions, attack(2));
    vector::push_back(&mut actions, attack(3));
    vector::push_back(&mut actions, attack(4));
    let next_seed = random::new_generator(random, ctx).generate_u64();
    complete_floor_internal(run, actions, next_seed, ctx);
}

#[allow(lint(public_random))]
public fun bench_complete_floor_40(run: &mut Run, random: &Random, ctx: &mut TxContext) {
    let mut actions = vector[];
    let mut i: u64 = 0;
    while (i < 35) {
        vector::push_back(&mut actions, reveal());
        i = i + 1;
    };
    vector::push_back(&mut actions, attack(0));
    vector::push_back(&mut actions, attack(1));
    vector::push_back(&mut actions, attack(2));
    vector::push_back(&mut actions, attack(3));
    vector::push_back(&mut actions, attack(4));
    let next_seed = random::new_generator(random, ctx).generate_u64();
    complete_floor_internal(run, actions, next_seed, ctx);
}

#[allow(lint(public_random))]
public fun bench_complete_floor(run: &mut Run, random: &Random, ctx: &mut TxContext) {
    let mut actions = vector[];
    vector::push_back(&mut actions, attack(0));
    vector::push_back(&mut actions, attack(1));
    vector::push_back(&mut actions, attack(2));
    vector::push_back(&mut actions, attack(3));
    vector::push_back(&mut actions, attack(4));
    let next_seed = random::new_generator(random, ctx).generate_u64();
    complete_floor_internal(run, actions, next_seed, ctx);
}

public fun reveal(): Action { Action { kind: ACTION_REVEAL, target: 0, value: 0 } }
public fun attack(target: u8): Action { Action { kind: ACTION_ATTACK, target, value: 0 } }
public fun cast(target: u8): Action { Action { kind: ACTION_SKILL, target, value: 0 } }
public fun item(): Action { Action { kind: ACTION_ITEM, target: 0, value: 0 } }

public fun floor(run: &Run): u8 { run.floor }
public fun seed(run: &Run): u64 { run.seed }
public fun kills(run: &Run): u64 { run.kills }
public fun turns(run: &Run): u64 { run.turns }
public fun hp(run: &Run): u64 { run.hp }
public fun mp(run: &Run): u64 { run.mp }
public fun perfect_floors(run: &Run): u64 { run.perfect_floors }
public fun target_dungeon(run: &Run): u8 { run.target_dungeon }
public fun status(run: &Run): u8 { run.status }

#[test_only]
public fun new_run_for_testing(target_dungeon: u8, seed: u64, ctx: &mut TxContext): Run {
    new_run(target_dungeon, seed, ctx)
}

#[test_only]
public fun complete_floor_for_testing(
    run: &mut Run,
    actions: vector<Action>,
    next_seed: u64,
    ctx: &TxContext,
) {
    complete_floor_internal(run, actions, next_seed, ctx);
}

#[test_only]
public fun destroy_for_testing(run: Run) {
    let Run { id, .. } = run;
    object::delete(id);
}
