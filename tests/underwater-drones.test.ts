import { describe, expect, it } from "vitest";

import { getConfig } from "../src/config";
import { type Drone, syncDroneCount } from "../src/engine/drones";
import { encodeDrones } from "../src/engine/encode";
import type { KeyIndex } from "../src/engine/keyIndex";
import { handleMinerState, type TickDronesContext } from "../src/engine/tickDrones.handlers";
import type { WorldModel } from "../src/engine/world/world";
import type { UiSnapshot } from "../src/shared/protocol";
import type { VoxelKey } from "../src/shared/voxel";

const cfg = getConfig();

describe("underwater drones", () => {
  it("spawns the configured underwater fleet as a distinct mining role", () => {
    const drones = syncDroneCount([], 1, 0, 2, cfg);

    expect(drones.filter((drone) => drone.role === "UNDERWATER")).toHaveLength(2);
    expect(drones).toHaveLength(3);
  });

  it("caps synchronized fleets even when imported counts are extreme", () => {
    const max = cfg.economy.maxLevels;
    const drones = syncDroneCount(
      [],
      max.drone + 1000,
      max.hauler + 1000,
      max.underwater + 1000,
      cfg,
    );

    expect(drones.filter((drone) => drone.role === "MINER")).toHaveLength(max.drone);
    expect(drones.filter((drone) => drone.role === "HAULER")).toHaveLength(max.hauler);
    expect(drones.filter((drone) => drone.role === "UNDERWATER")).toHaveLength(max.underwater);
  });

  it("seeks submerged frontier targets instead of dry targets", () => {
    const underwater: Drone = {
      id: 0,
      role: "UNDERWATER",
      x: 0,
      y: 0,
      z: 0,
      state: "SEEKING",
      payload: 0,
      maxPayload: 10,
      targetKey: null,
      targetX: Number.NaN,
      targetY: Number.NaN,
      targetZ: Number.NaN,
      miningTimer: 0,
    };
    const frontier: KeyIndex<VoxelKey> = { keys: [2], index: new Map([[2, 0]]) };
    const world = {
      coordsFromKey: (key: number) =>
        key === 2 ? { x: 1, y: -13, z: 1 } : { x: 0, y: 4, z: 0 },
      isStarterFoundation: () => false,
    } as unknown as WorldModel;
    const context = {
      world,
      drones: [underwater],
      dtSeconds: 1,
      elapsedSeconds: 1,
      cfg,
      frontier,
      minedKeys: new Set(),
      reservedKeys: new Set(),
      moveSpeed: 5,
      mineDuration: 1,
      maxTargetAttempts: 1,
      uiSnapshot: {
        credits: 0,
        creditsPerMinute: 0,
        cargoInTransit: 0,
        prestigeLevel: 1,
        droneCount: 1,
        haulerCount: 0,
        underwaterDroneCount: 1,
        miningSpeedLevel: 1,
        moveSpeedLevel: 1,
        laserPowerLevel: 1,
        minedBlocks: 0,
        totalBlocks: 0,
        outposts: [],
      } satisfies UiSnapshot,
      minedPositions: [],
      editsThisTick: [],
      frontierAdded: [],
      frontierRemoved: [],
      depositEvents: [],
      pickOutpost: () => null,
    } satisfies TickDronesContext;

    handleMinerState(underwater, context);

    expect(underwater.state).toBe("MOVING");
    expect(underwater.targetKey).toBe(2);
    expect(underwater.targetY).toBe(-13);
  });

  it("encodes underwater drones with a distinct visual role", () => {
    const [underwater] = syncDroneCount([], 0, 0, 1, cfg);

    expect(encodeDrones([underwater]).entityRoles).toEqual(new Uint8Array([2]));
  });
});
