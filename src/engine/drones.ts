import { getDroneCargo } from "../config/drones";
import { type Config } from "../config/index";
import type { VoxelKey } from "../shared/voxel";
import type { Outpost } from "./world/world";

export type DroneRole = "MINER" | "HAULER" | "UNDERWATER";

export type DroneState =
  | "IDLE" // Hauler waiting
  | "SEEKING"
  | "MOVING"
  | "MINING"
  | "RETURNING"
  | "DEPOSITING"
  | "WAITING_PICKUP"
  | "FETCHING" // Hauler only
  | "TRANSFER" // Hauler only
  | "QUEUING";

export type DroneTargetKey = VoxelKey | `miner-${number}`;

export type Drone = {
  id: number;
  x: number;
  y: number;
  z: number;
  targetKey: DroneTargetKey | null;
  targetX: number;
  targetY: number;
  targetZ: number;
  state: DroneState;
  miningTimer: number;
  role: DroneRole;
  payload: number;
  maxPayload: number;
  // Timestamp (ms) of the last time this drone attempted a reroute to avoid thrashing
  lastRerouteAt?: number;
  routeOutpost?: Outpost;
};

export const syncDroneCount = (
  drones: Drone[],
  minerCount: number,
  haulerCount: number,
  underwaterCount: number,
  cfg: Config,
  home?: { x: number; y: number; z: number },
) => {
  const targetMinerCount = Math.min(
    cfg.economy.maxLevels.drone,
    Math.max(0, Math.floor(minerCount)),
  );
  const targetHaulerCount = Math.min(
    cfg.economy.maxLevels.hauler,
    Math.max(0, Math.floor(haulerCount)),
  );
  const targetUnderwaterCount = Math.min(
    cfg.economy.maxLevels.underwater,
    Math.max(0, Math.floor(underwaterCount)),
  );
  let miners = drones.filter((d) => d.role === "MINER");
  let haulers = drones.filter((d) => d.role === "HAULER");
  let underwater = drones.filter((d) => d.role === "UNDERWATER");

  // Remove excess drones if counts decreased
  if (miners.length > targetMinerCount) {
    miners = miners.slice(0, targetMinerCount);
  }
  if (haulers.length > targetHaulerCount) {
    haulers = haulers.slice(0, targetHaulerCount);
  }
  if (underwater.length > targetUnderwaterCount) {
    underwater = underwater.slice(0, targetUnderwaterCount);
  }

  // Find the highest ID currently in use to avoid collisions
  let nextId = drones.reduce((max, d) => Math.max(max, d.id), -1) + 1;

  const homeX = home?.x ?? 0;
  const homeZ = home?.z ?? 0;
  const startHeight = Math.max(cfg.drones.startHeightBase, (home?.y ?? 0) + 6);

  // Add Miners if needed
  while (miners.length < targetMinerCount) {
    miners.push({
      id: nextId++,
      x: homeX + ((miners.length % 3) - 1) * 1.5,
      y: startHeight + Math.random() * cfg.drones.startHeightRandom,
      z: homeZ,
      targetKey: null,
      targetX: Number.NaN,
      targetY: Number.NaN,
      targetZ: Number.NaN,
      state: "SEEKING",
      miningTimer: 0,
      role: "MINER",
      payload: 0,
      maxPayload: getDroneCargo(0, cfg),
    });
  }

  // Add Haulers if needed
  while (haulers.length < targetHaulerCount) {
    haulers.push({
      id: nextId++,
      x: homeX,
      y: startHeight + 5,
      z: homeZ,
      targetKey: null,
      targetX: Number.NaN,
      targetY: Number.NaN,
      targetZ: Number.NaN,
      state: "IDLE",
      miningTimer: 0,
      role: "HAULER",
      payload: 0,
      maxPayload: cfg.drones.haulers.baseCargo,
    });
  }

  while (underwater.length < targetUnderwaterCount) {
    underwater.push({
      id: nextId++,
      x: homeX + ((underwater.length % 3) - 1) * 1.5,
      y: startHeight + Math.random() * cfg.drones.startHeightRandom,
      z: homeZ,
      targetKey: null,
      targetX: Number.NaN,
      targetY: Number.NaN,
      targetZ: Number.NaN,
      state: "SEEKING",
      miningTimer: 0,
      role: "UNDERWATER",
      payload: 0,
      maxPayload: getDroneCargo(0, cfg),
    });
  }

  return [...miners, ...haulers, ...underwater];
};
