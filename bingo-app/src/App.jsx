import React, { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import "./styles.css";

const API_BASE = "http://www.hyeumine.com";

const PRIMARY_COLOR = "#ff7f50";   // radiant cinnamon wood
const SECONDARY_COLOR = "#D2AB98";

function App() {
  const { code } = useParams();
  const [gameCode, setGameCode] = useState(code || "");
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState(""); // "success" or "error"
  const [createdGameCode, setCreatedGameCode] = useState("");

  // Automatically join game when code is provided in URL
  useEffect(() => {
    if (code && cards.length === 0) {
      // Small delay to allow UI to render first
      const timer = setTimeout(() => {
        handleJoinGameWithCode(code);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [code, cards.length]);

  // Convert Bingo card format from API to 5x5 matrix
  function convertCardFormat(apiCard) {
    // API returns card as {B: [...], I: [...], N: [...], G: [...], O: [...]}
    // We need to convert it to a 5x5 matrix array
    const columns = ['B', 'I', 'N', 'G', 'O'];
    const matrix = [];
    
    // Create 5 rows
    for (let i = 0; i < 5; i++) {
      const row = [];
      // For each column, take the i-th element
      for (const col of columns) {
        row.push(apiCard[col][i]);
      }
      matrix.push(row);
    }
    
    return matrix;
  }

  async function handleJoinGameWithCode(codeToUse) {
    setMessage("");
    setMessageType("");
    setLoading(true);

    const trimmedCode = codeToUse.trim();
    if (!trimmedCode) {
      setMessage("Please enter a game code.");
      setMessageType("error");
      setLoading(false);
      return;
    }

    try {
      // Ensure we're using the correct protocol (http, not https)
      const url = `${API_BASE}/getcard.php?bcode=${encodeURIComponent(trimmedCode)}`;
      console.log("Fetching card from:", url);
      
      const res = await fetch(url, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-cache',
        credentials: 'omit'
      });
      
      console.log("Response status:", res.status);
      console.log("Response headers:", [...res.headers.entries()]);
      
      const text = (await res.text()).trim();
      
      // Log the raw response for debugging
      console.log("Raw API response:", text);

      if (text === "0") {
        setMessage("Game code not found. Please check and try again.");
        setMessageType("error");
        return;
      }

      let data;
      try {
        data = JSON.parse(text);
      } catch (parseError) {
        console.error("JSON Parse Error:", parseError);
        console.log("Response that failed to parse:", text);
        setMessage("Unexpected response format from server.");
        setMessageType("error");
        return;
      }

      // Log parsed data for debugging
      console.log("Parsed data:", data);

      const { playcard_token, card } = data;

      // Validate the response structure
      if (!playcard_token || !card || typeof card !== 'object') {
        setMessage("Invalid card data from server. Expected playcard_token and card object.");
        setMessageType("error");
        return;
      }

      // Convert card format from API to 5x5 matrix
      let convertedCard;
      try {
        convertedCard = convertCardFormat(card);
      } catch (convertError) {
        console.error("Card conversion error:", convertError);
        setMessage("Error converting card format from server.");
        setMessageType("error");
        return;
      }

      const marks = convertedCard.map((row) => row.map(() => false));

      setCards((prev) => [
        ...prev,
        {
          id: Date.now() + Math.random(),
          gameCode: trimmedCode,
          playcardToken: playcard_token,
          card: convertedCard,
          marks,
          status: "Playing",
        },
      ]);

      setMessage("Card added. You can request more cards for the same game code.");
      setMessageType("success");
    } catch (err) {
      console.error("Network Error:", err);
      if (err instanceof TypeError && err.message.includes('fetch')) {
        setMessage("Network error. Please check your internet connection.");
      } else {
        setMessage("Error joining game. Check your connection.");
      }
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateGame() {
    setMessage("");
    setMessageType("");
    setCreatedGameCode("");
    setLoading(true);
    try {
      const url = `${API_BASE}/newbingogame.php`;
      console.log("Creating game at:", url);
      
      const res = await fetch(url, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-cache',
        credentials: 'omit'
      });
      
      console.log("Response status:", res.status);
      console.log("Response headers:", [...res.headers.entries()]);
      
      const text = (await res.text()).trim();
      
      // Log the raw response for debugging
      console.log("Create game response:", text);
      
      // Extract game code from response (in case it's HTML with embedded code)
      let gameCode = text;
      
      // If response looks like HTML, try to extract the game code
      if (text.includes('<') && text.includes('>')) {
        // Try to find 8-character alphanumeric code
        const codeMatch = text.match(/[A-Za-z0-9]{8}/);
        if (codeMatch) {
          gameCode = codeMatch[0];
          console.log("Extracted game code from HTML:", gameCode);
        } else {
          console.log("Could not extract game code from HTML response");
        }
      }

      if (!gameCode || gameCode === "0") {
        setMessage("Failed to create a new game. Try again.");
        setMessageType("error");
      } else {
        setCreatedGameCode(gameCode);
        setGameCode(gameCode);
        setMessage(`New game created with code: ${gameCode}`);
        setMessageType("success");
      }
    } catch (err) {
      console.error("Create game error:", err);
      if (err instanceof TypeError && err.message.includes('fetch')) {
        setMessage("Network error. Please check your internet connection.");
      } else {
        setMessage("Error creating game. Check your connection.");
      }
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }

  async function handleJoinGame(e) {
    e.preventDefault();
    handleJoinGameWithCode(gameCode);
  }

  function toggleCell(cardId, rowIndex, colIndex) {
    setCards((prev) =>
      prev.map((c) => {
        if (c.id !== cardId) return c;
        const newMarks = c.marks.map((row, r) =>
          row.map((marked, cIndex) =>
            r === rowIndex && cIndex === colIndex ? !marked : marked
          )
        );
        return { ...c, marks: newMarks };
      })
    );
  }

  async function checkWin(cardId, playcardToken) {
    setMessage("");
    setMessageType("");
    setLoading(true);
    try {
      const url = `${API_BASE}/checkwin.php?playcard_token=${encodeURIComponent(playcardToken)}`;
      console.log("Checking win status at:", url);
      
      const res = await fetch(url, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-cache',
        credentials: 'omit'
      });
      
      console.log("Response status:", res.status);
      console.log("Response headers:", [...res.headers.entries()]);
      
      const text = (await res.text()).trim();
      
      console.log("Win check response:", text);

      setCards((prev) =>
        prev.map((c) => {
          if (c.id !== cardId) return c;
          if (text === "1") {
            setMessage("🎉 Congratulations! You have a winning card! 🎉");
            setMessageType("success");
            return { ...c, status: "WINNER 🎉" };
          }
          if (text === "0") {
            setMessage("Not a winning card yet. Keep playing!");
            setMessageType("success");
            return { ...c, status: "Not yet winning" };
          }
          setMessage("Unknown response from server.");
          setMessageType("error");
          return { ...c, status: "Unknown response" };
        })
      );
    } catch (err) {
      console.error("Win check error:", err);
      if (err instanceof TypeError && err.message.includes('fetch')) {
        setMessage("Network error. Please check your internet connection.");
      } else {
        setMessage("Error checking win status.");
      }
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }

  function clearCards() {
    setCards([]);
    setMessage("All cards cleared.");
    setMessageType("success");
  }

  const currentBoardLink =
    gameCode.trim() !== ""
      ? `${API_BASE}/bingodashboard.php?bcode=${encodeURIComponent(gameCode.trim())}`
      : "";

  return (
    <div className="app-root">
      <header className="app-header">
        <h1 className="app-title">BINGO Multi-Card Client</h1>
        <p className="app-subtitle">
          Join a Bingo game with a code, get cards from the server, and track multiple cards at once.
        </p>
      </header>

      <main className="app-main">
        <section className="panel">
          <h2 className="panel-title">Game Setup</h2>

          <div className="panel-row">
            <button
              type="button"
              className={`primary-btn ${createdGameCode ? '' : 'animated'}`}
              onClick={handleCreateGame}
              disabled={loading}
            >
              {loading ? "Working..." : "Create New Game Code"}
            </button>
          </div>

          {createdGameCode && (
            <div className="info-box">
              <strong>New Game Code:</strong> {createdGameCode}
            </div>
          )}

          <form className="join-form" onSubmit={handleJoinGame}>
            <label className="field-label">
              Enter Game Code
              <input
                className="text-input"
                value={gameCode}
                onChange={(e) => setGameCode(e.target.value)}
                placeholder="e.g. HEelhJos"
              />
            </label>

            <button
              type="submit"
              className="primary-btn"
              disabled={loading || !gameCode.trim()}
            >
              {loading ? "Joining..." : "Join Game & Get Card"}
            </button>
          </form>

          {currentBoardLink && (
            <div className="info-box">
              <span>Game Board: </span>
              <a
                href={currentBoardLink}
                target="_blank"
                rel="noreferrer"
                className="board-link"
              >
                Open Bingo Dashboard
              </a>
            </div>
          )}

          {message && (
            <div className={`message-box ${messageType === 'success' ? 'success-message' : ''}`}>
              {message}
            </div>
          )}

          {cards.length > 0 && (
            <button type="button" className="secondary-btn" onClick={clearCards}>
              Clear All Cards
            </button>
          )}
        </section>

        <section className="cards-section">
          <div className="cards-header">
            <h2 className="panel-title">Your Cards ({cards.length})</h2>
          </div>

          {cards.length === 0 ? (
            <p className="empty-state">
              No cards yet. Create or enter a game code and click{" "}
              <strong>Join Game &amp; Get Card</strong>.
            </p>
          ) : (
            <div className="cards-grid">
              {cards.map((cardObj, index) => (
                <BingoCard
                  key={cardObj.id}
                  index={index}
                  cardData={cardObj}
                  onToggleCell={toggleCell}
                  onCheckWin={checkWin}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function BingoCard({ index, cardData, onToggleCell, onCheckWin }) {
  const { id, card, marks, status, playcardToken, gameCode } = cardData;
  const isWinner = status.includes("WINNER");

  // Column headers for Bingo card
  const columnHeaders = ['B', 'I', 'N', 'G', 'O'];

  return (
    <article className={`bingo-card ${isWinner ? 'winner' : ''}`}>
      <header className="bingo-card-header">
        <div>
          <h3 className="bingo-card-title">Card #{index + 1}</h3>
          <p className="bingo-card-meta">
            Game Code: <span>{gameCode}</span>
          </p>
          <p className="bingo-card-meta small">
            Token: <span className="token">{playcardToken}</span>
          </p>
        </div>
        <div className={`status-pill ${isWinner ? 'winner' : ''}`}>
          {status}
        </div>
      </header>

      {/* Bingo card with column headers */}
      <div className="bingo-grid">
        {/* Column headers */}
        {columnHeaders.map((header, index) => (
          <div key={`header-${index}`} className="bingo-cell bingo-header">
            {header}
          </div>
        ))}
        
        {/* Card cells */}
        {card.map((row, rIndex) =>
          row.map((value, cIndex) => {
            const marked = marks?.[rIndex]?.[cIndex];
            return (
              <button
                key={`${rIndex}-${cIndex}`}
                type="button"
                className={`bingo-cell ${marked ? "bingo-cell-marked" : ""}`}
                onClick={() => onToggleCell(id, rIndex, cIndex)}
              >
                {value}
              </button>
            );
          })
        )}
      </div>

      <footer className="bingo-card-footer">
        <button
          type="button"
          className="primary-btn full-width"
          onClick={() => onCheckWin(id, playcardToken)}
        >
          Check Win (Server)
        </button>
      </footer>
    </article>
  );
}

export default App;