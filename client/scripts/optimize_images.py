"""Create the WebP sizes used by src/lib/images.ts. Run from client/: python scripts/optimize_images.py

Originals in public/ stay in place because database records link to them.
"""
from pathlib import Path
from PIL import Image

WIDTHS = (480, 960, 1600)
OUT = Path("public/img")


def variants(source, name, widths=WIDTHS, quality=76):
    image = Image.open(source).convert("RGB")
    for width in widths:
        size = (width, round(image.height * width / image.width))
        resized = image.resize(size, Image.LANCZOS) if width < image.width else image
        resized.save(OUT / f"{name}-{width}.webp", quality=quality, method=6)


OUT.mkdir(parents=True, exist_ok=True)
for path in [*Path("public").glob("restaurant_*.*"), *Path("public/images/restaurants").glob("*-interior.png")]:
    variants(path, path.stem)
