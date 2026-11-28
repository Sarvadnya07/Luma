import { Annotation, DocumentRange } from "@luma/shared-types";
import { findBestMatch, normalizeString } from "./highlightEngine";

export interface PdfSpanEntry {
  span: HTMLSpanElement;
  rawStart: number;
  rawEnd: number;
}

export interface PdfTextLayerMap {
  rawText: string;
  spanMap: PdfSpanEntry[];
  normalizedText: string;
  normToRawStart: number[];
  normToRawEnd: number[];
}

export interface NormalizedPdfRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SerializedPdfSelection {
  quote: string;
  prefix: string;
  suffix: string;
  pageNumber: number;
  documentRange: DocumentRange;
  normalizedRects: NormalizedPdfRect[];
}

/**
 * Builds a contiguous character map over a rendered PDF.js `.textLayer` container,
 * preserving exact span boundaries without injecting spurious spaces between kerning spans.
 */
export function buildPdfTextLayerMap(layer: HTMLElement): PdfTextLayerMap {
  const spans = Array.from(layer.querySelectorAll("span"));
  let rawText = "";
  const spanMap: PdfSpanEntry[] = [];

  for (const span of spans) {
    const str = span.textContent || "";
    if (!str) continue;

    if (rawText.length > 0 && spanMap.length > 0) {
      const prev = spanMap[spanMap.length - 1]!;
      const prevText = prev.span.textContent || "";
      const endsWithSpace = /\s$/.test(prevText);
      const startsWithSpace = /^\s/.test(str);

      if (!endsWithSpace && !startsWithSpace) {
        const lineDiff = Math.abs(span.offsetTop - prev.span.offsetTop);
        const horizGap = span.offsetLeft - (prev.span.offsetLeft + prev.span.offsetWidth);
        if (lineDiff > 4 || horizGap > 2) {
          rawText += " ";
        }
      }
    }

    const rawStart = rawText.length;
    rawText += str;
    const rawEnd = rawStart + str.length;
    spanMap.push({ span, rawStart, rawEnd });
  }

  let normalizedText = "";
  const normToRawStart: number[] = [];
  const normToRawEnd: number[] = [];
  let i = 0;
  while (i < rawText.length) {
    const ch = rawText[i]!;
    if (/\s/.test(ch)) {
      const spaceStart = i;
      while (i < rawText.length && /\s/.test(rawText[i]!)) {
        i++;
      }
      normalizedText += " ";
      normToRawStart.push(spaceStart);
      normToRawEnd.push(i);
    } else {
      normalizedText += ch;
      normToRawStart.push(i);
      normToRawEnd.push(i + 1);
      i++;
    }
  }

  return {
    rawText,
    spanMap,
    normalizedText,
    normToRawStart,
    normToRawEnd,
  };
}

function resolveDomPointToRawOffset(
  map: PdfTextLayerMap,
  container: Node,
  offset: number,
  isEnd: boolean
): number | null {
  const spanEl =
    container.nodeType === 1 && (container as Element).tagName === "SPAN"
      ? (container as HTMLSpanElement)
      : container.parentElement?.closest("span") ?? null;

  if (spanEl) {
    const entry = map.spanMap.find((s) => s.span === spanEl);
    if (entry) {
      const spanLen = entry.span.textContent?.length || 0;
      const clamped = Math.max(0, Math.min(spanLen, offset));
      return entry.rawStart + clamped;
    }
  }

  // Fallback when selection boundary lands on the .textLayer container itself
  if (map.spanMap.length > 0) {
    if (isEnd) {
      return map.spanMap[map.spanMap.length - 1]!.rawEnd;
    }
    return map.spanMap[0]!.rawStart;
  }

  return null;
}

/**
 * Serializes a real DOM Selection Range inside a PDF.js `.textLayer` into a canonical
 * positional anchor (exact raw offsets, prefix/suffix context, and normalized page rects).
 */
