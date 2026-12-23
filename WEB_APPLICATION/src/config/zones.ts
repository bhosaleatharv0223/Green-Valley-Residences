import { SpawnPreset } from '../types/property';

/**
 * Three.js world coordinates mapped cleanly from Blender Y-up GLB export:
 *   Three.X = Blender.X
 *   Three.Y = Blender.Z (up)
 *   Three.Z = -Blender.Y (Blender -Y front entrance is Three +Z)
 */
export const SPAWN_PRESETS: Record<string, SpawnPreset> = {
  aerialMasterplan: {
    id: 'aerialMasterplan',
    label: 'Aerial Masterplan',
    subtitle: 'Full Small-City Overview',
    viewMode: 'orbit',
    position: [-54.0, 128.0, 168.0],
    target: [0.0, 6.0, -24.0],
    yawRad: -0.30,
    pitchRad: -0.60,
  },
  neighborhoodView: {
    id: 'neighborhoodView',
    label: 'Main + Neighborhood',
    subtitle: '10F Tower & Surroundings',
    viewMode: 'orbit',
    position: [-46.0, 36.0, 60.0],
    target: [2.0, 14.0, -14.0],
    yawRad: -0.58,
    pitchRad: -0.25,
  },
  highwayEntrance: {
    id: 'highwayEntrance',
    label: 'Highway & Entrance',
    subtitle: 'Arterial Road & Gate',
    viewMode: 'orbit',
    position: [-40.0, 26.0, 94.0],
    target: [0.0, 8.0, 16.0],
    yawRad: -0.45,
    pitchRad: -0.22,
  },
  roadNetwork: {
    id: 'roadNetwork',
    label: 'Road Network',
    subtitle: 'Collectors & Cross Streets',
    viewMode: 'orbit',
    position: [58.0, 56.0, -104.0],
    target: [-10.0, 4.0, -24.0],
    yawRad: 2.45,
    pitchRad: -0.50,
  },
  towersComparison: {
    id: 'towersComparison',
    label: '10F & 5F Towers',
    subtitle: 'Structural Shell Blocks',
    viewMode: 'orbit',
    position: [-43.0, 22.0, -29.5],
    target: [12.0, 16.0, -62.0],
    yawRad: -0.98,
    pitchRad: -0.10,
  },
  publicPark: {
    id: 'publicPark',
    label: 'Park & Commercial',
    subtitle: 'West Civic Amenity Zone',
    viewMode: 'orbit',
    position: [-138.0, 34.0, -14.0],
    target: [-88.0, 3.0, -32.0],
    yawRad: -1.20,
    pitchRad: -0.50,
  },
  entrancePlaza: {
    id: 'entrancePlaza',
    label: 'Main Entrance',
    subtitle: 'Porte-Cochere Arrival Plaza',
    viewMode: 'walk',
    position: [0.0, 1.18, 15.2],
    yawRad: 0.0,
    pitchRad: 0.03,
  },
  exteriorGate: {
    id: 'exteriorGate',
    label: 'Exterior View',
    subtitle: 'Main Security Gate & Driveway',
    viewMode: 'walk',
    position: [0.0, 1.18, 25.5],
    yawRad: 0.0,
    pitchRad: 0.08,
  },
  garden: {
    id: 'garden',
    label: 'Garden & Fountain',
    subtitle: 'East Landscaped Courtyard',
    viewMode: 'walk',
    position: [15.8, 1.18, 6.2],
    yawRad: -0.45,
    pitchRad: 0.0,
  },
  playground: {
    id: 'playground',
    label: "Children's Playground",
    subtitle: 'East Recreational Zone',
    viewMode: 'walk',
    position: [15.5, 1.18, -9.2],
    yawRad: -0.78,
    pitchRad: 0.0,
  },
  parking: {
    id: 'parking',
    label: 'Resident Parking',
    subtitle: 'West Driveway & Parking Bays',
    viewMode: 'walk',
    position: [-15.2, 1.18, 6.5],
    yawRad: 0.55,
    pitchRad: 0.0,
  },
  floor1Structure: {
    id: 'floor1Structure',
    label: 'Floor 1 (6-Unit)',
    subtitle: '8\'6" Passage & Flats 01–06',
    viewMode: 'walk',
    position: [2.5, 4.58, -2.75],
    yawRad: 1.45,
    pitchRad: 0.0,
  },
};

