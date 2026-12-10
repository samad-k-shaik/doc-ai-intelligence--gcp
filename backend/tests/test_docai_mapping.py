from app.services.docai_mapping import map_classification, map_extraction, to_box, to_page


def test_missing_page_and_x_default_to_zero():
    entity = {
        "pageAnchor": {
            "pageRefs": [
                {
                    "boundingPoly": {
                        "normalizedVertices": [{"y": 0.1}, {"x": 0.5, "y": 0.1}, {"x": 0.5, "y": 0.2}, {"y": 0.2}]
                    }
                }
            ]
        }
    }
    box = to_box(entity)
    assert box is not None
    assert (box.x, box.y, box.width) == (0.0, 0.1, 0.5)
    assert round(box.height, 6) == 0.1
    assert to_page(entity, split_offset=0) == 1  # missing "page" = page 0 -> 1-based 1
    assert to_page(entity, split_offset=2) == 3  # page relative to the original PDF


def test_no_anchor_gives_no_box():
    assert to_box({"type": "x"}) is None
    assert to_page({"type": "x"}, 0) is None


def test_classification_picks_best():
    doc = {"entities": [{"type": "packing_list", "confidence": 0.4}, {"type": "tax_invoice", "confidence": 0.9}]}
    assert map_classification(doc) == ("tax_invoice", 0.9)
    assert map_classification({}) == ("unknown", 0.0)


def test_nested_properties_become_table_rows():
    doc = {
        "entities": [
            {"type": "invoice_number", "mentionText": "A1", "confidence": 0.9},
            {
                "type": "line_item",
                "properties": [
                    {"type": "line_item/quantity", "mentionText": "5", "confidence": 0.8},
                ],
            },
            {
                "type": "line_item",
                "properties": [
                    {"type": "line_item/quantity", "mentionText": "7", "confidence": 0.95},
                ],
            },
        ]
    }
    fields, tables = map_extraction(doc, "inv", split_offset=0)
    assert [f.id for f in fields] == ["inv.invoice_number"]
    assert len(tables) == 1 and len(tables[0].rows) == 2
    assert tables[0].rows[1].cells["quantity"].id == "inv.line_item.r2.quantity"
