// Copyright (c) Abyss Bounty
// Admin capability and oracle configuration.

module bounty_hunter::admin;


const EInvalidPublicKey: u64 = 0;

/// Held by the deployer / multisig. Can create seasons and rotate the oracle.
public struct AdminCap has key, store {
    id: UID,
}

/// Shared oracle configuration. The backend holds the matching ed25519 key
/// and signs settlement receipts; the player submits them on-chain.
public struct OracleConfig has key {
    id: UID,
    public_key: vector<u8>,
    active: bool,
}

fun init(ctx: &mut TxContext) {
    let admin = AdminCap { id: object::new(ctx) };
    transfer::transfer(admin, tx_context::sender(ctx));
    transfer::share_object(OracleConfig {
        id: object::new(ctx),
        public_key: vector[],
        active: false,
    });
}

public fun set_oracle_public_key(
    _: &AdminCap,
    config: &mut OracleConfig,
    public_key: vector<u8>,
) {
    assert!(vector::length(&public_key) == 32, EInvalidPublicKey);
    config.public_key = public_key;
    config.active = true;
}

public fun set_oracle_active(_: &AdminCap, config: &mut OracleConfig, active: bool) {
    config.active = active;
}

public fun is_active(config: &OracleConfig): bool {
    config.active
}

public fun public_key(config: &OracleConfig): &vector<u8> {
    &config.public_key
}


#[test_only]
public fun new_oracle_for_testing(
    public_key: vector<u8>,
    active: bool,
    ctx: &mut TxContext,
): OracleConfig {
    OracleConfig { id: object::new(ctx), public_key, active }
}


#[test_only]
public fun share_for_testing(config: OracleConfig) {
    transfer::share_object(config)
}
