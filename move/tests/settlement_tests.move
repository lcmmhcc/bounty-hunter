#[test_only]
module bounty_hunter::settlement_tests;

use sui::test_scenario;
use sui::clock;
use bounty_hunter::admin;
use bounty_hunter::hunter;
use bounty_hunter::season;
use bounty_hunter::settlement;

const PLAYER: address = @0xA;
const PUBKEY: vector<u8> = x"d0078668b4f853435f791c4e7b412b4f33cb0298ceb4e4c2baffb27d095be572";
const SIG: vector<u8> = x"b8165fef0fd89a9d556254538d3fea98a4c6d8f6c378f38c61dbc076debc32e25f3039179d620ec3b994ed74c3e0fcf87f94c35450f7dd172d0eec0fbba22f05";
const ACTIONS_HASH: vector<u8> = x"1111111111111111111111111111111111111111111111111111111111111111";

#[test]
fun settles_valid_receipt() {
    let mut ts = test_scenario::begin_with_context(
        test_scenario::ctx_builder_from_sender(PLAYER).set_clock_timestamp(1500),
    );
    let ctx = test_scenario::ctx(&mut ts);
    let hunter = hunter::new_for_testing(0, ctx);
    let mut s = season::new_for_testing(1, 999, 0, 100000, ctx);
    let oracle = admin::new_oracle_for_testing(PUBKEY, true, ctx);

    settlement::settle_run(
        &mut s,
        &hunter,
        &oracle,
        42,        // run_id
        12345,     // score
        7,         // floor
        9,         // kills
        false,     // victory
        ACTIONS_HASH,
        1000,      // issued_ms
        2000,      // expires_ms
        SIG,
        clock::borrow(),
        ctx,
    );

    assert!(season::total_runs(&s) == 1, 0);
    assert!(vector::length(&season::top(&s)) == 1, 1);

    transfer::public_transfer(hunter, PLAYER);
    season::share_for_testing(s);
    admin::share_for_testing(oracle);
    test_scenario::end(ts);
}

#[test]
#[expected_failure(abort_code = 11)]
fun rejects_replay() {
    let mut ts = test_scenario::begin_with_context(
        test_scenario::ctx_builder_from_sender(PLAYER).set_clock_timestamp(1500),
    );
    let ctx = test_scenario::ctx(&mut ts);
    let hunter = hunter::new_for_testing(0, ctx);
    let mut s = season::new_for_testing(1, 999, 0, 100000, ctx);
    let oracle = admin::new_oracle_for_testing(PUBKEY, true, ctx);

    settlement::settle_run(&mut s, &hunter, &oracle, 42, 12345, 7, 9, false, ACTIONS_HASH, 1000, 2000, SIG, clock::borrow(), ctx);
    settlement::settle_run(&mut s, &hunter, &oracle, 42, 12345, 7, 9, false, ACTIONS_HASH, 1000, 2000, SIG, clock::borrow(), ctx);

    transfer::public_transfer(hunter, PLAYER);
    season::share_for_testing(s);
    admin::share_for_testing(oracle);
    test_scenario::end(ts);
}

#[test]
#[expected_failure(abort_code = 12)]
fun rejects_other_player() {
    let mut ts = test_scenario::begin_with_context(
        test_scenario::ctx_builder_from_sender(@0xB).set_clock_timestamp(1500),
    );
    let ctx = test_scenario::ctx(&mut ts);
    let hunter = hunter::new_for_testing(0, ctx);
    let mut s = season::new_for_testing(1, 999, 0, 100000, ctx);
    let oracle = admin::new_oracle_for_testing(PUBKEY, true, ctx);

    settlement::settle_run(&mut s, &hunter, &oracle, 42, 12345, 7, 9, false, ACTIONS_HASH, 1000, 2000, SIG, clock::borrow(), ctx);

    transfer::public_transfer(hunter, @0xB);
    season::share_for_testing(s);
    admin::share_for_testing(oracle);
    test_scenario::end(ts);
}

#[test]
#[expected_failure(abort_code = 3)]
fun rejects_expired_receipt() {
    let mut ts = test_scenario::begin_with_context(
        test_scenario::ctx_builder_from_sender(PLAYER).set_clock_timestamp(2500),
    );
    let ctx = test_scenario::ctx(&mut ts);
    let hunter = hunter::new_for_testing(0, ctx);
    let mut s = season::new_for_testing(1, 999, 0, 100000, ctx);
    let oracle = admin::new_oracle_for_testing(PUBKEY, true, ctx);

    settlement::settle_run(&mut s, &hunter, &oracle, 42, 12345, 7, 9, false, ACTIONS_HASH, 1000, 2000, SIG, clock::borrow(), ctx);

    transfer::public_transfer(hunter, PLAYER);
    season::share_for_testing(s);
    admin::share_for_testing(oracle);
    test_scenario::end(ts);
}
