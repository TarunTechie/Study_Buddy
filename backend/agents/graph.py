from fastapi import WebSocket
from langgraph.graph import START,END,StateGraph
from langgraph.checkpoint.memory import InMemorySaver

from constants.models import chatModel
from agents.types import GraphState,IntentClassfier
from agents.planner import planner
    
async def classify(state:GraphState):
    print("This got called")
    classify=chatModel.with_structured_output(IntentClassfier)
    try:
        results=await classify.ainvoke([('system',''' You are classifier agent that can classify messages based on user intent on what type of help the user needs in studying learning
                                'plan' If the user wants to get a study plan on the subject
                                'help' If the user wants help in studying in clearing doubts getting content from notes
                                'test' If the user wants to get a quiz or questions to test themselves on the subject'''),('user',state['messages'][-1].content)])
        print("This is the results",results)
        return {'message_intent':results.message_intent}
    except Exception as e:
        print(e)
        return e


graph_builder=StateGraph(GraphState)

#nodes
graph_builder.add_node('classify',classify)

#edges
graph_builder.add_edge(START,'classify')
graph_builder.add_edge('classify',END)

checkpoint=InMemorySaver()
graph=graph_builder.compile(checkpointer=checkpoint)
 

async def invoke_graph(query:str,thread_id:str,websocket:WebSocket):
    print(query)
    await graph.ainvoke({'messages':[('user',query)]},config={'configurable':{'thread_id':thread_id,'websocket':websocket}})