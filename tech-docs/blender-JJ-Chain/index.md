---
layout: dot-doc
title: Rendering Josephson-junction chains in Blender
description: Josephson-junction chains with realistic Dolan-bridge junctions, rendered in Blender from Python.
thumbnail: /tech-docs/blender-JJ-Chain/JJ_Chain_2026.png
permalink: /tech-docs/blender-JJ-Chain/
---

# Rendering Josephson-junction chains in Blender

![Two Josephson-junction chains rendered in Blender](/tech-docs/blender-JJ-Chain/JJ_Chain_2026.png)

Two parallel junction chains (the superinductance of a fluxonium), joined at one end by a junction,
rendered in Blender from a small Python package. Each junction is drawn the way it is made: a
**Dolan bridge**, where a second aluminum layer climbs onto one island, drops into the gap and climbs
onto the next.

## How the geometry is built

- **Layer 1, the islands:** plain cuboids.
- **Layer 2, the bridges:** one closed mesh per junction. Its bottom surface follows a
  double-sigmoid profile: it sits on top of the islands where it overlaps them and drops to the
  substrate in the gap. The top surface is the bottom offset by the layer thickness, with side walls
  and end caps, so it renders without a Solidify modifier. `steepness` sets how sharp the steps are.
- **The chain:** `JJChain3D` places islands and bridges along a line at any angle, from a small
  dimensions record (`length`, `width`, `island_len`, `gap`, `overlap`). Layer thickness is
  exaggerated (`LAYER_H`) so the steps read at chip scale.
- **Materials:** two slightly different aluminum materials keep the two layers distinguishable. The
  material helper sets either `Specular` or `Specular IOR Level`, so it runs in Blender 3.6 and 4.x.

## The Dolan-bridge mesh

```python
def create_dolan_bridge(
    location,
    total_length,
    width,
    h_step,
    thickness,
    overlap_len,
    name="DolanBridge",
    material=None,
    steepness=15,
    rotation_euler=(0, 0, 0),
    res_x=120,
):
    """
    A closed-mesh thin-film strip whose bottom surface follows a
    double-sigmoid profile and whose top surface is offset by
    *thickness* above it.

    Physical picture (Dolan bridge):
      - The bridge is the *second* deposited aluminium layer.
      - Where it overlaps an island (first layer, height *h_step*),
        the bridge bottom sits at ``z = h_step`` and its top at
        ``z = h_step + thickness``.
      - In the gap between islands, the bridge bottom sits on the
        substrate at ``z = 0`` and its top at ``z = thickness``.
      - Two sigmoid ramps connect those levels.

    The mesh is fully closed (bottom face strip, top face strip,
    two side walls, two end-caps) so it renders correctly without
    any Solidify modifier.

    Parameters
    ----------
    total_length : float
        Full X extent of the bridge (gap + 2 × overlap).
    width : float
        Y extent.
    h_step : float
        Height of the bottom electrodes the bridge climbs onto.
    thickness : float
        Thickness of this (second) deposited layer.
    overlap_len : float
        How far the bridge extends onto each island.
    steepness : float
        Sigmoid sharpness.
    """
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()

    xs = np.linspace(-total_length / 2, total_length / 2, res_x)
    left_step = -total_length / 2 + overlap_len
    right_step = total_length / 2 - overlap_len

    def sigmoid_z(x):
        """Bottom-surface Z: h_step on islands, 0 in gap."""
        s_left = 1 / (1 + math.exp(steepness * (x - left_step)))
        s_right = 1 / (1 + math.exp(-steepness * (x - right_step)))
        return h_step * (s_left + s_right)

    # Build four rows of vertices per x-slice:
    #   bottom-left, bottom-right, top-left, top-right
    bot_rows = []   # (v_bl, v_br)
    top_rows = []   # (v_tl, v_tr)
    hy = width / 2
    for x in xs:
        zb = sigmoid_z(x)
        zt = zb + thickness
        v_bl = bm.verts.new((x, -hy, zb))
        v_br = bm.verts.new((x,  hy, zb))
        v_tl = bm.verts.new((x, -hy, zt))
        v_tr = bm.verts.new((x,  hy, zt))
        bot_rows.append((v_bl, v_br))
        top_rows.append((v_tl, v_tr))

    bm.verts.ensure_lookup_table()
    n = len(xs)
    for i in range(n - 1):
        bl0, br0 = bot_rows[i]
        bl1, br1 = bot_rows[i + 1]
        tl0, tr0 = top_rows[i]
        tl1, tr1 = top_rows[i + 1]
        # bottom face (normal down)
        bm.faces.new((bl0, br0, br1, bl1))
        # top face (normal up)
        bm.faces.new((tl0, tl1, tr1, tr0))
        # left side wall (y = -hy, normal -Y)
        bm.faces.new((bl0, bl1, tl1, tl0))
        # right side wall (y = +hy, normal +Y)
        bm.faces.new((br0, tr0, tr1, br1))

    # end caps
    bl0, br0 = bot_rows[0]
    tl0, tr0 = top_rows[0]
    bm.faces.new((bl0, tl0, tr0, br0))     # left end
    bl_n, br_n = bot_rows[-1]
    tl_n, tr_n = top_rows[-1]
    bm.faces.new((bl_n, br_n, tr_n, tl_n)) # right end

    bm.to_mesh(mesh)
    bm.free()

    obj.location = location
    obj.rotation_euler = rotation_euler

    if material:
        obj.data.materials.append(material)
    return obj
```

