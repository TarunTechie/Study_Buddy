
from pydantic import BaseModel,Field
from typing import List, Annotated, TypedDict,Literal
from fastapi import WebSocket
from langgraph.graph import add_messages

class IntentClassfier(BaseModel):
    message_intent:Literal['plan','help','test']=Field(...,description='''Classify the message intent into 
                         'plan' If the user wants to get a study plan on the subject
                         'help' If the user wants help in studying in clearing doubts getting content from notes
                         'test' If the user wants to get a quiz or questions to test themselves on the subject''')
    
class GraphState(TypedDict):
    messages:Annotated[List,add_messages]
    message_intent:str|None
    next_node:str|None
    thread_id:str