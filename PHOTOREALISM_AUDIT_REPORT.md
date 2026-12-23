# GREEN VALLEY RESIDENCES — Photorealism & Performance Audit Report

**Date:** December 12, 2026  
**Project Blend Audited (Read-Only):** `GREEN_VALLEY_RESIDENCES/01_BLEND_FILES/GREEN_VALLEY_RESIDENCES.blend` (Blender `5.3.0`)  
**Browser App Audited:** `GREEN_VALLEY_RESIDENCES/WEB_APPLICATION/` + `GREEN_VALLEY_RESIDENCES/EXPORTS/*.glb`

> **Inspection Note:** `blender-mcp` tool declarations were not attached in this runtime turn, so inspection was executed in strict read-only mode via Blender `5.3.0 --background` CLI directly on `GREEN_VALLEY_RESIDENCES.blend` alongside inspection of the exported `.glb` files and `WEB_APPLICATION/src/`. Zero objects, materials, geometry, or project files were modified.

---

## Executive Root Cause: Why the Scene Looks Cartoon-Like / Low-Detail

The audit revealed **four concrete technical causes**:

1. **100% Missing UV Maps (`9,165 / 9,165` meshes have `uv_layers = 0`) & Zero Image Textures (`0 / 102` materials use `TEX_IMAGE`)**:  
   All `102` materials either rely on Blender-only procedural shaders (`26` materials using `TEX_COORD -> MAPPING -> TEX_NOISE -> VALTORGB + BUMP`) or flat single-color Principled BSDF RGB values (`76` materials). When exported to `.glb` for Three.js, **Blender's glTF 2.0 exporter strips procedural Noise/ColorRamp/Bump nodes**, leaving uniform flat-colored cartoon surfaces in the browser.
2. **Zero Edge Bevels (`0` Bevel modifiers) & Predominantly Flat-Shaded Box Primitives (`8,968 / 9,165` meshes)**:  
   Architectural columns, slabs, mullions, curbs, benches, and furniture are mostly un-beveled `8`-vertex / `6`-poly cubes (`smooth_pct = 0%`). Sharp 90° edges catch zero specular edge highlights, producing a synthetic block look.
3. **Low-Poly Sphere/Cone Vegetation**:  
   Trees are `320`-tri smoothed icosphere blobs (`GARD_Tree_01_Canopy`) atop `28`-tri cylinders (`GARD_Tree_01_Trunk`); bushes are `80`-tri spheres; flowers (`GARD_Flower_1_1`) are `20`-tri flat-shaded icosahedrons.
4. **Basic Sky & Real-Time Browser Lighting/Post-Processing**:  
   No external HDRI sky/cloud dome (`World` uses procedural `HOSEK_WILKIE` `ShaderNodeTexSky`), and `WEB_APPLICATION` (`SceneEnvironment.tsx`) lacks real HDRI IBL reflections, Screen-Space Ambient Occlusion (SSAO/N8AO), contact shadows, and subtle post-processing grading.

---

## Phase 1 & 3 — Scene & Performance Inventory (Observed Metrics)

| Metric | Observed Value | Notes |
|---|---|---|
| Total Scene Objects | `9,397` | Includes exterior, 20 apartments, 50 lights, 61 cameras |
| Unique Mesh Data-Blocks | `928` | Heavy instancing already kept unique geometry small |
| Unique Vertices / Triangles | `18,963` verts / `33,100` tris | Very low geometric detail budget |
| Instanced Scene Triangles | `174,720` tris | Extremely light even with all 20 floors loaded |
| Meshes Without UV Layers | `9,165` (`100%`) | Blocks normal/roughness/albedo UV textures |
| Flat-Shaded Meshes | `8,968` (`97.8%`) | No micro-bevels or weighted normals |
| Bevel / Subsurf Modifiers | `0` Bevel / `0` Subsurf | Pure hard box edges on hero architecture |
| Total Materials | `102` (`26` procedural, `76` flat) | Zero `TEX_IMAGE` nodes; `2` unused image buffers (`Render Result`, `Viewer Node`) |
| Exported Exterior GLBs (`EXPORTS/`) | `6` files, `954,240` bytes (`~0.91 MB`) | Draco-compressed (`exterior_site_garden.glb` `456 KB`, `building_exterior.glb` `214 KB`, etc.) |
| External Assets (`02_ASSETS/`, `03_TEXTURES/`, `TEXTURES/`) | `0` files | No external HDRIs, PBR texture maps, foliage libraries, or human/car assets |

