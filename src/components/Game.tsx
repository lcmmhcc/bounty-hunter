import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useCurrentAccount } from "@mysten/dapp-kit";
import type { ClassId, GameState, Talents } from "../game/types";
import { gameReducer } from "../game/engine";
import { loadMeta, saveMeta } from "../game/save";
import { hashString } from "../game/rng";
import {
  fetchDailySeed,
  pickModifier,
  shanghaiDateKey,
  type DailySeed,
} from "../game/dailySeed";
import { setMuted, sfx } from "../game/sfx";
import { TitleScreen } from "./TitleScreen";
import { GameScreen } from "./GameScreen";

function localDaily(): DailySeed {
  const dateKey = shanghaiDateKey();
  return {
    seed: hashString(`abyss:${dateKey}`),
    dateKey,
    label: `${dateKey} · 本地印记`,
    source: "local",
  };
}

function init(): GameState {
  return { screen: "title", run: null, meta: loadMeta() };
}

export default function Game() {
  const [state, dispatch] = useReducer(gameReducer, undefined, init);
  const [daily, setDaily] = useState<DailySeed>(() => localDaily());
  const [seedLoading, setSeedLoading] = useState(true);
  const account = useCurrentAccount();
  const lastHitRef = useRef("");
  const phaseRef = useRef<string>("explore");

  useEffect(() => {
    let alive = true;
    fetchDailySeed().then((seed) => {
      if (!alive) return;
      setDaily(seed);
      setSeedLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    setMuted(state.meta.muted);
  }, [state.meta.muted]);

  useEffect(() => {
    saveMeta(state.meta);
  }, [state.meta]);

  const startGame = useCallback(
    (classId: ClassId, name: string) => {
      dispatch({
        type: "START",
        classId,
        name,
        seed: daily.seed,
        seedLabel: daily.label,
        chainSource: daily.source,
        address: account?.address,
        modifier: pickModifier(daily.seed),
      });
      phaseRef.current = "explore";
      lastHitRef.current = "";
      sfx.descend();
    },
    [account?.address, daily],
  );

  const restart = useCallback(() => {
    startGame(state.meta.lastClass, state.meta.hunterName);
  }, [startGame, state.meta.hunterName, state.meta.lastClass]);

  const battle = state.run?.battle;
  const battleStatus = battle?.status;
  const battleRound = battle?.round;
  const battleSpeed = battle?.speed;
  const battleTile = battle?.tileId;

  useEffect(() => {
    if (!battle || battle.status !== "active") return;
    const delay = battle.speed === 2 ? 560 : 920;
    const timer = window.setTimeout(() => dispatch({ type: "TICK" }), delay);
    return () => window.clearTimeout(timer);
  }, [battleStatus, battleRound, battleSpeed, battleTile, battle]);

  useEffect(() => {
    const hit = battle?.lastHit;
    if (!battle || !hit) return;
    const key = `${battle.tileId}:${hit.seq}:${hit.side}:${hit.amount}:${hit.crit}`;
    if (lastHitRef.current === key) return;
    lastHitRef.current = key;
    if (hit.side === "player") {
      if (hit.crit) sfx.crit();
      else sfx.hit();
    } else {
      sfx.hit();
    }
  }, [battle]);

  useEffect(() => {
    const phase = state.run?.phase ?? "explore";
    if (phase === phaseRef.current) return;
    phaseRef.current = phase;
    if (phase === "victory") sfx.victory();
    if (phase === "dead") sfx.death();
  }, [state.run?.phase]);

  const spendTalent = useCallback((talent: keyof Talents) => {
    dispatch({ type: "SPEND_TALENT", talent });
    sfx.loot();
  }, []);

  return (
    <div className="app-shell">
      {state.screen === "title" || !state.run ? (
        <TitleScreen
          meta={state.meta}
          daily={daily}
          seedLoading={seedLoading}
          onStart={startGame}
          onSpendTalent={spendTalent}
        />
      ) : (
        <GameScreen state={state} dispatch={dispatch} daily={daily} onRestart={restart} />
      )}
    </div>
  );
}
