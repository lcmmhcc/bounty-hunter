#[test_only]
module bounty_hunter::run_map_tests;

use bounty_hunter::badge::{Self, Badge};
use bounty_hunter::equipment::{Self, Equipment};
use bounty_hunter::run_map;
use sui::clock;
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

#[test]
fun finish_run_claims_badge_and_burns_run() {
    let mut ts = test_scenario::begin(@0x1);
    let ctx = test_scenario::ctx(&mut ts);
    let mut registry = badge::new_registry_for_testing(ctx);
    let mut run = run_map::new_run_for_testing(0, 2, 20261129, ctx);
    run_map::enter_floor_for_testing(&mut run, 20);
    run_map::set_monster_hp_for_testing(&mut run, 0, 1);
    run_map::complete_floor_for_testing(&mut run, vector[run_map::attack_action(0)], 2000, ctx);
    assert!(run_map::status(&run) == 1);
    assert!(run_map::floor(&run) == 20);

    run_map::finish_run(run, &mut registry, clock::borrow(), ctx);
    assert!(badge::has_claimed(&registry, @0x1, 2, 1));

    test_scenario::next_tx(&mut ts, @0x1);
    let claimed = test_scenario::take_from_sender<Badge>(&ts);
    assert!(badge::kind(&claimed) == 3);
    assert!(badge::boss(&claimed) == 2);
    assert!(badge::forge_points(&claimed) == 3);
    badge::burn(claimed);

    badge::destroy_registry_for_testing(registry);
    test_scenario::end(ts);
}

#[test]
#[expected_failure(abort_code = 1)]
fun finish_run_rejects_second_claim_of_same_boss() {
    let mut ts = test_scenario::begin(@0x1);
    let ctx = test_scenario::ctx(&mut ts);
    let mut registry = badge::new_registry_for_testing(ctx);

    let mut first = run_map::new_run_for_testing(0, 1, 20261129, ctx);
    run_map::enter_floor_for_testing(&mut first, 20);
    run_map::set_monster_hp_for_testing(&mut first, 0, 1);
    run_map::complete_floor_for_testing(&mut first, vector[run_map::attack_action(0)], 2000, ctx);
    run_map::finish_run(first, &mut registry, clock::borrow(), ctx);

    let mut second = run_map::new_run_for_testing(0, 1, 7, ctx);
    run_map::enter_floor_for_testing(&mut second, 20);
    run_map::set_monster_hp_for_testing(&mut second, 0, 1);
    run_map::complete_floor_for_testing(&mut second, vector[run_map::attack_action(0)], 3000, ctx);
    run_map::finish_run(second, &mut registry, clock::borrow(), ctx);

    // Unreachable: the second claim aborts. Keeps every value consumed for the compiler.
    badge::destroy_registry_for_testing(registry);
    test_scenario::next_tx(&mut ts, @0x1);
    test_scenario::end(ts);
}

#[test]
#[expected_failure(abort_code = 9)]
fun finish_run_rejects_unfinished_run() {
    let mut ts = test_scenario::begin(@0x1);
    let ctx = test_scenario::ctx(&mut ts);
    let mut registry = badge::new_registry_for_testing(ctx);
    let run = run_map::new_run_for_testing(0, 0, 20261129, ctx);
    run_map::finish_run(run, &mut registry, clock::borrow(), ctx);

    // Unreachable: an unfinished run aborts. Keeps every value consumed for the compiler.
    badge::destroy_registry_for_testing(registry);
    test_scenario::next_tx(&mut ts, @0x1);
    test_scenario::end(ts);
}

#[test]
fun floor_generator_matches_ts_parity_digest() {
    // Same constant as `scripts/parity.ts`; `npm run parity` recomputes it in TS.
    let mut ts = test_scenario::begin(@0x1);
    let ctx = test_scenario::ctx(&mut ts);
    let run = run_map::new_run_for_testing(0, 0, 20261129, ctx);
    assert!(run_map::floor_digest_for_testing(&run) == 6757756921365612852, 0);
    run_map::destroy_for_testing(run);
    test_scenario::end(ts);
}


