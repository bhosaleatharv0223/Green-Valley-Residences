export type AppMode = 'home' | 'exploring';

export type ExploreViewMode = 'orbit' | 'walk';

export type LightingMood = 'day' | 'blue_hour' | 'night';

export type ElevatorId = 'west' | 'east';

export type ElevatorPhase =
  | 'idle'
  | 'door_opening'
  | 'door_closing'
  | 'moving';

export interface ElevatorSnapshot {
  id: ElevatorId;
  label: string;
  currentFloor: number;
  targetFloor: number;
  displayFloor: number;
  direction: -1 | 0 | 1;
  phase: ElevatorPhase;
  doorsOpen: boolean;
  doorProgress: number; // 0 = closed, 1 = open
  cabY: number;
  highlightedFloor: number | null;
}

export interface SpawnPreset {
  id: string;
  label: string;
  subtitle: string;
  viewMode?: ExploreViewMode;
  position: [number, number, number];
  target?: [number, number, number];
  yawRad: number;
  pitchRad?: number;
}

export interface InteractionState {
  id: 'main_entrance' | 'security_boom' | 'elevator_hall' | 'elevator_cab' | 'hinged_door';
  label: string;
  isOpen: boolean;
  elevatorId?: ElevatorId;
  floorIndex?: number;
  doorName?: string;
}