### Polygon Breakdown by Category
- `01_Site_Terrain`: `51` meshes, `20,516` tris (`ENV_Distant_Hills` `8,192` tris, `ENV_Green_Fields` `3,200` tris)
- `02_Highway_Roads`: `121` meshes, `1,960` tris (`HWY_Asphalt_Main` `12` tris)
- `03_Boundary_Security`: `34` meshes, `408` tris
- `04_Building_Structure` + `ROOFTOP_SYSTEMS`: `432` meshes, `5,624` tris
- `05_Building_Facade`: `199` meshes, `3,312` tris (`12` tris per fascia/pier/louver)
- `06_Balconies`: `314` meshes, `12,048` tris
- `07_Windows_Doors`: `255` meshes, `10,032` tris
- `08_Lobby_Corridors_Lifts`: `86` meshes, `3,168` tris
- `10_Playground`: `10` meshes (additional assets) + pre-existing playground, `176` tris direct
- `11_Garden_Landscape`: `166` meshes, `11,436` tris
- `12_Parking_Vehicles`: `60` meshes, `~3,126` polys (`CAR01_Sedan_Body_Lower` `812` tris, `CAR01_Sedan_Wheel_FL` `92` tris)
- `09_Apartment_Interiors` / `13_Other`: `7,498` meshes, `106,040` tris (across 20 units)

**Browser Performance Assessment:** At `~57K` exterior triangles and `< 1 MB` GLB payload, the current browser app runs far below WebGL performance limits (`300K–800K` tris feasible with instancing + KTX2 textures), leaving huge GPU headroom for PBR maps, beveled hero geometry, foliage cards, and post-processing.

---

## Phase 2 — 10-Category Visual Quality Audit

### 1. Building Architecture (`04–08`)
- **Current Quality:** Clean modular proportions and floor alignment (10 floors + grand canopy + pergola), but visually boxy at close range.
- **Main Visual Problems:** Zero chamfer/bevel edges on piers, balcony slabs, mullions, parapets, and louver fins; coplanar facade seams lack panel reveal depth/grout lines; interior rooms visible through windows look flat under basic browser shading.
- **Required Improvements:** Add architectural chamfering (`0.015–0.025 m` bevels + weighted normals), crisp facade panel reveals/expansion joints, detailed metal coping/drainage flashing, and realistic window mullion depth.
- **Recommended Blender Techniques:** Box-projected UVs (`Smart UV` / `Cube Project`), non-destructive `BEVEL` (2 segments, angle-limit `30°`) + `WeightedNormal` modifier on shared linked mesh data-blocks, baked tileable PBR travertine/concrete/timber maps.
- **External Assets Required:** High-res (`2K`) seamless travertine, fluted oak timber, brushed bronze, and architectural concrete PBR sets (`Albedo`, `Normal`, `Roughness`, `AO`).

### 2. Terrain Realism (`01_SITE_TERRAIN`)
- **Current Quality:** Smooth height-varied green hills (`ENV_Distant_Hills`) and flat `ENV_Green_Fields` / `SITE_Lawn_Main`.
- **Main Visual Problems:** Uniform smooth green shading with zero soil/grass transition, no rock/cliff stratification, no micro-elevation displacement or grass blade variation, sharp transition where lawn meets boundary/curbs.
- **Required Improvements:** Real layered grass/meadow PBR maps + vertex-color blend (lush manicured turf inside property -> wild meadow grass & soil/rock patches on hills), subtle lawn micro-undulation, edge soil/mulch borders.
- **Recommended Blender Techniques:** UV-map terrain planes + bake multi-scale procedural/image grass-clover-soil textures (`2K`) + normal/roughness maps; scatter instanced grass tufts near foreground garden/curbs (`InstancedMesh` in Three.js).
- **External Assets Required:** Seamless lawn grass, wild meadow, garden soil, and distant hill PBR texture sets (`2K`).

