from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from utils.fileOps import router as fileRouter
from utils.dbOps import router as dbRouter
from utils.websocket import router as websocketRouter
app=FastAPI()

origins = [
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(fileRouter)
app.include_router(dbRouter)
app.include_router(websocketRouter)

@app.get('/')
def hello():
    return {"Server is running"}
