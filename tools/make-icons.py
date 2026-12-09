"""把 docs/app-icon.jpg 生成 Android 图标与启动图。

用法（在仓库根目录）：
  python tools/make-icons.py android/app/src/main/res

设计取舍：
- 自适应图标（Android 8+）用「整张图做背景层 + 全透明前景层」：
  源图是满版插画，铺满 108dp 画布；启动器裁圆/裁方时，文字仍在安全区内。
  前景层放全透明 PNG，避免再叠一层造成边缘出现方框接缝。
- 传统图标（Android 7 及以下）提供方形与圆形两版兜底。
- 启动图沿用模板已有的文件名与像素尺寸，只替换成同一张底图 + 居中图标。
"""

from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'docs' / 'app-icon.jpg'
DENSITIES = {
    'mdpi': 1.0,
    'hdpi': 1.5,
    'xhdpi': 2.0,
    'xxhdpi': 3.0,
    'xxxhdpi': 4.0,
}


def square_crop(image: Image.Image) -> Image.Image:
    side = min(image.size)
    return image.crop(
        (
            (image.width - side) // 2,
            (image.height - side) // 2,
            (image.width + side) // 2,
            (image.height + side) // 2,
        )
    )


def rounded_mask(size: int) -> Image.Image:
    """圆形遮罩，放大 4 倍再缩回来，避免锯齿。"""
    scale = 4
    mask = Image.new('L', (size * scale, size * scale), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size * scale - 1, size * scale - 1), fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def make_icons(source: Image.Image, res: Path) -> None:
    for name, factor in DENSITIES.items():
        folder = res / f'mipmap-{name}'
        folder.mkdir(parents=True, exist_ok=True)

        legacy = round(48 * factor)
        icon = source.resize((legacy, legacy), Image.LANCZOS)
        icon.save(folder / 'ic_launcher.png', 'PNG')

        round_icon = icon.convert('RGBA')
        round_icon.putalpha(rounded_mask(legacy))
        round_icon.save(folder / 'ic_launcher_round.png', 'PNG')

        adaptive = round(108 * factor)
        source.resize((adaptive, adaptive), Image.LANCZOS).save(
            folder / 'ic_launcher_background.png', 'PNG'
        )
        Image.new('RGBA', (adaptive, adaptive), (0, 0, 0, 0)).save(
            folder / 'ic_launcher_foreground.png', 'PNG'
        )
        print(f'{name}: legacy={legacy}px adaptive={adaptive}px')


def make_splashes(source: Image.Image, res: Path, background: tuple[int, int, int]) -> None:
    targets = [res / 'drawable' / 'splash.png']
    targets += sorted(res.glob('drawable-port-*/splash.png'))
    targets += sorted(res.glob('drawable-land-*/splash.png'))
    for target in targets:
        if not target.exists():
            continue
        width, height = Image.open(target).size
        canvas = Image.new('RGB', (width, height), background)
        icon_side = round(min(width, height) * 0.28)
        icon = source.resize((icon_side, icon_side), Image.LANCZOS)
        canvas.paste(icon, ((width - icon_side) // 2, (height - icon_side) // 2))
        canvas.save(target, 'PNG')
        print(f'splash {target.parent.name}: {width}x{height}')


def main() -> int:
    if len(sys.argv) != 2:
        print('用法: python tools/make-icons.py <res 目录>')
        return 1
    res = Path(sys.argv[1])
    if not res.is_dir():
        print(f'目录不存在: {res}')
        return 1

    source = square_crop(Image.open(SOURCE).convert('RGB'))
    # 取四角像素的均值当启动图底色，和插画背景衔接自然
    corners = [source.getpixel((1, 1)), source.getpixel((source.width - 2, 1)),
               source.getpixel((1, source.height - 2)),
               source.getpixel((source.width - 2, source.height - 2))]
    background = tuple(sum(channel) // len(corners) for channel in zip(*corners))

    make_icons(source, res)
    make_splashes(source, res, background)  # type: ignore[arg-type]

    source.resize((512, 512), Image.LANCZOS).save(ROOT / 'docs' / 'icon-512.png', 'PNG')
    print(f'docs/icon-512.png 已生成；启动图底色 {background}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