### 3. Road Realism (`02_HIGHWAY_AND_ROADS`)
- **Current Quality:** Accurate lane geometry, sidewalks, median, curbs, signage, and streetlights, but `12`-tri boxes with lost procedural noise in `.glb`.
- **Main Visual Problems:** Smooth flat charcoal grey plastic road surface, painted lane lines look crisp/hovering with no weathered roughness break-up, zero tire wear / aggregate grain / stormwater drainage grates / curb bevels.
- **Required Improvements:** High-detail asphalt aggregate normal + roughness variation, subtle wheel-track darkening, textured interlocking concrete pavers on sidewalks/driveway apron, chamfered concrete curbs with joint seams.
- **Recommended Blender Techniques:** World-scale UV tiling across road/sidewalk slabs; bake Cycles procedural asphalt aggregate + tar crack + roughness map (`1K–2K`) or apply seamless asphalt & paver PBR sets; `BEVEL` curbs.
- **External Assets Required:** Seamless asphalt PBR (`Albedo/Normal/Roughness`), concrete paver block PBR, and road signage decal texture (`Speed Limit`, pedestrian crossing).

### 4. Vegetation Realism (`12_GARDEN_AND_LANDSCAPE`)
- **Current Quality:** Stylized low-poly canopy spheres (`320` tris), cylinder trunks, sphere bushes (`80` tris), and 20-tri geometric flower icosahedra (`GARD_Flower_*`).
- **Main Visual Problems:** #1 contributor to the "cartoon look" — lollipop trees, smooth plastic foliage, flat faceted gem-like flowers.
- **Required Improvements:** Multi-branched organic trees (palm/neem/gulmohar/ornamental varieties suited to an Indian luxury residence) with bark textures and alpha-masked leaf clusters; natural organic shrub clusters and multi-petal flower clumps replacing icosahedra.
- **Recommended Blender Techniques:** Alpha-tested leaf cards (`AlphaMode: MASK` in glTF for crisp WebGL sorting without transparency artifacts!), bark UV cylinder unwrap + `Normal` map, geometry instancing (`InstancedMesh` in R3F) to render dense foliage at 60 FPS.
- **External Assets Required:** Realistic low/mid-poly tree & shrub library (`.blend`/`.glb` — e.g. Poly Haven / Botaniq / architectural vegetation packs with alpha leaf cards) + bark/leaf textures.

### 5. Material Quality (`102` Materials)
- **Current Quality:** Well-named and logically structured PBR material slots (`MAT_Lux_Travertine_Stone`, `MAT_Lux_Warm_Timber`, `MAT_Asphalt`, etc.).
- **Main Visual Problems:** Zero image textures (`0` `TEX_IMAGE`), `26` Cycles procedural graphs break on `.glb` export, and `76` materials lack any surface micro-detail/roughness breakup (`Roughness` is a constant scalar).
- **Required Improvements:** Convert all hero architectural/landscape materials to genuine UV-mapped PBR (`BaseColor` + `Normal` + `ORM` packed `Occlusion/Roughness/Metallic` maps compatible with glTF 2.0) or bake Blender's Cycles procedural shaders into `1K–2K` texture maps per material.
- **Recommended Blender Techniques:** Batch UV-unwrap (`Cube Projection` in real-world meters) + Cycles texture baking (`DIFFUSE`, `ROUGHNESS`, `NORMAL`) OR relink `TEX_IMAGE` PBR maps (`sRGB` for Color, `Non-Color` for Normal/Roughness).
- **External Assets Required:** Core PBR texture pack (Travertine, Architectural Concrete, Fluted Oak/Walnut, Italian Marble, Brushed Bronze, Anodized Aluminium, Asphalt, Paver Stone, Grass, Soil, Bark, Fabric, Tire Rubber).

