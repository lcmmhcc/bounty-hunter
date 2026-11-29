// Copyright (c) Abyss Bounty
// Soulbound boss badges minted by run_map::complete_floor.
module bounty_hunter::badge;

use sui::clock::{Self, Clock};
use sui::event;

const FLOOR20_BOSS_KIND: u16 = 3;

public struct Badge has key {
    id: UID,
    kind: u16,
    season: u64,
    minted_at_ms: u64,
}

public struct BadgeMinted has copy, drop {
    owner: address,
    kind: u16,
    season: u64,
}

public(package) fun mint_badge(kind: u16, season: u64, recipient: address, clock: &Clock, ctx: &mut TxContext) {
    let badge = Badge { id: object::new(ctx), kind, season, minted_at_ms: clock::timestamp_ms(clock) };
    event::emit(BadgeMinted { owner: recipient, kind, season });
    transfer::transfer(badge, recipient);
}

public(package) fun mint_run_badge(kind: u16, season: u64, recipient: address, ctx: &mut TxContext) {
    let badge = Badge { id: object::new(ctx), kind, season, minted_at_ms: 0 };
    event::emit(BadgeMinted { owner: recipient, kind, season });
    transfer::transfer(badge, recipient);
}

public fun kind(badge: &Badge): u16 { badge.kind }
public fun season(badge: &Badge): u64 { badge.season }
public fun forge_points(badge: &Badge): u64 { if (badge.kind == FLOOR20_BOSS_KIND) 3 else 2 }

public(package) fun burn(badge: Badge) {
    let Badge { id, .. } = badge;
    object::delete(id);
}

#[test_only]
public fun new_for_testing(kind: u16, season: u64, ctx: &mut TxContext): Badge {
    Badge { id: object::new(ctx), kind, season, minted_at_ms: 0 }
}
