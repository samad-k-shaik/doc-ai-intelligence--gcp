"""Turn Document AI output (JSON/REST form, camelCase) into contract objects.

Remember: Document AI JSON omits default values. A missing "page" means page 0,
and a vertex at the left edge has no "x". Treat missing as 0.
"""

from app.models.schemas import Box, ExtractedField, LineItemTable, TableColumn, TableRow


def to_box(entity: dict) -> Box | None:
    refs = entity.get("pageAnchor", {}).get("pageRefs", [])
    vertices = refs[0].get("boundingPoly", {}).get("normalizedVertices", []) if refs else []
    if not vertices:
        return None
    xs = [v.get("x", 0.0) for v in vertices]
    ys = [v.get("y", 0.0) for v in vertices]
    return Box(x=min(xs), y=min(ys), width=max(xs) - min(xs), height=max(ys) - min(ys))


def to_page(entity: dict, split_offset: int) -> int | None:
    """split_offset = 0-based index of the split file's first page in the original PDF."""
    refs = entity.get("pageAnchor", {}).get("pageRefs", [])
    if not refs:
        return None
    return int(refs[0].get("page", 0)) + 1 + split_offset


def humanize(key: str) -> str:
    return key.split("/")[-1].replace("_", " ").strip().capitalize()


def to_field(entity: dict, sub_id: str, split_offset: int, field_id: str | None = None) -> ExtractedField:
    key = entity.get("type", "unknown")
    normalized = entity.get("normalizedValue", {}).get("text")
    return ExtractedField(
        id=field_id or f"{sub_id}.{key}",
        key=key,
        label=humanize(key),
        section=None,  # TODO: map key -> section per document type (e.g. "Totals", "Bank details")
        value=entity.get("mentionText", ""),
        normalized_value=normalized,
        confidence=float(entity.get("confidence", 0.0)),
        page=to_page(entity, split_offset),
        box=to_box(entity),
    )


def map_classification(document: dict) -> tuple[str, float]:
    """Pick the highest-confidence class from a classifier result."""
    entities = document.get("entities", [])
    if not entities:
        return "unknown", 0.0
    best = max(entities, key=lambda e: e.get("confidence", 0.0))
    return best.get("type", "unknown"), float(best.get("confidence", 0.0))


def map_extraction(document: dict, sub_id: str, split_offset: int) -> tuple[list[ExtractedField], list[LineItemTable]]:
    """Flat entities -> fields. Entities with nested `properties` -> table rows."""
    fields: list[ExtractedField] = []
    tables: dict[str, LineItemTable] = {}
    seen: dict[str, int] = {}

    for entity in document.get("entities", []):
        props = entity.get("properties", [])
        if not props:
            field = to_field(entity, sub_id, split_offset)
            # The same key can appear twice (e.g. two dates); keep ids unique.
            n = seen.get(field.id, 0)
            seen[field.id] = n + 1
            if n:
                field.id = f"{field.id}.{n + 1}"
            fields.append(field)
            continue

        parent = entity.get("type", "rows")
        table_id = f"{sub_id}.{parent}"
        table = tables.setdefault(table_id, LineItemTable(id=table_id, label=humanize(parent), columns=[], rows=[]))
        row_id = f"{table_id}.r{len(table.rows) + 1}"
        cells: dict[str, ExtractedField] = {}
        for prop in props:
            col = prop.get("type", "value").split("/")[-1]
            if col not in {c.key for c in table.columns}:
                table.columns.append(TableColumn(key=col, label=humanize(col)))
            cells[col] = to_field(prop, sub_id, split_offset, field_id=f"{row_id}.{col}")
        table.rows.append(TableRow(id=row_id, cells=cells))

    return fields, list(tables.values())
