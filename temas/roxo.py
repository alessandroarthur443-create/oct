import re, sys
MAP = {
 '#0a5cff':'#7c3aed','#2b8cff':'#a855f7','#1aa3ff':'#c084fc','#00d4ff':'#e879f9',
 '#9fd0ff':'#d8b4fe','#b8dcff':'#e9d5ff','#c6d9ff':'#ddd0ff','#d6e4ff':'#e6dcff','#dbe7ff':'#ebe0ff',
 '#e3f0ff':'#f1e9ff','#e6efff':'#f3ecff','#e8eeff':'#f0eaff','#eef4ff':'#f5f0ff','#eef5ff':'#f6f0ff',
 '#f4f8ff':'#f8f4ff','#f7faff':'#faf7ff','#fbfcff':'#fdfbff','#f4f7fc':'#f6f3fc','#eaf0fa':'#efe9fa',
 '#edf2fa':'#f2edfa','#e1e8f4':'#e7e0f4','#c9d5ea':'#d6cbea','#0b1430':'#1a0b36','#0d1a3d':'#2a0f55',
 '#071026':'#14062b','#475572':'#54476f','#8792a8':'#8e86a8','#a3f01f':'#b2ff1a','#b5ff2e':'#c2ff3d',
}
RGBA = {'rgba(10, 92, 255,':'rgba(124, 58, 237,','rgba(11, 20, 48,':'rgba(26, 11, 54,'}
def apply(s):
    s = re.sub(r'#[0-9a-fA-F]{6}\b', lambda m: MAP.get(m[0].lower(), m[0]), s)
    for a,b in RGBA.items(): s = s.replace(a,b)
    return s
src, dst = sys.argv[1], sys.argv[2]
open(dst,'w').write(apply(open(src).read()))
