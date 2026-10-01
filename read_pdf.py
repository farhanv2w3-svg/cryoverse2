import sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
with open('static/docs/indian_antarctic_act_2022.pdf', 'rb') as f:
    c = f.read()
# Show text portions only
import re
text_parts = re.findall(rb'BT.*?ET', c, re.DOTALL)
print("Text streams:")
for t in text_parts[:5]:
    print(t[:300])
print("\n\nRaw printable ASCII:")
printable = ''.join(chr(b) if 32 <= b < 127 else '.' for b in c)
print(printable[:2000])
