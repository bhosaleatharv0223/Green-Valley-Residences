# GREEN VALLEY RESIDENCES — Hardware, Optimization & Memory Audit

**Date:** December 12, 2026  
**Project Blend Audited (Read-Only):** `GREEN_VALLEY_RESIDENCES/01_BLEND_FILES/GREEN_VALLEY_RESIDENCES.blend` (Blender `5.3.0`)

---

## 1. System Hardware & Compute Profile (Measured)
- **Processor:** `13th Gen Intel(R) Core(TM) i5-1334U` (`12` logical threads)
- **System Memory:** `15.75 GB` total physical RAM (`0.59 GB` free while background dev tools/IDE were active during inspection — requires closing unused apps & careful RAM budgeting before heavy Cycles renders)
- **Graphics / Compute:** Intel Integrated Graphics (`shared system memory`, zero dedicated NVIDIA/AMD VRAM). Cycles GPU probe reported `CUEW initialization failed`, confirming **CPU Cycles** is required.

---

## 2. Scene Complexity & Most Demanding Assets (Observed)
- **Scene Totals:** `9,397` objects | `928` unique mesh data-blocks | `18,963` unique verts / `33,100` unique tris | `174,720` instanced tris | `102` materials | `0` image textures (`2` internal Viewer/Render buffers only).
- **Base Blender Load Memory (`scene.statistics`):** **`209.6 MiB`** (lightweight due to linked datablock instancing across `APT_101..APT_1002`: `338` shared datablocks per apartment).
- **Top Demanding Collections / Meshes:**
  1. **`11_APARTMENT_INTERIORS` (`APT_101`–`APT_1002` + Template):** `7,000` objects, `106,040` instanced tris (`~60%` of scene triangles, `~74%` of object count — including `LIB_DinChair_Legs` × 120 users = `5,760` tris and `LIB_DinChair_Seat` × 120 = `2,880` tris). Loaded in memory even for exterior/garden shots unless disabled per render pass.
  2. **`01_SITE_TERRAIN` (`51` meshes, `20,516` tris):** Driven primarily by `ENV_Distant_Hills_Mesh` (`4,225` verts / `8,192` tris) and `ENV_Green_Fields_Mesh` (`1,681` verts / `3,200` tris).
  3. **Vegetation (`12_GARDEN_AND_LANDSCAPE`):** `LIB_Tree_B_Canopy_Mesh` (`320` tris × `24` users = `7,680` tris), `LIB_Tree_A_Canopy_Mesh` (`320` tris × `22` users = `7,040` tris), `LIB_Bush_Mesh` (`80` tris × `30` users = `2,400` tris).
  4. **Tower Architecture (`05–08`):** `LIB_Column_Typ_Mesh.001` (`240` users, `2,880` tris), `WIN_*` curtain frames (`7,752+` tris), `BAL_*` railings/slabs (`12,048` tris).

---

## 3. Existing Render, Lighting & Material Configurations
- **Active Render Config:** `CYCLES`, `device: CPU`, `samples: 16`, `OPENIMAGEDENOISE`, `use_adaptive_sampling: True` (`threshold = 0.025`), `max_bounces = 6` (`diffuse = 3`, `glossy = 4`, `transmission = 6`), `AgX`, `exposure = -0.10`, `1280 × 720`, `24 FPS`, frames `1–3600`.
- **Lighting Load:** `50` lights (`49` active, `1` hidden `Light`), **`31` shadow-casting lights** (`26` AREA, `18` POINT, `5` SPOT, `1` SUN). World uses procedural `HOSEK_WILKIE` `ShaderNodeTexSky` (`sun_elevation = 13.5°`, `Background Strength = 0.72`).
- **Material & UV Status:** `9,165 / 9,165` meshes lack UV maps (`uv_layers = 0`), `0` materials use `TEX_IMAGE` textures, `26` materials use Cycles-only procedural `Noise/Bump` (lost on WebGL GLB export), `76` materials are flat scalar RGB colors.

---

## 4. Memory Estimation (16 GB Shared RAM Budget)

| Component | Current Footprint | Target Upgraded Budget | Optimization Guardrail |
|---|---|---|---|
| Scene Graph & Unique Meshes | `209.6 MiB` base | `~300–450 MiB` | Strict **linked instancing** (`alt-D`/shared `ob.data`) for all upgraded trees, shrubs, flowers, furniture & facade bevels; **0 unlinked high-poly copies** |
| PBR Texture Maps (`BaseColor`, `Normal`, `ORM`) | `0 MiB` | **`~200–300 MiB`** (`~35–45` `1K` maps + `3–4` `2K` hero maps + `1` `2K` `.hdr`) | `1K` default (`~5.3 MiB`/map w/ mipmaps); pack AO+Roughness+Metallic into 1 **ORM texture**; **never** use `4K` maps (`~85 MiB` per map w/ mipmaps) |
| Cycles CPU BVH + Denoiser + Framebuffers | `~400–550 MiB` (`720p`) | **`~0.8–1.6 GB`** (`1280×720`) / **`~1.6–2.4 GB`** (`1080p–4K` still) | Toggle off invisible interior floor collections (`APT_201..APT_1002`) during exterior shots; keep `samples = 24–32` (`720p`) / `64–96` (`final still`) with `OpenImageDenoise` |
| WebGL Browser (`WEB_APPLICATION`) | `0.91 MB` GLBs | `< 15–20 MB` total exterior GLBs + WebP/PNG textures | Lazy load interiors per floor/unit; `<InstancedMesh>` for trees/bushes/tufts; `2048px` tight shadow frustum; **disable shadow maps** on minor decorative lights (`<= 3–4` shadow lights in EEVEE/WebGL) |

---

## 5. Hardware-Safe Execution Plan (Awaiting Approval)
1. **Backup First:** Copy untouched `.blend` checkpoint (`GREEN_VALLEY_RESIDENCES_PRE_PHOTOREAL_BACKUP.blend`) before any edit.
2. **Collection & Shadow Pruning:** Disable shadows on minor decorative/far fill lights (`< 4` shadow lights for EEVEE/WebGL), and organize per-shot View Layers / Collection visibility (`Exterior` vs `Interior APT_102`) so CPU Cycles skips hidden apartments during exterior renders.
3. **1K–2K UV + Packed ORM PBR Pipeline:** Add real-world `Cube Project` UVs to mesh data-blocks and convert hero architectural, road, terrain, and interior materials to `1K` (`2K` hero) glTF-compatible PBR image sets stored in `GREEN_VALLEY_RESIDENCES/TEXTURES/`.
4. **Instanced Branched Vegetation & Micro-Bevels:** Upgrade the 2 tree library archetypes + shrubs/flowers using shared mesh data-blocks (`24` + `22` instances) and alpha-masked leaf cards + `1.5 cm` micro-bevels (`BEVEL` angle-limited + weighted normals) without altering building layout or geometry design.
5. **Cycles `1280 × 720` Preview First + Browser Refresh:** Test individual exterior/lobby/apartment shots at `1280 × 720` on `CPU + OpenImageDenoise`, verify RAM stays well under budget, then re-export modular `.glb`s and upgrade `WEB_APPLICATION` (HDRI IBL, `N8AO`, subtle bloom, animated water ripples).

---

*Status: Strictly read-only hardware & project audit complete. Zero assets modified or rendered. Awaiting your approval to begin.*
