"""Layout probe: a still of the stage and where its controls are."""
import asyncio, json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage

async def main():
    async with Stage(Path(__file__).parent / 'build') as s:
        info = await s.page.evaluate("""() => {
          const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height), e.hidden || getComputedStyle(e).display === 'none' ? 'hidden' : '']; };
          const out = {};
          for (const s of ['#bar-file', '#doc-title', '#bar-view', '#btn-undo', '#btn-redo', '#dock', '#side', '#sl-size', '#sl-opacity', '#btn-dash', '#btn-custom', '#buddy'])
            out[s] = r(s);
          out.tools = [...document.querySelectorAll('#dock [data-tool], #btn-sticker')].map(b => (b.dataset.tool || b.id) + ':' + (b.classList.contains('squeezed') ? 'SQ' : 'ok'));
          out.swatches = [...document.querySelectorAll('#swatches .swatch')].map(b => b.dataset.color + ':' + (b.classList.contains('squeezed') ? 'SQ' : 'ok'));
          out.tool = WB.app.tools;
          return out;
        }""")
        print(json.dumps(info, indent=1))
        await s.caption(1, 'Name your board')
        await s.wait(0.6)
        await s.page.screenshot(path=str(Path(__file__).parent / 'build' / 'probe.png'))

asyncio.run(main())
