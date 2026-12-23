# Green Valley Residences — Interactive 3D Property Explorer

An interactive real-time 3D architectural visualization and first-person property walkthrough for **Green Valley Residences** — a 10-floor luxury residential development featuring **60 apartments** (`40 × 2 BHK` and `20 × 1 BHK`), double-height grand lobby, dual passenger elevators, staircases, landscaped surroundings, and a small-city masterplan.

---

## 1. Key Features

- **Aerial Masterplan Explorer**: Interactive orbit view of Tower A and the surrounding small-city neighborhood, roads, temple, garden, playground, and parking.
- **Interactive Flat Selection (Raycasting)**: Hover over any of the **60 apartments** (`TOWER_A_FLOOR_01_FLAT_01` – `TOWER_A_FLOOR_10_FLAT_06`) for subtle gold outline highlighting and a floating info card.
- **Tower / Floor / Type Filters**: Filter apartments by Tower, Floor (`01–10`), and Configuration (`1 BHK` / `2 BHK`).
- **Direct Hall Entry**: Click any flat and press **Explore This Home →** for a smooth 2.0-second cinematic curved camera flight directly into that apartment's **Hall** at human eye level (`1.65 m`).
- **Scroll-to-Explore Automatic Room Tour**:
  - **2 BHK (40 units):** `Hall → Kitchen → Master Bedroom → Bedroom 2`
  - **1 BHK (20 units):** `Hall → Kitchen → Bedroom`
  - Scroll down to advance, scroll up to reverse, or use the **← Prev Room** / **Next Room →** buttons.
- **First-Person WASD + Mouse Look**: Switch seamlessly between **Scroll to Explore** and free **WASD Walk** mode with Rapier physics collision detection.
- **Interactive Dual Passenger Elevators**: Functional lifts (`G` + Floors `1–10`) with sliding doors and in-cab floor selection panel.
- **Lighting Moods**: Switch between **Day**, **Blue Hour**, and **Night**.

---

## 2. Project Folder Structure

```text
GREEN_VALLEY_RESIDENCES/
├── 01_BLEND_FILES/
│   └── GREEN_VALLEY_RESIDENCES_ALL_1BHK_HALL_WASHROOMS_REMOVED.blend  # Final master Blender 5.3.0 file (Git LFS)
├── WEB_APPLICATION/
│   ├── public/
│   │   ├── draco/                  # Draco WASM mesh decoders (local, offline-safe)
│   │   ├── models/                 # GLB 3D models tracked via Git LFS
│   │   │   ├── GREEN_VALLEY_RESIDENCES_COMPLETE_SMALL_CITY.glb
│   │   │   ├── elevator_cab.glb
│   │   │   ├── elevator_door_leaf.glb
│   │   │   └── interactive_entrance.glb
│   │   └── previews/approved/      # Approved architectural preview PNGs
│   ├── src/
│   │   ├── components/             # Three.js / R3F scene, hover, tour, elevator & HUD components
│   │   ├── config/
│   │   │   ├── apartments.ts       # Exact 60-apartment IDs, metadata & entry coordinates
│   │   │   ├── roomWaypoints.ts    # Exact per-flat room waypoints (40×2BHK, 20×1BHK)
│   │   │   ├── elevator.ts         # Elevator physics & floor elevation specs
│   │   │   └── zones.ts            # Camera presets & zone detection
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── .env.example                # Safe placeholder environment variables
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
├── *.json / *.md / *.txt           # Architectural audit & completion reports
├── .gitattributes                  # Git LFS tracking for .blend, .glb, .gltf, .wasm
├── .gitignore
└── README.md
```

---

## 3. Technology Stack & Requirements

- **Frontend:** React 18, TypeScript, Vite 5, Tailwind CSS
- **3D Engine:** Three.js `0.169`, React Three Fiber `8.17`, `@react-three/drei`, `@react-three/rapier` (physics/collision)
- **3D Source Asset:** Blender `5.3.0` (`.blend` exported as Draco-compressed `.glb`)
- **Required Software:**
  - **Git** (`>= 2.40`)
  - **Git LFS** (`>= 3.0`) — **required** to download `.glb`, `.blend`, and `.wasm` files
  - **Node.js** (`>= 18.x LTS`, recommended `20.x LTS`) & **npm**

---

## 4. Client Laptop Setup Instructions (Windows)

Run these exact commands in **PowerShell** on a new Windows laptop:

```powershell
# 1. Install Git, Git LFS, and Node.js LTS (skip any already installed)
winget install --id Git.Git -e --source winget
winget install --id GitHub.GitLFS -e --source winget
winget install --id OpenJS.NodeJS.LTS -e --source winget

# Close and reopen PowerShell after installing, then enable Git LFS:
git lfs install

# 2. Clone the repository and download all 3D LFS assets
git clone https://github.com/bhosaleatharv0223/Green-Valley-Residences.git
cd Green-Valley-Residences
git lfs pull

# 3. Install frontend dependencies
cd WEB_APPLICATION
npm install

# 4. (Optional) Copy example environment file
copy .env.example .env

# 5. Start the local development server
npm run dev
```

Open the printed local URL in Chrome, Edge, or Brave (typically `http://127.0.0.1:5173/`).

### Production Build

```powershell
cd WEB_APPLICATION
npm run build
npm run preview
```

---

## 5. How to Use the 3D Experience

| Action | Control |
| --- | --- |
| Orbit Aerial Masterplan | Left-drag to rotate, Right-drag to pan, Scroll to zoom |
| Preview any Apartment | Hover mouse cursor over Tower A (floating dark-navy card shows Flat #, BHK, Floor, Facing) |
| Pin & Enter Apartment | Click any flat → click **Explore This Home →** (flies straight into that flat's Hall) |
| Filter Apartments | Bottom-left **Interactive Flat Finder** (`Tower`, `Floor 01–10`, `All / 1 BHK / 2 BHK`) |
| Scroll to Explore Rooms | Mouse Wheel **Down** (next room) / **Up** (previous room), or **← Prev Room / Next Room →** buttons |
| Free Walk Mode | Click **Return to WASD Walk**, then click canvas for Mouse Look (`WASD` to move, `Shift` to sprint, `ESC` to unlock cursor) |
| Return to Aerial View | Click **Exit Flat** |
| Fullscreen | Press `F` or click **Fullscreen (F)** |
| Lighting Mood | Top bar: **Day**, **Blue Hour**, **Night** |

---

## 6. Apartment Mapping & 3D Assets

- All **60 apartments** (`40 × 2 BHK` + `20 × 1 BHK`, Floors `01–10`) are uniquely mapped in `WEB_APPLICATION/src/config/apartments.ts` using IDs `TOWER_A_FLOOR_XX_FLAT_YY`.
- All room-to-room waypoints are stored per apartment in `WEB_APPLICATION/src/config/roomWaypoints.ts`.
- All 3D `.glb` models live locally inside `WEB_APPLICATION/public/models/` and are served from `/models/...` — no external laptop paths or cloud URLs are required.
- No API keys, database credentials, or backend services are required.

---

## 7. License & Delivery Notes

- Delivered as a self-contained client package.
- Large binary files (`.blend`, `.glb`, `.gltf`, `.wasm`) are stored via **Git LFS** (`.gitattributes`).
- Historical intermediate backup `.blend` files and local render archives are intentionally excluded via `.gitignore` to keep the repository fast and well within GitHub storage limits.
