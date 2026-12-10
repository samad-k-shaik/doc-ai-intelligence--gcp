# Scripts: developer tools

Tools for working on the project. None of them run in the app.

## `demo/`: the demo PDF and its mock data

The UI's Demo tab uses a synthetic 3-page trade bundle, `TRN-CAP-0001.pdf` (tax invoice, packing list, house air waybill), with fictional companies. These files rebuild it.

| File | What it does |
|---|---|
| [`demo/trn-cap-0001.html`](demo/trn-cap-0001.html) | The bundle, written as an HTML page |
| [`demo/build_demo_pdf.sh`](demo/build_demo_pdf.sh) | Prints the HTML to PDF, then runs `generate_mock_data.py` on it |
| [`demo/generate_mock_data.py`](demo/generate_mock_data.py) | Finds every value in the PDF and writes the demo data with its real position |
| [`demo/requirements.txt`](demo/requirements.txt) | Python packages for `generate_mock_data.py` |

### Regenerating the demo data

From the repository root:

```bash
pip install -r scripts/demo/requirements.txt
scripts/demo/build_demo_pdf.sh --preview /tmp/boxes
```

This prints [`demo/trn-cap-0001.html`](demo/trn-cap-0001.html) to `frontend/public/samples/TRN-CAP-0001.pdf` with headless Chrome. It then finds every value in the PDF's text layer and writes its real position to `frontend/src/api/mock/fixtures/trn-cap-0001.json`. With `--preview`, it also saves page images with the boxes drawn, so you can check them. On Linux, point it at Chrome with `CHROME=google-chrome`.

If you have the original `TRN-CAP-0001.pdf`, you can use it instead: `python3 scripts/demo/generate_mock_data.py path/to/TRN-CAP-0001.pdf --preview /tmp/boxes`.

Both output files are committed. This repository is public, so only ever regenerate them from synthetic documents.
