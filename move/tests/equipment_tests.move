#[test_only]
module bounty_hunter::equipment_tests;

use sui::test_scenario;
use sui::clock;
use bounty_hunter::badge::{Self, Badge};
use bounty_hunter::equipment::{Self, Equipment};

const PLAYER: address = @0xA;

#[test]
fun forges_with_six_points() {
    let mut ts = test_scenario::begin(PLAYER);
    let ctx = test_scenario::ctx(&mut ts);
    let b1 = badge::new_for_testing(3, 0, 1, ctx);
    let b2 = badge::new_for_testing(3, 0, 1, ctx);
    equipment::forge(vector[b1, b2], 0, 1, 1, clock::borrow(), ctx);
    test_scenario::next_tx(&mut ts, PLAYER);

    let e = test_scenario::take_from_address<Equipment>(&ts, @0xA);
    assert!(equipment::slot(&e) == 0, 0);
    assert!(equipment::item(&e) == 1, 1);
    equipment::destroy_for_testing(e);
    test_scenario::end(ts);
}

#[test]
#[expected_failure(abort_code = 2)]
fun rejects_three_points() {
    let mut ts = test_scenario::begin(PLAYER);
    let ctx = test_scenario::ctx(&mut ts);
    let b = badge::new_for_testing(3, 0, 1, ctx);
    equipment::forge(vector[b], 0, 0, 1, clock::borrow(), ctx);
    test_scenario::end(ts);
}

#[test]
#[expected_failure(abort_code = 0)]
fun rejects_invalid_slot() {
    let mut ts = test_scenario::begin(PLAYER);
    let ctx = test_scenario::ctx(&mut ts);
    let b1 = badge::new_for_testing(3, 0, 1, ctx);
    let b2 = badge::new_for_testing(3, 0, 1, ctx);
    equipment::forge(vector[b1, b2], 3, 0, 1, clock::borrow(), ctx);
    test_scenario::end(ts);
}
