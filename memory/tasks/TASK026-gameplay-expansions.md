# TASK026: Gameplay expansions - underwater drones and production systems

**Status:** Completed (underwater proof of concept and expansion designs)  
**Added:** 2026-11-30  
**Updated:** 2026-11-30  
**Issue:** `deadronos/NanoBotsIdle#167`

## Original Request

Design underwater drones, storage/outposts, factories/refineries, and
multi-material ores. Implement the underwater drone proof of concept with TDD,
ShopModal integration, balanced config, tests, and save migration notes.

## Thought Process

The existing worker already retains submerged frontier and has a reusable
mining state machine. A dedicated `UNDERWATER` role is therefore smaller and
clearer than making every miner globally capable. The role uses the same
economy, hauler, dock, and cargo paths while differing only in target domain.

`underwaterDroneCount` is an optional additive save field. It does not require
a v2-to-v3 migration because every legacy path can infer zero. Structured
inventories and refinery jobs will require a later versioned migration.

## Implementation Plan

| Subtask | Status | Outcome |
| --- | --- | --- |
| 26.1 | Complete | Add EARS requirements and staged design for underwater, storage, ores, and refining |
| 26.2 | Complete | Add submerged target filtering and a distinct worker/render role |
| 26.3 | Complete | Add config-driven underwater upgrade and ShopModal purchase entry |
| 26.4 | Complete | Persist the fleet count with v2-compatible defaults and validation |
| 26.5 | Complete | Validate role behavior, economy, save state, UI, and worker spawning |
| 26.6 | Designed | Implement material payloads in a future task |
| 26.7 | Designed | Implement outpost storage in a future task |
| 26.8 | Designed | Implement refinery recipes and production jobs in a future task |

## Progress Tracking

**Overall Status:** Completed - 100% for the requested proof of concept and
design acceptance criteria.

## Progress Log

### 2026-11-30

- Added `DESIGN015-gameplay-expansions.md` with EARS requirements, staged
  interfaces, balance strategy, acceptance tests, and migration rules.
- Added below-water-only targeting and a teal `UNDERWATER` drone role that
  shares miner, hauler pickup, outpost, and deposit behavior.
- Added the `Underwater Drone` ShopModal upgrade with config-driven base cost
  and cap.
- Added `underwaterDroneCount` across the persistent store, worker bridge,
  engine snapshot, frame persistence, Zod input, validation, and sanitizer.
- Kept save version 2: legacy saves default the count to zero; no destructive
  transformation is needed.
- Added focused targeting, economy, role, store, save, worker, persistence,
  and UI tests.

