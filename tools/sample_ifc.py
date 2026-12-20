"""Author an original four-storey training model. No surveyed building data."""

import json, math
from pathlib import Path
import numpy as np
from ifcopenshell.api import (
    project,
    root,
    unit,
    geometry,
    context,
    aggregate,
    spatial,
    pset,
)
from bim import convert

f = project.create_file(version="IFC4")


def new(kind, name):
    return root.create_entity(f, ifc_class="Ifc" + kind, name=name)


project_obj = new("Project", "Aetherion / Demonstrator")
unit.assign_unit(f, length={"is_metric": True, "raw": "METERS"})
ctx = context.add_context(f, context_type="Model")
body = context.add_context(
    f,
    context_type="Model",
    parent=ctx,
    context_identifier="Body",
    target_view="MODEL_VIEW",
)


def child(parent, kind, name, z=0):
    obj = new(kind, name)
    aggregate.assign_object(f, products=[obj], relating_object=parent)
    mat = np.eye(4)
    mat[2, 3] = z
    geometry.edit_object_placement(f, product=obj, matrix=mat)
    return obj


site = child(project_obj, "Site", "Virtual site")
block = child(site, "Building", "Laboratory 04 / fictional")


def part(kind, name, x, y, z, w, d, h, **props):
    obj = new(kind, name)
    spatial.assign_container(f, products=[obj], relating_structure=storey)
    m = np.eye(4)
    m[:3, 3] = [x, y, Z + z]
    geometry.edit_object_placement(f, product=obj, matrix=m)
    if kind in ("PipeSegment", "Valve"):
        n = 16
        verts = [
            (
                w * i,
                d / 2 * (1 + math.cos(j * math.tau / n)),
                h / 2 * (1 + math.sin(j * math.tau / n)),
            )
            for i in [0, 1]
            for j in range(n)
        ]
        if h > w and h > d:
            verts = [(a * w / h, b, c * h / w) for c, b, a in verts]
            verts = [(x, d - y, z) for x, y, z in verts]
        elif d > w:
            verts = [(w - b * w / d, a * d / w, c) for a, b, c in verts]
        faces = [list(reversed(range(n))), list(range(n, 2 * n))] + [
            [j, (j + 1) % n, (j + 1) % n + n, j + n] for j in range(n)
        ]
    else:
        verts = [
            (a * w, b * d, c * h)
            for c in [0, 1]
            for a, b in [(0, 0), (1, 0), (1, 1), (0, 1)]
        ]
        faces = [
            [3, 2, 1, 0],
            [4, 5, 6, 7],
            [0, 1, 5, 4],
            [1, 2, 6, 5],
            [2, 3, 7, 6],
            [3, 0, 4, 7],
        ]
    rep = geometry.add_mesh_representation(
        f, context=body, vertices=[verts], faces=[faces]
    )
    geometry.assign_representation(f, product=obj, representation=rep)
    if props:
        group = pset.add_pset(f, product=obj, name="Lab")
        pset.edit_pset(f, pset=group, properties=props)
    return obj


for i, label in enumerate(
    ["01 · Lobby", "02 · Workplace", "03 · Research", "04 · Plant"]
):
    Z = i * 4.0
    storey = child(block, "BuildingStorey", label, Z)
    storey.Elevation = Z
    part("Slab", "Deck", 0, 0, 0, 24, 16, 0.24)
    for x in [0, 8, 16, 23.5]:
        for y in [0, 7.75, 15.5]:
            part("Column", "RC column", x, y, 0.24, 0.5, 0.5, 3.76)
    for x in [0, 23.8]:
        part("Wall", "End wall", x, 0.5, 0.24, 0.2, 15, 3.76)
    for y in [0, 15.84]:
        for x in [0.5, 8.5, 16.5]:
            part("Plate", "Glass", x, y, 0.24, 7, 0.16, 3.76)
    for x in [6.9, 12.6]:
        part("Wall", "Service core", x, 9, 0.24, 0.19, 6, 3.76)
    part("Wall", "Service core", 6.9, 14.9, 0.24, 5.9, 0.2, 3.76)
    if i < 3:
        for x in [2, 9, 16]:
            for y in [2, 5]:
                part("Furniture", "Work bench", x, y, 0.24, 4, 1, 0.82)
        for x in [3, 14, 20]:
            for y in [2, 5, 8, 10]:
                part(
                    "AirTerminal",
                    "Supply diffuser",
                    x - 0.12,
                    y,
                    2.91,
                    0.89,
                    0.91,
                    0.14,
                    Flow_m3h=275,
                )
            part(
                "DuctSegment",
                "Branch duct",
                x,
                2,
                3.05,
                0.64,
                10,
                0.39,
                Airflow_m3h=1100,
            )
        part("DuctSegment", "Supply duct", 2, 12, 3, 20, 1, 0.57, Airflow_m3h=3300)
    else:
        for j, x in enumerate([2, 10, 18]):
            part(
                "UnitaryEquipment",
                f"AHU-0{j + 1}",
                x,
                2,
                0.24,
                4,
                3,
                2.25,
                Power_kW=12 + 2 * j,
                Supply_C=16,
                Airflow_m3h=4600 + 500 * j,
            )
            for j2 in range(8):
                part(
                    "Damper",
                    "Inlet blade",
                    x + 1.58,
                    1.89,
                    0.68 + j2 * 0.17,
                    2.18,
                    0.12,
                    0.075,
                )
            part("Controller", "Drive panel", x + 0.18, 1.85, 0.47, 1.02, 0.16, 1.62)
            for k in range(2):
                a = x + 0.42 + 0.56 * k
                part(
                    "PipeSegment",
                    "Pump riser",
                    a,
                    9.24 + k * 0.45,
                    1.47,
                    0.17,
                    0.17,
                    1.28 + 0.45 * k,
                )
                part(
                    "Valve",
                    "Isolation valve",
                    a - 0.065,
                    9.175 + k * 0.45,
                    1.84,
                    0.3,
                    0.3,
                    0.34,
                )
                part("PipeSegment", "Feed", a, 4.9, 2.67 + 0.45 * k, 0.17, 4.43, 0.17)
                part(
                    "PipeSegment",
                    "Coil inlet",
                    a,
                    4.87,
                    2.49,
                    0.17,
                    0.17,
                    0.25 + 0.45 * k,
                )
            part("DuctSegment", "Air supply", x + 1.3, 5, 1.12, 1.4, 3, 1)
            part("Pump", f"P-0{j + 1}", x, 9, 0.24, 1.65, 1.1, 1.23, Power_kW=3.7)
            part(
                "Sensor",
                "Temperature",
                x + 0.3,
                1.79,
                1.6,
                0.45,
                0.075,
                0.32,
                Design_C=24,
            )
        part("DuctSegment", "Air header", 2, 8, 1.12, 20, 1, 1)
    for k in range(2):
        part(
            "PipeSegment",
            ["CHW supply", "CHW return"][k],
            0.5,
            9.2 + 0.45 * k,
            2.63 + 0.45 * k if i == 3 else 2.63,
            23,
            0.25,
            0.25,
            Design_C=7 + 5 * k,
        )
f.write("data/Lab04.ifc")
payload = convert(Path("data/Lab04.ifc").read_bytes())
print(len(payload["objects"]), payload["skipped"])
Path("data/bim.json").write_text(json.dumps(payload, separators=(",", ":")))
