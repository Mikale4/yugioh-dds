"""Draws the home-screen icons (an original pixel design: two fanned cards) into game/assets/icons.

    python game/tools/make_icons.py

The design lives on a small grid and is scaled up by whole numbers, so every pixel stays square:
  icon-192.png, icon-512.png   the regular app icons (manifest, "any")
  icon-maskable-512.png        the same art kept inside the centre circle Android may cut it to ("maskable")
  apple-touch-icon.png         180x180 for an iPhone or iPad home screen (iOS rounds the corners itself)
"""
import os
from PIL import Image

BG = (26, 26, 34)
GOLD, GOLD_D = (248, 208, 32), (176, 128, 16)
BLUE, BLUE_L, NAVY = (24, 72, 200), (104, 168, 248), (0, 8, 56)
FRAME, FRAME_D = (200, 100, 40), (48, 16, 8)
SKY, CREAM, INK, RED = (168, 232, 248), (248, 240, 160), (120, 120, 136), (248, 48, 48)

W, H = 22, 24  # the design grid


def design():
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = im.load()

    def rect(x, y, w, h, c):
        for j in range(y, y + h):
            for i in range(x, x + w):
                px[i, j] = c + (255,)

    def outline(x, y, w, h, c):
        for i in range(x, x + w):
            px[i, y] = c + (255,); px[i, y + h - 1] = c + (255,)
        for j in range(y, y + h):
            px[x, j] = c + (255,); px[x + w - 1, j] = c + (255,)

    # the card at the back: face down, blue with a gold diamond
    rect(0, 0, 13, 18, BLUE)
    outline(0, 0, 13, 18, GOLD)
    outline(1, 1, 11, 16, BLUE_L)
    # the diamond sits in the part the front card leaves showing
    for dy, half in enumerate([0, 1, 2, 1, 0]):
        for dx in range(-half, half + 1):
            px[4 + dx, 7 + dy] = (GOLD if abs(dx) < half or half == 0 else GOLD_D) + (255,)
    # a shadow where the front card overlaps it
    for j in range(6, 18):
        px[7, j] = NAVY + (255,)
    # the card in front: face up, an orange frame, a star in the picture, two lines of text
    rect(8, 5, 14, 19, FRAME)
    outline(8, 5, 14, 19, FRAME_D)
    rect(10, 7, 10, 9, SKY)
    star = ["...X...", "...X...", "XXXXXXX", ".XXXXX.", "..XXX..", ".XX.XX.", "XX...XX"]
    for j, row in enumerate(star):
        for i, ch in enumerate(row):
            if ch == "X":
                px[11 + i, 8 + j] = GOLD + (255,)
    px[14, 11] = RED + (255,)
    rect(10, 17, 10, 5, CREAM)
    rect(11, 18, 7, 1, INK)
    rect(11, 20, 5, 1, INK)
    return im


def compose(size, scale, full_bleed=True):
    art = design().resize((W * scale, H * scale), Image.NEAREST)
    out = Image.new("RGBA", (size, size), BG + (255,))
    out.alpha_composite(art, ((size - W * scale) // 2, (size - H * scale) // 2))
    return out.convert("RGB") if full_bleed else out


def main():
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "icons")
    os.makedirs(root, exist_ok=True)
    compose(192, 7).save(os.path.join(root, "icon-192.png"), optimize=True)
    compose(512, 19).save(os.path.join(root, "icon-512.png"), optimize=True)
    # maskable: the art has to sit inside a circle of 40 % of the width around the centre
    compose(512, 12).save(os.path.join(root, "icon-maskable-512.png"), optimize=True)
    compose(180, 6).save(os.path.join(root, "apple-touch-icon.png"), optimize=True)
    print("icons written to", os.path.normpath(root))


if __name__ == "__main__":
    main()
