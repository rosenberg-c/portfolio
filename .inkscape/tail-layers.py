#!/usr/bin/env python3
"""Derive stationary building and transparent light layers from a tail SVG."""

import sys
from decimal import Decimal, InvalidOperation
from pathlib import Path
from xml.etree import ElementTree

SVG_NS = "http://www.w3.org/2000/svg"
ElementTree.register_namespace("", SVG_NS)


def layer_for(root, theme):
    for child in root:
        if child.tag == f"{{{SVG_NS}}}g" and child.get("id") == theme:
            return child
    raise ValueError(f"missing {theme!r} layer")


def clone_without_lights(group):
    clone = ElementTree.Element(f"{{{SVG_NS}}}g")
    for key, value in group.attrib.items():
        clone.set(key, value)
    for child in group:
        child_id = child.get("id") or ""
        if child.tag == f"{{{SVG_NS}}}g" and child_id.startswith("lights-"):
            continue
        clone.append(ElementTree.fromstring(ElementTree.tostring(child)))
    return clone


def cropped_view_box(source_root, units):
    parts = (source_root.get("viewBox") or "").replace(",", " ").split()
    if len(parts) != 4:
        raise ValueError("root viewBox must contain minX minY width height")
    try:
        min_x, min_y, width, height = (Decimal(part) for part in parts)
    except InvalidOperation as exc:
        raise ValueError("root viewBox must contain numeric values") from exc
    if not all(value.is_finite() for value in (min_x, min_y, width, height)) or width <= 0 or height <= 0:
        raise ValueError("root viewBox must have finite values and positive dimensions")
    if units <= 0:
        raise ValueError("SKYLINE_TAIL_HEIGHT must be positive")
    if units > height:
        raise ValueError(f"SKYLINE_TAIL_HEIGHT ({units}) exceeds source viewBox height ({height})")

    def number(value):
        return format(value.normalize(), "f")

    return f"{number(min_x)} {number(min_y + height - units)} {number(width)} {units}", number(width), units


def make_root(source_root, units):
    root = ElementTree.Element(f"{{{SVG_NS}}}svg")
    view_box, width, height = cropped_view_box(source_root, units)
    root.set("viewBox", view_box)
    root.set("width", width)
    root.set("height", str(height))
    for attr in ("shape-rendering",):
        value = source_root.get(attr)
        if value is not None:
            root.set(attr, value)
    root.set("preserveAspectRatio", "none")
    return root


def derive(source, theme, buildings_path, lights_path, units=50):
    tree = ElementTree.parse(source)
    root = tree.getroot()
    if root.tag != f"{{{SVG_NS}}}svg":
        raise ValueError("root must be an SVG element")
    layer = layer_for(root, theme)
    suffix = "-day" if theme == "day" else ""

    buildings_root = make_root(root, units)
    for depth in ("midground", "foreground"):
        group = layer.find(f"{{{SVG_NS}}}g[@id='city-{depth}{suffix}']")
        if group is not None:
            buildings_root.append(clone_without_lights(group))

    lights_root = make_root(root, units)
    lights_group = layer.find(f"{{{SVG_NS}}}g[@id='lights-foreground{suffix}']")
    if lights_group is None:
        container = layer.find(f"{{{SVG_NS}}}g[@id='city-foreground{suffix}']")
        if container is not None:
            lights_group = container.find(f"{{{SVG_NS}}}g[@id='lights-foreground{suffix}']")
    if lights_group is not None:
        lights_root.append(ElementTree.fromstring(ElementTree.tostring(lights_group)))

    ElementTree.indent(buildings_root, space="  ")
    ElementTree.indent(lights_root, space="  ")
    for path, root in ((buildings_path, buildings_root), (lights_path, lights_root)):
        ElementTree.ElementTree(root).write(path, encoding="utf-8", xml_declaration=False)
        with open(path, "rb") as handle:
            payload = handle.read()
        with open(path, "wb") as handle:
            handle.write(b'<?xml version="1.0" encoding="utf-8"?>\n')
            handle.write(payload)


def main(argv):
    if len(argv) not in (5, 6):
        raise SystemExit("usage: tail-layers.py THEME SOURCE BUILDINGS LIGHTS [HEIGHT]")
    theme, source, buildings, lights = argv[1], Path(argv[2]), Path(argv[3]), Path(argv[4])
    units = int(argv[5]) if len(argv) == 6 else 50
    if theme not in ("day", "night"):
        raise SystemExit("theme must be day or night")
    derive(source, theme, buildings, lights, units)


if __name__ == "__main__":
    try:
        main(sys.argv)
    except (ValueError, OSError, ElementTree.ParseError) as exc:
        raise SystemExit(f"tail-layers: {exc}")
