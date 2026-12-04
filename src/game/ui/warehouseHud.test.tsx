import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import {
  decodeMessage,
  encodeMessage,
  type FastSnapshotMsg,
  type SlowSnapshotMsg,
} from "../netcode";
import { EMPTY_HUD, useUI } from "../store";
import { LogisticsHowTo } from "./LogisticsHowTo";
import { LogisticsHud } from "./LogisticsHud";
import { SplitWarehouseHud } from "./SplitWarehouseHud";

function renderHtml(element: ReactElement): string {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => {
    root.render(element);
  });
  const html = host.innerHTML;
  act(() => {
    root.unmount();
  });
  host.remove();
  return html;
}

afterEach(() => {
  useUI.setState({ hud: EMPTY_HUD, players: 1, splitScreen: true });
});

describe("HUD e netcode da Fase 2 (1 e 2 jogadores)", () => {
  it("renderiza LogisticsHud para 1 jogador com onda, fornecedor, combo, relâmpago e pedidos acessíveis", () => {
    useUI.setState({
      players: 1,
      hud: {
        ...EMPTY_HUD,
        phase: "playing",
        timeLeft: 185,
        score: 420,
        logistics: {
          mode: "warehouse",
          stage: "armazenagem",
          stored: 4,
          expedited: 3,
          distributed: 0,
          routeProgress: 0,
          firstPerson: false,
          pointerLocked: false,
          blue: 1,
          orange: 2,
          forkHeight: 1.2,
          vehicleSpeed: 2.5,
          carriedProduct: "radio",
          carriedDest: "azul",
          jackProduct: null,
          aligned: true,
          guide: null,
          splitActive: false,
          playerHuds: [],
          minimap: null,
          wave: 2,
          waveName: "Pico",
          waveBannerT: 3.5,
          expeditionCombo: 3,
          coopActive: false,
          coopCount: 1,
          supplierTruck: {
            active: true,
            wave: 2,
            timeLeft: 28,
            totalTime: 48,
            totalPallets: 4,
            unloaded: 2,
            nextArriveIn: 0,
          },
          warehouseOrders: [
            {
              id: 1,
              product: "lanterna",
              color: "laranja",
              quantity: 2,
              fulfilled: 1,
              timeLeft: 18,
              total: 42,
              vip: true,
              wave: 2,
            },
          ],
          flashObjective: {
            id: 2,
            kind: "ship_product",
            title: "Expedir 3 Rádios (◆) em 60 s",
            product: "radio",
            current: 1,
            target: 3,
            timeLeft: 32,
            total: 60,
            bonusScore: 60,
            bonusCoins: 20,
          },
        },
      },
    });

    const html = renderHtml(<LogisticsHud />);
    expect(html).toContain("Onda 2/3");
    expect(html).toContain("Pico");
    expect(html).toContain("Fornecedor:");
    expect(html).toContain("2/4");
    expect(html).toContain("Expedição 3");
    expect(html).toContain("Lanterna");
    expect(html).toContain("VIP");
    expect(html).toContain("1/2");
    expect(html).toContain("Relâmpago");
    expect(html).toContain("1/3");
  });

  it("renderiza SplitWarehouseHud para 2 jogadores com quadrantes, onda, coop N2 e pedidos", () => {
    useUI.setState({
      players: 2,
      splitScreen: true,
      hud: {
        ...EMPTY_HUD,
        phase: "playing",
        timeLeft: 92,
        score: 760,
        logistics: {
          mode: "warehouse",
          stage: "armazenagem",
          stored: 7,
          expedited: 5,
          distributed: 0,
          routeProgress: 0,
          firstPerson: false,
          pointerLocked: false,
          blue: 0,
          orange: 0,
          forkHeight: null,
          vehicleSpeed: null,
          carriedProduct: null,
          carriedDest: null,
          jackProduct: null,
          aligned: false,
          guide: null,
          splitActive: true,
          playerHuds: [
            {
              id: 0,
              firstPerson: false,
              forkHeight: 1.3,
              vehicleSpeed: 3.2,
              inForklift: true,
              inTruck: false,
              forkliftCabin: true,
              carriedProduct: "controle",
              carriedDest: "azul",
              jackProduct: null,
              aligned: true,
              guide: null,
            },
            {
              id: 1,
              firstPerson: false,
              forkHeight: null,
              vehicleSpeed: null,
              inForklift: false,
              inTruck: false,
              forkliftCabin: false,
              carriedProduct: "lanterna",
              carriedDest: "laranja",
              jackProduct: "lanterna",
              aligned: false,
              guide: null,
            },
          ],
          minimap: null,
          wave: 3,
          waveName: "Black Friday",
          waveBannerT: 2.0,
          expeditionCombo: 2,
          coopActive: true,
          coopCount: 2,
          supplierTruck: {
            active: true,
            wave: 3,
            timeLeft: 19,
            totalTime: 42,
            totalPallets: 5,
            unloaded: 3,
            nextArriveIn: 0,
          },
          warehouseOrders: [
            {
              id: 5,
              product: "controle",
              color: "azul",
              quantity: 2,
              fulfilled: 0,
              timeLeft: 25,
              total: 35,
              vip: false,
              wave: 3,
            },
          ],
          flashObjective: null,
        },
      },
    });

    const html = renderHtml(<SplitWarehouseHud />);
    expect(html).toContain("Onda 3/3");
    expect(html).toContain("Black Friday");
    expect(html).toContain("N2 2");
    expect(html).toContain("3/5");
    expect(html).toContain("Controle");
    expect(html).toContain("Lanterna");

    const howTo = renderHtml(<LogisticsHowTo level={1} />);
    expect(howTo).toContain("Ondas e Fornecedor");
    expect(howTo).toContain("Cooperação no Nível 2");
  });

  it("sincroniza campos dinâmicos da Fase 2 via mensagens compactas de netcode", () => {
    const fast: FastSnapshotMsg = {
      t: "f",
      q: 10,
      tm: 112.4,
      ack: 4,
      p: [[0, 12, 10, 0, 0, 0, 0, 0, 0, 0]],
      lg: {
        f: [19, 18, 0, 0, 0.2, -1, -1],
        t: [56, 23, 3.14, 0, -1],
        j: [[12, 18, 0, -1, -1]],
        w: [[0, 0, 0, -1, -1]],
        aa: [
          [14.2, 16.5, 1.57, 0, 1],
          [10.5, 8.2, 0, 0, 1],
          [26.0, 5.0, 0, 1, 0],
        ],
      },
    };
    const slow: SlowSnapshotMsg = {
      t: "s",
      q: 5,
      sc: 510,
      cb: 2,
      lg: {
        wv: 2,
        wb: 3.1,
        ec: 2,
        mc: 2,
        cc: 1,
        ca: true,
        rmCg: [3, 4],
        stTruck: {
          id: 2,
          active: true,
          wave: 2,
          timeLeft: 30,
          totalTime: 48,
          totalPallets: 4,
          unloaded: 1,
          cargoIds: [11, 12, 13, 14],
          nextArriveIn: 0,
        },
        wo: [
          {
            id: 2,
            product: "radio",
            color: "azul",
            quantity: 2,
            fulfilled: 1,
            timeLeft: 28,
            total: 42,
            vip: true,
            wave: 2,
          },
        ],
        fl: {
          id: 1,
          kind: "ship_product",
          title: "Expedir 3 Rádios (◆) em 60 s",
          product: "radio",
          current: 1,
          target: 3,
          timeLeft: 44,
          total: 60,
          bonusScore: 60,
          bonusCoins: 20,
        },
      },
    };
    expect(decodeMessage(encodeMessage(fast))).toEqual(fast);
    expect(decodeMessage(encodeMessage(slow))).toEqual(slow);
  });
});
