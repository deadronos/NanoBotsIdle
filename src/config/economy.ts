export type EconomyConfig = {
  baseCosts: {
    drone: number;
    speed: number;
    move: number;
    laser: number;
    hauler: number;
    underwater: number;
    outpost: number;
  };
  maxLevels: {
    drone: number;
    hauler: number;
    underwater: number;
    speed: number;
    move: number;
    laser: number;
  };
  prestigeMinMinedBlocks: number;
  prestigeScalingFactor: number;
};

export const defaultEconomyConfig: EconomyConfig = {
  baseCosts: {
    drone: 100,
    speed: 50,
    move: 50,
    laser: 200,
    hauler: 500,
    underwater: 750,
    outpost: 1000,
  },
  maxLevels: {
    drone: 50,
    hauler: 20,
    underwater: 20,
    speed: 20,
    move: 20,
    laser: 20,
  },
  prestigeMinMinedBlocks: 1000,
  prestigeScalingFactor: 1.5,
};
