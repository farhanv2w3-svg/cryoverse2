import os

pdf_dir = os.path.join('static', 'docs')
for fname in sorted(os.listdir(pdf_dir)):
    fpath = os.path.join(pdf_dir, fname)
    size = os.path.getsize(fpath)
    with open(fpath, 'rb') as f:
        content = f.read()
    is_real_pdf = content[:4] == b'%PDF'
    # Check if it has real content (real PDFs are usually >10KB)
    # Check for text content indicator
    has_stream = b'stream' in content
    has_xref = b'xref' in content
    page_count_est = content.count(b'/Page ')
    print('File: {0:45s} | Size: {1:6d}B | PDF: {2} | stream: {3} | xref: {4} | pages~{5}'.format(
        fname, size, is_real_pdf, has_stream, has_xref, page_count_est
    ))
