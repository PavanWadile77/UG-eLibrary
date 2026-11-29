import json

with open(r'd:\UG eLibrary\bca_colleges.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

lines = ['export const bcaBranches: Record<string, {name: string, choiceCode: string}[]> = {']
for code, info in data.items():
    branches = []
    for cname, ccode in info['courses'].items():
        branches.append(f'{{ name: "{cname}", choiceCode: "{ccode}" }}')
    lines.append(f'  "{code}": [{ ", ".join(branches) }],')
lines.append('};')

with open(r'd:\UG eLibrary\admin_panel\src\data\bcaBranches.ts', 'w', encoding='utf-8') as f:
    f.write('\n'.join(lines) + '\n')
