import pdfplumber
import re
import json
import sys

def parse_pdf():
    pdf_path = r"d:\UG eLibrary\BCA2026_SeatMatrix_V1.pdf"
    
    institutes = {} # code -> { 'name': name, 'courses': { course_name: choice_code } }
    
    current_inst_code = None
    current_inst_name = None
    
    inst_regex = re.compile(r"^(\d{5})\s+-\s+(.+)$")
    # choice code is typically 10 digits, sometimes with 'U' at the end.
    course_regex = re.compile(r"^(\d{9,11}[A-Z]*)\s+(BCA|B\.C\.A\.|MCA\s*\(Integrated\)|M\.C\.A\.\s*\(Integrated\)|.+)\s+\d+\s+\d+\s+")
    
    try:
        with pdfplumber.open(pdf_path) as pdf:
            total_pages = len(pdf.pages)
            print(f"Total pages to process: {total_pages}")
            for i, page in enumerate(pdf.pages):
                if i % 50 == 0:
                    print(f"Processing page {i+1}/{total_pages}...")
                text = page.extract_text()
                if not text: continue
                lines = text.split('\n')
                for line in lines:
                    line = line.strip()
                    
                    inst_match = inst_regex.match(line)
                    if inst_match:
                        current_inst_code = inst_match.group(1)
                        current_inst_name = inst_match.group(2).strip()
                        if current_inst_code not in institutes:
                            institutes[current_inst_code] = {
                                "name": current_inst_name,
                                "courses": {}
                            }
                        continue
                    
                    course_match = course_regex.match(line)
                    if course_match and current_inst_code:
                        choice_code = course_match.group(1)
                        course_name = course_match.group(2).strip()
                        
                        # Only keep BCA
                        if "BCA" in course_name or "B.C.A." in course_name:
                            # TFWs course ends with 'T', usually not primary
                            if choice_code.endswith('T'):
                                continue
                            if course_name not in institutes[current_inst_code]["courses"]:
                                institutes[current_inst_code]["courses"]["BCA"] = choice_code

        # Remove institutes that don't have BCA
        institutes = {k: v for k, v in institutes.items() if "BCA" in v["courses"]}

        # Write output to json
        with open(r"d:\UG eLibrary\bca_colleges.json", "w", encoding="utf-8") as f:
            json.dump(institutes, f, indent=4, ensure_ascii=False)
            
        print(f"\nValidation Report:")
        print(f"Total PDF pages processed: {total_pages}")
        print(f"Total Unique BCA Institutes: {len(institutes)}")
        
        total_courses = sum(len(v["courses"]) for v in institutes.values())
        print(f"Total BCA Course Mappings: {total_courses}")
        
        validation_codes = ['01111', '02036', '02113', '02664', '03176', '03223', '03554', '03557', '03561', '03575', '03576', '03593', '03628', '03651', '04137', '04138', '04147', '04151', '04174', '05101', '05109', '05112', '05120']
        
        print("\nChecking validation codes:")
        success_count = 0
        for code in validation_codes:
            if code in institutes:
                print(f"  {code}: Found -> {institutes[code]['name']} ({institutes[code]['courses']})")
                success_count += 1
            else:
                print(f"  {code}: NOT FOUND!")
        
        print(f"\nValidation Colleges Checked: {success_count}/{len(validation_codes)}")
            
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    parse_pdf()
