import os
import sys
from docx2pdf import convert
from PyPDF2 import PdfReader, PdfWriter

docx_path = sys.argv[1]
pdf_path = sys.argv[2]

temp_pdf = pdf_path.replace(".pdf", "_temp.pdf")

# Convert DOCX to PDF (full document, possibly multi-page)
convert(docx_path, temp_pdf)

# Extract only the first page into the final canonical PDF
reader = PdfReader(temp_pdf)
writer = PdfWriter()
writer.add_page(reader.pages[0])

with open(pdf_path, "wb") as f:
    writer.write(f)

# The _temp.pdf is a build artifact only — it must never be left in
# storage as a "second" certificate PDF.
for artifact in (temp_pdf,):
    try:
        if os.path.exists(artifact):
            os.remove(artifact)
    except OSError:
        pass

print("PDF generated successfully")
