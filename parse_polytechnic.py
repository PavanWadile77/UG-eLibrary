import pdfplumber
import re
import json

def parse_pdf():
    pdf_path = r"D:\RESUME\2025SeatMatrix.pdf"
    
    institutes = {} # code -> { 'name': name, 'courses': { course_name: choice_code } }
    
    current_inst_code = None
    current_inst_name = None
    
    inst_regex = re.compile(r"^(\d{4})\s+-\s+(.+)$")
    # choice code is typically 9 or 10 digits
    course_regex = re.compile(r"^(\d{9,11}[A-Z]*)\s+(.+?)\s+\d+\s+\d+\s+")
    
    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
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
                        
                        if course_name not in institutes[current_inst_code]["courses"]:
                            institutes[current_inst_code]["courses"][course_name] = choice_code

        # Write output to json
        with open("polytechnic_colleges.json", "w", encoding="utf-8") as f:
            json.dump(institutes, f, indent=4, ensure_ascii=False)
            
        print(f"Total Unique Institutes: {len(institutes)}")
        
        total_courses = sum(len(v["courses"]) for v in institutes.values())
        print(f"Total Course Mappings: {total_courses}")
        
        # Test the examples
        for code in ["1006", "1007", "2534", "6445"]:
            print(f"\nTest Example ({code}):")
            if code in institutes:
                print(json.dumps(institutes[code], indent=2))
            else:
                print(f"{code} not found!")
            
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    parse_pdf()
