const fs = require('fs');

const data = JSON.parse(fs.readFileSync('../pharmacy_colleges.json', 'utf8'));

let collegesTs = `export const pharmacyColleges = [\n`;
let branchesTs = `export const PHARMACY_BRANCHES: Record<string, {name: string, choiceCode: string}[]> = {\n`;

for (const code in data) {
    const inst = data[code];
    collegesTs += `  { dteCode: "${code}", name: ${JSON.stringify(inst.name)} },\n`;
    
    branchesTs += `  '${code}': [\n`;
    for (const courseName in inst.courses) {
        branchesTs += `    { name: ${JSON.stringify(courseName)}, choiceCode: "${inst.courses[courseName]}" },\n`;
    }
    branchesTs += `  ],\n`;
}

collegesTs += `];\n`;
branchesTs += `};\n`;

fs.writeFileSync('./src/data/pharmacyColleges.ts', collegesTs);
fs.writeFileSync('./src/data/pharmacyBranches.ts', branchesTs);

console.log('Pharmacy data files generated successfully!');
