const socket = io();

// ---------- THREE.JS SETUP ----------
let scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
let camera = new THREE.PerspectiveCamera(75, window.innerWidth/window.innerHeight,0.1,1000);
let renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

window.addEventListener("resize", ()=>{
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- LIGHTS ----------
let light = new THREE.DirectionalLight(0xffffff,1);
light.position.set(5,10,5);
scene.add(light);
scene.add(new THREE.AmbientLight(0xffffff,0.6));

// ---------- GROUND ----------
let ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200,200),
  new THREE.MeshStandardMaterial({color:0x228B22})
);
ground.rotation.x = -Math.PI/2;
scene.add(ground);

// ---------- PLAYER ----------
let localPlayer = new THREE.Mesh(
  new THREE.BoxGeometry(1,2,1),
  new THREE.MeshStandardMaterial({color:0x00bfff})
);
localPlayer.position.y = 1;
scene.add(localPlayer);

let players = {}; // other players

// ---------- MULTIPLAYER ----------
socket.on("currentPlayers", data=>{
  for(let id in data){
    if(id!==socket.id) addOtherPlayer(id,data[id]);
  }
});

socket.on("newPlayer", obj=>{
  addOtherPlayer(obj.id,obj.data);
});

socket.on("playerMoved", obj=>{
  if(players[obj.id]){
    players[obj.id].position.set(obj.data.x,obj.data.y,obj.data.z);
  }
});

socket.on("playerDisconnected", id=>{
  if(players[id]){
    scene.remove(players[id]);
    delete players[id];
  }
});

function addOtherPlayer(id,data){
  let p = new THREE.Mesh(
    new THREE.BoxGeometry(1,2,1),
    new THREE.MeshStandardMaterial({color:data.color})
  );
  p.position.set(data.x,data.y,data.z);
  scene.add(p);
  players[id] = p;
}

// ---------- PLAYER MOVEMENT ----------
let keys = {};
document.addEventListener("keydown", e=>keys[e.key]=true);
document.addEventListener("keyup", e=>keys[e.key]=false);

let velocityY = 0, gravity = 0.02, canJump = false;

function moveLocalPlayer(){
  let speed = 0.2;
  if(keys["w"]) localPlayer.position.z -= speed;
  if(keys["s"]) localPlayer.position.z += speed;
  if(keys["a"]) localPlayer.position.x -= speed;
  if(keys["d"]) localPlayer.position.x += speed;
  if(keys[" "] && canJump){ velocityY = 0.25; canJump=false; }
  velocityY -= gravity;
  localPlayer.position.y += velocityY;

  // Simple floor collision
  if(localPlayer.position.y<1){ localPlayer.position.y=1; velocityY=0; canJump=true; }

  // Send update to server
  socket.emit("playerMovement", {x:localPlayer.position.x, y:localPlayer.position.y, z:localPlayer.position.z});
}

// ---------- CAMERA CONTROL ----------
let camAngle = {x:0, y:0};
document.addEventListener("mousemove", e=>{
  if(e.buttons===1){ // left mouse drag
    camAngle.x -= e.movementX*0.002;
    camAngle.y -= e.movementY*0.002;
    camAngle.y = Math.max(-0.5, Math.min(1, camAngle.y)); // clamp vertical
  }
});

function updateCamera(){
  let offset = new THREE.Vector3(0,5,8);
  offset.applyAxisAngle(new THREE.Vector3(0,1,0), camAngle.x);
  camera.position.copy(localPlayer.position).add(offset);
  camera.position.y += camAngle.y*5;
  camera.lookAt(localPlayer.position);
}

// ---------- OWNER PANEL ----------
function showOwnerPanel(){
  let pwd = prompt("Enter Owner Password:");
  if(pwd==="admin123"){ // example password
    let reset = confirm("Reset local player position?");
    if(reset){
      localPlayer.position.set(0,1,0);
      velocityY=0;
    }
  }
}

// ---------- ANIMATE ----------
function animate(){
  requestAnimationFrame(animate);
  moveLocalPlayer();
  updateCamera();
  renderer.render(scene,camera);
}
animate();
