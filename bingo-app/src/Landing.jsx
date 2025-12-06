import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./landing.css";

export default function Landing() {
  const [code, setCode] = useState("");
  const navigate = useNavigate();

  function joinGame() {
    if (!code.trim()) return;
    navigate(`/game/${code.trim()}`);
  }

  function handleKeyPress(e) {
    if (e.key === 'Enter') {
      joinGame();
    }
  }

  async function createNewGame() {
    try {
      const response = await fetch("http://www.hyeumine.com/newbingogame.php");
      const gameCode = await response.text();
      if (gameCode && gameCode !== "0") {
        navigate(`/game/${gameCode}`);
      }
    } catch (error) {
      console.error("Failed to create game:", error);
      alert("Failed to create a new game. Please try again.");
    }
  }

  return (
    <div className="landing-container">
      <div className="landing-card">
        <div className="logo-circle">B</div>
        <h1 className="title">BINGO</h1>
        <p className="subtitle">Join a game and play to win</p>

        <label className="label">Game Code</label>
        <input
          className="code-input"
          placeholder="Enter your game code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyPress={handleKeyPress}
        />

        <button className="join-btn" onClick={joinGame}>
          Join Game
        </button>
        
        <div className="divider">
          <span>or</span>
        </div>
        
        <button className="join-btn secondary" onClick={createNewGame}>
          Create New Game
        </button>
      </div>
    </div>
  );
}