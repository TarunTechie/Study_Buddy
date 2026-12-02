from fastapi import WebSocket
from langgraph.graph import START,END,StateGraph
from langgraph.checkpoint.memory import InMemorySaver
from langchain_core.runnables import RunnableConfig

from constants.models import chatModel
from constants.constants import GraphState,IntentClassfier
from agents.planner import planner
from agents.helper import helper
from agents.tester import tester
from utils.websocket import websocket_connections

async def classify(state:GraphState,config:RunnableConfig):
    websocket=websocket_connections[config['configurable']['thread_id']]
    classify=chatModel.with_structured_output(IntentClassfier)
    await websocket.send_json({"type":"STEP","msg":"Thinking....."})
    try:
        results=await classify.ainvoke([('system',''' You are classifier agent that can classify messages based on user intent on what type of help the user needs in studying learning
                                'plan' If the user wants to get a study plan on the subject
                                'help' If the user wants help in studying in clearing doubts getting content from notes
                                'test' If the user wants to get a quiz or questions to test themselves on the subject'''),('user',state['messages'][-1].content)])
        await websocket.send_json({"type":"STEP","msg":'Getting '+results.message_intent})
        return {'message_intent':results.message_intent}
    except Exception as e:
        print(e)
        return e


graph_builder=StateGraph(GraphState)

#nodes
graph_builder.add_node('classify',classify)
graph_builder.add_node('plan',planner)
graph_builder.add_node('help',helper)
graph_builder.add_node('test',tester)
#edges
graph_builder.add_edge(START,'classify')
graph_builder.add_conditional_edges('classify',lambda state:state['message_intent'])
graph_builder.add_edge('plan',END)
graph_builder.add_edge('help',END)
graph_builder.add_edge('test',END)

checkpoint=InMemorySaver()
graph=graph_builder.compile(checkpointer=checkpoint)
 

async def invoke_graph(query:str,thread_id:str,subject:str):
    await graph.ainvoke({'messages':[('user',query)]},config={'configurable':{'thread_id':thread_id,'subject':subject}})