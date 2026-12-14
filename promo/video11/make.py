"""Video 11, put together: build/ (from record.py) -> out/pdf-latex.mp4 and out/thumbnail.png (see lib/makevid.py)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import makevid
from record import WORDS

if __name__ == '__main__':
    makevid.build(Path(__file__).parent, 'pdf-latex', WORDS, ['shot.png'], soft=('shot.png',))