export const INTERACTION_POINTS = {
  mainEntranceCenter: [0.0, 1.4, 8.35] as [number, number, number],
  mainEntranceTriggerRadius: 4.2,
  securityBoomCenter: [-0.3, 1.2, 20.8] as [number, number, number],
  securityBoomTriggerRadius: 4.8,
};

export function detectZone(x: number, z: number, y = 1.13): string {
  // Residential Floors 1..10 (Z_Blender = y, base F01 slab top = 3.6576, step = 3.2004m)
  if (y >= 3.4 && y <= 35.4) {
    const fl = Math.min(10, Math.max(1, Math.floor((y - 3.4) / 3.2004) + 1));
    const u = 51.0 + x / 0.3048;
    const v = 34.375 + (-z - 1.85) / 0.3048;
    if (v >= 22.5 && v <= 46.25) {
      if (u >= 12.75 && u <= 26.75 && v >= 31.0 && v <= 40.75) {
        return `Floor ${fl} — Staircase 1 (West, 8'0" Wide)`;
      }
      if (u >= 73.25 && u <= 89.25 && v >= 31.0 && v <= 40.75) {
        return `Floor ${fl} — Staircase 2 (East, 8'0" Wide)`;
      }
      return `Floor ${fl} — Common Passage & Dual Lifts`;
    }
    if (v > 46.25 || (v > 40.75 && (u < 35.75 || u > 66.25))) {
      if (u < 36.125) return `Floor ${fl} — Flat 01 (2 BHK North-West)`;
      if (u <= 65.875) return `Floor ${fl} — Flat 02 (1 BHK North-Centre)`;
      return `Floor ${fl} — Flat 03 (2 BHK North-East)`;
    }
    if (v < 22.5 || (v < 28.0 && (u < 35.75 || u > 66.25))) {
      if (u < 36.125) return `Floor ${fl} — Flat 04 (2 BHK South-West)`;
      if (u <= 65.875) return `Floor ${fl} — Flat 05 (1 BHK South-Centre)`;
      return `Floor ${fl} — Flat 06 (2 BHK South-East)`;
    }
    return `Floor ${fl} — Residential Corridor`;
  }

  if (y > 35.4 && y <= 40.5) {
    return 'Roof & Terrace Level';
  }
  if (y > 40.5) {
    return 'Aerial Masterplan — Green Valley Small City';
  }
  if (z <= -0.16 && z >= -1.72 && (Math.abs(x - -4.7244) < 0.96 || Math.abs(x - -2.0574) < 0.96)) {
    return 'Passenger Elevator — Ground Floor';
  }
  if (z < 8.35 && x > -11.5 && x < 11.5 && z > -9.0) {
    return 'Grand Lobby & Reception';
  }
  if (x >= 12.2 && z <= -8.5 && z >= -21.0) {
    return "Children's Playground";
  }
  if (x >= 12.2 && z > -8.5 && z < 18.0) {
    return 'Landscaped Garden & Pond';
  }
  if (x <= -19.2 && x >= -30.2 && z >= 11.4 && z <= 20.0) {
    return 'Stone Temple & Granite Plaza';
  }
  if (x <= -13.5 && z <= 6.0 && z >= -10.0) {
    return 'Resident Parking Area';
  }
  if (z >= 18.0 && z <= 25.5 && x >= -8.0 && x <= 8.0) {
    return 'Security Gate & Guard Cabin';
  }
  if (z > 25.5) {
    return 'Highway & Frontage Approach';
  }
  if (z >= 8.35 && z < 18.0 && x > -10.0 && x < 12.2) {
    return 'Main Entrance Plaza & Porte-Cochere';
  }
  return 'Green Valley Grounds';
}
