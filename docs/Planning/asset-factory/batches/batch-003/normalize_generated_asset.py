"""Non-creative normalization for model-generated batch-003 PNGs.

This script only removes a requested flat chroma background, slices explicitly
requested equal-grid sprite sheets, resizes generated pixels, and pads them on
transparent canvases. It never draws, repaints, or invents production art.
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

from PIL import Image


def parse_size(value: str) -> tuple[int, int]:
    width, height = value.lower().split("x", maxsplit=1)
    return int(width), int(height)


def remove_flat_chroma(image: Image.Image) -> Image.Image:
    rgba = image.convert("RGBA")
    pixels = rgba.load()
    width, height = rgba.size
    border = []
    for x in range(width):
        border.append(pixels[x, 0][:3])
        border.append(pixels[x, height - 1][:3])
    for y in range(height):
        border.append(pixels[0, y][:3])
        border.append(pixels[width - 1, y][:3])
    key = tuple(sum(channel) // len(border) for channel in zip(*border))

    for y in range(height):
        for x in range(width):
            red, green, blue, _ = pixels[x, y]
            distance = math.sqrt(
                (red - key[0]) ** 2 + (green - key[1]) ** 2 + (blue - key[2]) ** 2
            )
            if distance <= 18:
                alpha = 0
            elif distance >= 150:
                alpha = 255
            else:
                alpha = round(255 * (distance - 18) / 132)
            if alpha < 255 and green > red and green > blue:
                green = round(green * (alpha / 255))
            pixels[x, y] = (red, green, blue, alpha)
    return rgba


def fit_foreground(image: Image.Image, target: tuple[int, int]) -> Image.Image:
    bounds = image.getbbox()
    if bounds is None:
        raise ValueError("Generated image is blank after chroma extraction")
    subject = image.crop(bounds)
    max_width = max(1, round(target[0] * 0.86))
    max_height = max(1, round(target[1] * 0.86))
    scale = min(max_width / subject.width, max_height / subject.height)
    resized = subject.resize(
        (max(1, round(subject.width * scale)), max(1, round(subject.height * scale))),
        Image.Resampling.LANCZOS,
    )
    canvas = Image.new("RGBA", target, (0, 0, 0, 0))
    offset = ((target[0] - resized.width) // 2, (target[1] - resized.height) // 2)
    canvas.alpha_composite(resized, offset)
    return canvas


def save_foreground(source: Image.Image, target: tuple[int, int], output: Path) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    fit_foreground(remove_flat_chroma(source), target).save(output, optimize=True)


def save_fixed_cell(
    source: Image.Image,
    target: tuple[int, int],
    output: Path,
    crop_ratio: float,
) -> None:
    """Preserve equal-cell scale by applying the same centered crop to every cell."""
    if not 0 < crop_ratio <= 1:
        raise ValueError("Fixed cell crop ratio must be greater than zero and at most one")
    crop_width = round(source.width * crop_ratio)
    crop_height = round(source.height * crop_ratio)
    left = (source.width - crop_width) // 2
    top = (source.height - crop_height) // 2
    cropped = remove_flat_chroma(
        source.crop((left, top, left + crop_width, top + crop_height))
    )
    scale = min(target[0] / cropped.width, target[1] / cropped.height)
    resized = cropped.resize(
        (max(1, round(cropped.width * scale)), max(1, round(cropped.height * scale))),
        Image.Resampling.LANCZOS,
    )
    canvas = Image.new("RGBA", target, (0, 0, 0, 0))
    canvas.alpha_composite(
        resized,
        ((target[0] - resized.width) // 2, (target[1] - resized.height) // 2),
    )
    output.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output, optimize=True)


def normalize_single(args: argparse.Namespace) -> None:
    with Image.open(args.input) as source:
        save_foreground(source, args.size, args.output)


def normalize_background(args: argparse.Namespace) -> None:
    with Image.open(args.input) as source:
        rgb = source.convert("RGB")
        target_ratio = args.size[0] / args.size[1]
        source_ratio = rgb.width / rgb.height
        if source_ratio > target_ratio:
            crop_width = round(rgb.height * target_ratio)
            left = (rgb.width - crop_width) // 2
            rgb = rgb.crop((left, 0, left + crop_width, rgb.height))
        else:
            crop_height = round(rgb.width / target_ratio)
            top = (rgb.height - crop_height) // 2
            rgb = rgb.crop((0, top, rgb.width, top + crop_height))
        args.output.parent.mkdir(parents=True, exist_ok=True)
        rgb.resize(args.size, Image.Resampling.LANCZOS).save(args.output, optimize=True)


def normalize_sheet(args: argparse.Namespace) -> None:
    outputs = [Path(value) for value in args.outputs]
    if len(outputs) != args.columns * args.rows:
        raise ValueError("Output count must equal columns multiplied by rows")
    with Image.open(args.input) as source:
        cell_width = source.width // args.columns
        cell_height = source.height // args.rows
        for index, output in enumerate(outputs):
            column = index % args.columns
            row = index // args.columns
            cell = source.crop(
                (
                    column * cell_width,
                    row * cell_height,
                    (column + 1) * cell_width,
                    (row + 1) * cell_height,
                )
            )
            if args.fixed_cell_crop is not None:
                save_fixed_cell(cell, args.size, output, args.fixed_cell_crop)
            else:
                save_foreground(cell, args.size, output)


parser = argparse.ArgumentParser()
subparsers = parser.add_subparsers(dest="command", required=True)

single = subparsers.add_parser("single")
single.add_argument("--input", type=Path, required=True)
single.add_argument("--output", type=Path, required=True)
single.add_argument("--size", type=parse_size, required=True)
single.set_defaults(run=normalize_single)

background = subparsers.add_parser("background")
background.add_argument("--input", type=Path, required=True)
background.add_argument("--output", type=Path, required=True)
background.add_argument("--size", type=parse_size, required=True)
background.set_defaults(run=normalize_background)

sheet = subparsers.add_parser("sheet")
sheet.add_argument("--input", type=Path, required=True)
sheet.add_argument("--outputs", nargs="+", required=True)
sheet.add_argument("--size", type=parse_size, required=True)
sheet.add_argument("--columns", type=int, required=True)
sheet.add_argument("--rows", type=int, required=True)
sheet.add_argument("--fixed-cell-crop", type=float)
sheet.set_defaults(run=normalize_sheet)

arguments = parser.parse_args()
arguments.run(arguments)
