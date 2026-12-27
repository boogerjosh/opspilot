"""Hybrid lexical + lightweight vector RAG retriever.

In production Docker deployments with PostgreSQL + pgvector, embeddings are stored in
`document_chunks.embedding vector(1536)` and queried with cosine distance (`<=>`).
In local Zero-Key Demo Mode, this module uses deterministic hashed-n-gram cosine vectors
combined with BM25-style term overlap so retrieval works cleanly without external keys.
"""

from __future__ import annotations

import hashlib
import math
import re
from datetime import datetime, timezone

from app.models import DocumentChunk, DocumentCreate, DocumentRecord
from app.seed import SEED_DOCUMENTS

STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
    "have", "has", "had", "what", "when", "where", "which", "who", "how", "can",
    "does", "must", "into", "their", "about", "our", "your", "all", "any", "not",
    "is", "on", "in", "of", "to", "or", "be", "at", "by", "as", "it", "an",
}

VECTOR_DIM = 128


def _tokenize(text: str) -> list[str]:
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    return [t for t in tokens if len(t) > 1 and t not in STOPWORDS]


def _embed_deterministic(text: str) -> list[float]:
    vec = [0.0] * VECTOR_DIM
    tokens = _tokenize(text)
    if not tokens:
        return vec
    for tok in tokens:
        digest = hashlib.sha256(tok.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:2], "big") % VECTOR_DIM
        sign = 1.0 if digest[2] % 2 == 0 else -1.0
        vec[idx] += sign
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def _cosine(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


class HybridRAGStore:
    def __init__(self) -> None:
        self._documents: dict[str, DocumentRecord] = {}
        self._chunks: list[tuple[DocumentChunk, list[float], set[str]]] = []
        self._counter = 0
        self._load_seed()

    def _load_seed(self) -> None:
        for item in SEED_DOCUMENTS:
            self._index_raw(
                doc_id=item["id"],
                code=item["code"],
                title=item["title"],
                category=item["category"],
                content=item["content"],
                source=item["source"],
            )
        self._counter = len(SEED_DOCUMENTS)

    def _index_raw(
        self,
        doc_id: str,
        code: str,
        title: str,
        category: str,
        content: str,
        source: str,
    ) -> DocumentRecord:
        paragraphs = [p.strip() for p in re.split(r"\n\s*\n", content) if p.strip()]
        if not paragraphs:
            paragraphs = [content.strip()]

        now = datetime.now(timezone.utc).isoformat()
        for idx, para in enumerate(paragraphs, start=1):
            sec_match = re.match(r"^(Section\s+[\d.]+[^:]*):", para)
            section = sec_match.group(1) if sec_match else f"Chunk {idx}"
            chunk = DocumentChunk(
                chunk_id=f"{code}-c{idx}",
                doc_id=doc_id,
                doc_title=title,
                section=section,
                text=para,
            )
            full_text = f"{code} {title} {category} {para}"
            self._chunks.append((chunk, _embed_deterministic(full_text), set(_tokenize(full_text))))

        record = DocumentRecord(
            id=doc_id,
            code=code,
            title=title,
            category=category,
            status="indexed",
            chunk_count=len(paragraphs),
            word_count=len(content.split()),
            updated_at=now,
            source=source,
        )
        self._documents[doc_id] = record
        return record

    def list_documents(self) -> list[DocumentRecord]:
        return list(self._documents.values())

    def ingest_document(self, payload: DocumentCreate) -> DocumentRecord:
        self._counter += 1
        code = f"DOC-{self._counter:02d}"
        doc_id = f"doc-custom-{self._counter:02d}"
        return self._index_raw(
            doc_id=doc_id,
            code=code,
            title=payload.title,
            category=payload.category,
            content=payload.content,
            source=payload.source,
        )

    def search(self, query: str, top_k: int = 3, min_score: float = 0.14) -> list[DocumentChunk]:
        q_tokens = set(_tokenize(query))
        if not q_tokens:
            return []
        q_vec = _embed_deterministic(query)

        scored: list[tuple[float, DocumentChunk]] = []
        for chunk, c_vec, c_tokens in self._chunks:
            overlap = len(q_tokens & c_tokens) / max(len(q_tokens), 1)
            if overlap == 0:
                continue
            cos = max(0.0, _cosine(q_vec, c_vec))
            hybrid_score = round(0.65 * overlap + 0.35 * cos, 4)
            if hybrid_score >= min_score:
                scored.append((hybrid_score, chunk.model_copy(update={"score": hybrid_score})))

        scored.sort(key=lambda item: item[0], reverse=True)
        return [c for _, c in scored[:top_k]]


rag_store = HybridRAGStore()
