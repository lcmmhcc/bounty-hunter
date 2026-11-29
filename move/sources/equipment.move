// Copyright (c) Abyss Bounty
// Soulbound equipment forged from boss badges.
module bounty_hunter::equipment;

use sui::clock::{Self, Clock};
use sui::event;
use bounty_hunter::badge::{Self, Badge};

const EInvalidSlot: u64 = 0;
const EInvalidItem: u64 = 1;
const ENotEnoughPoints: u64 = 2;
const POINTS_REQUIRED: u64 = 6;
const SLOT_WEAPON: u8 = 0;
const SLOT_ARMOR: u8 = 1;
const SLOT_TRINKET: u8 = 2;

public struct Equipment has key {
    id: UID,
    slot: u8,
    item: u8,
    season: u64,
    forged_at_ms: u64,
}

public struct EquipmentForged has copy, drop {
    owner: address,
    slot: u8,
    item: u8,
    season: u64,
}

public fun forge(mut badges: vector<Badge>, slot: u8, item: u8, season: u64, clock: &Clock, ctx: &mut TxContext) {
    assert!(slot <= SLOT_TRINKET, EInvalidSlot);
    assert!(item < 3, EInvalidItem);
    let mut points = 0;
    let mut i = 0;
    while (i < vector::length(&badges)) {
        points = points + badge::forge_points(vector::borrow(&badges, i));
        i = i + 1;
    };
    assert!(points >= POINTS_REQUIRED, ENotEnoughPoints);
    while (vector::length(&badges) > 0) {
        badge::burn(vector::pop_back(&mut badges));
    };
    vector::destroy_empty(badges);
    let equipment = Equipment { id: object::new(ctx), slot, item, season, forged_at_ms: clock::timestamp_ms(clock) };
    event::emit(EquipmentForged { owner: tx_context::sender(ctx), slot, item, season });
    transfer::transfer(equipment, tx_context::sender(ctx));
}

public fun slot(equipment: &Equipment): u8 { equipment.slot }
public fun item(equipment: &Equipment): u8 { equipment.item }
public fun season(equipment: &Equipment): u64 { equipment.season }
public fun forged_at_ms(equipment: &Equipment): u64 { equipment.forged_at_ms }

public fun item_name(slot: u8, item: u8): vector<u8> {
    if (slot == SLOT_WEAPON) { if (item == 0) b"ashen-blade" else if (item == 1) b"tide-piercer" else b"grave-oath" }
    else if (slot == SLOT_ARMOR) { if (item == 0) b"iron-vow" else if (item == 1) b"abyss-hide" else b"ember-plate" }
    else { if (item == 0) b"hunter-sigil" else if (item == 1) b"dead-star" else b"blood-compass" }
}

/// Hand a forged item back to a player without changing ownership semantics.
public(package) fun give_back(item: Equipment, recipient: address) {
    transfer::transfer(item, recipient);
}

#[test_only]
public fun destroy_for_testing(equipment: Equipment) {
    let Equipment { id, .. } = equipment;
    object::delete(id);
}
