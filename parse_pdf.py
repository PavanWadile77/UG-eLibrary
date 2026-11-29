import pdfplumber
import re
import json

def parse_pdf():
    pdf_path = r"C:\Users\ADMIN\Downloads\2024SeatMatrix.pdf"
    
    institutes = {} # code -> { 'name': name, 'courses': { course_name: choice_code } }
    
    current_inst_code = None
    current_inst_name = None
    
    inst_regex = re.compile(r"^(\d{5})\s+-\s+(.+)$")
    # choice code is typically 10 digits, sometimes with 'U' at the end.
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
                        
                        # filter out weird artifacts if any
                        # We only want the main choice code, which is usually 10 digits.
                        # Wait, the user said Pharmacy -> 0518682310. U means un-aided, which is fine, but they usually want the base code?
                        # Actually, looking at the user's example, they gave "0518682310" for Pharmacy.
                        # What if a college has both aided and un-aided? We can just store both or overwrite.
                        # Usually, they are mapped as "Pharmacy" -> "0518682310", but if there are multiple choice codes for the same course in the same institute, maybe keep the first one.
                        if course_name not in institutes[current_inst_code]["courses"]:
                            institutes[current_inst_code]["courses"][course_name] = choice_code

        # Write output to json
        with open("pharmacy_colleges.json", "w", encoding="utf-8") as f:
            json.dump(institutes, f, indent=4, ensure_ascii=False)
            
        print(f"Total Unique Institutes: {len(institutes)}")
        
        total_courses = sum(len(v["courses"]) for v in institutes.values())
        print(f"Total Course Mappings: {total_courses}")
        
        # Test the example
        print("\nTest Example (05186):")
        if "05186" in institutes:
            print(json.dumps(institutes["05186"], indent=2))
        else:
            print("05186 not found!")
            
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    parse_pdf()
