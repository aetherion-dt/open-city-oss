"""Decode local IFC STEP into metre meshes. Run as a short-lived child process."""

import sys, json, math
import ifcopenshell as ifc
import ifcopenshell.geom as geom
from ifcopenshell.util.element import get_container, get_psets


def convert(raw):
    if not raw.lstrip().startswith(b"ISO-10303-21;"):
        raise ValueError("STEP")
    f = ifc.file.from_string(raw.decode("utf-8"))
    items = [
        e
        for e in f.by_type("IfcElement")
        if e.Representation and not e.is_a("IfcFeatureElement")
    ]
    if len(items) > 2800:
        raise ValueError("too many elements")
    settings = geom.settings()
    settings.set(settings.USE_WORLD_COORDS, True)
    objects = []
    vertices = 0
    for e in items:
        try:
            shape = geom.create_shape(settings, e)
            v = shape.geometry.verts
            idx = shape.geometry.faces
            if not v or not idx or not all(map(math.isfinite, v)):
                continue
            floor = get_container(e, ifc_class="IfcBuildingStorey")
            props = {}
            for key, group in get_psets(e).items():
                for name, value in group.items():
                    if (
                        name != "id"
                        and isinstance(value, (float, bool, int, str))
                        and len(props) < 20
                    ):
                        props[key[:50] + "." + name[:60]] = str(value)[:110]
        except Exception:
            continue
        vertices += len(v) // 3
        if vertices > 420000 or len(idx) > 1200000:
            raise ValueError("mesh budget")
        objects.append(
            dict(
                guid=e.GlobalId,
                label=e.Name or e.is_a(),
                kind=e.is_a(),
                floor=(floor.Name or "#" + str(floor.id())) if floor else "미분류",
                level=floor.Elevation or 0 if floor else 0,
                props=props,
                points=[round(x, 5) for x in v],
                faces=idx,
            )
        )
    if not objects:
        raise ValueError("empty model")
    return dict(schema=f.schema, objects=objects, skipped=len(items) - len(objects))


if __name__ == "__main__":
    import resource

    resource.setrlimit(resource.RLIMIT_CPU, (28, 30))
    try:
        result = convert(sys.stdin.buffer.read())
        sys.stdout.write(json.dumps(result, separators=(",", ":"), allow_nan=False))
    except Exception:
        sys.exit(2)
