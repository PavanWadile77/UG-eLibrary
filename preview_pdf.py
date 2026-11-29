import pdfplumber
import sys

def preview_pdf():
    pdf_path = r"C:\Users\ADMIN\Downloads\2024SeatMatrix.pdf"
    print(f"Opening {pdf_path}")
    try:
        with pdfplumber.open(pdf_path) as pdf:
            for i in range(min(3, len(pdf.pages))):
                print(f"--- PAGE {i+1} ---")
                print(pdf.pages[i].extract_text())
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    preview_pdf()
