// Copyright (c) Abyss Bounty
// Player-submitted, oracle-attested run settlement.

module bounty_hunter::settlement;

use sui::clock::{Self, Clock};
use sui::hash;
use sui::bcs;
use sui::ed25519;
use sui::event;
use bounty_hunter::admin::{Self, OracleConfig};
use bounty_hunter::season::{Self, Season};
use bounty_hunter::hunter::{Self, Hunter};
use bounty_hunter::badge;

const EOracleInactive: u64 = 0;
const EBadSignatureLength: u64 = 1;
const EInvalidHunter: u64 = 2;
const EExpired: u64 = 3;
const EOutsideSeason: u64 = 4;
const ESeasonClosed: u64 = 5;
const EScoreTooHigh: u64 = 6;
const EInvalidFloor: u64 = 7;
const EInvalidKills: u64 = 8;
const EInvalidVictory: u64 = 9;
const EInvalidActionsHash: u64 = 10;
const ERunAlreadySettled: u64 = 11;
const EBadSignature: u64 = 12;

const MAX_SCORE: u64 = 200_000;
const MAX_KILLS: u16 = 999;

/// BCS layout used by the backend to build the signed digest.
public struct SettlementReceipt has copy, drop {
    season: u64,
    run_id: u64,
    player: address,
    score: u64,
    floor: u8,
    kills: u16,
    victory: bool,
    actions_hash: vector<u8>,
    issued_at_ms: u64,
    expires_at_ms: u64,
}

public struct RunSettled has copy, drop {
    season: u64,
    run_id: u64,
    player: address,
    score: u64,
    floor: u8,
    kills: u16,
    victory: bool,
    actions_hash: vector<u8>,
}

/// The wallet that submits this transaction must be the player in the receipt.
/// The backend signature binds season/run/player/score/floor/kills/actions.
public fun settle_run(
    season: &mut Season,
    hunter: &Hunter,
    oracle: &OracleConfig,
    run_id: u64,
    score: u64,
    floor: u8,
    kills: u16,
    victory: bool,
    actions_hash: vector<u8>,
    issued_at_ms: u64,
    expires_at_ms: u64,
    signature: vector<u8>,
    clock: &Clock,
    ctx: &mut TxContext,
) {
    let player = tx_context::sender(ctx);
    let now = clock::timestamp_ms(clock);

    assert!(admin::is_active(oracle), EOracleInactive);
    assert!(vector::length(&signature) == 64, EBadSignatureLength);
    assert!(hunter::class(hunter) < 3, EInvalidHunter);
    assert!(now >= issued_at_ms && now < expires_at_ms, EExpired);
    assert!(now >= season::start_ms(season) && now < season::end_ms(season), EOutsideSeason);
    assert!(season::is_active(season), ESeasonClosed);
    assert!(score <= MAX_SCORE, EScoreTooHigh);
    assert!(floor >= 1 && floor <= 10, EInvalidFloor);
    assert!(kills <= MAX_KILLS, EInvalidKills);
    assert!(!victory || floor == 10, EInvalidVictory);
    assert!(vector::length(&actions_hash) == 32, EInvalidActionsHash);
    assert!(!season::is_settled(season, run_id), ERunAlreadySettled);

    let receipt = SettlementReceipt {
        season: season::index(season),
        run_id,
        player,
        score,
        floor,
        kills,
        victory,
        actions_hash,
        issued_at_ms,
        expires_at_ms,
    };
    let digest = receipt_digest(&receipt);
    assert!(
        ed25519::ed25519_verify(&signature, admin::public_key(oracle), &digest),
        EBadSignature,
    );

    season::mark_settled(season, run_id);
    season::insert_score(season, player, score, floor, kills, victory, now);

    let SettlementReceipt {
        season: receipt_season,
        run_id: receipt_run,
        player: receipt_player,
        score: receipt_score,
        floor: receipt_floor,
        kills: receipt_kills,
        victory: receipt_victory,
        actions_hash: receipt_actions,
        issued_at_ms: _,
        expires_at_ms: _,
    } = receipt;

    event::emit(RunSettled {
        season: receipt_season,
        run_id: receipt_run,
        player: receipt_player,
        score: receipt_score,
        floor: receipt_floor,
        kills: receipt_kills,
        victory: receipt_victory,
        actions_hash: receipt_actions,
    });

    if (receipt_victory) {
        badge::mint_badge(3, receipt_season, receipt_player, clock, ctx);
    } else if (receipt_floor >= 5) {
        badge::mint_badge(2, receipt_season, receipt_player, clock, ctx);
    };
}

/// keccak256("ABYSS_BOUNTY_SETTLEMENT_V1" || bcs(receipt))
public fun receipt_digest(receipt: &SettlementReceipt): vector<u8> {
    let mut msg = b"ABYSS_BOUNTY_SETTLEMENT_V1";
    vector::append(&mut msg, bcs::to_bytes(receipt));
    hash::keccak256(&msg)
}
