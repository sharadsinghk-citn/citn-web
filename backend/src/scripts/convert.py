import sys
from docx2pdf import convert
from PyPDF2 import PdfReader, PdfWriter

docx_path = sys.argv[1]
pdf_path = sys.argv[2]

temp_pdf = pdf_path.replace(".pdf", "_temp.pdf")

# Convert DOCX to PDF
convert(docx_path, temp_pdf)

# Extract only first page
reader = PdfReader(temp_pdf)
writer = PdfWriter()

writer.add_page(reader.pages[0])

with open(pdf_path, "wb") as f:
    writer.write(f)

print("PDF generated successfully")