#[test]
fun start_run_with_equipment_applies_bonuses_and_returns_the_nfts() {
    let mut ts = test_scenario::begin(@0x1);
    let ctx = test_scenario::ctx(&mut ts);
    let b1 = badge::new_for_testing(3, 0, 1, ctx);
    let b2 = badge::new_for_testing(3, 0, 1, ctx);
    let b3 = badge::new_for_testing(3, 0, 1, ctx);
    let b4 = badge::new_for_testing(3, 0, 1, ctx);
    equipment::forge(vector[b1, b2], 0, 0, 1, clock::borrow(), ctx);
    equipment::forge(vector[b3, b4], 1, 0, 1, clock::borrow(), ctx);
    test_scenario::next_tx(&mut ts, @0x1);

    let weapon = test_scenario::take_from_sender<Equipment>(&ts);
    let armor = test_scenario::take_from_sender<Equipment>(&ts);
    let ctx = test_scenario::ctx(&mut ts);
    run_map::start_run_with_seed_and_equipment2(0, 0, weapon, armor, 20261129, ctx);
    test_scenario::next_tx(&mut ts, @0x1);

    let run = test_scenario::take_from_sender<run_map::RunMap>(&ts);
    assert!(run_map::atk(&run) == 23, 1); // 17 + 6 from the ashen blade
    assert!(run_map::max_hp(&run) == 154, 2); // 136 + 18 from iron vow
    assert!(run_map::loadout(&run) == 0x11, 3);
    run_map::destroy_for_testing(run);

    // the two NFTs come straight back to the player
    let back1 = test_scenario::take_from_sender<Equipment>(&ts);
    let back2 = test_scenario::take_from_sender<Equipment>(&ts);
    equipment::destroy_for_testing(back1);
    equipment::destroy_for_testing(back2);
    test_scenario::end(ts);
}

#[test]
fun boss_affixes_pick_two_distinct_bits() {
    let mut ts = test_scenario::begin(@0x1);
    let ctx = test_scenario::ctx(&mut ts);
    let a = run_map::new_run_for_testing(0, 0, 20261129, ctx);
    let b = run_map::new_run_for_testing(0, 2, 20261129, ctx);
    let mask_a = run_map::boss_affixes(&a);
    let mask_b = run_map::boss_affixes(&b);
    assert!(mask_a != 0, 1);
    assert!(mask_a == mask_b, 2); // derived from the seed, not the dungeon
    let mut bits = 0;
    let mut i: u8 = 0;
    while (i < 8) {
        if ((mask_a & (1 << i)) != 0) { bits = bits + 1; };
        i = i + 1;
    };
    assert!(bits == 2, 3);
    // Same constant as `rollBossAffixes(20261129)` in `src/game/turn.ts`.
    assert!(mask_a == 80, 4);
    run_map::destroy_for_testing(a);
    run_map::destroy_for_testing(b);
    test_scenario::end(ts);
}

#[test]
fun three_parts_then_finish_clear_the_floor() {
    let mut ts = test_scenario::begin(@0x1);
    let ctx = test_scenario::ctx(&mut ts);
    let mut run = run_map::new_run_for_testing(0, 0, 20261129, ctx);
    let mut i = 0;
    while (i < 4) {
        run_map::set_monster_hp_for_testing(&mut run, i, 1);
        i = i + 1;
    };
    run_map::complete_floor_part(&mut run, vector[2, 2], vector[0, 1], vector[0, 0], ctx);
    run_map::complete_floor_part(&mut run, vector[2, 2], vector[2, 3], vector[0, 0], ctx);
    run_map::complete_floor_part(&mut run, vector[], vector[], vector[], ctx);
    run_map::complete_floor_finish_for_testing(&mut run, 4242, ctx);
    assert!(run_map::floor(&run) == 2, 1);
    run_map::destroy_for_testing(run);
    test_scenario::end(ts);
}
