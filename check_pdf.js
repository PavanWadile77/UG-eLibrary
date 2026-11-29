const fs = require('fs');
const pdf = require('pdf-parse');
async function test() {
    let dataBuffer = fs.readFileSync('C:/Users/ADMIN/Downloads/2024SeatMatrix.pdf');
    try {
        const parser = new pdf.PDFParse(dataBuffer);
        const data = await parser.parse();
        console.log("Pages:", data.numpages);
        console.log("Text preview:", data.text.substring(0, 500));
    } catch(e) { console.error(e); }
}
test();