### 6. Glass and Reflections (`MAT_Lux_Arch_Glass`, `MAT_Water_Pond`, `MAT_Gate_Glass`)
- **Current Quality:** Static alpha-tinted blue-grey glass (`Alpha = 0.38`, `Roughness = 0.025`); pond water is uniform teal (`Alpha = 1.0`, flat plane).
- **Main Visual Problems:** Glass lacks realistic Fresnel grazing reflections, sky reflection depth, and interior depth cues; pond water looks like painted blue plastic with no wave ripples or refraction.
- **Required Improvements:** Real HDRI environment cubemap reflections, crisp Fresnel response (`transmission` / `MeshPhysicalMaterial` with `ior = 1.5`, `reflectivity = 0.9`, subtle `envMapIntensity` in Three.js), animated normal-map water ripples (`uTime` UV offset in R3F) on pond water and double-sided balcony glass polish.
- **Recommended Blender Techniques:** Keep low roughness (`0.02–0.05`) + subtle tinted transparency; add pond water wave Normal map.
- **External Assets Required:** `2K–4K` `.hdr` / `.exr` golden-hour sky & landscape HDRI + seamless water ripple normal map.

### 7. Lighting and Shadows (World + `15_LIGHTING` + `SceneEnvironment.tsx`)
- **Current Quality:** Golden-hour `SUN_Architectural_Daylight` (`13.5°`) + `HOSEK_WILKIE` sky in Blender; basic `<directionalLight>` (`2048px`) + `<Environment>` Lightformers + distance fog in Three.js.
- **Main Visual Problems:** Browser shadows alias on `110 m × 110 m` frustum (`2048px` map = ~`5.4 cm`/texel across whole property); lack of ambient occlusion makes buildings look detached from sidewalks/lawns ("floating" contact look); no atmospheric sky dome or warm emissive bloom.
- **Required Improvements:** Equirectangular HDRI sky dome + IBL in Three.js, tight shadow frustum / Cascaded Shadow Maps (`CSM`) or contact shadows near eye-level player, SSAO/N8AO (`@react-three/postprocessing`), subtle ACES/AgX bloom for bollard/canopy/car LEDs.
- **Recommended Blender & R3F Techniques:** Bake architectural lightmaps/AO or add Three.js `<N8AO>` + `<Bloom mipmapBlur>` + `@react-three/drei` `<Sky>`/`<Environment files="...hdr">`.
- **External Assets Required:** High-dynamic-range Golden Hour HDRI (`2K–4K .exr`/`.hdr`) + optional Night Dusk HDRI.

### 8. Furniture and Environmental Assets (`PLAYGROUND`, `VEHICLES`, `LOBBY`, `APARTMENTS`)
- **Current Quality:** Custom low-poly playground equipment, 3 sculpted low-poly vehicles (`812`-tri shells, flat wheel discs), and simple box-based interior furniture (`LIV_Sofa_Base`, `MBED_Mattress`).
- **Main Visual Problems:** Vehicles lack recessed window seals, wheel-well depth, tire tread normals, interior silhouettes, and sharp body crease lines; playground equipment lacks curved tube bends/chains/hardware; garden planters & benches look angular.
- **Required Improvements:** Upgrade car meshes/materials (clearcoat paint, treaded tires, multi-spoke rims, recessed cabin/interior), bevel playground & bench timber/steel + stainless chain links, replace icosphere flower blobs with textured foliage/flowers, add exterior life details (signage graphics, planters with varied plants, bollard glass lenses).
- **Recommended Blender Techniques:** Smooth bevels + clearcoat (`Coat Weight`) on vehicle paint, UV-mapped wood/metal textures, instanced wheel/bench details.
- **External Assets Required:** High-quality photorealistic passenger cars (`.glb` / `.blend` optimized `< 30K` tris each) + realistic rigged residential characters (`14_HUMAN_CHARACTERS` remains empty).

### 9. Camera Quality (`16_CAMERAS` & FPS Web Camera)
- **Current Quality:** Well-organized architectural cameras (`STEP8`–`STEP11`) and smooth `1.67 m` eye-level Rapier capsule FPS camera (`fov: 62`, PointerLock).
- **Main Visual Problems:** WebGL camera lacks subtle head-bob dampened feel / realistic FOV (`48–52°` architectural lens feel vs wide `62°`), depth-of-field / exposure adaptation when stepping from bright sunlight into covered porte-cochere / lobby.
- **Required Improvements:** Architectural `50°` FOV with optional smooth sprint FOV easing, subtle camera tone/exposure transition between exterior & interior, subtle depth cues.
- **Recommended Techniques:** Dynamic `toneMappingExposure` smoothing per zone + `@react-three/postprocessing` effects.
- **External Assets Required:** None.

