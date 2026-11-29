import { useEffect, useState } from "react";
import { ConnectButton, useCurrentAccount, useSignAndExecuteTransactionBlock, useSuiClient, useSuiClientContext, useSuiClientQuery } from "@mysten/dapp-kit";
import { TransactionBlock } from "@mysten/sui.js/transactions";
import { ORIGINAL_PACKAGE_ID, PACKAGE_ID } from "../constants";
import { beginGoogleLogin, getZkLoginAddress, getZkLoginKeypair, zkLoginConfigured } from "../auth/zklogin";
import { enokiSigner, grpcClient } from "../sui/grpc";
import { RUN_MAP_PACKAGE_ID, completeFloorMapTransaction, startRunMapTransaction } from "../sui/runMap";
import type { ClassId } from "../game/types";
import {
  BOSS_AFFIXES, BOSS_VARIANTS, CLASSES, DUNGEONS, SCROLLS, TALENTS, TEMP_GEAR, basicAttack, buyShopItem, canReveal, castScroll,
  shopStock, castSkill, chooseTalent, currentMonster, descend, drinkPotion, floorName,
  isBlocked, revealTile, startRun,
  type DungeonId, type EquipmentBonus, type TurnRun,
} from "../game/turn";
import { HunterPortrait, Icon } from "./Icons";
import { MonsterArt } from "./MonsterArt";
import { sfx } from "../game/sfx";
import { toMoveActions } from "../game/moveReplay";
import { Bar } from "./ui";
import "../styles/turn.css";
import "../styles/turn-hearth.css";

type CombatFx = { id: number; kind: string; targets: string[]; amounts: Record<string, number> };

