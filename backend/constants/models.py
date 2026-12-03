from langchain_ollama.chat_models import ChatOllama
from langchain_ollama.embeddings import OllamaEmbeddings
from langchain_google_genai import ChatGoogleGenerativeAI

from functools import lru_cache
from dotenv import load_dotenv
load_dotenv()

emdbModel=OllamaEmbeddings(model='embeddinggemma', num_ctx=2000)

chatModel=ChatOllama(model='gemma4', top_k=20, temperature=0.7, top_p=0.5)
gemini=ChatGoogleGenerativeAI(model='gemini-3.8-flash')

@lru_cache(maxsize=1)
def _get_reranker():
    import torch
    from sentence_transformers import CrossEncoder
    device = "cuda" if (torch.version.cuda is not None and torch.cuda.is_available()) else "cpu"
    return CrossEncoder("BAAI/bge-reranker-base", device=device)


class _CachedReranker:
    def __getattr__(self, name):
        return getattr(_get_reranker(), name)


reranker = _CachedReranker()