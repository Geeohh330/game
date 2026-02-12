// server.js
const express = require("express");
const app = express();
const http = require("http").createServer(app);
const io = require("socket.io")(http);

const PORT = process.env.PORT || 3000;

app.use(express.static(__dirname));

let players = {}; // { socketId: {name,color,pos,score,frozen} }
let round = 0;
const ROUNDS = 5;

let platforms = [];
let goal = {x:0,y:15,z:0};

// --- Generate platforms ---
function generatePlatforms(){
    platforms = [];
    for(let i=0;i<5;i++){
        platforms.push({
            x: (Math.random()-0.5)*20,
            y: i*3+1,
            z: (Math.random()-0.5)*20
        });
    }
}

// --- Broadcast game state ---
function broadcastGameState(){
    io.emit("gameState", {players, platforms, goal, round});
}

// --- Start a new round ---
function startRound(){
    round++;
    if(round>ROUNDS){
        // End match
        let winner=null,maxScore=-1;
        for(let id in players){
            if(players[id].score>maxScore){
                maxScore = players[id].score;
                winner = players[id].name;
            }
        }
        io.emit("roundMessage", `End of Game! Winner: ${winner || "No one"}`);
        round = 0;
        for(let id in players) players[id].score=0;
        setTimeout(()=>startRound(),5000);
        return;
    }
    generatePlatforms();
    io.emit("roundMessage", `Round ${round}`);
    broadcastGameState();
}

io.on("connection", socket=>{
    console.log("Player connected:", socket.id);

    // Join game
    socket.on("joinGame", data=>{
        players[socket.id] = {name:data.name,color:data.color,pos:{x:0,y:1,z:0},score:0,frozen:false};
        broadcastGameState();
    });

    // Player movement (throttled client-side)
    socket.on("move", pos=>{
        if(players[socket.id] && !players[socket.id].frozen){
            players[socket.id].pos = pos;
            broadcastGameState();
        }
    });

    // Kick / Crash single player
    socket.on("kickPlayer", targetId=>{
        if(players[targetId]){
            players[targetId].pos = {x:0,y:1,z:0};
            io.to(targetId).emit("kicked");
            broadcastGameState();
        }
    });
    socket.on("crashPlayer", targetId=>{
        if(players[targetId]){
            players[targetId].frozen=true;
            io.to(targetId).emit("crashed");
            setTimeout(()=>{
                if(players[targetId]) players[targetId].frozen=false;
                broadcastGameState();
            },3000);
        }
    });

socket.on("scorePoint", ()=>{
    if(players[socket.id]){
        players[socket.id].score++;

        // Reset ALL player positions
        for(let id in players){
            players[id].pos = {x:0, y:1, z:0};
        }

        broadcastGameState();
        startRound();
    }
});


    socket.on("disconnect", ()=>{
        delete players[socket.id];
        broadcastGameState();
        console.log("Player disconnected:", socket.id);
    });
});

http.listen(PORT, ()=>console.log(`Server running on http://localhost:${PORT}`));
startRound();
