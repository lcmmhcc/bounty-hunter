#[test_only]
module bounty_hunter::run_map_tests;

use bounty_hunter::run_map;
use sui::test_scenario;

#[test]
fun starts_with_five_by_six_map_and_revealed_entrance() {
    let mut scenario = test_scenario::begin(@0x1);
    let ctx = scenario.ctx();
    let run = run_map::new_run_for_testing(0, 0, 20261129, ctx);
    assert!(run_map::tile_count(&run) == 30);
    assert!(run_map::monster_count(&run) == 4);
    assert!(run_map::floor(&run) == 1);
    assert!(run_map::status(&run) == 0);
    assert!(run_map::tile_revealed(&run, 25));
    assert!(run_map::keys(&run) == 0);
    run_map::destroy_for_testing(run);
    test_scenario::end(scenario);
}

#[test]
fun complete_floor_advances_and_uses_next_seed() {
    let mut scenario = test_scenario::begin(@0x1);
    let ctx = scenario.ctx();
    let mut run = run_map::new_run_for_testing(0, 0, 20261129, ctx);

    let mut i = 0;
    while (i < 4) {
        run_map::set_monster_hp_for_testing(&mut run, i, 1);
        i = i + 1;
    };
    let mut actions = vector[];
    vector::push_back(&mut actions, run_map::attack_action(0));
    vector::push_back(&mut actions, run_map::attack_action(1));
    vector::push_back(&mut actions, run_map::attack_action(2));
    vector::push_back(&mut actions, run_map::attack_action(3));

    run_map::complete_floor_for_testing(&mut run, actions, 999, ctx);
    assert!(run_map::floor(&run) == 2);
    assert!(run_map::seed(&run) == 999);
    assert!(run_map::kills(&run) == 4);
    assert!(run_map::floor_kills(&run) == 0);
    run_map::destroy_for_testing(run);
    test_scenario::end(scenario);
}

#[test]
#[expected_failure(abort_code = bounty_hunter::run_map::ENotCleared)]
fun rejects_floor_without_killing_monsters() {
    let mut scenario = test_scenario::begin(@0x1);
    let ctx = scenario.ctx();
    let mut run = run_map::new_run_for_testing(0, 0, 7, ctx);
    let actions = vector[];
    run_map::complete_floor_for_testing(&mut run, actions, 8, ctx);
    run_map::destroy_for_testing(run);
    test_scenario::end(scenario);
}

#[test]
fun elite_and_boss_arenas_have_one_target() {
    let mut scenario = test_scenario::begin(@0x1);
    let ctx = scenario.ctx();
    let mut run = run_map::new_run_for_testing(0, 0, 99, ctx);

    run_map::enter_floor_for_testing(&mut run, 10);
    assert!(run_map::elite_arena(&run));
    assert!(run_map::monster_count(&run) == 1);
    assert!(run_map::monster_kind(&run, 0) == 2);

    run_map::enter_floor_for_testing(&mut run, 20);
    assert!(run_map::boss_arena(&run));
    assert!(run_map::monster_count(&run) == 1);
    assert!(run_map::monster_kind(&run, 0) == 3);

    run_map::destroy_for_testing(run);
    test_scenario::end(scenario);
}

#[test]
fun advances_all_twenty_floors() {
    let mut scenario = test_scenario::begin(@0x1);
    let ctx = scenario.ctx();
    let mut run = run_map::new_run_for_testing(0, 0, 20261129, ctx);
    let mut floor = 1;
    while (floor < 20) {
        let count = run_map::monster_count(&run);
        let mut i = 0;
        let mut actions = vector[];
        while (i < count) {
            run_map::set_monster_hp_for_testing(&mut run, i, 1);
            vector::push_back(&mut actions, run_map::attack_action(i as u8));
            i = i + 1;
        };
        run_map::complete_floor_for_testing(&mut run, actions, (floor as u64) * 100, ctx);
        floor = floor + 1;
    };
    // clear floor 20 to finish the run
    let count = run_map::monster_count(&run);
    let mut i = 0;
    let mut actions = vector[];
    while (i < count) {
        run_map::set_monster_hp_for_testing(&mut run, i, 1);
        vector::push_back(&mut actions, run_map::attack_action(i as u8));
        i = i + 1;
    };
    run_map::complete_floor_for_testing(&mut run, actions, 2000, ctx);
    assert!(run_map::floor(&run) == 20);
    assert!(run_map::status(&run) == 1);
    run_map::destroy_for_testing(run);
    test_scenario::end(scenario);
}
