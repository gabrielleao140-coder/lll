import { describe, expect, it } from "vitest";
import { contractTarget } from "../missions";
import { createGame, step } from "./game";
import { LEVEL_2 } from "./level2";
import {
  FORK_LEVEL2_MIN,
  fefoHighlightCargo,
  oldestFefoCargo,
  stepLogistics,
  targetAlignmentInfo,
} from "./logistics";
import { EMPTY_INPUT } from "./types";
import { WAVE_NAMES, expeditionComboMultiplier, waveForTime } from "./warehouse";
import { EXPEDITION_LANES, HALL, ZONES } from "./warehouseWorld";

function startPlaying(players = 1) {
  const g = createGame(LEVEL_2, players);
  const dt = 1 / 30;
  const idle = Array.from({ length: players }, () => ({ ...EMPTY_INPUT, yaw: 0, pitch: 0 }));
  for (let i = 0; i < 110; i++) step(g, dt, idle);
  return { g, dt, idle };
}

describe("Fase 2 dinâmica, ondas, coop e acessibilidade", () => {
  it("mantém turno de 300s, rebalanceia estrelas/meta e divide em 3 ondas", () => {
    expect(LEVEL_2.duration).toBe(300);
    expect(LEVEL_2.stars).toEqual([280, 620, 1020]);
    expect(contractTarget(2, 1)).toBe(8);
    expect(contractTarget(2, 2)).toBe(16);

    expect(waveForTime(0)).toBe(1);
    expect(waveForTime(99.9)).toBe(1);
    expect(waveForTime(100)).toBe(2);
    expect(waveForTime(199.9)).toBe(2);
    expect(waveForTime(200)).toBe(3);
    expect(WAVE_NAMES[1]).toBe("Aquecimento");
    expect(WAVE_NAMES[2]).toBe("Pico");
    expect(WAVE_NAMES[3]).toBe("Black Friday");

    const { g, dt, idle } = startPlaying(1);
    const d = g.logistics.delivery;
    expect(d.wave).toBe(1);
    expect(d.waveBannerT).toBeGreaterThan(0);

    // Avança para Onda 2 (após 100s)
    g.time = 100.5;
    stepLogistics(g, dt, idle);
    expect(d.wave).toBe(2);
    expect(d.waveBannerT).toBeGreaterThan(2.5);

    // Avança para Onda 3 (após 200s)
    g.time = 200.5;
    stepLogistics(g, dt, idle);
    expect(d.wave).toBe(3);
    expect(d.waveBannerT).toBeGreaterThan(2.5);
  });

  it("caminhão de fornecedor traz paletes mistos ao recebimento e parte se o tempo acabar", () => {
    const { g, dt, idle } = startPlaying(1);
    const s = g.logistics;
    const d = s.delivery;
    d.supplierTruck.active = false;
    d.supplierTruck.nextArriveIn = 0.02;

    stepLogistics(g, dt, idle);
    expect(d.supplierTruck.active).toBe(true);
    expect(d.supplierTruck.totalPallets).toBeGreaterThanOrEqual(2);
    expect(d.supplierTruck.cargoIds.length).toBe(d.supplierTruck.totalPallets);

    const spawned = s.cargo.filter((c) => d.supplierTruck.cargoIds.includes(c.id));
    expect(spawned.length).toBe(d.supplierTruck.totalPallets);
    for (const c of spawned) {
      expect(c.x).toBeGreaterThanOrEqual(ZONES.recebimento.x0);
      expect(c.x).toBeLessThanOrEqual(ZONES.recebimento.x1 + 1);
      expect(c.status).toBe("recebimento");
    }

    // Expira a janela do caminhão e remove os paletes ainda não descarregados
    const firstId = spawned[0]!.id;
    d.supplierTruck.timeLeft = 0.01;
    stepLogistics(g, dt, idle);
    expect(d.supplierTruck.active).toBe(false);
    expect(s.cargo.some((c) => c.id === firstId)).toBe(false);
  });

  it("pedidos com VIP e combo de expedição multiplicam moedas e resetam ao expirar", () => {
    expect(expeditionComboMultiplier(1)).toBe(1);
    expect(expeditionComboMultiplier(2)).toBe(1.25);
    expect(expeditionComboMultiplier(3)).toBe(1.5);

    const { g, dt, idle } = startPlaying(1);
    const s = g.logistics;
    const d = s.delivery;
    d.warehouseOrders = [
      {
        id: 90,
        product: "radio",
        color: "azul",
        quantity: 1,
        fulfilled: 0,
        timeLeft: 40,
        total: 40,
        vip: true,
        wave: 2,
      },
    ];

    const c = s.cargo.find((x) => x.status === "recebimento")!;
    const jackIdx = s.jacks.findIndex((j) => j.product === "radio");
    const jack = s.jacks[jackIdx]!;
    c.product = "radio";
    c.destColor = "azul";
    c.storedOnce = true;
    c.status = "carregado";
    c.holder = { type: "jack", id: jackIdx };
    jack.owner = 0;
    jack.cargo = c.id;
    jack.heading = Math.PI / 2;
    s.workers[0]!.jack = jackIdx;
    const lane = EXPEDITION_LANES.azul;
    g.players[0]!.pos = { x: lane.x - 1.2, z: lane.z };
    jack.x = lane.x - 1.2;
    jack.z = lane.z;

    const coinsBefore = g.extra.coins;
    stepLogistics(g, dt, [{ ...EMPTY_INPUT, yaw: Math.PI / 2, pitch: 0, pick: true }]);

    expect(c.status).toBe("expedido");
    expect(d.warehouseOrders.length).toBe(0);
    expect(d.expeditionCombo).toBe(1);
    expect(g.extra.coins).toBeGreaterThan(coinsBefore + 20);

    // Segundo pedido na sequência aumenta combo para 2
    d.warehouseOrders = [
      {
        id: 91,
        product: "lanterna",
        color: "laranja",
        quantity: 1,
        fulfilled: 0,
        timeLeft: 30,
        total: 30,
        vip: false,
        wave: 2,
      },
    ];
    const jackIdx2 = s.jacks.findIndex((j) => j.product === "lanterna");
    const jack2 = s.jacks[jackIdx2]!;
    jack.owner = -1;
    jack.cargo = -1;
    const c2 = s.cargo.find((x) => x.id !== c.id)!;
    c2.product = "lanterna";
    c2.destColor = "laranja";
    c2.storedOnce = true;
    c2.status = "carregado";
    c2.holder = { type: "jack", id: jackIdx2 };
    jack2.owner = 0;
    jack2.cargo = c2.id;
    jack2.heading = Math.PI / 2;
    s.workers[0]!.jack = jackIdx2;
    const lane2 = EXPEDITION_LANES.laranja;
    g.players[0]!.pos = { x: lane2.x - 1.2, z: lane2.z };
    jack2.x = lane2.x - 1.2;
    jack2.z = lane2.z;
    stepLogistics(g, dt, [{ ...EMPTY_INPUT, yaw: Math.PI / 2, pitch: 0, pick: true }]);
    expect(d.expeditionCombo).toBe(2);

    // Pedido expirado zera o combo de expedição
    d.warehouseOrders = [
      {
        id: 92,
        product: "controle",
        color: "azul",
        quantity: 1,
        fulfilled: 0,
        timeLeft: 0.01,
        total: 30,
        vip: false,
        wave: 2,
      },
    ];
    stepLogistics(g, dt, idle);
    expect(d.expeditionCombo).toBe(0);
  });

  it("mini-objetivo relâmpago soma progresso e concede bônus ao concluir", () => {
    const { g, dt } = startPlaying(1);
    const s = g.logistics;
    const d = s.delivery;
    d.flashObjective = {
      id: 7,
      kind: "ship_product",
      title: "Expedir 1 Rádio (◆)",
      product: "radio",
      current: 0,
      target: 1,
      timeLeft: 45,
      total: 45,
      bonusScore: 95,
      bonusCoins: 18,
    };

    const c = s.cargo.find((x) => x.status === "recebimento")!;
    const jackIdx = s.jacks.findIndex((j) => j.product === "radio");
    const jack = s.jacks[jackIdx]!;
    c.product = "radio";
    c.destColor = "azul";
    c.storedOnce = true;
    c.status = "carregado";
    c.holder = { type: "jack", id: jackIdx };
    jack.owner = 0;
    jack.cargo = c.id;
    jack.heading = Math.PI / 2;
    s.workers[0]!.jack = jackIdx;
    const lane = EXPEDITION_LANES.azul;
    g.players[0]!.pos = { x: lane.x - 1.2, z: lane.z };
    jack.x = lane.x - 1.2;
    jack.z = lane.z;

    const scoreBefore = g.score;
    const coinsBefore = g.extra.coins;
    stepLogistics(g, dt, [{ ...EMPTY_INPUT, yaw: Math.PI / 2, pitch: 0, pick: true }]);

    expect(d.flashObjective).toBeNull();
    expect(g.score).toBeGreaterThanOrEqual(scoreBefore + 95);
    expect(g.extra.coins).toBeGreaterThanOrEqual(coinsBefore + 18);
  });

  it("cooperação no nível 2 detecta dupla paleteira + empilhadeira e dá bônus coop", () => {
    const { g, dt } = startPlaying(2);
    const s = g.logistics;
    const d = s.delivery;

    const lvl2Slot = s.slots.find(
      (q) => q.kind === "portaPaletes" && q.level === 1 && q.cargo < 0,
    )!;
    const pallet = s.cargo.find((c) => c.status === "recebimento")!;
    pallet.product = lvl2Slot.product;
    pallet.holder = { type: "forklift", id: 0 };
    pallet.x = lvl2Slot.x;
    pallet.z = lvl2Slot.z;

    // J1 na empilhadeira com garfo acima do nível 2
    s.forklift.driver = 0;
    s.forklift.cargo = pallet.id;
    s.forklift.forkHeight = FORK_LEVEL2_MIN + 0.3;
    s.forklift.x = lvl2Slot.x;
    s.forklift.z = lvl2Slot.z + 1.05;
    s.forklift.heading = Math.PI;
    s.forklift.speed = 0;
    s.workers[0]!.vehicle = "empilhadeira";
    g.players[0]!.pos = { x: s.forklift.x, z: s.forklift.z };

    // J2 com paleteira abastecendo perto do corredor
    s.workers[1]!.jack = 0;
    s.jacks[0]!.owner = 1;
    s.jacks[0]!.x = lvl2Slot.x - 3.0;
    s.jacks[0]!.z = lvl2Slot.z + 1.5;
    g.players[1]!.pos = { x: s.jacks[0]!.x, z: s.jacks[0]!.z };

    const coinsBefore = g.extra.coins;
    const scoreBefore = g.score;
    stepLogistics(g, dt, [
      { ...EMPTY_INPUT, yaw: Math.PI, pitch: 0, pick: true },
      { ...EMPTY_INPUT, yaw: 0, pitch: 0 },
    ]);

    expect(d.coopActive).toBe(true);
    expect(d.coopCount).toBe(1);
    expect(g.extra.coins).toBeGreaterThanOrEqual(coinsBefore + 10);
    expect(g.score).toBeGreaterThanOrEqual(scoreBefore + 30);
  });

  it("AGVs patrulham os corredores e poças de óleo surgem no piso sem expirar", () => {
    const { g, dt, idle } = startPlaying(1);
    const agvs = g.logistics.delivery.aisleAgvs;
    expect(agvs.length).toBe(3);

    const startX = agvs[0]!.x;
    const startZ = agvs[0]!.z;
    for (let i = 0; i < 15; i++) step(g, dt, idle);
    expect(Math.hypot(agvs[0]!.x - startX, agvs[0]!.z - startZ)).toBeGreaterThan(0.1);

    // Óleo surge dentro do galpão e não expira com o tempo
    g.nextOilIn = 0.01;
    step(g, dt, idle);
    expect(g.oil.length).toBeGreaterThanOrEqual(1);
    const spill = g.oil[0]!;
    expect(spill.x).toBeGreaterThanOrEqual(HALL.x0);
    expect(spill.x).toBeLessThanOrEqual(HALL.x1);
    expect(spill.z).toBeGreaterThanOrEqual(HALL.z0);
    expect(spill.z).toBeLessThanOrEqual(HALL.z1);

    for (let i = 0; i < 300; i++) step(g, dt, idle);
    expect(g.oil.length).toBeGreaterThanOrEqual(1);
  });

  it("destaque FEFO e alvo de guia apontam para o palete mais antigo e vaga certa", () => {
    const { g } = startPlaying(1);
    const s = g.logistics;
    const p1 = s.cargo[0]!;
    const p2 = s.cargo[1]!;
    p1.product = "radio";
    p1.storedOnce = true;
    p1.status = "armazenado";
    p1.deadline = 15;
    p2.product = "radio";
    p2.storedOnce = true;
    p2.status = "armazenado";
    p2.deadline = 40;

    const oldest = oldestFefoCargo(s, true);
    expect(oldest?.id).toBe(p1.id);
    const hl = fefoHighlightCargo(g);
    expect(hl?.cargoId).toBe(p1.id);
    expect(hl?.storedOnce).toBe(true);

    // Quando jogador 0 carrega p1 via paleteira, targetAlignmentInfo fornece guia até a expedição
    const jackIdx = s.jacks.findIndex((j) => j.product === "radio");
    const jack = s.jacks[jackIdx]!;
    p1.holder = { type: "jack", id: jackIdx };
    jack.owner = 0;
    jack.cargo = p1.id;
    jack.heading = Math.PI / 2;
    s.workers[0]!.jack = jackIdx;
    const lane = EXPEDITION_LANES[p1.destColor];
    g.players[0]!.pos = { x: lane.x - 1.2, z: lane.z };

    const info = targetAlignmentInfo(g, 0);
    expect(info?.label).toContain("Expedição");
    expect(info?.product).toBe("radio");
    expect(info?.destColor).toBe(p1.destColor);
  });
});