### 10. Browser Rendering Quality (`WEB_APPLICATION`)
- **Current Quality:** Clean TypeScript + R3F + Rapier physics + Draco decompression (`954 KB` initial load, fast 60 FPS).
- **Main Visual Problems:** Raw `<Canvas>` output with no post-processing pipeline (no AO, no selective bloom, no SMAA/MSAA tuning), procedural Blender shaders lost on export, `<Environment>` Lightformers lack real sky reflections.
- **Required Improvements:** Upgrade R3F rendering stack with `@react-three/postprocessing` (`N8AO`, `Bloom`, `ToneMapping`), real `.hdr` IBL + visible sky dome, `InstancedMesh` foliage/trees, KTX2/WebP compressed textures (`< 15–25 MB` total exterior texture budget), water shader/normal animation, and crisp `ShadowMap` / `CSM`.
- **Recommended Techniques:** Bake AO + procedural noise maps into texture atlases/PBR sets in Blender -> export with embedded/external WebP/PNG (`1K–2K`) -> use Three.js instancing and post-processing.
- **External Assets Required:** Same HDRI + PBR texture packs listed above; optionally `postprocessing` / `@react-three/postprocessing` packages in `WEB_APPLICATION` (deferred until upgrade phase).

---

## Phase 4 — Prioritized Photorealism Upgrade Roadmap (Awaiting Approval)

| Priority | Workstream | Visual Impact | Key Actions (Non-Destructive / Versioned Upgrade) |
|---|---|---|---|
| **P0 (Highest ROI)** | **UV Unwrap + Real PBR Texture Pipeline** | **Massive** — eliminates "flat plastic blocks" across all architecture, roads, terrain & wood | Batch-apply real-world-scale UVs (`Cube Projection`) to all `9,165` meshes; convert `26` broken procedural materials + key flat materials (`Travertine`, `Timber`, `Concrete`, `Asphalt`, `Marble`, `Grass`, `Soil`, `Pavers`) to real `1K–2K` PBR `BaseColor + Normal + Roughness + AO` maps so GLB export retains full surface realism. |
| **P1 (Immediate Realism)** | **Replace Primitive Vegetation (`Trees`, `Bushes`, `Flowers`)** | **Massive** — removes "toy / cartoon" look across entire garden & hills | Replace sphere canopies & icosahedron flowers with natural branched tree models + alpha-cutout leaf cards, bark textures, grass tufts, and multi-petal flowering planters; render via Three.js `InstancedMesh` for 60 FPS. |
| **P1** | **HDRI Sky + Browser Lighting & Post-Processing (`N8AO`, `CSM`, `Bloom`)** | **High** — grounds every object with realistic contact shadows & glass reflections | Replace flat `<color>` sky & boxy Lightformers with Golden-Hour `.hdr` sky dome + IBL; add Three.js `N8AO` ambient occlusion, tight/cascaded shadow maps (`4K` or `CSM`), `Bloom` on sconces/bollards/headlights, and animated pond water ripples. |
| **P2** | **Architectural Micro-Bevels & Facade Detailing** | **High** — catches natural sun rim highlights along columns, balconies, curbs & furniture | Apply `1.5–2.5 cm` `Bevel` + `WeightedNormal` to shared building/facade/curb/interior mesh data-blocks and add subtle panel seam / coping detail without changing building design. |
| **P2** | **Hero Assets Polish (`Vehicles`, `Playground`, `Signage`)** | **Medium-High** — upgrades close-up street & garden realism | Add clearcoat paint, tire tread normals, interior cabin depth, and crisp signage textures (`GREEN VALLEY RESIDENCES` & street signs); refine playground stainless chains & rubber EPDM texture. |
| **P3** | **Interior & Exterior Asset Completion (External Pack Optional)** | **High for Interior & Lifestyle** | Supply external `.glb`/`.blend` rigged residents (`14_HUMAN_CHARACTERS`) and high-detail parked cars if photoreal human/auto closeups are required in Step 10/11/12. |

---

*Status: Read-only audit complete. Awaiting your approval before creating backups and starting Priority P0/P1 implementation.*
