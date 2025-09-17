const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

let users = {};            // socket.id -> username
let waitingPlayer = null;  // store waiting player for matchmaking

io.on("connection", (socket) => {
  console.log("New client connected:", socket.id);

  // -------- LOGIN --------
  socket.on("login", ({ username }) => {
    users[socket.id] = username;

    // Notify this user
    socket.emit("loginSuccess", username);

    // Notify everyone
    io.emit("chatMessage", { user: "System", msg: `${username} joined the game 🎉` });
    io.emit("updateUsers", Object.values(users));
  });

  // -------- CHAT --------
  socket.on("chatMessage", (msg) => {
    const user = users[socket.id] || "Guest";
    io.emit("chatMessage", { user, msg });
  });

  // -------- MATCHMAKING --------
  socket.on("findMatch", () => {
    const username = users[socket.id] || "Player";

    if (waitingPlayer && waitingPlayer.id !== socket.id) {
      // Create a room
      const roomId = `room-${waitingPlayer.id}-${socket.id}`;

      // Join both players
      socket.join(roomId);
      waitingPlayer.join(roomId);

      const opponentName = users[waitingPlayer.id] || "Opponent";

      // Assign symbols
      const playerSymbol = "X";
      const opponentSymbol = "O";

      // Notify both
      socket.emit("matchFound", { opponent: opponentName, symbol: playerSymbol, room: roomId });
      waitingPlayer.emit("matchFound", { opponent: username, symbol: opponentSymbol, room: roomId });

      waitingPlayer = null;
    } else {
      waitingPlayer = socket;
      socket.emit("waiting");
    }
  });

  // -------- TIC-TAC-TOE MOVES --------
  socket.on("makeMove", ({ index, room, symbol }) => {
    const user = users[socket.id] || "Player";
    io.to(room).emit("moveMade", { index, symbol, user });
  });

  // -------- RESET GAME --------
  socket.on("resetGame", (room) => {
    io.to(room).emit("gameReset");
  });

  // -------- DISCONNECT --------
  socket.on("disconnect", () => {
    const username = users[socket.id];
    if (username) {
      io.emit("chatMessage", { user: "System", msg: `${username} left the game 👋` });
      delete users[socket.id];

      if (waitingPlayer && waitingPlayer.id === socket.id) {
        waitingPlayer = null;
      }

      io.emit("updateUsers", Object.values(users));
    }
    console.log("Client disconnected:", socket.id);
  });
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});