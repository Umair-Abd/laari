#!/usr/bin/env python3
"""Generate Ledger PWA PNG icons using only Python's standard library."""

import math
import os
import struct
import zlib


def make_chunk(chunk_type: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)


def write_png(path: str, width: int, height: int, rgb_rows: list[bytes]) -> None:
    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    raw = b"".join(b"\x00" + row for row in rgb_rows)
    idat = zlib.compress(raw, level=9)
    png = sig + make_chunk(b"IHDR", ihdr) + make_chunk(b"IDAT", idat) + make_chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def sd_rounded_box(px: float, py: float, cx: float, cy: float, hw: float, hh: float, r: float) -> float:
    dx = abs(px - cx) - (hw - r)
    dy = abs(py - cy) - (hh - r)
    outside = math.hypot(max(dx, 0.0), max(dy, 0.0))
    inside = min(max(dx, dy), 0.0)
    return outside + inside - r


def render_icon(size: int) -> list[bytes]:
    # Vertical gradient from iOS green #34C759 (52, 199, 89) to #248A3D (36, 138, 61)
    r0, g0, b0 = 52, 199, 89
    r1, g1, b1 = 36, 138, 61

    # Three rounded vertical bars (left medium, center tall, right medium-high)
    # Normalized coordinates in [0, 1]
    bars = [
        (0.28, 0.62, 0.068, 0.16, 0.045),  # left bar
        (0.50, 0.50, 0.068, 0.28, 0.045),  # center tallest bar
        (0.72, 0.56, 0.068, 0.22, 0.045),  # right bar
    ]

    aa = 1.2 / size
    rows: list[bytes] = []

    for y in range(size):
        ty = y / max(1, size - 1)
        br = r0 + (r1 - r0) * ty
        bg = g0 + (g1 - g0) * ty
        bb = b0 + (b1 - b0) * ty
        ny = (y + 0.5) / size

        row = bytearray(size * 3)
        for x in range(size):
            nx = (x + 0.5) / size
            # Min signed distance across the 3 white bars
            d = 1e9
            for cx, cy, hw, hh, rad in bars:
                dist = sd_rounded_box(nx, ny, cx, cy, hw, hh, rad)
                if dist < d:
                    d = dist

            if d <= -aa:
                alpha = 1.0
            elif d >= aa:
                alpha = 0.0
            else:
                alpha = 0.5 - d / (2.0 * aa)

            cr = int(round(br * (1.0 - alpha) + 255.0 * alpha))
            cg = int(round(bg * (1.0 - alpha) + 255.0 * alpha))
            cb = int(round(bb * (1.0 - alpha) + 255.0 * alpha))

            idx = x * 3
            row[idx] = cr
            row[idx + 1] = cg
            row[idx + 2] = cb
        rows.append(bytes(row))

    return rows


def main() -> None:
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    icons_dir = os.path.join(root, "icons")
    for sz in (180, 192, 512):
        out_path = os.path.join(icons_dir, f"icon-{sz}.png")
        rows = render_icon(sz)
        write_png(out_path, sz, sz, rows)
        print(f"Wrote {out_path} ({sz}x{sz})")


if __name__ == "__main__":
    main()
