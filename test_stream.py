import sys
sys.stdout.reconfigure(line_buffering=True)
sys.stderr.reconfigure(line_buffering=True)
print("1. Python starting")
sys.path.insert(0, r"C:\Users\PRAJWAL D L\.gemini\antigravity\scratch\medagent-ai")
print("2. Importing agent_engine")
from backend.app.services.agent_engine import agent_engine
print("3. Imported agent_engine")

import asyncio

async def main():
    print("4. Inside main")
    count = 0
    async for chunk in agent_engine.stream_response("Can I take Dolo 650 with coffee?"):
        print(f"CHUNK: {chunk}")
        count += 1
        if count > 5:
            break
    print("5. Finished stream")

asyncio.run(main())
print("6. Done")
