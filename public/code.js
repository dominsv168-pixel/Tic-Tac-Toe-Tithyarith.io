// Connect to socket.io server
const socket = io();

// DOM elements
const loginScreen = document.getElementById("loginScreen");
const gameScreen = document.getElementById("gameScreen");
const loginForm = document.getElementById("loginForm");
const loginUser = document.getElementById("loginUser");
const loginPass = document.getElementById("loginPass");
const loginMsg = document.getElementById("loginMsg");

const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const chatMessages = document.getElementById("chatMessages");
const usersList = document.getElementById("usersList");

const board = document.getElementById("board");
const cells = document.querySelectorAll(".cell");
const statusDiv = document.getElementById("status");
const opponentDiv = document.getElementById("opponent");

// -------- GAME STATE --------
let currentRoom = null;
let playerSymbol = null;
let opponentName = null;
let myTurn = false; // enforce turns
let playerScore = 0;
let opponentScore = 0;

// -------- SCOREBOARD UPDATE --------
function updateScoreboard() {
  document.getElementById("playerScore").textContent = `You: ${playerScore}`;
  document.getElementById("opponentScore").textContent = `${opponentName || "Opponent"}: ${opponentScore}`;
}

// -------- WIN DETECTION --------
function checkWinner(symbol) {
  const winningCombos = [
    [0,1,2], [3,4,5], [6,7,8], // rows
    [0,3,6], [1,4,7], [2,5,8], // cols
    [0,4,8], [2,4,6]           // diagonals
  ];

  return winningCombos.some(combo => combo.every(i => cells[i].textContent === symbol));
}

// -------- MATCH WIN (5 POINTS) --------
function checkMatchWinner() {
  if (playerScore >= 5) {
    alert("🎉 You reached 5 points! You win the match!");
    resetMatch();
  } else if (opponentScore >= 1) {
    alert(`😢 ${opponentName} reached 5 points. You lose the match.`);
    resetMatch();
  }
}

function resetMatch() {
  playerScore = 0;
  opponentScore = 0;
  updateScoreboard();
  cells.forEach(cell => (cell.textContent = ""));
  myTurn = (playerSymbol === "X");
  statusDiv.textContent =
    "New match started! " + (myTurn ? "Your turn!" : "Opponent's turn...");
}

// -------- GAME: MOVES --------
cells.forEach((cell) => {
  cell.addEventListener("click", () => {
    const index = cell.dataset.index;

    if (!myTurn) {
      statusDiv.textContent = "Not your turn!";
      return;
    }

    if (cell.textContent !== "") {
      statusDiv.textContent = "Cell already taken!";
      return;
    }

    socket.emit("makeMove", { index, room: currentRoom, symbol: playerSymbol });
  });
});

socket.on("moveMade", ({ index, symbol }) => {
  cells[index].textContent = symbol;

  // Check for win
  if (checkWinner(symbol)) {
    if (symbol === playerSymbol) {
      playerScore++;
      statusDiv.textContent = "🎉 You win!";
    } else {
      opponentScore++;
      statusDiv.textContent = `😢 ${opponentName} wins!`;
    }
    updateScoreboard();

    // Check if someone won the match (5 points)
    checkMatchWinner();

    setTimeout(() => {
      socket.emit("resetGame", currentRoom);
    }, 1500);
    return;
  }

  // Check for draw
  const allFilled = Array.from(cells).every(cell => cell.textContent !== "");
  if (allFilled) {
    statusDiv.textContent = "🤝 Draw! Board is full.";
    setTimeout(() => {
      socket.emit("resetGame", currentRoom);
    }, 1500);
    return;
  }

  // Toggle turn
  if (symbol === playerSymbol) {
    myTurn = false;
    statusDiv.textContent = "Opponent's turn...";
  } else {
    myTurn = true;
    statusDiv.textContent = "Your turn!";
  }
});

// -------- GAME: RESET --------
socket.on("gameReset", () => {
  cells.forEach(cell => (cell.textContent = ""));
  myTurn = (playerSymbol === "X"); // X always starts
  statusDiv.textContent =
    "Game reset! " + (myTurn ? "Your turn!" : "Opponent's turn...");
});

// -------- LOGIN --------
loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const username = loginUser.value.trim();
  const password = loginPass.value.trim();

  if (username && password) {
    loginScreen.style.display = "none";
    gameScreen.style.display = "block";

    // Show username in profile
    profileName.textContent = `Name: ${username}`;
  } else {
    loginMsg.textContent = "Please enter username and password";
  }

  socket.emit("login", { username, password });
});

socket.on("loginSuccess", (username) => {
  loginScreen.style.display = "none";
  gameScreen.style.display = "block";
  loginMsg.textContent = "";

  document.getElementById("profileName").textContent = `Name: ${username}`;
});

socket.on("loginError", (msg) => {
  loginMsg.textContent = msg;
});

// -------- CHAT --------
chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const msg = chatInput.value.trim();
  if (msg) {
    socket.emit("chatMessage", msg);
    chatInput.value = "";
  }
});

socket.on("chatMessage", (data) => {
  const div = document.createElement("div");
  div.textContent = `${data.user}: ${data.msg}`;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
});

// -------- USERS LIST --------
socket.on("updateUsers", (users) => {
  usersList.innerHTML = "";
  users.forEach((user) => {
    const li = document.createElement("li");
    li.textContent = user;
    usersList.appendChild(li);
  });
});

// -------- GAME: FIND MATCH --------
document.getElementById("findMatchBtn").addEventListener("click", () => {
  socket.emit("findMatch");
});

socket.on("waiting", () => {
  statusDiv.textContent = "Waiting for an opponent...";
});

socket.on("matchFound", ({ opponent, symbol, room }) => {
  currentRoom = room;
  playerSymbol = symbol;
  opponentName = opponent;
  opponentDiv.textContent = `Opponent: ${opponent}`;
  myTurn = (symbol === "X");
  statusDiv.textContent = `Match found! You are ${symbol}. ${
    myTurn ? "Your turn!" : "Opponent's turn..."
  }`;
});

// -------- GAME: RESET BUTTON --------
document.getElementById("resetBtn").addEventListener("click", () => {
  if (currentRoom) {
    socket.emit("resetGame", currentRoom);
  }
});
