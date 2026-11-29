import pdfplumber
import re
import json

def extract_poly():
    pdf_path = r"D:\RESUME\93a2d61d-a101-4fca-a25f-6c21d8a5ec9b.pdf"
    
    institutes = {} # code -> { 'name': name, 'courses': { course_name: choice_code } }
    
    current_inst_code = None
    current_inst_name = None
    
    # 1006 - Government Polytechnic, Murtijapur
    inst_regex = re.compile(r"^(\d{4})\s+-\s+(.+)$")
    # 100619110 Civil Engineering
    # Choice code is usually 9 digits, course name follows
    course_regex = re.compile(r"^(\d{9,11}[A-Z]*)\s+(.+?)\s+\d+\s+\d+\s+")
    # Wait, the seat matrix rows usually have: Choice Code, Course Name, Intake, etc.
    # Let's be less restrictive on the end of the line:
    course_regex_fallback = re.compile(r"^(\d{9,11}[A-Z]*)\s+-\s+(.+?)(?:\s+\d+|$)")
    course_regex_simple = re.compile(r"^(\d{9,11}[A-Z]*)\s+(.+)")

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page_num, page in enumerate(pdf.pages):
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
                    
                    if not current_inst_code: continue

                    # Try matching choice code
                    # Look for 9 digit choice code at the start
                    parts = line.split()
                    if len(parts) > 1 and re.match(r"^\d{9}[A-Z]*$", parts[0]):
                        choice_code = parts[0]
                        # the rest of the line might contain course name and numbers
                        rest = line[len(choice_code):].strip()
                        # Extract course name (everything before the first standalone number)
                        course_name_parts = []
                        for p in rest.split():
                            if re.match(r"^\d+$", p): # if it's a number (intake etc), stop
                                break
                            course_name_parts.append(p)
                        course_name = " ".join(course_name_parts).strip()
                        if course_name.startswith("- "):
                            course_name = course_name[2:].strip()
                            
                        if course_name and course_name not in institutes[current_inst_code]["courses"]:
                            institutes[current_inst_code]["courses"][course_name] = choice_code

        # Post-process: write TS files
        colleges_ts = "export const polytechnicColleges = [\n"
        for code, data in institutes.items():
            name = data['name'].replace('"', '\\"')
            colleges_ts += f'  {{ dteCode: "{code}", name: "{name}" }},\n'
        colleges_ts += "];\n"
        
        with open("admin_panel/src/data/polytechnicColleges.ts", "w", encoding="utf-8") as f:
            f.write(colleges_ts)
            
        branches_ts = "export const polytechnicBranches: Record<string, { branchName: string; choiceCode: string }[]> = {\n"
        for code, data in institutes.items():
            branches_ts += f'  "{code}": [\n'
            for cname, ccode in data['courses'].items():
                cname = cname.replace('"', '\\"')
                branches_ts += f'    {{ branchName: "{cname}", choiceCode: "{ccode}" }},\n'
            branches_ts += "  ],\n"
        branches_ts += "};\n"
        
        with open("admin_panel/src/data/polytechnicBranches.ts", "w", encoding="utf-8") as f:
            f.write(branches_ts)
            
        print(f"Total Unique Institutes: {len(institutes)}")
        
        total_courses = sum(len(v["courses"]) for v in institutes.values())
        print(f"Total Course Mappings: {total_courses}")
        print(f"Duplicate institutes merged automatically (by dictionary key).")
        print(f"Duplicate courses removed automatically (by dictionary key).")
        
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    extract_poly()
