websocket_connections:dict[str,WebSocket]={}

import uuid
from fastapi import WebSocket,WebSocketDisconnect,APIRouter
from agents.graph import invoke_graph
router=APIRouter()

@router.websocket('/msg')
async def message(websocket:WebSocket,subject:str):
    await websocket.accept()
    thread_id=uuid.uuid4()
    websocket_connections[thread_id]=websocket
    try:
        while True:
            data=await websocket.receive_json()
            await invoke_graph(data['query'],thread_id,subject)
                
    except WebSocketDisconnect:
        print("Websocket Disconnected")
    except Exception as e:
        print(f'Unexpected Error in connection {e}')   