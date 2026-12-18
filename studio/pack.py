"""Bundle the exhibition as an offline HTML document."""
from pathlib import Path
import re
folder = Path(__file__).resolve().parents[1]
def script(m):
    body=(folder/m.group(1)).read_text().replace('</script>',r'<\/script>')
    return '<script>'+body+'</script>'
doc=(folder/'index.html').read_text().replace('<link rel="stylesheet" href="cabinet.css">','<style>'+(folder/'cabinet.css').read_text()+'</style>')
doc=doc.replace('<head>', '<head>\n<!-- '+(folder/'vendor/LICENSE-three.txt').read_text()+' -->')
doc=re.sub(r'<script src="([^"]+)"></script>',script,doc)
(folder.parent/'Cabinet-IV-Master-Sheets.html').write_text(doc)
