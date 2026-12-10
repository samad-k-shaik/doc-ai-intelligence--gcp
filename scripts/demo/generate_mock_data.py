#!/usr/bin/env python3
"""
Generate mock extraction results for the synthetic sample bundle TRN-CAP-0001.pdf.

Every value is located in the PDF's text layer, so the bounding boxes are real.
The output follows the API contract (docs/api-contract.md) and powers the
frontend's Demo tab. scripts/demo/build_demo_pdf.sh rebuilds the bundled PDF
(a recreation of the reference) and then runs this script on it.

Confidence scores are MOCK values (deterministic, 0.88-0.99), except two that are
set below 85% on purpose so the "Needs review" flow can be tested.

Usage:
    pip install -r scripts/demo/requirements.txt
    python3 scripts/demo/generate_mock_data.py path/to/TRN-CAP-0001.pdf [--preview out_dir]
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parents[2]  # scripts/demo/ -> repo root
OUT_JSON = ROOT / "frontend/src/api/mock/fixtures/trn-cap-0001.json"
OUT_PDF = ROOT / "frontend/public/samples/TRN-CAP-0001.pdf"

# Values deliberately below the 85% threshold (field id -> confidence).
LOW_CONFIDENCE = {
    "inv.items.r3.igst_amount": 0.68,
    "awb.mawb_number": 0.74,
}

Box = tuple[float, float, float, float]  # x0, top, x1, bottom in PDF points

# A value must not be glued to other characters, e.g. "109" must not match inside "1-109".
_LEFT = r"(?<![\w\-/.,])"
_RIGHT = r"(?![\w\-/])"


# --------------------------------------------------------------------------- locating


class Locator:
    def __init__(self, page: pdfplumber.page.Page):
        self.page = page

    def find_all(self, text: str, region: Box | None = None) -> list[Box]:
        words = [re.escape(w) for w in text.split()]
        pattern = _LEFT + r"\s+".join(words) + _RIGHT
        boxes = [(m["x0"], m["top"], m["x1"], m["bottom"]) for m in self.page.search(pattern, regex=True, case=True)]
        if region:
            boxes = [b for b in boxes if _inside(b, region)]
        return boxes

    def find(self, text: str, region: Box | None = None, occurrence: int = 0) -> Box:
        boxes = self.find_all(text, region)
        if len(boxes) <= occurrence:
            raise LookupError(f"page {self.page.page_number}: {text!r} not found (region={region}, found={len(boxes)})")
        return boxes[occurrence]

    def right_of(self, label: str, occurrence: int = 0, reach: float = 260) -> Box:
        """Region on the same line, to the right of a label."""
        x0, top, x1, bottom = self.find(label, occurrence=occurrence)
        return (x1, top - 4, x1 + reach, bottom + 4)

    def below(self, label: str, occurrence: int = 0, depth: float = 16, reach: float = 260) -> Box:
        """Region directly under a label (for "label above value" layouts)."""
        x0, top, x1, bottom = self.find(label, occurrence=occurrence)
        return (x0 - 4, bottom, x0 + reach, bottom + depth)

    def band(self, top: float, bottom: float) -> Box:
        return (0, top, float(self.page.width), bottom)


def _inside(box: Box, region: Box) -> bool:
    x0, top, x1, bottom = box
    cy = (top + bottom) / 2
    return x0 >= region[0] - 1 and x1 <= region[2] + 1 and region[1] <= cy <= region[3]


def _union(boxes: list[Box]) -> Box:
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


# --------------------------------------------------------------------------- values


def mock_confidence(field_id: str) -> float:
    if field_id in LOW_CONFIDENCE:
        return LOW_CONFIDENCE[field_id]
    digest = int(hashlib.sha256(field_id.encode()).hexdigest(), 16)
    return round(0.88 + (digest % 12) / 100, 2)


_NUMBER = re.compile(r"-?\d[\d,]*(?:\.\d+)?")


def normalize(value: str, kind: str | None) -> str | None:
    if kind in ("amount", "number"):
        # Take the number itself, so prefixes/suffixes like "Rs." or "kg" don't leak in.
        match = _NUMBER.search(value)
        if not match:
            return None
        number = match.group().replace(",", "")
        return f"{float(number):.2f}" if kind == "amount" else number
    if kind == "date":
        for fmt in ("%d-%b-%Y", "%d %b %Y"):
            try:
                return datetime.strptime(value, fmt).date().isoformat()
            except ValueError:
                pass
    return None


@dataclass
class Spec:
    key: str
    label: str
    text: str | list[str]  # list = value printed over several lines
    section: str | None = None
    kind: str | None = None  # amount | number | date
    region: Box | None = None
    occurrence: int = 0
    value: str | None = None  # override the stored value (e.g. join lines)


@dataclass
class SubDoc:
    id: str
    type: str
    label: str
    page: int  # 1-based
    classifier_confidence: float
    fields: list[dict] = field(default_factory=list)
    tables: list[dict] = field(default_factory=list)


def build_field(loc: Locator, page_number: int, field_id: str, spec: Spec) -> dict:
    lines = spec.text if isinstance(spec.text, list) else [spec.text]
    boxes = []
    for i, line in enumerate(lines):
        region = spec.region
        if i > 0:  # continuation lines sit just below the previous one
            prev = boxes[-1]
            region = (prev[0] - 40, prev[3] - 2, prev[0] + 300, prev[3] + 16)
        boxes.append(loc.find(line, region, spec.occurrence if i == 0 else 0))
    x0, top, x1, bottom = _union(boxes)
    w, h = float(loc.page.width), float(loc.page.height)
    value = spec.value or " ".join(lines)
    return {
        "id": field_id,
        "key": spec.key,
        "label": spec.label,
        "section": spec.section,
        "value": value,
        "normalizedValue": normalize(value, spec.kind),
        "confidence": mock_confidence(field_id),
        "page": page_number,
        "box": {
            "x": round(x0 / w, 5),
            "y": round(top / h, 5),
            "width": round((x1 - x0) / w, 5),
            "height": round((bottom - top) / h, 5),
        },
        "corrected": False,
        "originalValue": None,
    }


def add_fields(loc: Locator, doc: SubDoc, specs: list[Spec]) -> None:
    for spec in specs:
        doc.fields.append(build_field(loc, doc.page, f"{doc.id}.{spec.key}", spec))


def add_table(
    loc: Locator,
    doc: SubDoc,
    table_id: str,
    label: str,
    columns: list[tuple[str, str, str]],  # key, label, align
    rows: list[dict[str, str | list[str] | tuple[str, str]]],
    anchor_column: str,
    end_marker: str,
) -> None:
    """Rows are found by their anchor cell; each row's cells are searched inside that row's band."""
    anchors = []
    for row in rows:
        text = row[anchor_column]
        first = text[0] if isinstance(text, list) else text
        anchors.append(loc.find(first)[1])
    end = loc.find(end_marker, region=loc.band(anchors[-1], float(loc.page.height)))[1]
    bounds = anchors[1:] + [end]

    out_rows = []
    for i, row in enumerate(rows):
        band = loc.band(anchors[i] - 8, bounds[i] - 2)
        cells = {}
        for key, col_label, _align in columns:
            text = row[key]
            kind = None
            if isinstance(text, tuple):  # (text, kind)
                text, kind = text
            field_id = f"{doc.id}.{table_id}.r{i + 1}.{key}"
            spec = Spec(key=key, label=col_label, text=text, kind=kind, region=band)
            cells[key] = build_field(loc, doc.page, field_id, spec)
        out_rows.append({"id": f"{doc.id}.{table_id}.r{i + 1}", "cells": cells})

    doc.tables.append(
        {
            "id": f"{doc.id}.{table_id}",
            "label": label,
            "columns": [{"key": k, "label": l, "align": a} for k, l, a in columns],
            "rows": out_rows,
        }
    )


# --------------------------------------------------------------------------- page 1: tax invoice


def tax_invoice(loc: Locator) -> SubDoc:
    doc = SubDoc("inv", "tax_invoice", "Tax Invoice", 1, 0.97)
    S = Spec
    add_fields(
        loc,
        doc,
        [
            S("invoice_number", "Invoice No.", "CAP/2025-26/0727", "Invoice details", region=loc.right_of("Invoice No.")),
            S("invoice_date", "Invoice Date", "20-Jan-2026", "Invoice details", "date", region=loc.right_of("Invoice Date")),
            S("buyer_order_number", "Buyer's Order No.", "VSS/PO/261613", "Invoice details", region=loc.right_of("Buyer's Order No.")),
            S("order_date", "Order Date", "22-Dec-2025", "Invoice details", "date", region=loc.right_of("Order Date")),
            S("reverse_charge", "Reverse Charge", "N", "Invoice details", region=loc.right_of("Reverse Charge (Y/N)")),
            S("place_of_supply", "Place of Supply", "Karnataka (29)", "Invoice details", region=loc.right_of("Place of Supply")),
            S("eway_bill_number", "E-Way Bill No.", "175693676751", "Invoice details", region=loc.right_of("E-Way Bill No.")),
            S("ack_number", "Ack No.", "936911419088217", "Invoice details"),
            S("transport_mode", "Transport Mode", "Air", "Shipment", region=loc.right_of("Transport Mode")),
            S("flight_number", "Flight No.", "FK3184", "Shipment", region=loc.right_of("Flight No.")),
            S("awb_number", "AWB / HAWB No.", "CAF/MAA/26/28641", "Shipment", region=loc.right_of("AWB / HAWB No.")),
            S("date_of_supply", "Date of Supply", "22-Jan-2026", "Shipment", "date", region=loc.right_of("Date of Supply")),
            S("seller_name", "Seller", "CELESTRA ASSEMBLY PRIVATE LIMITED", "Seller"),
            S("seller_gstin", "Seller GSTIN", "33AAHCC4821L1Z7", "Seller"),
            S("seller_pan", "Seller PAN", "AAHCC4821L", "Seller"),
            S("buyer_name", "Buyer (billed to)", "Vayu Smart Systems Pvt. Ltd.", "Buyer"),
            S(
                "buyer_address",
                "Buyer address",
                ["Plot 42, Electronic City Phase II", "Bengaluru, Karnataka 560100"],
                "Buyer",
            ),
            S("buyer_gstin", "Buyer GSTIN", "29AAGCV5521K1Z3", "Buyer"),
            S("total_taxable_value", "Total taxable value", "1,01,82,848.50", "Totals", "amount", region=loc.right_of("Total Taxable Value", reach=340)),
            S("igst_total", "IGST @ 18%", "18,32,912.73", "Totals", "amount", region=loc.right_of("Add: IGST @ 18%", reach=340)),
            S("round_off", "Round off", "-0.23", "Totals", "amount", region=loc.right_of("Round Off", reach=340)),
            S("grand_total", "Grand total (INR)", "Rs. 1,20,15,761.00", "Totals", "amount"),
            S(
                "amount_in_words",
                "Amount in words",
                "Rupees One Crore Twenty Lakh Fifteen Thousand Seven Hundred Sixty One Only",
                "Totals",
            ),
            S("bank_name", "Bank name", "Coromandel Mercantile Bank Ltd.", "Bank details"),
            S("account_number", "Account no.", "50200071548263", "Bank details"),
            S("ifsc", "IFSC", "CMBL0000417", "Bank details"),
            S("swift", "SWIFT", "CMBLINBBMAA", "Bank details"),
            S("branch", "Branch", "Guindy Industrial Estate, Chennai", "Bank details"),
            S("payment_terms", "Payment terms", "45 days from date of invoice", "Terms"),
            S("due_date", "Due date", "06-Mar-2026", "Terms", "date"),
        ],
    )
    items = [
        ("Telecom Power Rectifier 2 kW,", "hot-swap", "CAP-TPR-2K", "85044010", "220", "10,327.45", "22,72,039.00", "4,08,967.02", "26,81,006.02"),
        ("Set-Top Box Main Board,", "DVB-S2", "CAP-STB-MB2", "85291099", "2,150", "1,343.96", "28,89,514.00", "5,20,112.52", "34,09,626.52"),
        ("LED Lighting Driver 100W,", "0-10V dimming", "CAP-LED-100W", "85044090", "2,550", "950.73", "24,24,361.50", "4,36,385.07", "28,60,746.57"),
        ("EV Charger Control Board 22 kW,", "OCPP 2.0", "CAP-EVC-CB22", "85371000", "230", "6,471.55", "14,88,456.50", "2,67,922.17", "17,56,378.67"),
        ("Smart Energy Meter PCBA,", "1-Phase, 220V", "CAP-SMB-1P220", "90289090", "750", "1,477.97", "11,08,477.50", "1,99,525.95", "13,08,003.45"),
    ]
    add_table(
        loc,
        doc,
        "items",
        "Line items",
        [
            ("description", "Description", "left"),
            ("part_number", "Part no.", "left"),
            ("hsn", "HSN", "left"),
            ("quantity", "Qty", "right"),
            ("uom", "UOM", "left"),
            ("rate", "Rate", "right"),
            ("taxable_value", "Taxable value", "right"),
            ("igst_rate", "IGST %", "right"),
            ("igst_amount", "IGST amount", "right"),
            ("total", "Total", "right"),
        ],
        [
            {
                "description": [d1, d2],
                "part_number": pn,
                "hsn": hsn,
                "quantity": (qty, "number"),
                "uom": "NOS",
                "rate": (rate, "amount"),
                "taxable_value": (taxable, "amount"),
                "igst_rate": "18%",
                "igst_amount": (igst, "amount"),
                "total": (total, "amount"),
            }
            for d1, d2, pn, hsn, qty, rate, taxable, igst, total in items
        ],
        anchor_column="description",
        end_marker="Total",
    )
    return doc


# --------------------------------------------------------------------------- page 2: packing list


def packing_list(loc: Locator) -> SubDoc:
    doc = SubDoc("pl", "packing_list", "Packing List", 2, 0.95)
    S = Spec
    add_fields(
        loc,
        doc,
        [
            S("packing_list_number", "P/L No.", "CAP/PL/2025-26/0727", "Reference"),
            S("packing_list_date", "P/L date", "22-Jan-2026", "Reference", "date"),
            S("invoice_number", "Invoice No.", "CAP/2025-26/0727", "Reference"),
            S("invoice_date", "Invoice date", "20-Jan-2026", "Reference", "date"),
            S("buyer_order_number", "Buyer's Order No.", "VSS/PO/261613", "Reference"),
            S("exporter_name", "Exporter", "Celestra Assembly Private Limited", "Parties"),
            S("consignee_name", "Consignee", "Vayu Smart Systems Pvt. Ltd.", "Parties"),
            S("pre_carriage", "Pre-carriage by", "Road", "Shipment", region=loc.below("Pre-carriage by")),
            S("place_of_receipt", "Place of receipt", "Sriperumbudur", "Shipment", region=loc.below("Place of Receipt by Pre-carrier")),
            S("flight", "Vessel / Flight", "FK3184 / 23-Jan-2026", "Shipment"),
            S("port_of_loading", "Port of loading", "CHENNAI, INDIA (MAA)", "Shipment"),
            S("port_of_discharge", "Port of discharge", "BENGALURU, INDIA (BLR)", "Shipment"),
            S("terms_of_delivery", "Terms of delivery", "EXW Sriperumbudur", "Shipment"),
            S("total_packages", "Total packages", "109 Corrugated Boxes", "Package summary", region=loc.right_of("Total No. of Packages:")),
            S("total_net_weight", "Total net weight", "1,751.80 kg", "Package summary", "number", region=loc.right_of("Total Net Weight:")),
            S("total_gross_weight", "Total gross weight", "1,893.20 kg", "Package summary", "number", region=loc.right_of("Total Gross Weight:")),
            S("total_volume", "Total volume", "9.032 CBM", "Package summary", "number", region=loc.right_of("Total Volume:")),
        ],
    )
    items = [
        ("C/No. 1-28", "28 Corrugated", "Telecom Power Rectifier 2 kW, hot-swap", "220 NOS", "484.00", "528.80", "55x45x30"),
        ("C/No. 29-50", "22 Corrugated", "Set-Top Box Main Board, DVB-S2", "2,150 NOS", "236.50", "260.70", "55x45x40"),
        ("C/No. 51-93", "43 Corrugated", "LED Lighting Driver 100W, 0-10V dimming", "2,550 NOS", "892.50", "944.10", "55x40x35"),
        ("C/No. 94-101", "8 Corrugated", "EV Charger Control Board 22 kW, OCPP 2.0", "230 NOS", "71.30", "82.50", "60x40x35"),
        ("C/No. 102-109", "8 Corrugated", "Smart Energy Meter PCBA, 1-Phase, 220V", "750 NOS", "67.50", "77.10", "55x45x40"),
    ]
    add_table(
        loc,
        doc,
        "items",
        "Packages",
        [
            ("marks", "Marks & Nos.", "left"),
            ("packages", "Packages", "left"),
            ("description", "Description", "left"),
            ("quantity", "Quantity", "right"),
            ("net_weight", "Net wt (kg)", "right"),
            ("gross_weight", "Gross wt (kg)", "right"),
            ("dimensions", "Dimensions (cm)", "left"),
        ],
        [
            {
                "marks": marks,
                "packages": [pkgs, "Boxes"],
                "description": desc,
                "quantity": (qty, "number"),
                "net_weight": (net, "number"),
                "gross_weight": (gross, "number"),
                "dimensions": dims,
            }
            for marks, pkgs, desc, qty, net, gross, dims in items
        ],
        anchor_column="marks",
        end_marker="Total",
    )
    return doc


# --------------------------------------------------------------------------- page 3: house air waybill


def air_waybill(loc: Locator) -> SubDoc:
    doc = SubDoc("awb", "air_waybill", "House Air Waybill", 3, 0.93)
    S = Spec
    add_fields(
        loc,
        doc,
        [
            S("hawb_number", "HAWB No.", "CAF/MAA/26/28641", "Waybill"),
            S("mawb_number", "MAWB No.", "659-17646160", "Waybill"),
            S("carrier", "Carrier", "Formosa Skyline Cargo Airlines", "Waybill"),
            S("forwarder", "Issued by", "Coromandel Air Freight Pvt. Ltd.", "Waybill"),
            S("issue_date", "Issue date", "23 Jan 2026", "Waybill", "date", occurrence=1),
            S("shipper_name", "Shipper", "Celestra Assembly Private Limited", "Parties"),
            S("consignee_name", "Consignee", "Vayu Smart Systems Pvt. Ltd.", "Parties"),
            S("airport_of_departure", "Airport of departure", "CHENNAI (MAA)", "Route"),
            S("airport_of_destination", "Airport of destination", "BENGALURU (BLR)", "Route"),
            S("flight", "Flight / date", "FK3184 / 23 Jan 2026 MAA-BLR", "Route"),
            S("incoterms", "Incoterms", "EXW Sriperumbudur", "Route"),
            S("freight_terms", "Freight", "PREPAID", "Route"),
            S("pieces", "Pieces", "109", "Cargo"),
            S("gross_weight", "Gross weight (kg)", "1,893.2", "Cargo", "number"),
            S("chargeable_weight", "Chargeable weight (kg)", "1,893.5", "Cargo", "number"),
            S("volume", "Volume (m³)", "9.032", "Cargo", "number"),
            S(
                "goods_description",
                "Description of goods",
                ["ELECTRONIC ASSEMBLIES (PCBA) AND POWER", "SUPPLIES"],
                "Cargo",
            ),
            S("invoice_reference", "Invoice reference", "CAP/2025-26/0727", "Cargo"),
            S("total_charges", "Total charges (INR)", "7,86,928.95", "Charges", "amount"),
            S("declared_value_customs", "Declared value for customs", "INR 1,20,15,761.00", "Charges", "amount"),
        ],
    )
    charges = [
        ("Air freight", "1,893.5 kg x 385.94", "7,30,777.39"),
        ("Terminal handling", "HDL", "47,310.56"),
        ("Export customs clearance", "CUS", "6,315.00"),
        ("Documentation fee", "DOC", "2,526.00"),
    ]
    add_table(
        loc,
        doc,
        "charges",
        "Charges",
        [("charge", "Charge", "left"), ("rate", "Rate", "left"), ("prepaid", "Prepaid (INR)", "right")],
        [{"charge": c, "rate": r, "prepaid": (p, "amount")} for c, r, p in charges],
        anchor_column="charge",
        end_marker="TOTAL",
    )
    return doc


# --------------------------------------------------------------------------- output


def finish(doc: SubDoc) -> dict:
    values = [f["confidence"] for f in doc.fields] + [
        cell["confidence"] for t in doc.tables for r in t["rows"] for cell in r["cells"].values()
    ]
    return {
        "id": doc.id,
        "type": doc.type,
        "label": doc.label,
        "pages": [doc.page],
        "classifierConfidence": doc.classifier_confidence,
        "confidence": round(sum(values) / len(values), 4),
        "fields": doc.fields,
        "tables": doc.tables,
    }


def draw_preview(pdf: pdfplumber.PDF, docs: list[SubDoc], out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    for doc in docs:
        page = pdf.pages[doc.page - 1]
        w, h = float(page.width), float(page.height)
        cells = [c for t in doc.tables for r in t["rows"] for c in r["cells"].values()]
        img = page.to_image(resolution=110)
        for f in doc.fields + cells:
            b = f["box"]
            rect = (b["x"] * w, b["y"] * h, (b["x"] + b["width"]) * w, (b["y"] + b["height"]) * h)
            low = f["confidence"] < 0.85
            img.draw_rect(rect, stroke=(217, 119, 6) if low else (5, 150, 105), fill=(0, 0, 0, 0), stroke_width=1)
        target = out_dir / f"page-{doc.page}.png"
        img.save(target)
        print(f"preview: {target}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pdf", type=Path, help="path to TRN-CAP-0001.pdf")
    parser.add_argument("--preview", type=Path, help="write PNGs with the boxes drawn to this folder")
    args = parser.parse_args()

    with pdfplumber.open(args.pdf) as pdf:
        for p in pdf.pages:
            assert p.bbox[0] == 0 and p.bbox[1] == 0, "page has an offset crop box; boxes would be shifted"
        docs = [
            tax_invoice(Locator(pdf.pages[0])),
            packing_list(Locator(pdf.pages[1])),
            air_waybill(Locator(pdf.pages[2])),
        ]
        page_count = len(pdf.pages)
        if args.preview:
            draw_preview(pdf, docs, args.preview)

    fixture = {
        "fileName": "TRN-CAP-0001.pdf",
        "sizeBytes": args.pdf.stat().st_size,
        "pageCount": page_count,
        "pdfPath": "samples/TRN-CAP-0001.pdf",
        "subDocuments": [finish(d) for d in docs],
    }
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(fixture, indent=2, ensure_ascii=False) + "\n")
    OUT_PDF.parent.mkdir(parents=True, exist_ok=True)
    if args.pdf.resolve() != OUT_PDF.resolve():
        shutil.copyfile(args.pdf, OUT_PDF)

    total = sum(len(d.fields) + sum(len(r["cells"]) for t in d.tables for r in t["rows"]) for d in docs)
    print(f"wrote {OUT_JSON.relative_to(ROOT)} ({total} values with boxes)")
    print(f"copied sample to {OUT_PDF.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