## The chain component

```python
class JJChain3D:
    """
    A linear Josephson-junction chain rendered with realistic
    Dolan-bridge geometry.

    Each unit cell:
      1. **Bottom island** — thick aluminum cuboid (Layer 1).
      2. **Bridge** — narrow sigmoid-profiled strip (Layer 2) that
         climbs up from the substrate, overlaps the next island,
         dips into the gap, and overlaps the previous island.

    Parameters
    ----------
    dims : JJChainDims
        ``length``, ``width``, ``island_len``, ``gap``, ``overlap``.
    """

    def __init__(self, dims):
        self.dims = dims
        self.mat_island = get_material("aluminum")
        self.mat_bridge = get_material("aluminum2")

    def place(self, location=(0, 0, 0), angle_deg=0.0, name_prefix="JJ"):
        """
        Build the chain at *location* (x, y, z) rotated by *angle_deg*
        around Z.  The chain extends along the local +X direction.
        """
        d = self.dims
        unit = d.island_len + d.gap
        n_cells = int(d.length / unit)
        total_len = n_cells * unit + d.island_len

        lx, ly, lz = location
        rot_z = _rad(angle_deg)
        h = LAYER_H

        # ── islands (layer 1) ──
        x_cursor = 0.0
        for i in range(n_cells + 1):
            cx_local = x_cursor + d.island_len / 2
            cx, cy = _rot2d(cx_local, 0, rot_z)

            create_cuboid(
                (lx + cx, ly + cy, lz + h / 2),
                (d.island_len / 2, d.width / 2, h / 2),
                name=f"{name_prefix}_Island_{i}",
                material=self.mat_island,
                rotation_euler=(0, 0, rot_z),
            )
            x_cursor += unit

        # ── bridges (layer 2): same thickness h ────────────────────────
        bridge_w = d.width * BRIDGE_W_FRAC
        x_cursor = 0.0
        for i in range(n_cells):
            bridge_len = d.gap + 2 * d.overlap
            gap_centre_x = x_cursor + d.island_len + d.gap / 2
            bx, by = _rot2d(gap_centre_x, 0, rot_z)

            create_dolan_bridge(
                (lx + bx, ly + by, lz),
                total_length=bridge_len,
                width=bridge_w,
                h_step=h - 0.05,  # penetrate into island to avoid z-fighting
                thickness=h,
                overlap_len=d.overlap,
                name=f"{name_prefix}_Bridge_{i}",
                material=self.mat_bridge,
                steepness=SIGMOID_STEEP,
                rotation_euler=(0, 0, rot_z),
            )

            x_cursor += unit

        return total_len
```

## The scene: two chains, a connecting junction, substrate, camera and light

Run inside Blender (`blender --python test_jj_chain_3d.py`). `create_cuboid`, `create_half_bridge`
and `get_material` are small helpers in the same package (a cuboid, a one-sided bridge, and the
material table).

