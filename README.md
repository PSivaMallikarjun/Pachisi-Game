# Pachisi 3D (పచ్చిసి) — Royal Indian Board Game

An interactive **3D Pachisi** web application powered by a **Python FastAPI** authoritative rules engine (with WebSockets) and a **React + Three.js (`@react-three/fiber`)** 3D scene featuring seated virtual player dolls (*bommalu*), animated cowrie shell (*gavvalu*) tossing, hop-by-hop piece movement, and both **Online Multiplayer** and **Offline Pass-and-Play / AI** modes.

## Features
- **Authentic Pachisi Rules (FastAPI Backend)**:
  - 96-cell cross-shaped board + central **Charkoni** home & 12 safe **Charkha** squares.
  - **6-Cowrie** (25 Pachisi, 10 Dasa, 6 Chhah + grace bonus throws) & **7-Cowrie** modes.
  - **Captures (కాయలను చంపడం)**: Landing on an opponent's single pawn sends it back to Charkoni and awards a bonus throw.
  - **Jodi Protection**: Stacking 2+ of your own pawns protects them from single-pawn capture.
  - **Exact Finish** into Charkoni Home (`84` steps).
  - **Free-for-All (2–4 players)** and **2v2 Classic Royal Teams** (Red+Yellow vs Green+Blue).
- **3D Visuals & Animations (React Three Fiber)**:
  - Stylized **3D Virtual Player Dolls** (*Maharaja, Maharani, Senapati, Acharya*) seated on royal cushions around the board — breathing idle animations, swirling wrist-flick cowrie tossing (*parchis thipputhu*), and victory/capture cheering.
  - **3D Cowrie Shells** arcing from the active player's hand onto the central Charkoni with realistic tumble, bounce, and mouth-up / mouth-down settle states.
  - **Hop-by-hop 3D pawn animations** along the exact cross path + procedural Web Audio API sound effects.
- **Play Anywhere or Offline**:
  - **Online Rooms**: Create a room, share the invite link (`?room=CODE`), and play in real time via WebSockets (with optional AI bots).
  - **Offline / Local Mode**: Pick 2, 3, or 4 seats, toggle Human vs AI Bot for each seat, customize avatars & names, and play pass-and-play or solo vs AI.

## Quick Start (Local)

### 1. Backend (Python FastAPI)
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

Or on Windows PowerShell from the root directory:
```powershell
.\start.ps1
```

Then open `http://localhost:5173`.

## Running Backend Tests
```bash
cd backend
.venv\Scripts\python.exe -m pytest tests -v
```
