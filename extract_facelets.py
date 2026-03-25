import subprocess
import re

url = "https://cdn.jsdelivr.net/npm/cubejs/lib/cube.js"
script_content = subprocess.check_output(['curl', '-s', url]).decode('utf-8')

match = re.search(r'\[centerFacelet, cornerFacelet, edgeFacelet\] = \(\s*function\(\) \{(.*?)\}\)\.call\(this\);', script_content, re.DOTALL)
if match:
    print("Found facelets block.")
    print(match.group(1)[:1000])
else:
    for line in script_content.split('\n'):
        if 'return' in line and '[[' in line and '],' in line:
            print(line.strip())
