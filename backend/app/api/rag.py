from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Dict, Any
from ..services.rag_engine import rag_engine

router = APIRouter()

class RAGSearchRequest(BaseModel):
    query: str
    top_k: int = 4

@router.post("/search")
async def search_medical_knowledge(req: RAGSearchRequest):
    results = rag_engine.search(req.query, top_k=req.top_k)
    return {
        "query": req.query,
        "count": len(results),
        "results": results
    }

@router.get("/documents")
async def list_indexed_documents():
    return {
        "total_documents": len(rag_engine.documents),
        "documents": [
            {
                "id": d["id"],
                "type": d["type"],
                "title": d["title"],
                "category": d["category"],
                "summary": d["summary"]
            }
            for d in rag_engine.documents
        ]
    }
