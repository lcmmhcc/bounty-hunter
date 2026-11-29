// Copyright (c) Abyss Bounty
// Soulbound boss badges claimed through `run_map::finish_run`, plus the
// per-(player, boss, season) registry that enforces the one-badge-per-boss rule.
module bounty_hunter::badge;

use sui::clock::{Self, Clock};
use sui::event;
use sui::table::{Self, Table};

const FLOOR20_BOSS_KIND: u16 = 3;

const EAlreadyClaimed: u64 = 1;

public struct Badge has key {
    id: UID,
    kind: u16,
    boss: u8,
    season: u64,
    minted_at_ms: u64,
}

/// One (player, boss, season) claim. Copyable so table lookups stay cheap.
public struct ClaimKey has copy, drop, store {
    player: address,
    boss: u8,
    season: u64,
}

/// Shared registry that makes every boss badge unique per player and season.
public struct BadgeRegistry has key {
    id: UID,
    claimed: Table<ClaimKey, bool>,
}

public struct BadgeMinted has copy, drop {
    owner: address,
    kind: u16,
    boss: u8,
    season: u64,
}

/// Runs once at publish: the registry is shared so every `finish_run` can use it.
fun init(ctx: &mut TxContext) {
    transfer::share_object(BadgeRegistry { id: object::new(ctx), claimed: table::new(ctx) });
}

public(package) fun mint_badge(kind: u16, boss: u8, season: u64, recipient: address, clock: &Clock, ctx: &mut TxContext) {
    let badge = Badge { id: object::new(ctx), kind, boss, season, minted_at_ms: clock::timestamp_ms(clock) };
    event::emit(BadgeMinted { owner: recipient, kind, boss, season });
    transfer::transfer(badge, recipient);
}

/// Claim a boss badge, rejecting a second claim of the same (player, boss, season).
public(package) fun claim_badge(
    registry: &mut BadgeRegistry,
    kind: u16,
    boss: u8,
    season: u64,
    recipient: address,
    clock: &Clock,
    ctx: &mut TxContext,
) {
    let key = ClaimKey { player: recipient, boss, season };
    assert!(!table::contains(&registry.claimed, key), EAlreadyClaimed);
    table::add(&mut registry.claimed, key, true);
    mint_badge(kind, boss, season, recipient, clock, ctx);
}

public fun has_claimed(registry: &BadgeRegistry, player: address, boss: u8, season: u64): bool {
    table::contains(&registry.claimed, ClaimKey { player, boss, season })
}

public fun kind(badge: &Badge): u16 { badge.kind }
public fun boss(badge: &Badge): u8 { badge.boss }
public fun season(badge: &Badge): u64 { badge.season }
public fun minted_at_ms(badge: &Badge): u64 { badge.minted_at_ms }
public fun forge_points(badge: &Badge): u64 { if (badge.kind == FLOOR20_BOSS_KIND) 3 else 2 }

public(package) fun burn(badge: Badge) {
    let Badge { id, .. } = badge;
    object::delete(id);
}

#[test_only]
public fun new_for_testing(kind: u16, boss: u8, season: u64, ctx: &mut TxContext): Badge {
    Badge { id: object::new(ctx), kind, boss, season, minted_at_ms: 0 }
}

#[test_only]
public fun new_registry_for_testing(ctx: &mut TxContext): BadgeRegistry {
    BadgeRegistry { id: object::new(ctx), claimed: table::new(ctx) }
}

#[test_only]
public fun destroy_registry_for_testing(registry: BadgeRegistry) {
    let BadgeRegistry { id, claimed } = registry;
    claimed.drop();
    object::delete(id);
}
