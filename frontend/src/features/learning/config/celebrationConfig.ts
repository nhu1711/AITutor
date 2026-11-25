import type { CelebrationEvent } from "../components/CelebrationEffect";

export type CelebrationConfig = {
  enabled: boolean;
  sound?: {
    enabled: boolean;
    onCelebrate?: (event: CelebrationEvent) => void;
  };
};

export const celebrationConfig: CelebrationConfig = {
  enabled: true,
  sound: {
    enabled: false,
  },
};
