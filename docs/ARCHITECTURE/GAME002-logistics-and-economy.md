# GAME002: Logistics and Economy

**Status:** Implemented (Alpha)
**Date:** 2025-12-31

## Logistics System

The Logistics System separates resource extraction from resource transportation, enabling scalable "swarm" behavior.

### Drone Roles

1.  **Miners**:
    - **Goal:** Extract resources from the voxel frontier.
    - **Behavior:** Scan for mineable blocks -> Move -> Mine -> Fill Payload.
    - **Return Policy:** Default is to return to base when full. However, if payload is transferred (to a Hauler) mid-operation, the Miner immediately resets to `SEEKING` mode, staying in the field.

2.  **Haulers**:
    - **Goal:** Transport resources from Miners to Outposts.
    - **Behavior:**
        - `IDLE`: Scan for targets (Miners with payload). Priority given to returning miners and high-payload miners.
        - `FETCHING`: Intercept logic. Moves to dynamic target position.
        - `TRANSFER`: Instant transfer when within range. Resets Miner state.
        - `RETURNING`: Moves to nearest Outpost.
        - `DEPOSITING`: Converts goods to credits.

3.  **Underwater Drones**:
    - **Goal:** Extract resources below the configured waterline.
    - **Behavior:** Reuse the Miner movement/mining state machine, but only
      reserve targets in the `below-water` domain.
    - **Logistics:** Haulers may intercept underwater drones and deliver their
      payload to any outpost.

### Infrastructure: Outposts

- **Definition:** Player-placed drop-off points.
- **Function:** Serves as a valid destination for `RETURNING` drones (Miners or Haulers).
- **Smart Queuing:**
  - Has 4 docking slots.
  - Implements an orbital queue for excess traffic.
  - Drones visually circle the outpost while waiting for permission to dock.
- **Persistence:** Outpost locations are part of the save file (`UiSnapshot.outposts`). They are hydrated into the `WorldModel` upon engine initialization.

## Economy Model

The economy is driven by **Credits** earned from mining.

### Currency Flow
- **Source:** Mining blocks. Value depends on depth/type + Prestige Multiplier.
- **Sink:** Purchasing Upgrades (Drones, Speed, etc.) and Structures (Outposts).
- **Feedback:** "Floating Text" appears above outposts when resources are deposited, giving immediate visual confirmation of income (See `DEC008-visual-effects-system.md`).

### Cost Scaling

Upgrades follow a geometric progression or piecewise functions keying off the current level/count.

- **Drones:** $Cost = Base \times 1.5^{Count - 3}$
- **Haulers/Underwater Drones:** $Cost = Base \times 1.5^{Count}$
- **Speed/Movement:** $Cost = Base \times 1.3^{Level - 1}$
- **Laser:** $Cost = Base \times 1.4^{Level - 1}$

See `src/config/economy.ts` for current constants.

## Future Expansion

- **Conveyor Belts:** Continuous transport for high-throughput areas.
- **Storage:** Bounded outpost inventories, partial deposits, and material-aware
  capacity.
- **Refineries:** Timed recipes that consume stored raw materials and emit
  higher-value outputs.
- **Materials:** Stable ore/material identifiers carried through mining,
  hauling, storage, and production.
- **Fuel/Energy:** Drones currently move for free. Energy constraints would add depth to logistics (return for charge).

The staged interfaces, requirements, balance evaluation, acceptance tests, and
save strategy are defined in
`memory/designs/DESIGN015-gameplay-expansions.md`.
