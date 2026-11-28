#[test_only]
module bounty_hunter::run_tests;

use bounty_hunter::run;
use sui::test_scenario;

const PLAYER: address = @0xA;

#[test]
fun completes_floor_and_advances() {
    let mut ts = test_scenario::begin(PLAYER);
    let ctx = test_scenario::ctx(&mut ts);

    let mut r = run::new_run_for_testing(0, 12345, ctx);

    let mut acts = vector[];
    vector::push_back(&mut acts, run::attack(0));
    vector::push_back(&mut acts, run::attack(1));
    vector::push_back(&mut acts, run::attack(2));
    vector::push_back(&mut acts, run::attack(3));
    vector::push_back(&mut acts, run::attack(4));

    run::complete_floor_for_testing(&mut r, acts, 999, ctx);

    assert!(run::floor(&r) == 2, 0);
    assert!(run::seed(&r) == 999, 1);
    assert!(run::kills(&r) == 5, 2);
    assert!(run::turns(&r) == 5, 3);
    assert!(run::perfect_floors(&r) == 1, 4);
    assert!(run::hp(&r) > 0, 5);

    run::destroy_for_testing(r);
    test_scenario::end(ts);
}

#[test]
#[expected_failure(abort_code = 3)]
fun rejects_invalid_target() {
    let mut ts = test_scenario::begin(PLAYER);
    let ctx = test_scenario::ctx(&mut ts);
    let mut r = run::new_run_for_testing(0, 12345, ctx);

    let mut acts = vector[];
    vector::push_back(&mut acts, run::attack(9));

    run::complete_floor_for_testing(&mut r, acts, 999, ctx);
    run::destroy_for_testing(r);
    test_scenario::end(ts);
}

#[test]
#[expected_failure(abort_code = 7)]
fun rejects_uncleared_floor() {
    let mut ts = test_scenario::begin(PLAYER);
    let ctx = test_scenario::ctx(&mut ts);
    let mut r = run::new_run_for_testing(0, 12345, ctx);

    run::complete_floor_for_testing(&mut r, vector[], 999, ctx);
    run::destroy_for_testing(r);
    test_scenario::end(ts);
}