export function serializePdfSelectionToAnchor(
  layer: HTMLElement,
  range: Range,
  pageNumber: number
): SerializedPdfSelection | null {
  const quote = range.toString().trim();
  if (!quote) return null;

  const map = buildPdfTextLayerMap(layer);
  if (!map.rawText.length) return null;

  const rawStart = resolveDomPointToRawOffset(map, range.startContainer, range.startOffset, false);
  const rawEnd = resolveDomPointToRawOffset(map, range.endContainer, range.endOffset, true);

  const validOffsets =
    rawStart !== null && rawEnd !== null && rawEnd > rawStart && rawEnd <= map.rawText.length;

  const startOff = validOffsets ? rawStart : 0;
  const endOff = validOffsets ? rawEnd : 0;

  const prefix = validOffsets ? map.rawText.slice(Math.max(0, startOff - 40), startOff) : "";
  const suffix = validOffsets
    ? map.rawText.slice(endOff, Math.min(map.rawText.length, endOff + 40))
    : "";

  const layerRect = layer.getBoundingClientRect();
  const normalizedRects: NormalizedPdfRect[] = [];
  if (layerRect.width > 0 && layerRect.height > 0) {
    const clientRects = Array.from(range.getClientRects());
    for (const r of clientRects) {
      if (r.width > 0 && r.height > 0) {
        normalizedRects.push({
          left: (r.left - layerRect.left) / layerRect.width,
          top: (r.top - layerRect.top) / layerRect.height,
          width: r.width / layerRect.width,
          height: r.height / layerRect.height,
        });
      }
    }
  }

  return {
    quote,
    prefix,
    suffix,
    pageNumber,
    documentRange: {
      start: {
        section_index: pageNumber - 1,
        node_id: `pdf-page-${pageNumber}`,
        char_offset: startOff,
        page_number: pageNumber,
      },
      end: {
        section_index: pageNumber - 1,
        node_id: `pdf-page-${pageNumber}`,
        char_offset: endOff,
        page_number: pageNumber,
      },
      text_snippet: quote,
    },
    normalizedRects,
  };
}

export interface ResolvedPdfRange {
  rawStart: number;
  rawEnd: number;
}

/**
 * Resolves a persisted PDF Annotation back to an exact `[rawStart, rawEnd)` range
 * in the page's text layer. Uses canonical offsets first, falling back to
 * prefix/suffix disambiguated matching only when positional offsets are unavailable.
 */
export function resolvePdfAnnotationRawRange(
  map: PdfTextLayerMap,
  ann: Annotation
): ResolvedPdfRange | null {
  if (!ann.quote || !ann.quote.trim() || !map.rawText.length) return null;

  let prefix: string | null = null;
  let suffix: string | null = null;
  let startOffset: number | undefined;
  let endOffset: number | undefined;

  try {
    const p = JSON.parse(ann.anchor_payload_json);
    prefix = p.prefix || null;
    suffix = p.suffix || null;
    if (
      p.range &&
      p.range.start &&
      p.range.end &&
      typeof p.range.start.char_offset === "number" &&
      typeof p.range.end.char_offset === "number" &&
      p.range.end.char_offset > p.range.start.char_offset
    ) {
      startOffset = p.range.start.char_offset;
      endOffset = p.range.end.char_offset;
    }
  } catch {
    // fallback to quote-only
  }

  const normQuote = normalizeString(ann.quote);
  if (!normQuote) return null;

  // 1. Canonical positional offsets (exact occurrence guarantee)
  if (
    startOffset !== undefined &&
    endOffset !== undefined &&
    startOffset >= 0 &&
    endOffset <= map.rawText.length
  ) {
    const sliceNorm = normalizeString(map.rawText.slice(startOffset, endOffset));
    if (sliceNorm.toLowerCase() === normQuote.toLowerCase()) {
      return { rawStart: startOffset, rawEnd: endOffset };
    }
  }

  // 2. Context-disambiguated recovery fallback (legacy annotations or reflowed text layer)
  const match = findBestMatch(map.normalizedText, normQuote, prefix, suffix);
  if (match) {
    const rawStart = map.normToRawStart[match.start];
    const rawEnd = map.normToRawEnd[match.end - 1];
    if (rawStart !== undefined && rawEnd !== undefined && rawEnd > rawStart) {
      return { rawStart, rawEnd };
    }
  }

  return null;
}
