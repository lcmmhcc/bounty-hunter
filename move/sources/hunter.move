// Copyright (c) Abyss Bounty
// Hunter NFT: one per wallet, immutable class/serial.

module bounty_hunter::hunter;

use sui::clock::{Self, Clock};
use sui::table::{Self, Table};
use sui::event;

const EInvalidClass: u64 = 0;
const EAlreadyMinted: u64 = 1;
const CLASS_COUNT: u8 = 3;

public struct Hunter has key, store {
    id: UID,
    class: u8,
    serial: u64,
    minted_at_ms: u64,
}

public struct HunterRegistry has key {
    id: UID,
    next_serial: u64,
    owners: Table<address, bool>,
}

public struct HunterMinted has copy, drop {
    owner: address,
    serial: u64,
    class: u8,
}

fun init(ctx: &mut TxContext) {
    transfer::share_object(HunterRegistry {
        id: object::new(ctx),
        next_serial: 1,
        owners: table::new<address, bool>(ctx),
    });
}

#[allow(lint(self_transfer))]
public fun mint_hunter(
    registry: &mut HunterRegistry,
    class: u8,
    clock: &Clock,
    ctx: &mut TxContext,
) {
    assert!(class < CLASS_COUNT, EInvalidClass);
    let owner = tx_context::sender(ctx);
    assert!(!table::contains(&registry.owners, owner), EAlreadyMinted);
    table::add(&mut registry.owners, owner, true);

    let serial = registry.next_serial;
    registry.next_serial = serial + 1;
    let hunter = Hunter {
        id: object::new(ctx),
        class,
        serial,
        minted_at_ms: clock::timestamp_ms(clock),
    };
    event::emit(HunterMinted { owner, serial, class });
    transfer::transfer(hunter, owner);
}

public fun class(hunter: &Hunter): u8 {
    hunter.class
}

public fun serial(hunter: &Hunter): u64 {
    hunter.serial
}

public fun minted_at_ms(hunter: &Hunter): u64 {
    hunter.minted_at_ms
}


#[test_only]
public fun new_for_testing(class: u8, ctx: &mut TxContext): Hunter {
    Hunter { id: object::new(ctx), class, serial: 1, minted_at_ms: 0 }
}
