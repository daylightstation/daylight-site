# Builds assets/social/og.png, the 1200x630 link-preview image, from the site's own SVGs.
# Social sites do not show SVG previews, so this one image is rendered to PNG.
# Run from the repo root: python3 tools/build-og.py   (needs rsvg-convert)
# Other sites: python3 tools/build-og.py --lockup <svg> --title 'Line one|Line two' --sub 'Line one|Line two' --out <png>
import re, subprocess, pathlib, tempfile, argparse

root = pathlib.Path(__file__).resolve().parent.parent
assets = root / 'assets'
ap = argparse.ArgumentParser()
ap.add_argument('--lockup', default=str(assets / 'logo-lockup.svg'))
ap.add_argument('--title', default='Run your life from|your own server.')
ap.add_argument('--sub', default='A self-hosted operating system|for your household and lifestyle.')
ap.add_argument('--out', default=str(assets / 'social/og.png'))
args = ap.parse_args()
esc = lambda t: t.replace('&', '&amp;').replace('<', '&lt;')
lines = lambda txt, x, y0, dy: ''.join(f'<tspan x="{x}" y="{y0 + i * dy}">{esc(t)}</tspan>' for i, t in enumerate(txt.split('|')))

def embed(name, x, y, w, h, prefix):
    s = (assets / name).read_text() if not name.startswith('/') else pathlib.Path(name).read_text()
    s = re.sub(r'<\?xml[^>]*\?>', '', s)
    for i in set(re.findall(r'\bid="([^"]+)"', s)):  # keep ids unique once two SVGs share a document
        s = re.sub(rf'\bid="{re.escape(i)}"', f'id="{prefix}{i}"', s)
        s = s.replace(f'url(#{i})', f'url(#{prefix}{i})').replace(f'href="#{i}"', f'href="#{prefix}{i}"')
    return re.sub(r'<svg\b([^>]*)>',
                  lambda m: '<svg' + re.sub(r'\s(width|height|x|y)="[^"]*"', '', m.group(1)) + f' x="{x}" y="{y}" width="{w}" height="{h}">',
                  s, count=1)

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#faf8f3"/>
<rect x="0" y="0" width="300" height="8" fill="#E4481C"/><rect x="300" y="0" width="300" height="8" fill="#FFAE1A"/>
<rect x="600" y="0" width="300" height="8" fill="#8fb6dd"/><rect x="900" y="0" width="300" height="8" fill="#3d5a2a"/>
{embed(args.lockup, 80, 72, 340, 52.5, 'lk-')}
<text font-family="Iowan Old Style, Palatino, Georgia, serif" font-size="78" fill="#1d1f1c" letter-spacing="-1.5">{lines(args.title, 76, 270, 90)}</text>
<text font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="27" fill="#5d625a">{lines(args.sub, 80, 270 + (len(args.title.split('|')) - 1) * 90 + 80, 38)}</text>
{embed('logo.svg', 790, 150, 330, 330, 'mk-')}
</svg>'''

with tempfile.NamedTemporaryFile('w', suffix='.svg') as f:
    f.write(svg); f.flush()
    subprocess.run(['rsvg-convert', '-w', '1200', f.name, '-o', args.out], check=True)
print('wrote', args.out)
