import json

with open(r'd:\UG eLibrary\bca_colleges.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

lines = ['export const bcaColleges = [']
for code, info in data.items():
    name = info['name'].replace('"', '\\"')
    lines.append(f'  {{ dteCode: "{code}", name: "{name}" }},')
lines.append('];')

with open(r'd:\UG eLibrary\admin_panel\src\data\bcaColleges.ts', 'w', encoding='utf-8') as f:
    f.write('\n'.join(lines) + '\n')
