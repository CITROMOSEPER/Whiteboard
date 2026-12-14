"""Video 7, put together: build/ and build/b/ (from record.py) -> out/live-boards.mp4 and out/thumbnail.png.
The two phones side by side from the friend's joining on (see lib/split.py)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import makevid, split
from record import WORDS

if __name__ == '__main__':
    here = Path(__file__).parent
    makevid.build(here, 'live-boards', WORDS, ['art.png'], inset=split.compose(here))
