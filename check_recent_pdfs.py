import os
import pdfplumber

downloads_dir = r'C:\Users\ADMIN\Downloads'
pdfs = [f for f in os.listdir(downloads_dir) if f.lower().endswith('.pdf')]
pdfs.sort(key=lambda x: os.path.getmtime(os.path.join(downloads_dir, x)), reverse=True)

for pdf in pdfs[:5]:
    path = os.path.join(downloads_dir, pdf)
    print(f'\\n--- {pdf} ---')
    try:
        with pdfplumber.open(path) as p:
            if p.pages:
                text = p.pages[0].extract_text()
                print(text[:300] if text else 'No text')
    except Exception as e:
        print(f'Error: {e}')
