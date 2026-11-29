#!/usr/bin/env python3
"""Crop an SVG tail or build a repeating, offset-light tail sprite."""

import copy
import hashlib
import re
import sys
from decimal import Decimal, InvalidOperation
from pathlib import Path
from xml.etree import ElementTree


SVG = "http://www.w3.org/2000/svg"
ROWS = 120
LIGHT_STEP = 8
OFFSET_SALT = "skyline-tail-lights-v1"
ElementTree.register_namespace("", SVG)


def sprite(source: Path, target: Path) -> None:
    original = ElementTree.parse(source).getroot()
    min_x, min_y, width, height = (Decimal(value) for value in original.get("viewBox").split())
    if width != ROWS * LIGHT_STEP:
        raise ValueError("light step must cycle exactly across the source width")
    if height <= 0:
        raise ValueError("tail height must be positive")

    def number(value: Decimal) -> str:
        return format(value.normalize(), "f")

    root = ElementTree.Element(f"{{{SVG}}}svg", {
        "width": number(width),
        "height": number(height * ROWS),
        "viewBox": f"{number(min_x)} {number(min_y)} {number(width)} {number(height * ROWS)}",
        "preserveAspectRatio": "none",
        "shape-rendering": original.get("shape-rendering", "crispEdges"),
    })
    definitions = ElementTree.SubElement(root, f"{{{SVG}}}defs")
    parts = []

    def add_part(element: ElementTree.Element, lights: bool = False) -> None:
        part_id = f"tail-part-{len(parts)}"
        part = ElementTree.SubElement(definitions, f"{{{SVG}}}g", {"id": part_id})
        part.append(element)
        parts.append((part_id, lights))

    # Split at each light group rather than drawing all lights above all buildings.
    # Source groups stay defined once; rows only reference them with <use>.
    for child in original:
        if child.tag == f"{{{SVG}}}defs":
            for definition in child:
                definitions.append(copy.deepcopy(definition))
            continue
        if child.tag != f"{{{SVG}}}g":
            add_part(copy.deepcopy(child))
            continue
        # Theme groups contain the depth groups. Keep their style/transform on
        # every slice so both exported page and root SVG structures work.
        for group in child:
            lights = [node for node in group if node.get("id", "").startswith("lights-")]
            if not lights:
                wrapper = ElementTree.Element(child.tag, {key: value for key, value in child.attrib.items() if key != "id"})
                wrapper.append(copy.deepcopy(group))
                add_part(wrapper)
                continue
            segment = []
            for node in group:
                if node in lights:
                    if segment:
                        wrapper = copy.deepcopy(child)
                        wrapper.attrib.pop("id", None)
                        wrapper[:] = [copy.deepcopy(group)]
                        wrapper[0].attrib.pop("id", None)
                        wrapper[0][:] = segment
                        add_part(wrapper)
                        segment = []
                    wrapper = copy.deepcopy(child)
                    wrapper.attrib.pop("id", None)
                    wrapper[:] = [copy.deepcopy(group)]
                    wrapper[0].attrib.pop("id", None)
                    wrapper[0][:] = [copy.deepcopy(node)]
                    add_part(wrapper, True)
                else:
                    segment.append(copy.deepcopy(node))
            if segment:
                wrapper = copy.deepcopy(child)
                wrapper.attrib.pop("id", None)
                wrapper[:] = [copy.deepcopy(group)]
                wrapper[0].attrib.pop("id", None)
                wrapper[0][:] = segment
                add_part(wrapper)

    # Fixed endpoints preserve the initial alignment and 8-unit loop seam.
    middle = sorted(
        range(1, ROWS - 1),
        key=lambda index: hashlib.sha256(f"{OFFSET_SALT}:{index}".encode("ascii")).digest(),
    )
    shifts = [index * LIGHT_STEP for index in (0, *middle, ROWS - 1)]
    for row, shift in enumerate(shifts):
        strip = ElementTree.SubElement(root, f"{{{SVG}}}svg", {
            "x": number(min_x), "y": number(min_y + row * height),
            "width": number(width), "height": number(height),
            "viewBox": original.get("viewBox"), "preserveAspectRatio": "none",
            "overflow": "hidden",
        })
        for part_id, lights in parts:
            for offset in ((shift - int(width), shift) if lights and shift else (shift,) if lights else (0,)):
                ElementTree.SubElement(strip, f"{{{SVG}}}use", {
                    "href": f"#{part_id}", "transform": f"translate({offset})",
                })
    target.write_bytes(ElementTree.tostring(root, encoding="utf-8"))


def crop(source: Path, target: Path, units: int) -> None:
    text = source.read_text(encoding="utf-8")
    root = ElementTree.fromstring(text)
    if root.tag != "{http://www.w3.org/2000/svg}svg":
        raise ValueError("root must be an SVG element")
    parts = (root.get("viewBox") or "").replace(",", " ").split()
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

    def number(value: Decimal) -> str:
        return format(value.normalize(), "f")

    view_box = f"{parts[0]} {number(min_y + height - units)} {parts[2]} {units}"
    # ElementTree validates the XML; only the root opening tag is substituted to
    # preserve the original SVG's formatting, namespaces, and drawing data.
    opening = re.search(r"<svg(?=[\s/>])[^>]*>", text)
    if opening is None:
        raise ValueError("root SVG opening tag not found")
    tag = opening.group()
    for name, value in (("viewBox", view_box), ("height", str(units)), ("preserveAspectRatio", "none")):
        pattern = rf'(?<![\w:-]){name}\s*=\s*(["\']).*?\1'
        tag, count = re.subn(pattern, lambda match: f'{name}={match.group(1)}{value}{match.group(1)}', tag, count=1)
        if not count:
            tag = tag[:-1] + f' {name}="{value}">'
    target.write_text(text[: opening.start()] + tag + text[opening.end() :], encoding="utf-8")


if __name__ == "__main__":
    try:
        if len(sys.argv) == 4 and sys.argv[3] == "--sprite":
            sprite(Path(sys.argv[1]), Path(sys.argv[2]))
        else:
            crop(Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3]))
    except (IndexError, ValueError, OSError, ElementTree.ParseError) as exc:
        sys.exit(f"skyline-tail: {sys.argv[1] if len(sys.argv) > 1 else 'source'}: {exc}")
