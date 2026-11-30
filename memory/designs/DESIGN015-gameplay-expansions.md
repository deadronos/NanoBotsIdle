# Gameplay expansions: underwater mining and production systems

**Status:** Underwater proof of concept implemented; production systems designed  
**Related Task:** `TASK026`  
**Related Specs:** `GAME001`, `GAME002`, `TECH004`

## Overview

The next expansion separates extraction roles from production infrastructure
without changing the current worker-authoritative credit loop. This design
delivers a dedicated underwater mining role first, then stages storage,
multi-material ore, and refinery work so each phase remains testable and
save-compatible.

The existing outpost network remains the transport destination. Storage,
inventory, and refining are future worker-owned systems; they are not renderer
state.

## Requirements and acceptance

| ID | EARS requirement | Acceptance test |
| --- | --- | --- |
| UW-01 | WHEN the player buys an underwater drone, THE SYSTEM SHALL add a distinct `UNDERWATER` worker role that only reserves frontier targets below the configured waterline. | Unit tests cover role creation, submerged/dry target separation, worker encoding, and purchase dispatch. |
| UW-02 | WHEN no underwater drone has been purchased, THE SYSTEM SHALL keep starter miners restricted to frontier targets at or above the waterline. | Existing targeting tests continue to reject submerged targets by default. |
| UW-03 | WHEN underwater fleet state crosses the worker boundary, THE SYSTEM SHALL persist the count, expose it in the shop, and default legacy saves to zero. | Store, save sanitization, frame persistence, schema, and ShopModal tests cover the full path. |
| ORE-01 | WHEN a voxel is mined in a future multi-material world, THE SYSTEM SHALL derive a stable material identifier from the deterministic voxel base plus seed, and SHALL emit the material into drone cargo. | Pure generation and worker tests assert deterministic material, payload, and material-aware value. |
| STORE-01 | WHEN a drone deposits cargo at an outpost with storage enabled, THE SYSTEM SHALL transfer materials into bounded outpost inventory before credits or processing are applied. | Tests cover capacity, partial deposits, queueing when full, and save roundtrips. |
| PROD-01 | WHEN a refinery has required inputs and production capacity, THE SYSTEM SHALL consume one configured recipe over simulated time and emit one configured result to connected storage. | Tests cover queued work, insufficient inputs, paused work, throughput, and recipe output. |
| SAVE-01 | WHEN a save gains only an optional additive scalar, THE SYSTEM SHALL hydrate a documented default without changing the save version; WHEN a structured inventory or recipe schema changes, THE SYSTEM SHALL add a sequential migration. | Legacy/current fixtures and migration registry tests prove defaults and ordered migration. |
| PERF-01 | WHEN the fleet or production queue updates, THE SYSTEM SHALL preserve bounded per-tick work and SHALL NOT scan all world voxels each frame. | Deterministic simulation tests enforce bounded target attempts and configured queue limits. |

## Underwater proof of concept

### Simulation

`UiSnapshot.underwaterDroneCount` is a count upgrade. `syncDroneCount` creates
`UNDERWATER` drones alongside miners and haulers. The role uses the miner state
machine, but `pickTargetKey` receives a `below-water` target domain. Haulers can
collect payload from both mining roles.

The role is encoded as visual role `2`, rendered in teal by the existing
instanced drone path, and counted in the renderer fleet total. No per-frame
allocations or new meshes are required.

### Economy

Underwater drones use a separate `economy.baseCosts.underwater` and
`economy.maxLevels.underwater`. The initial balance is 750 credits for the
first unit, with 1.5 exponential growth and a 20-unit soft cap. This is more
expensive than a standard miner because it unlocks otherwise inaccessible
frontier, but below hauler cargo capacity in expected time-to-payback.

The only active implementation change is this role and its targeting domain.
Prestige still counts and guarantees above-water frontier, preserving early-run
safety.

### Persistence and migration

`underwaterDroneCount` is an additive optional field in v2 protocol input and a
required initialized field in live game state. Missing v1/v2 saves, worker
messages, and local persistence default to zero through migration
sanitization or engine/store initialization.

No version bump is required because old readers ignore the extra state and new
readers can safely infer zero. Future storage inventories, recipes, and ore
payloads are structural save changes and must use a new version plus an
explicit registry migration.

## Future storage and outpost inventory

Outposts currently persist location, level, dock occupancy, and queue state.
Storage should add fixed-capacity material slots to outpost worker state rather
than a second global inventory.

Planned interfaces:

- `MaterialStack = { materialId: MaterialId; amount: number }`
- `OutpostInventory = { capacity: number; stacks: MaterialStack[] }`
- `OutpostSnapshot` exposes safe aggregate/UI inventory totals, never mutable
  renderer-owned arrays.
- Deposit behavior must support partial transfer and retain overflow on the
  carrier, avoiding silent material loss.

Capacity, storage upgrade cost, dock priority, and overflow policy must be
config-driven.

## Future multi-material ores

Keep `VoxelEdit` as sparse air removal and derive the mined material from the
procedural base coordinate before the edit is applied. Material definitions
belong in `src/config`, with stable string IDs, color, base value, and depth or
biome eligibility.

Drone payload must remain one value or a bounded stack list that can be
serialized in the existing typed protocol. Credits are derived at deposit
time, allowing refineries to use raw material without retroactive save
rewrites.

## Future refining chain

Refineries are timed worker-owned producers. A recipe names fixed input
material amounts, output material amounts, duration, and capacity. Each tick
updates only active refinery jobs; idle recipes do not rescan the world.

The intended chain is:

1. Miner or underwater drone extracts raw material.
2. Hauler transfers cargo to outpost storage.
3. Refinery reserves required inputs and starts a timed job.
4. Completed output enters storage or converts to credits through a
   sell/automation command.
5. Insufficient storage pauses output without consuming extra input.

## Implementation tasks

| Phase | Work | Verification |
| --- | --- | --- |
| 1 - complete | Underwater role, targeting, economy, shop, visuals, save default | Targeting, role, economy, worker, persistence, save, and ShopModal tests |
| 2 | Add deterministic material IDs and material-valued cargo without production buildings | Generation, protocol, save, and existing economy regressions |
| 3 | Add bounded outpost storage, partial transfer, storage UI, and save migration | Capacity, overflow, roundtrip, and renderer update tests |
| 4 | Add refinery recipes, jobs, throughput controls, production UI, and balance config | Recipe, timing, insufficient-input/storage, persistence, and performance tests |