export default function TurnGame() {
  const [screen, setScreen] = useState<"title" | "run">("title");
  const [classId, setClassId] = useState<ClassId>("blade");
  const [dungeon, setDungeon] = useState<DungeonId>("abyss");
  const [run, setRun] = useState<TurnRun | null>(null);
  const [forgeOpen, setForgeOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [badgePoints, setBadgePoints] = useState(() => Number(window.localStorage.getItem("abyss:badgePoints") ?? 0));
  const [forged, setForged] = useState<string[]>(() => {
    try { return JSON.parse(window.localStorage.getItem("abyss:forged") ?? "[]") as string[]; } catch { return []; }
  });
  const account = useCurrentAccount();
  const { network: suiNetwork, selectNetwork } = useSuiClientContext();
  const [chainMsg, setChainMsg] = useState("");
  const [zkAddress, setZkAddress] = useState<string | null>(null);
  const [zkMsg, setZkMsg] = useState("");
  const [chainStarting, setChainStarting] = useState(false);
  const [chainStartMsg, setChainStartMsg] = useState("");
  const [chainRunId, setChainRunId] = useState<string | null>(null);
  const [chainSyncMsg, setChainSyncMsg] = useState("");
  const [chainSynced, setChainSynced] = useState(false);
  const [chainNextSeed, setChainNextSeed] = useState<number | null>(null);
  const [chainActionCursor, setChainActionCursor] = useState(0);
  const [replayOpen, setReplayOpen] = useState(false);
  const [armedSkill, setArmedSkill] = useState<number | null>(null);
  const [combatMsg, setCombatMsg] = useState("");
  const [fx, setFx] = useState<CombatFx | null>(null);
  const [playerFx, setPlayerFx] = useState<string | null>(null);
  const { mutate: signAndExecute, isPending: chainPending } = useSignAndExecuteTransactionBlock();
  const suiClient = useSuiClient();
  const { data: ownedBadges } = useSuiClientQuery(
    "getOwnedObjects",
    {
      owner: account?.address ?? "",
      filter: { StructType: `${ORIGINAL_PACKAGE_ID}::badge::Badge` },
      options: { showContent: true },
    },
    { enabled: Boolean(account?.address) },
  );
  useEffect(() => {
    getZkLoginAddress().then(setZkAddress).catch(() => undefined);
  }, []);
  const { data: ownedEquipment } = useSuiClientQuery(
    "getOwnedObjects",
    {
      owner: account?.address ?? "",
      filter: { StructType: `${PACKAGE_ID}::equipment::Equipment` },
      options: { showContent: true },
    },
    { enabled: Boolean(account?.address) },
  );
  useEffect(() => {
    if (!fx) return;
    const timer = window.setTimeout(() => setFx(null), 760);
    return () => window.clearTimeout(timer);
  }, [fx]);
  useEffect(() => {
    if (!playerFx) return;
    const timer = window.setTimeout(() => setPlayerFx(null), 700);
    return () => window.clearTimeout(timer);
  }, [playerFx]);
  const badgeObjects = (ownedBadges?.data ?? []).map((entry) => ({
    id: entry.data?.objectId ?? "",
    kind: Number((entry.data?.content as { fields?: { kind?: string | number } } | undefined)?.fields?.kind ?? 0),
  })).filter((badge) => badge.id);
  const chainPoints = badgeObjects.reduce((sum, badge) => sum + (badge.kind === 3 ? 3 : 2), 0);
  const equipmentObjects = (ownedEquipment?.data ?? []).map((entry) => {
    const fields = (entry.data?.content as { fields?: { slot?: string | number; item?: string | number; season?: string | number } } | undefined)?.fields;
    return { id: entry.data?.objectId ?? "", slot: Number(fields?.slot ?? 0), item: Number(fields?.item ?? 0), season: Number(fields?.season ?? 0) };
  }).filter((item) => item.id);
  const EQUIPMENT_NAMES: Record<string, string> = {
    "0-0": "灰烬之刃", "0-1": "潮汐穿刺", "0-2": "墓誓",
    "1-0": "铁誓", "1-1": "深渊之皮", "1-2": "余烬板甲",
    "2-0": "猎手印记", "2-1": "死星", "2-2": "血罗盘",
  };

  const forgeBonus = (): EquipmentBonus => {
    const bonus: EquipmentBonus = {};
    if (forged.includes("ashen-blade")) { bonus.atk = (bonus.atk ?? 0) + 6; bonus.crit = (bonus.crit ?? 0) + 0.04; }
    if (forged.includes("tide-piercer")) { bonus.atk = (bonus.atk ?? 0) + 4; bonus.mag = (bonus.mag ?? 0) + 2; }
    if (forged.includes("iron-vow")) { bonus.maxHp = (bonus.maxHp ?? 0) + 18; bonus.physRes = (bonus.physRes ?? 0) + 5; }
    if (forged.includes("abyss-hide")) { bonus.magicRes = (bonus.magicRes ?? 0) + 8; }
    if (forged.includes("hunter-sigil")) { bonus.crit = (bonus.crit ?? 0) + 0.06; }
    if (forged.includes("dead-star")) { bonus.mag = (bonus.mag ?? 0) + 4; }
    return bonus;
  };

  const begin = () => {
    setRun(startRun(classId, dungeon, Date.now(), forgeBonus()));
    setScreen("run");
  };

  const startOnChain = async () => {
    if (!account && !zkAddress) { setChainStartMsg("先连接钱包或 zkLogin"); return; }
    setChainStarting(true);
    setChainStartMsg("正在请求 Sui Random seed…");
    const dungeonIndex = dungeon === "abyss" ? 0 : dungeon === "stone" ? 1 : 2;
    const classIndex = classId === "blade" ? 0 : classId === "ranger" ? 1 : 2;
    const tx = new TransactionBlock();
    tx.moveCall({
      target: `${PACKAGE_ID}::run::start_run`,
      arguments: [tx.pure(dungeonIndex), tx.object("0x8")],
    });
    const applySeed = async (result: { objectChanges?: { type: string; objectType?: string; objectId?: string }[] | null }) => {
      const created = result.objectChanges?.find((change) => change.type === "created" && change.objectType?.endsWith("::run::Run"));
      if (!created?.objectId) throw new Error("start_run 未返回 Run");
      const object = await suiClient.getObject({ id: created.objectId, options: { showContent: true } });
      const fields = (object.data?.content as { fields?: { seed?: string | number } } | undefined)?.fields;
      const seed = Number(fields?.seed ?? Date.now());
      setRun(startRun(classId, dungeon, seed, forgeBonus()));
      setChainRunId(created.objectId);
      setScreen("run");
      setChainStartMsg(`链上开局成功 · Run ${created.objectId.slice(0, 8)}…`);
    };
    try {
      if (suiNetwork === "devnet" && account) {
        if (!RUN_MAP_PACKAGE_ID) throw new Error("VITE_RUN_MAP_PACKAGE_ID 未配置");
        const devTx = new TransactionBlock();
        devTx.moveCall({
          target: `${RUN_MAP_PACKAGE_ID}::run_map::start_run`,
          arguments: [devTx.pure(classIndex), devTx.pure(dungeonIndex), devTx.object("0x8")],
        });
        await new Promise<void>((resolve, reject) => {
          signAndExecute({ transactionBlock: devTx, options: { showObjectChanges: true } }, {
            onSuccess: (result) => {
              const created = result.objectChanges?.find((c) => c.type === "created" && "objectType" in c && c.objectType?.endsWith("::run_map::RunMap"));
              const createdId = created && "objectId" in created ? created.objectId : undefined;
              if (createdId) setChainRunId(createdId);
              setRun(startRun(classId, dungeon, Date.now(), forgeBonus()));
              setScreen("run");
              setChainStartMsg(`Devnet run_map 开局成功 · ${createdId?.slice(0, 8) ?? ""}`);
              resolve();
            },
            onError: reject,
          });
        });
      } else if (zkAddress && !account) {
        const keypair = await getZkLoginKeypair();
        if (!keypair) throw new Error("zkLogin keypair 不可用");
        setChainStartMsg("zkLogin 签名并执行 gRPC 交易…");
        if (!RUN_MAP_PACKAGE_ID) throw new Error("VITE_RUN_MAP_PACKAGE_ID 未配置");
        const result = await grpcClient.signAndExecuteTransaction({
          transaction: startRunMapTransaction(classIndex, dungeonIndex),
          signer: enokiSigner(keypair as never) as never,
        });
        const digest = (result as { Transaction?: { digest?: string } }).Transaction?.digest ?? "unknown";
        const owned = await grpcClient.listOwnedObjects({
          owner: zkAddress,
          limit: 50,
        });
        const latest = [...owned.objects]
          .filter((o) => o.type?.endsWith("::run_map::RunMap"))
          .sort((a, b) => Number(b.version) - Number(a.version))[0];
        const runId = latest?.objectId;
        let seed = Date.now();
        if (runId) {
          const object = await grpcClient.getObject({ objectId: runId, include: { json: true } });
          const fields = object.object.json as { seed?: string | number } | null;
          seed = fields?.seed !== undefined ? Number(BigInt(fields.seed) & 0xffffffffn) : seed;
          setChainRunId(runId);
        }
        setChainActionCursor(0);
        setRun(startRun(classId, dungeon, seed, forgeBonus()));
        setScreen("run");
        setChainStartMsg(`Testnet run_map 开局成功：${digest.slice(0, 12)}…`);
      } else {
        await new Promise<void>((resolve, reject) => {
          signAndExecute(
            { transactionBlock: tx, options: { showObjectChanges: true } },
            {
              onSuccess: (result) => {
                applySeed(result).then(resolve).catch(reject);
              },
              onError: reject,
            },
          );
        });
      }
    } catch (error) {
      setChainStartMsg(`链上开局失败：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setChainStarting(false);
    }
  };

  const saveMeta = (points: number, items: string[]) => {
    setBadgePoints(points);
    setForged(items);
    window.localStorage.setItem("abyss:badgePoints", String(points));
    window.localStorage.setItem("abyss:forged", JSON.stringify(items));
  };

  const forgeOnChain = async (slot: number, item: number) => {
    if (!account && !zkAddress) { setChainMsg("先连接钱包或 zkLogin"); return; }
    let points = 0;
    const chosen: string[] = [];
    for (const badge of badgeObjects) {
      if (points >= 6) break;
      points += badge.kind === 3 ? 3 : 2;
      chosen.push(badge.id);
    }
    if (points < 6) { setChainMsg("徽章点数不足（需要 6 点）"); return; }
    const tx = new TransactionBlock();
    tx.moveCall({
      target: `${PACKAGE_ID}::equipment::forge`,
      arguments: [
        tx.makeMoveVec({ objects: chosen.map((id) => tx.object(id)) }),
        tx.pure(slot),
        tx.pure(item),
        tx.pure(1),
        tx.object("0x6"),
      ],
    });
    if (zkAddress && !account) {
      try {
        const keypair = await getZkLoginKeypair();
        if (!keypair) { setChainMsg("zkLogin keypair 不可用"); return; }
        setChainMsg("zkLogin 签名中…");
        const result = await suiClient.signAndExecuteTransactionBlock({ signer: keypair, transactionBlock: tx });
        setChainMsg(`zkLogin 锻造成功：${result.digest.slice(0, 12)}…`);
      } catch (error) {
        setChainMsg(`zkLogin 锻造失败：${error instanceof Error ? error.message : String(error)}`);
      }
      return;
    }
    signAndExecute(
      { transactionBlock: tx },
      {
        onSuccess: (result) => setChainMsg(`链上锻造成功：${result.digest.slice(0, 12)}…`),
        onError: (error) => setChainMsg(`锻造失败：${error.message}`),
      },
    );
  };

  if (screen === "title" || !run) {
    return (
      <div className="turn-title">
        <div className="turn-title-inner">
          <div className="turn-kicker">SUI · ROGUELIKE BOUNTY</div>
          <h1>深渊悬赏</h1>
          <p className="turn-sub">20 层。第 10 层精英，第 20 层目标 Boss。每一次操作都是一个回合。</p>

          <div className="turn-section-label">选择猎人</div>
          <div className="turn-class-grid">
            {Object.values(CLASSES).map((klass) => (
              <button
                key={klass.id}
                type="button"
                className={`turn-class-card ${classId === klass.id ? "is-selected" : ""}`}
                onClick={() => setClassId(klass.id)}
                style={{ "--class-color": klass.color } as React.CSSProperties}
              >
                <div className="turn-class-portrait"><HunterPortrait classId={klass.id} /></div>
                <div className="turn-class-name">{klass.name}<span>{klass.en}</span></div>
                <p>{klass.tagline}</p>
                <div className="turn-class-stats">
                  <span>生命 {klass.hp}</span>
                  <span>魔力 {klass.mp}</span>
                  <span>攻击 {klass.atk}</span>
                  <span>暴击 {Math.round(klass.crit * 100)}%</span>
                </div>
                <div className="turn-passive">{klass.passive}</div>
              </button>
            ))}
          </div>

          <div className="turn-section-label">选择目标副本</div>
          <div className="turn-dungeon-grid">
            {Object.values(DUNGEONS).map((d) => (
              <button
                key={d.id}
                type="button"
                className={`turn-dungeon-card ${dungeon === d.id ? "is-selected" : ""}`}
                onClick={() => setDungeon(d.id)}
                style={{ "--dungeon-color": d.color } as React.CSSProperties}
              >
                <strong>{d.name}</strong>
                <span>{d.boss}</span>
                <p>{d.desc}</p>
              </button>
            ))}
          </div>

          <div className="turn-meta-row">
          <div className="turn-network-switch">
            <span>NETWORK</span>
            <button type="button" className={suiNetwork === "testnet" ? "is-active" : ""} onClick={() => selectNetwork("testnet")}>Testnet</button>
            <button type="button" className={suiNetwork === "devnet" ? "is-active" : ""} onClick={() => selectNetwork("devnet")}>Devnet</button>
          </div>
            <button type="button" className="turn-meta-btn" onClick={() => setForgeOpen(true)}>
              徽章 / 锻造 <b>{badgePoints}</b>
            </button>
            <span>目标 Boss 徽章 +3 点 · 6 点锻造 1 件装备</span>
            <span className="turn-connect"><ConnectButton /></span>
            {zkLoginConfigured ? (
              <button type="button" className="turn-zk-btn" onClick={() => beginGoogleLogin().catch((error) => setZkMsg(error.message))}>
                {zkAddress ? `zkLogin ${zkAddress.slice(0, 6)}…${zkAddress.slice(-4)}` : "Google zkLogin"}
              </button>
            ) : (
              <span className="turn-zk-hint">zkLogin 未配置</span>
            )}
            {zkMsg && <span className="turn-zk-hint">{zkMsg}</span>}
          </div>
          <button type="button" className="turn-start" onClick={begin}>
            开始下潜 <span>DESCEND</span>
          </button>
          <div className="turn-chain-start">
            <button type="button" onClick={() => { void startOnChain(); }} disabled={chainStarting}>
              {chainStarting ? "链上开局中…" : "链上开局 · Sui Random seed"}
            </button>
            {chainStartMsg && <span>{chainStartMsg}</span>}
          </div>
          <p className="turn-footnote">本地回合制原型 · 链上回放与 zkLogin 随后接入</p>
        </div>
        {forgeOpen && (
          <div className="turn-forge">
            <div>
              <span>BLACKSMITH</span>
              <h2>徽章锻造</h2>
              <p>目标 Boss 徽章 = 3 点；6 点换 1 件绑定装备。这是本地预览，链上 NFT 版本在 Move 里已有 equipment 模块。</p>
              <div className="turn-forge-points">锻造点 <b>{badgePoints}</b> / 6</div>
              <div className="turn-forge-list">
                {[
                  ["ashen-blade", "武器 · 灰烬之刃", "攻击 +6，暴击 +4%"],
                  ["tide-piercer", "武器 · 潮汐穿刺", "攻击 +4，技能伤害 +8%"],
                  ["iron-vow", "护甲 · 铁誓", "最大生命 +18，物抗 +5%"],
                  ["abyss-hide", "护甲 · 深渊之皮", "魔抗 +8%，受击回能"],
                  ["hunter-sigil", "护符 · 猎手印记", "暴击 +6%"],
                  ["dead-star", "护符 · 死星", "技能伤害 +10%"],
                ].map(([id, name, desc]) => (
                  <div key={id}>
                    <div><strong>{name}</strong><em>{desc}</em></div>
                    <button type="button" disabled={badgePoints < 6 || forged.includes(id)} onClick={() => saveMeta(badgePoints - 6, [...forged, id])}>
                      {forged.includes(id) ? "已锻造" : "锻造"}
                    </button>
                  </div>
                ))}
              </div>
              <div className="turn-forge-owned">已锻造：{forged.length ? forged.join("、") : "无"}</div>
              <div className="turn-chain-forge">
                <span>DEVNET · ON-CHAIN</span>
                <p>连接钱包读取 `badge::Badge`。链上锻造会烧毁徽章并 mint 绑定装备（Move `equipment::forge`）。</p>
                <div className="turn-chain-row">
                  <ConnectButton />
                  <b>徽章点 {chainPoints}</b>
                  <span>{badgeObjects.length} 个徽章</span>
                  {zkAddress && <span>zkLogin {zkAddress.slice(0, 6)}…{zkAddress.slice(-4)}</span>}
                </div>
                <div className="turn-onchain-gear">
                  <span>链上装备 {equipmentObjects.length}</span>
                  {equipmentObjects.length === 0 && <em>钱包里还没有 Equipment NFT</em>}
                  {equipmentObjects.map((item) => (
                    <b key={item.id}>{EQUIPMENT_NAMES[`${item.slot}-${item.item}`] ?? `装备 ${item.slot}-${item.item}`} · S{item.season}</b>
                  ))}
                </div>
                <div className="turn-chain-actions">
                  <button type="button" disabled={chainPending || chainPoints < 6} onClick={() => { void forgeOnChain(0, 0); }}>链上锻造 · 灰烬之刃</button>
                  <button type="button" disabled={chainPending || chainPoints < 6} onClick={() => { void forgeOnChain(1, 0); }}>链上锻造 · 铁誓</button>
                  <button type="button" disabled={chainPending || chainPoints < 6} onClick={() => { void forgeOnChain(2, 0); }}>链上锻造 · 猎手印记</button>
                </div>
                {chainMsg && <div className="turn-chain-msg">{chainMsg}</div>}
              </div>
              <button type="button" className="turn-forge-close" onClick={() => setForgeOpen(false)}>关闭</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const syncFloor = async (): Promise<number | null> => {
    if (!chainRunId || (!account && !zkAddress)) return null;
    setChainSyncMsg("正在提交本层…");
    const tx = new TransactionBlock();
    tx.moveCall({
      target: `${PACKAGE_ID}::run::bench_complete_floor`,
      arguments: [tx.object(chainRunId), tx.object("0x8")],
    });
    try {
      if (zkAddress && !account) {
        const keypair = await getZkLoginKeypair();
        if (!keypair) throw new Error("zkLogin keypair 不可用");
        if (!RUN_MAP_PACKAGE_ID) throw new Error("VITE_RUN_MAP_PACKAGE_ID 未配置");
        const pending = run.actions
          .slice(chainActionCursor)
          .filter((a) => a.kind === "reveal" || a.kind === "attack" || a.kind === "skill" || a.kind === "scroll" || a.kind === "potion");
        if (!pending.length) throw new Error("本层还没有可回放的动作");
        const floorTx = completeFloorMapTransaction(chainRunId, toMoveActions(pending));
        const result = await grpcClient.signAndExecuteTransaction({
          transaction: floorTx,
          signer: enokiSigner(keypair as never) as never,
        });
        const digest = (result as { Transaction?: { digest?: string } }).Transaction?.digest ?? "unknown";
        const updated = await grpcClient.getObject({ objectId: chainRunId, include: { json: true } });
        const fields = updated.object.json as { seed?: string | number } | null;
        const nextSeed = fields?.seed !== undefined ? Number(BigInt(fields.seed) & 0xffffffffn) : null;
        setChainActionCursor(run.actions.length);
        setChainNextSeed(nextSeed);
        setChainSynced(true);
        setChainSyncMsg(`Testnet run_map 本层成功：${digest.slice(0, 12)}…${nextSeed !== null ? " seed 已同步" : ""}`);
        return nextSeed;
      } else {
        await new Promise<void>((resolve, reject) => {
          signAndExecute({ transactionBlock: tx }, {
            onSuccess: (result) => { setChainSyncMsg(`链上本层成功：${result.digest.slice(0, 12)}…`); setChainSynced(true); resolve(); },
            onError: reject,
          });
        });
      }
      return run.seed;
    } catch (error) {
      setChainSyncMsg(`链上本层失败：${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  };

  const allDead = Object.values(run.monsters).every((m) => !m.alive);
  const goNext = async () => {
    let seed = run.seed;
    if (chainRunId && allDead && !chainSynced) {
      const nextSeed = await syncFloor();
      if (nextSeed === null) return;
      seed = nextSeed;
    } else if (chainSynced && chainNextSeed !== null) {
      seed = chainNextSeed;
    }
    setChainSynced(false);
    setChainNextSeed(null);
    setReplayOpen(false);
    sfx.descend();
    act(descend({ ...run, seed }));
  };

  const klass = CLASSES[run.player.classId];
  const target = currentMonster(run);
  const stairs = run.tiles.find((t) => t.kind === "stairs" && t.revealed);
  const aliveCount = Object.values(run.monsters).filter((m) => m.alive).length;
  const arenaClear = Object.values(run.monsters).every((m) => !m.alive) && Object.values(run.monsters).length > 0;
  const canDescend = run.eliteArena
    ? arenaClear && run.phase === "explore"
    : Boolean(stairs && run.player.keys > 0 && run.phase === "explore" && !run.bossArena);
  const selectedSkills = klass.skills;
  const armed = armedSkill !== null ? selectedSkills[armedSkill] : null;

  const showFx = (kind: string, targets: string[], amounts: Record<string, number>) => {
    setFx({ id: Date.now(), kind, targets, amounts });
  };

  const act = (next: TurnRun) => {
    if (next.player.hp < run.player.hp) setPlayerFx("hit");
    setRun({ ...next, log: [...next.log] });
  };

  const basicAttackTarget = (id?: string) => {
    const target = id ? run.monsters[id] : currentMonster(run);
    if (!target?.alive || run.phase !== "explore") {
      if (run.phase === "explore") setCombatMsg("点击一个怪物进行普通攻击");
      return;
    }
    const before = target.hp;
    const next = basicAttack({ ...run, selectedId: target.id });
    if (next === run) return;
    act(next);
    sfx.hit();
    const dmg = Math.max(0, before - (next.monsters[target.id]?.hp ?? 0));
    showFx("slash", [target.id], { [target.id]: dmg });
    setArmedSkill(null);
    setCombatMsg("");
  };

  const skillFx = (id: string): string => ({
    cleave: "slash", shieldbash: "impact", pierce: "arrow", rain: "arrow",
    immolate: "fire", frost: "frost",
  }[id] ?? "impact");

  const resolveSkill = (index: number, monsterId?: string) => {
    const skill = selectedSkills[index];
    if (!skill || run.phase !== "explore" || run.player.mp < skill.mp) return;
    const target = monsterId ? run.monsters[monsterId] : currentMonster(run);
    if ((skill.kind === "damage" || skill.kind === "control") && !target?.alive) {
      setCombatMsg("先点击一个怪物，再释放技能");
      return;
    }
    const chosen = target?.alive ? target.id : Object.values(run.monsters).find((m) => m.alive)?.id ?? null;
    const before: Record<string, number> = {};
    for (const m of Object.values(run.monsters)) before[m.id] = m.hp;
    const next = castSkill({ ...run, selectedId: chosen }, index);
    if (next === run) return;
    act(next);
    sfx.cast();
    setArmedSkill(null);
    if (skill.kind === "heal") { setPlayerFx("heal"); sfx.heal(); return; }
    if (skill.kind === "shield") { setPlayerFx("shield"); return; }
    const amounts: Record<string, number> = {};
    const targets: string[] = [];
    for (const m of Object.values(next.monsters)) {
      const dmg = (before[m.id] ?? m.hp) - m.hp;
      if (dmg > 0) { targets.push(m.id); amounts[m.id] = dmg; }
    }
    showFx(skillFx(skill.id), targets, amounts);
    setCombatMsg("");
  };

  const resolveScroll = (index: number) => {
    const scrollId = run.player.scrolls[index];
    if (!scrollId || run.phase !== "explore") return;
    const scroll = SCROLLS[scrollId];
    if (run.player.mp < scroll.mp) return;
    const target = currentMonster(run)?.alive
      ? currentMonster(run)
      : Object.values(run.monsters).find((m) => m.alive) ?? null;
    if (scroll.kind === "damage" && !target) {
      setCombatMsg("先点击一个怪物，再使用卷轴");
      return;
    }
    const before = target?.hp ?? 0;
    const next = castScroll({ ...run, selectedId: target?.id ?? run.selectedId }, index);
    if (next === run) return;
    act(next);
    if (scroll.kind === "heal") { setPlayerFx("heal"); sfx.heal(); return; }
    if (scroll.kind === "shield") { setPlayerFx("shield"); return; }
    sfx.cast();
    const after = target ? next.monsters[target.id]?.hp ?? 0 : 0;
    const dmg = Math.max(0, before - after);
    showFx(scroll.id === "fire" ? "fire" : scroll.id === "frost" ? "frost" : "impact", target ? [target.id] : [], target ? { [target.id]: dmg } : {});
    setCombatMsg("");
  };

  const monsterClick = (id: string) => {
    if (armedSkill !== null) {
      resolveSkill(armedSkill, id);
    } else {
      basicAttackTarget(id);
    }
  };

  const tileAction = (tile: { revealed: boolean; monsterId?: string; index: number }) => {
    if (!tile.revealed) {
      if (armedSkill !== null && selectedSkills[armedSkill].kind === "aoe") {
        resolveSkill(armedSkill);
        return;
      }
      if (canReveal(run, run.tiles[tile.index])) { sfx.step(); act(revealTile(run, tile.index)); }
      else if (isBlocked(run, run.tiles[tile.index].x, run.tiles[tile.index].y)) setCombatMsg("这张卡被相邻活怪封锁：先击杀它，再翻这张卡");
      else setCombatMsg("只能翻开与已探索区域四邻接的格子");
      return;
    }
    const monster = tile.monsterId ? run.monsters[tile.monsterId] : null;
    if (armedSkill !== null) {
      const skill = selectedSkills[armedSkill];
      if (skill.kind === "aoe" || skill.kind === "heal" || skill.kind === "shield") {
        resolveSkill(armedSkill);
      } else if (monster?.alive) {
        resolveSkill(armedSkill, monster.id);
      } else {
        setCombatMsg("这个技能需要点一个怪物");
      }
    } else if (monster?.alive) {
      basicAttackTarget(monster.id);
    }
  };

  const newRun = () => {
    if (run?.phase === "victory") saveMeta(badgePoints + 3, forged);
    setArmedSkill(null);
    setFx(null);
    setPlayerFx(null);
    setChainSynced(false);
    setChainNextSeed(null);
    setReplayOpen(false);
    setRun(null);
    setScreen("title");
  };

  return (
    <div className="turn-shell">
      <header className="turn-hud">
        <div className="turn-brand"><Icon name="rune" size={20} /> 深渊悬赏</div>
        <div className="turn-hud-center">
          <span>FLOOR {String(run.floor).padStart(2, "0")} / 20</span>
          <strong>{floorName(run.floor)}</strong>
          <em>{DUNGEONS[run.dungeon].name}</em>
          <span className="turn-seed">SEED {run.seed.toString(16).slice(-8)}</span>
        </div>
        <div className="turn-hud-right">
          {chainSyncMsg && <span className="turn-sync-msg">{chainSyncMsg}</span>}
          <span>回合 {run.turn}</span>
          <span>{run.bossArena ? "目标 Boss" : `剩余敌人 ${aliveCount}`}</span>
          <button type="button" className="turn-sync-btn" onClick={() => setReplayOpen(true)} title="查看本局真实动作序列">
            动作 {run.actions.length}
          </button>
          {chainRunId && (
            <button type="button" className="turn-sync-btn" disabled={chainSynced} onClick={() => { void syncFloor(); }} title="链上演练：提交 bench_complete_floor">
              {chainSynced ? "已提交" : "链上本层"}
            </button>
          )}
          <button type="button" onClick={newRun}>退出</button>
        </div>
      </header>

      <main className="turn-layout">
        <aside className={`turn-panel turn-player ${playerFx ? `is-${playerFx}` : ""}`}>
          <div className="turn-player-head">
            <div className="turn-player-portrait"><HunterPortrait classId={klass.id} /></div>
            <div>
              <h2>{run.player.name}</h2>
              <em style={{ color: klass.color }}>{klass.name}</em>
            </div>
          </div>
          <div className="turn-vital"><span>生命</span><Bar value={run.player.hp} max={run.player.maxHp} variant="hp" /></div>
          <div className="turn-vital"><span>魔力</span><Bar value={run.player.mp} max={run.player.maxMp} variant="mp" /></div>
          <div className="turn-stats">
            <div><Icon name="sword" size={14} /><span>攻击</span><b>{run.player.atk}</b></div>
            <div><Icon name="flame" size={14} /><span>魔力</span><b>{run.player.mag}</b></div>
            <div><Icon name="shield" size={14} /><span>物抗</span><b>{run.player.physRes}%</b></div>
            <div><Icon name="eye" size={14} /><span>魔抗</span><b>{run.player.magicRes}%</b></div>
            <div><Icon name="coin" size={14} /><span>金币</span><b>{run.player.gold}</b></div>
            <div><Icon name="potion" size={14} /><span>药剂</span><b>{run.player.potions}</b></div>
          </div>
          <div className="turn-passive-box"><span>被动</span><p>{klass.passive}</p></div>
          <div className="turn-keys">钥匙 <b>{run.player.keys}</b> · 护盾 <b>{run.player.shield}</b></div>
          <div className="turn-gear">
            <span>临时装备</span>
            {(["weapon", "armor", "trinket"] as const).map((slot) => {
              const gear = run.player.gear[slot] ? TEMP_GEAR.find((g) => g.id === run.player.gear[slot]) : null;
              return <b key={slot}>{slot === "weapon" ? "武器" : slot === "armor" ? "护甲" : "护符"}：{gear?.name ?? "—"}</b>;
            })}
          </div>
          <div className="turn-scrolls">
            <span>卷轴 {run.player.scrolls.length}/4</span>
            {run.player.scrolls.length === 0 && <em>宝箱/精英掉落</em>}
            <button type="button" className="turn-shop" disabled={run.phase !== "explore"} onClick={() => setShopOpen(true)}>
              商店
            </button>
            {run.player.scrolls.map((id, index) => (
              <button key={`${id}-${index}`} type="button" disabled={run.phase !== "explore" || run.player.mp < SCROLLS[id].mp} onClick={() => resolveScroll(index)}>
                {SCROLLS[id].name} · {SCROLLS[id].mp} MP
              </button>
            ))}
          </div>
          {playerFx && <span className={`turn-player-effect is-${playerFx}`} />}
        </aside>

        <section className={`turn-stage ${fx && (fx.kind === "impact" || fx.kind === "fire") ? "is-shaking" : ""}`}>
          {(armed || combatMsg) && (
            <div className={`turn-combat-banner ${armed ? "is-armed" : ""}`}>
              {armed ? (
                <>
                  <b>{armed.name}</b>
                  <span>{armed.kind === "aoe" || armed.kind === "heal" || armed.kind === "shield" ? "点击任意格释放" : "点击一个怪物释放"}</span>
                  <button type="button" onClick={() => setArmedSkill(null)}>取消</button>
                </>
              ) : <span>{combatMsg}</span>}
            </div>
          )}
          {run.bossArena || run.eliteArena ? (
            <div className="turn-boss-arena">
              <div className="turn-arena-label">{run.eliteArena ? "ELITE TRIAL" : "TARGET BOSS"}</div>
              <div
                className={`turn-boss-card ${target ? "is-target" : ""} ${fx?.targets.includes("boss") ? `is-hit fx-${fx.kind}` : ""}`}
                role="button"
                tabIndex={0}
                onClick={() => monsterClick("boss")}
                onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") monsterClick("boss"); }}
              >
                <Icon name="crown" size={54} />
                <h2>{target?.name ?? DUNGEONS[run.dungeon].boss}</h2>
                <p>{run.eliteArena ? "击败精英，打开通往第 11 层的路。" : DUNGEONS[run.dungeon].desc}</p>
                <Bar value={target?.hp ?? 0} max={target?.maxHp ?? 1} variant="hp" />
                <div className="turn-boss-stats">
                  <span>物抗 {target?.physRes ?? 0}%</span>
                  <span>魔抗 {target?.magicRes ?? 0}%</span>
                  <span>特殊技 每 3 回合</span>
                </div>
                <div className="turn-boss-variant">
                  {(() => {
                    const variant = BOSS_VARIANTS[run.dungeon].find((v) => v.id === run.bossVariant);
                    return variant ? `${variant.name}：${variant.desc}` : "";
                  })()}
                </div>
                {fx?.targets.includes("boss") && <span className={`turn-spell-fx fx-${fx.kind}`} />}
                {fx?.targets.includes("boss") && <span className="turn-damage">{fx.amounts.boss ?? 0}</span>}
                <div className="turn-boss-affixes">
                  {run.bossAffixes.map((id) => {
                    const affix = BOSS_AFFIXES.find((a) => a.id === id);
                    return affix ? <span key={id} title={affix.desc}>{affix.name}</span> : null;
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="turn-grid-wrap">
              <div className="turn-grid">
                {run.tiles.map((tile) => {
                  const monster = tile.monsterId ? run.monsters[tile.monsterId] : null;
                  const blocked = !tile.revealed && isBlocked(run, tile.x, tile.y);
                  const revealable = canReveal(run, tile);
                  const isTarget = monster && run.selectedId === monster.id;
                  return (
                    <button
                      key={`${tile.index}-${fx?.id ?? 0}`}
                      type="button"
                      className={`turn-tile ${tile.revealed ? "is-open" : ""} ${tile.kind === "stairs" ? "is-stairs" : ""} ${tile.kind === "chest" ? "is-chest" : ""} ${blocked ? "is-blocked" : ""} ${revealable ? "is-revealable" : ""} ${isTarget ? "is-target" : ""} ${tile.revealed && tile.kind === "empty" ? "is-empty" : ""} ${monster && fx?.targets.includes(monster.id) ? `is-hit fx-${fx.kind}` : ""}`}
                      data-kind={tile.kind}
                      title={!tile.revealed ? (blocked ? "被相邻活怪封锁：击杀它后解锁" : "未探索") : undefined}
                      onClick={() => tileAction(tile)}
                      disabled={!tile.revealed && !revealable && !blocked}
                    >
                      {!tile.revealed ? (
                        <span className="turn-tile-hidden">
                          <span className="turn-card-rune">✦</span>
                          <span className="turn-card-state">{blocked ? "封锁" : "?"}</span>
                        </span>
                      ) : monster && (monster.alive || fx?.targets.includes(monster.id)) ? (
                        <span className={`turn-monster ${monster.kind}`} data-monster-kind={monster.kind}>
                          <span className="turn-monster-portrait"><MonsterArt glyph={monster.glyph} kind={monster.kind} /></span>
                          <i className="turn-monster-hp"><span style={{ width: `${(monster.hp / monster.maxHp) * 100}%` }} /></i>
                          <em>{monster.name.replace("（精英）", "")}</em>
                          <b className="turn-hp-gem">{monster.hp}</b>
                          {run.selectedId === monster.id && monster.alive && <b className="turn-reticle">◎</b>}
                          {fx?.targets.includes(monster.id) && <span className={`turn-spell-fx fx-${fx.kind}`} />}
                          {fx?.targets.includes(monster.id) && <span className="turn-damage">{fx.amounts[monster.id] ?? 0}</span>}
                        </span>
                      ) : tile.kind === "stairs" ? (
                        <span className="turn-stairs"><Icon name="stairs" size={24} /><em>楼梯</em></span>
                      ) : tile.kind === "chest" ? (
                        <span className="turn-chest"><Icon name="chest" size={24} /><em>宝箱</em></span>
                      ) : tile.kind === "egg" ? (
                        <span className="turn-egg"><Icon name="rune" size={24} /><em>彩蛋</em></span>
                      ) : tile.kind === "start" ? (
                        <span className="turn-start-tile">入口</span>
                      ) : (
                        <span className="turn-empty" />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="turn-legend">4 邻接翻格 · 封锁 = 相邻有已翻开活怪，击杀后解锁</div>
            </div>
          )}
        </section>

        <aside className="turn-panel turn-side">
          <div className="turn-target">
            <div className="turn-side-title">目标 / TARGET</div>
            {target ? (
              <>
                <div className="turn-target-name"><Icon name={target.glyph} size={20} /> {target.name}</div>
                <Bar value={target.hp} max={target.maxHp} variant="hp" />
                <div className="turn-target-stats">
                  <span>攻击 {target.atk}</span>
                  <span>物抗 {target.physRes}%</span>
                  <span>魔抗 {target.magicRes}%</span>
                  <span>反击 {Math.round(target.counterRate * 100)}%</span>
                </div>
                <p className="turn-target-lore">{target.lore}</p>
              </>
            ) : (
              <p className="turn-muted">点击一个已翻开的怪物选中。</p>
            )}
          </div>
          <div className="turn-log">
            <div className="turn-side-title">深渊日志 / LOG</div>
            {run.log.slice(0, 12).map((entry) => (
              <div key={entry.id} className={`turn-log-line is-${entry.tone}`}>{entry.text}</div>
            ))}
          </div>
        </aside>
      </main>

      <footer className="turn-actions">
        <button type="button" className="turn-action is-primary" disabled={run.phase !== "explore"} onClick={() => basicAttackTarget()}>
          <b>1</b><span>普通攻击</span><em>{target?.alive ? "攻击选中目标" : "点击怪物普攻"}</em>
        </button>
        {selectedSkills.map((skill, index) => {
          const disabled = run.phase !== "explore" || run.player.mp < skill.mp;
          const selfSkill = skill.kind === "heal" || skill.kind === "shield";
          return (
            <button
              key={skill.id}
              type="button"
              className={`turn-action ${armedSkill === index ? "is-armed" : ""}`}
              disabled={disabled}
              onClick={() => {
                if (selfSkill) {
                  resolveSkill(index);
                } else {
                  setArmedSkill(armedSkill === index ? null : index);
                  setCombatMsg(skill.kind === "aoe" ? "群伤：点击任意格释放" : "点击一个怪物释放");
                }
              }}
            >
              <b>{index + 2}</b><span>{skill.name}</span><em>{armedSkill === index ? "选择目标…" : `${skill.mp} MP`}</em>
            </button>
          );
        })}
        <button type="button" className="turn-action" disabled={run.player.potions <= 0 || run.phase !== "explore"} onClick={() => { act(drinkPotion(run)); setPlayerFx("heal"); sfx.heal(); }}>
          <b>4</b><span>药剂</span><em>{run.player.potions} 瓶</em>
        </button>
        <button type="button" className="turn-action is-descend" disabled={!canDescend} onClick={() => { void goNext(); }}>
          <b>↓</b><span>下一层</span><em>{run.eliteArena ? (arenaClear ? "已清空" : "击败精英") : stairs ? (run.player.keys > 0 ? "可用" : "需要钥匙") : "未找到楼梯"}</em>
        </button>
        <div className="turn-hint">每次操作推进 1 回合 · 技能不触发反击</div>
      </footer>

      {replayOpen && (
        <div className="turn-replay-overlay">
          <div>
            <span>REPLAY DATA</span>
            <h2>本局动作序列</h2>
            <p>共 {run.actions.length} 个本地动作，已编码为 {toMoveActions(run.actions).length} 个 Move Action；这是后续 Move 回放的输入格式。</p>
            <pre>{JSON.stringify(toMoveActions(run.actions).slice(-120), null, 2)}</pre>
            <div className="turn-replay-actions">
              <button type="button" onClick={() => { void navigator.clipboard?.writeText(JSON.stringify(toMoveActions(run.actions))); }}>复制 Move JSON</button>
              <button type="button" onClick={() => setReplayOpen(false)}>关闭</button>
            </div>
          </div>
        </div>
      )}

      {shopOpen && (
        <div className="turn-shop-overlay">
          <div>
            <span>SCROLL SHOP</span>
            <h2>卷轴商店</h2>
            <p>每层库存固定；购买不消耗回合，卷轴栏最多 4 张。</p>
            <div className="turn-shop-list">
              {shopStock(run).map((item, index) => (
                <div key={`${item.id}-${index}`}>
                  <div><strong>{SCROLLS[item.id].name}</strong><em>{SCROLLS[item.id].desc}</em></div>
                  <button type="button" disabled={item.bought || run.player.gold < item.price || run.player.scrolls.length >= 4} onClick={() => act(buyShopItem(run, index))}>
                    {item.bought ? "已售" : `${item.price} G`}
                  </button>
                </div>
              ))}
            </div>
            <div className="turn-shop-gold">金币 {run.player.gold}</div>
            <button type="button" className="turn-forge-close" onClick={() => setShopOpen(false)}>关闭</button>
          </div>
        </div>
      )}

      {run.pendingTalent && (
        <div className="turn-talent">
          <div>
            <span>TALENT</span>
            <h2>选择一项天赋</h2>
            <p>第 {run.floor} 层里程碑</p>
            <div className="turn-talent-grid">
              {Object.values(TALENTS).map((talent) => (
                <button key={talent.id} type="button" onClick={() => act(chooseTalent(run, talent.id))}>
                  <strong>{talent.name}</strong>
                  <em>{talent.desc}</em>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {run.phase !== "explore" && (
        <div className="turn-result">
          <div>
            <span>{run.phase === "victory" ? "BOUNTY CLAIMED" : "HUNTER DOWN"}</span>
            <h2>{run.phase === "victory" ? "目标已击杀" : "你倒在了深渊里"}</h2>
            <p>到达第 {run.floor} 层 · 击杀 {Object.values(run.monsters).filter((m) => !m.alive).length} · 金币 {run.player.gold}</p>
            <button type="button" onClick={newRun}>返回营地</button>
          </div>
        </div>
      )}
    </div>
  );
}
