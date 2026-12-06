import os
import sys
import subprocess
import webbrowser
import threading
import time

def open_browser():
    time.sleep(2)
    try:
        webbrowser.open("http://127.0.0.1:8000")
    except Exception:
        pass

def main():
    root_dir = os.path.dirname(os.path.abspath(__file__))
    backend_dir = os.path.join(root_dir, "backend")
    frontend_dir = os.path.join(root_dir, "frontend")
    dist_dir = os.path.join(frontend_dir, "dist")

    # Add backend to sys.path
    if backend_dir not in sys.path:
        sys.path.insert(0, backend_dir)
    os.environ["PYTHONPATH"] = backend_dir
    os.environ["PYTHONUTF8"] = "1"

    print("==========================================================")
    print("      MedAgent AI -- Real-Time Healthcare Assistant       ")
    print("==========================================================")

    # Build frontend if dist missing
    if not os.path.exists(os.path.join(dist_dir, "index.html")):
        print("[INFO] Building frontend production bundle...")
        npm_cmd = os.path.join(os.path.expanduser("~"), ".tools", "node", "npm.cmd")
        if not os.path.exists(npm_cmd):
            npm_cmd = "npm"
        subprocess.run([npm_cmd, "run", "build"], cwd=frontend_dir, check=True)

    print("\n[OK] Unified MedAgent AI Service is starting at http://127.0.0.1:8000")
    print("-> Web App UI:        http://127.0.0.1:8000")
    print("-> API Documentation: http://127.0.0.1:8000/api/docs\n")
    print("Opening browser...")

    threading.Thread(target=open_browser, daemon=True).start()

    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=False, app_dir=backend_dir)

if __name__ == "__main__":
    main()
