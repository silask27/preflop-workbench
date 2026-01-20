# api/app/main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# (Next file) we'll create this router at api/app/routes/preflop.py
try:
    from app.routes.preflop import router as preflop_router
except Exception:
    preflop_router = None

app = FastAPI(title="Preflop Workbench API", version="0.1.0")

# Allow Vite dev server to call the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "*",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {"ok": True, "service": "preflop-workbench-api"}

if preflop_router:
    app.include_router(preflop_router, prefix="/preflop", tags=["preflop"])
