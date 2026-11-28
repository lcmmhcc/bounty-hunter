// Copyright (c) Abyss Bounty
// Season: seed, window, top-N leaderboard, settled-run registry.

module bounty_hunter::season;

use sui::table::{Self, Table};
use sui::event;
use bounty_hunter::admin::AdminCap;

const MAX_TOP: u64 = 50;
const EInvalidWindow: u64 = 0;
const ESeasonClosed: u64 = 1;

public struct Season has key {
    id: UID,
    index: u64,
    seed: u64,
    start_ms: u64,
    end_ms: u64,
    active: bool,
    top: vector<ScoreEntry>,
    settled: Table<u64, bool>,
    total_runs: u64,
}

public struct ScoreEntry has copy, drop, store {
    player: address,
    score: u64,
    floor: u8,
    kills: u16,
    victory: bool,
    at_ms: u64,
}

public struct SeasonCreated has copy, drop {
    index: u64,
    seed: u64,
    start_ms: u64,
    end_ms: u64,
}

public struct SeasonClosed has copy, drop {
    index: u64,
    total_runs: u64,
}

public struct ScoreUpdated has copy, drop {
    index: u64,
    player: address,
    score: u64,
    floor: u8,
    victory: bool,
}

public fun create_season(
    _: &AdminCap,
    index: u64,
    seed: u64,
    start_ms: u64,
    duration_ms: u64,
    ctx: &mut TxContext,
) {
    assert!(duration_ms > 0, EInvalidWindow);
    let end_ms = start_ms + duration_ms;
    let season = Season {
        id: object::new(ctx),
        index,
        seed,
        start_ms,
        end_ms,
        active: true,
        top: vector[],
        settled: table::new<u64, bool>(ctx),
        total_runs: 0,
    };
    event::emit(SeasonCreated { index, seed, start_ms, end_ms });
    transfer::share_object(season);
}

public fun close_season(_: &AdminCap, season: &mut Season) {
    assert!(season.active, ESeasonClosed);
    season.active = false;
    event::emit(SeasonClosed { index: season.index, total_runs: season.total_runs });
}

public fun set_active(_: &AdminCap, season: &mut Season, active: bool) {
    season.active = active;
}

public fun index(season: &Season): u64 {
    season.index
}

public fun seed(season: &Season): u64 {
    season.seed
}

public fun start_ms(season: &Season): u64 {
    season.start_ms
}

public fun end_ms(season: &Season): u64 {
    season.end_ms
}

public fun is_active(season: &Season): bool {
    season.active
}

public fun total_runs(season: &Season): u64 {
    season.total_runs
}

public fun top(season: &Season): vector<ScoreEntry> {
    season.top
}

public fun entry_player(entry: &ScoreEntry): address {
    entry.player
}

public fun entry_score(entry: &ScoreEntry): u64 {
    entry.score
}

public fun entry_floor(entry: &ScoreEntry): u8 {
    entry.floor
}

public fun entry_kills(entry: &ScoreEntry): u16 {
    entry.kills
}

public fun entry_victory(entry: &ScoreEntry): bool {
    entry.victory
}

public fun entry_at_ms(entry: &ScoreEntry): u64 {
    entry.at_ms
}

public(package) fun is_settled(season: &Season, run_id: u64): bool {
    table::contains(&season.settled, run_id)
}

public(package) fun mark_settled(season: &mut Season, run_id: u64) {
    table::add(&mut season.settled, run_id, true);
}

/// One entry per player (best score). Top-N sorted descending.
public(package) fun insert_score(
    season: &mut Season,
    player: address,
    score: u64,
    floor: u8,
    kills: u16,
    victory: bool,
    now: u64,
) {
    season.total_runs = season.total_runs + 1;

    let len = vector::length(&season.top);
    let mut i = 0;
    let mut found = false;
    let mut existing_index = 0;
    while (i < len) {
        if (vector::borrow(&season.top, i).player == player) {
            if (score <= vector::borrow(&season.top, i).score) {
                return
            };
            found = true;
            existing_index = i;
            break
        };
        i = i + 1;
    };

    if (found) {
        vector::remove(&mut season.top, existing_index);
    };

    let new_len = vector::length(&season.top);
    let mut pos = new_len;
    let mut j = 0;
    while (j < new_len) {
        if (score > vector::borrow(&season.top, j).score) {
            pos = j;
            break
        };
        j = j + 1;
    };

    vector::insert(
        &mut season.top,
        ScoreEntry { player, score, floor, kills, victory, at_ms: now },
        pos,
    );

    while (vector::length(&season.top) > MAX_TOP) {
        let _ = vector::pop_back(&mut season.top);
    };

    event::emit(ScoreUpdated { index: season.index, player, score, floor, victory });
}


#[test_only]
public fun new_for_testing(
    index: u64,
    seed: u64,
    start_ms: u64,
    end_ms: u64,
    ctx: &mut TxContext,
): Season {
    Season {
        id: object::new(ctx),
        index,
        seed,
        start_ms,
        end_ms,
        active: true,
        top: vector[],
        settled: table::new<u64, bool>(ctx),
        total_runs: 0,
    }
}


#[test_only]
public fun share_for_testing(season: Season) {
    transfer::share_object(season)
}