```python

"""
Test: render two parallel JJ chains connected at one end by a
Josephson junction (island bar + half-bridge overlap).

Run inside Blender (via the Blender Development extension or
  blender --python test_jj_chain_3d.py
).
"""

import sys
import os
import bpy
import math

# ── path setup ──────────────────────────────────────────────────────────
project_root = "/path/to/blender_scripts"  # folder holding visualization/ and visualization_3d/
if project_root not in sys.path:
    sys.path.append(project_root)

# Force-reload so edits are picked up without restarting Blender
import importlib
import visualization_3d.primitives as _p
import visualization_3d.components as _c
importlib.reload(_p)
importlib.reload(_c)

from visualization_3d.primitives import (
    clear_scene, get_material, create_cuboid, create_half_bridge,
)
from visualization_3d.components import JJChain3D, LAYER_H, BRIDGE_W_FRAC, SIGMOID_STEEP
from visualization.styles import JJChainDims


def test_dual_chain():
    clear_scene()

    # ── dimensions ──────────────────────────────────────────────────────
    dims = JJChainDims(gap=3)
    h = LAYER_H
    sep = 15.0          # Y distance between two chain centre-lines
    y1 = -sep / 2       # chain 1 centre-line
    y2 =  sep / 2       # chain 2 centre-line
    delta = dims.overlap # how far the island bar extends past midpoint
    conn_width = dims.width  # connector bar width (same as chain)

    # ── two parallel chains along +X ───────────────────────────────
    chain = JJChain3D(dims)
    total_len = chain.place(location=(0, y1, 0), angle_deg=0,
                            name_prefix="ChainA")
    chain.place(location=(0, y2, 0), angle_deg=0,
                name_prefix="ChainB")

    # ── connector at x = x_end ─────────────────────────────────────
    # The connector joins the two chains at x_end + width/2.
    #
    # Piece 1 (Layer 1 island): runs along Y from y1 - w/2
    #   past the midpoint by delta.
    # Piece 2 (Layer 2 half-bridge): runs along Y from y2 + w/2
    #   down to the midpoint.  Its wing climbs onto the island bar.

    x_end = total_len  # right-hand edge of both chains
    cx = x_end + conn_width / 2   # x position of both connector pieces
    y_bot = y1 - conn_width / 2   # bottom edge of connector
    y_top = y2 + conn_width / 2   # top edge of connector
    y_mid = (y1 + y2) / 2

    # --- Piece 1: island bar (Layer 1) ---------------------------------
    # From y_bot to y_mid + delta
    bar_len = (y_mid + delta) - y_bot
    bar_cy = y_bot + bar_len / 2
    create_cuboid(
        (cx, bar_cy, h / 2),
        (conn_width / 2, bar_len / 2, h / 2),
        name="Conn_Island",
        material=get_material("aluminum"),
    )

    # --- Piece 2: half-bridge (Layer 2) --------------------------------
    # From y_top down to y_mid
    hb_len = y_top - y_mid
    hb_cy = y_mid + hb_len / 2
    bridge_w = conn_width * BRIDGE_W_FRAC
    # Rotate -90° about Z so local +X → -Y (wing points toward y_mid).
    create_half_bridge(
        (cx, hb_cy, 0),
        total_length=hb_len,
        width=bridge_w,
        h_step=h,
        thickness=h,
        overlap_len=delta,
        name="Conn_HalfBridge",
        material=get_material("aluminum2"),
        steepness=SIGMOID_STEEP,
        rotation_euler=(0, 0, -math.pi / 2),
    )

    # ── substrate ───────────────────────────────────────────────────
    margin = 10
    create_cuboid(
        (total_len / 2 + conn_width / 2, 0, -1.0),
        ((total_len + conn_width + 2 * margin) / 2,
         (sep + dims.width + 2 * margin) / 2,
         1.0),
        name="Substrate",
        material=get_material("substrate"),
    )

    # ── camera + light ──────────────────────────────────────────────
    bpy.ops.object.select_all(action="DESELECT")
    cam_x = total_len / 2
    cam_y = -total_len * 0.55
    cam_z = total_len * 0.40
    bpy.ops.object.camera_add(
        location=(cam_x, cam_y, cam_z),
        rotation=(1.1, 0, 0),
    )
    bpy.context.scene.camera = bpy.context.object

    bpy.ops.object.light_add(type="SUN",
                             location=(cam_x, 0, total_len * 0.6))
    bpy.context.object.data.energy = 4

    print(f"Dual JJ Chain test complete — {total_len:.0f} units long, "
          f"sep={sep}, delta={delta}.")


test_dual_chain()
```
