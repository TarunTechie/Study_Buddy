from fastapi import FastAPI , WebSocket , WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import uuid

from utils.fileOps import router as fileRouter
from utils.dbOps import router as dbRouter
from agents.graph import invoke_graph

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

@app.get('/')
def hello():
    return {"Server is running"}

@app.websocket('/msg')
async def message(websocket:WebSocket):
    await websocket.accept()
    thread_id=uuid.uuid4()
    try:
        while True:
            data=await websocket.receive_json()
            await invoke_graph(data['query'],thread_id,websocket)
                
    except WebSocketDisconnect:
        print("Websocket Disconnected")
    except Exception as e:
        print(f'Unexpected Error in connection {e}')   