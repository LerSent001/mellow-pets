"""Rebuild the double-click edition using esbuild (CLI in PATH or ESBUILD_BINARY_PATH)."""
import base64
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parent
output = root / '双击游玩.html'


def encoded(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')


def replace(text, before, after, count=1):
    if text.count(before) != count:
        raise ValueError('Check the offline substitution for ' + before)
    return text.replace(before, after)


def bundle():
    with tempfile.TemporaryDirectory() as temp:
        stage = Path(temp)
        for folder in ('.', 'vendor', 'mesh-2-hair'):
            (stage / folder).mkdir(exist_ok=True)
            for source in (root / folder).glob('*.js'):
                shutil.copyfile(source, stage / folder / source.name)
        game = stage / 'game.js'
        src = game.read_text()
        src = replace(src, "url(art/'+id+'.jpg?v=front)", "url(data:image/jpeg;base64,'+offlineAssets['art/'+id+'.jpg']+')")
        game.write_text(src)
        sound = stage / 'voices.js'
        src = replace(sound.read_text(), """const response=await fetch(new URL('./sound/'+name+'.wav',import.meta.url));
      if(!response.ok)return;
      const clip=await decoder.decodeAudioData(await response.arrayBuffer());""",
                      """const clip=await decoder.decodeAudioData(offlineBytes('sound/'+name+'.wav'));""")
        sound.write_text(src)
        return subprocess.check_output([
            os.environ.get('ESBUILD_BINARY_PATH', 'esbuild'), 'game.js',
            '--bundle', '--platform=browser', '--format=iife', '--target=es2020',
            '--minify', '--legal-comments=inline'
        ], cwd=stage, text=True)


if __name__ == '__main__':
    code = bundle()
    html = (root / 'index.html').read_text()
    css = replace((root / 'style.css').read_text(), 'url(art/tools.png)',
                  'url(data:image/png;base64,' + encoded(root / 'art/tools.png') + ')')
    html = re.sub(r'<link rel="stylesheet" href="style\.css[^"]*">', lambda _: '<style>'+css+'</style>', html)
    assets = {p.relative_to(root).as_posix(): encoded(p)
              for pattern in ('models/rigged/*.glb', 'art/*.jpg', 'sound/clipper.wav', 'sound/snip.wav', 'sound/laowu.wav', 'sound/woof.wav', 'sound/pop.wav')
              for p in sorted(root.glob(pattern)) if p.name != 'room.glb'}
    licenses = '\n'.join((root / file).read_text() for file in
                         ('vendor/THREE-LICENSE.txt', 'vendor/Humanoit-LICENSE.txt', 'mesh-2-hair/LICENSE', 'sound/SOURCES.md'))
    loader = """<script>
    (() => {
      const offlineAssets = """ + json.dumps(assets) + """;
      function offlineBytes(name) {
        const data = offlineAssets[name];
        if (Uint8Array.fromBase64) return Uint8Array.fromBase64(data).buffer;
        const binary = atob(data);
        const bytes = new Uint8Array(binary.length);
        for (let i=0; i<bytes.length; i++) bytes[i] = binary.charCodeAt(i);
        return bytes.buffer;
      }
    """ + code.replace('</script', '<\\/script') + """
    })();
    </script>"""
    html, n = re.subn(r'(?s)<script id="game-entry">.*?</script>',
                     lambda _: '<!--\n' + licenses + '\n-->\n' + loader, html)
    pets = set(re.findall(r"\['([a-z]+)','[^']+','[^']+'\]", (root / 'pets.js').read_text()))
    expected = {'sound/clipper.wav', 'sound/snip.wav', 'sound/laowu.wav', 'sound/woof.wav', 'sound/pop.wav'}
    for pet in pets:
        expected.update((f'models/rigged/{pet}.glb', f'art/{pet}.jpg'))
    if n != 1 or not pets or set(assets) != expected or 'href="style.css' in html:
        raise RuntimeError('The offline resources do not match this build')
    temp = output.with_suffix('.tmp')
    temp.write_text(html)
    temp.replace(output)
    print(output.name, output.stat().st_size, 'bytes')
