"use strict";

document.addEventListener("DOMContentLoaded", function () {

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const $ = id => document.getElementById(id);

const W = 900;
const H = 500;
const ground = 405;

let state = "idle";
let score = 0;
let coins = 0;
let totalCoins = Number(localStorage.getItem("crCoins") || 0);
let best = Number(localStorage.getItem("crBest") || 0);
let speed = 360;
let obstacleTimer = 0;
let coinTimer = 0;
let roadOffset = 0;
let lastTime = 0;
let soundOn = true;
let audio = null;

let player = {
    x: 145,
    y: ground - 75,
    w: 65,
    h: 75,
    vy: 0,
    jumping: false
};

let obstacles = [];
let pickups = [];
let particles = [];

$("best").textContent = String(best).padStart(4,"0");
$("coins").textContent = totalCoins;

function audioReady() {
    if (!audio) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audio = new AC();
    }
    if (audio && audio.state === "suspended") {
        audio.resume().catch(() => {});
    }
}

function tone(freq, duration, type, volume) {
    if (!soundOn) return;
    audioReady();
    if (!audio) return;

    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.type = type || "sine";
    oscillator.frequency.value = freq;
    gain.gain.setValueAtTime(volume || 0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(
        0.001, audio.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audio.destination);

    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
}

function soundJump() {
    tone(420, .12, "square", .05);
}

function soundCoin() {
    tone(900, .09, "sine", .08);
    setTimeout(() => tone(1250, .12, "sine", .06), 75);
}

function soundCrash() {
    tone(110, .35, "sawtooth", .1);
}

function resetGame() {
    score = 0;
    coins = 0;
    speed = 360;
    obstacleTimer = 1.2;
    coinTimer = 1.8;
    roadOffset = 0;

    player.y = ground - player.h;
    player.vy = 0;
    player.jumping = false;

    obstacles = [];
    pickups = [];
    particles = [];

    updateDashboard();
}

function updateDashboard() {
    $("score").textContent = String(Math.floor(score)).padStart(4,"0");
    $("coins").textContent = totalCoins;
    $("best").textContent = String(best).padStart(4,"0");
}

function showOverlay(title, description, buttonText) {
    $("message").textContent = title;
    $("description").innerHTML = description;
    $("start").textContent = buttonText;
    $("overlay").classList.remove("hidden");
}

function startGame() {
    audioReady();

    if (state === "paused") {
        state = "running";
        $("overlay").classList.add("hidden");
        $("pause").textContent = "Ⅱ PAUSE";
        $("pause").disabled = false;
        lastTime = performance.now();
        return;
    }

    resetGame();
    state = "running";
    $("overlay").classList.add("hidden");
    $("pause").disabled = false;
    $("pause").textContent = "Ⅱ PAUSE";
    lastTime = performance.now();
}

function pauseGame() {
    if (state === "running") {
        state = "paused";
        showOverlay("GAME PAUSED", "اللعبة متوقفة مؤقتاً.", "CONTINUE");
        $("pause").textContent = "▶ RESUME";
    } else if (state === "paused") {
        startGame();
    }
}

function restartGame() {
    startGame();
}

function jump() {
    if (state !== "running") return;

    if (!player.jumping) {
        player.vy = -790;
        player.jumping = true;
        soundJump();
    }
}

function finishGame() {
    state = "over";
    soundCrash();

    if (score > best) {
        best = Math.floor(score);
        localStorage.setItem("crBest", best);
    }

    updateDashboard();

    $("pause").disabled = true;

    showOverlay(
        "GAME OVER",
        "نتيجتك: " + Math.floor(score) +
        "<br>العملات التي جمعتها: " + coins +
        "<br>حاول تحطيم رقمك القياسي!",
        "PLAY AGAIN"
    );
}

function addParticle(x, y, color) {
    for (let i = 0; i < 9; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - .5) * 220,
            vy: (Math.random() - .7) * 220,
            life: .5,
            color: color
        });
    }
}

function spawnObstacle() {
    const height = 48 + Math.random() * 28;

    obstacles.push({
        x: W + 30,
        y: ground - height,
        w: 40 + Math.random() * 20,
        h: height
    });
}

function spawnCoin() {
    const y = ground - 110 - Math.random() * 115;

    pickups.push({
        x: W + 30,
        y: y,
        r: 17,
        taken: false
    });
}

function hit(a, b) {
    return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
    );
}

function update(dt) {
    if (state !== "running") return;

    speed += dt * 9;
    roadOffset += speed * dt;

    score += dt * speed * .12;

    player.vy += 1900 * dt;
    player.y += player.vy * dt;

    if (player.y >= ground - player.h) {
        player.y = ground - player.h;
        player.vy = 0;
        player.jumping = false;
    }

    obstacleTimer -= dt;
    coinTimer -= dt;

    if (obstacleTimer <= 0) {
        spawnObstacle();
        obstacleTimer = 1.35 + Math.random() * .9;
    }

    if (coinTimer <= 0) {
        spawnCoin();
        coinTimer = 1.8 + Math.random() * 1.2;
    }

    obstacles.forEach(o => {
        o.x -= speed * dt;

        const chickenBox = {
            x: player.x + 10,
            y: player.y + 8,
            w: player.w - 20,
            h: player.h - 12
        };

        if (hit(chickenBox, o)) {
            finishGame();
        }
    });

    obstacles = obstacles.filter(o => o.x > -100);

    pickups.forEach(c => {
        c.x -= speed * dt;

        const chickenBox = {
            x: player.x,
            y: player.y,
            w: player.w,
            h: player.h
        };

        const coinBox = {
            x: c.x - c.r,
            y: c.y - c.r,
            w: c.r * 2,
            h: c.r * 2
        };

        if (!c.taken && hit(chickenBox, coinBox)) {
            c.taken = true;
            coins++;
            totalCoins++;
            localStorage.setItem("crCoins", totalCoins);
            addParticle(c.x, c.y, "#ffc54d");
            soundCoin();
        }
    });

    pickups = pickups.filter(c => c.x > -50 && !c.taken);

    particles.forEach(p => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
    });

    particles = particles.filter(p => p.life > 0);

    updateDashboard();
}

function drawBackground() {
    const sky = ctx.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,"#090c17");
    sky.addColorStop(1,"#151824");

    ctx.fillStyle = sky;
    ctx.fillRect(0,0,W,H);

    for (let i = 0; i < 15; i++) {
        const x = i * 75;
        const height = 100 + (i * 37 % 130);

        ctx.fillStyle = "#101522";
        ctx.fillRect(x, ground - height - 35, 60, height + 35);

        ctx.fillStyle = "#e2ad45";

        for (let wy = ground-height-20; wy < ground-55; wy += 28) {
            ctx.fillRect(x+15,wy,5,7);
            ctx.fillRect(x+38,wy,5,7);
        }
    }

    ctx.fillStyle = "#202127";
    ctx.fillRect(0,ground,W,H-ground);

    ctx.fillStyle = "#e5ae48";
    ctx.fillRect(0,ground,W,4);

    ctx.fillStyle = "#858585";

    for (let x = -(roadOffset % 100); x < W; x += 100) {
        ctx.fillRect(x,ground+65,55,5);
    }
}

function drawChicken() {
    const x = player.x;
    const y = player.y;

    ctx.save();

    // جسم الدجاجة
    ctx.fillStyle = "#f5f0dc";
    ctx.beginPath();
    ctx.ellipse(x+32,y+43,27,29,0,0,Math.PI*2);
    ctx.fill();

    // الجناح
    ctx.fillStyle = "#ded6bc";
    ctx.beginPath();
    ctx.ellipse(x+20,y+48,13,17,-.3,0,Math.PI*2);
    ctx.fill();

    // العرف
    ctx.fillStyle = "#e64c43";
    ctx.beginPath();
    ctx.arc(x+34,y+12,9,Math.PI,0);
    ctx.arc(x+45,y+15,7,Math.PI,0);
    ctx.fill();

    // العين
    ctx.fillStyle = "#151515";
    ctx.beginPath();
    ctx.arc(x+48,y+31,4,0,Math.PI*2);
    ctx.fill();

    // المنقار
    ctx.fillStyle = "#f3a82f";
    ctx.beginPath();
    ctx.moveTo(x+54,y+36);
    ctx.lineTo(x+68,y+42);
    ctx.lineTo(x+54,y+47);
    ctx.fill();

    // الأرجل
    ctx.strokeStyle = "#e99c28";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x+25,y+67);
    ctx.lineTo(x+24,y+76);
    ctx.moveTo(x+43,y+67);
    ctx.lineTo(x+44,y+76);
    ctx.stroke();

    ctx.restore();
}

function drawObstacles() {
    obstacles.forEach(o => {
        ctx.fillStyle = "#4a4d55";
        ctx.fillRect(o.x,o.y,o.w,o.h);

        ctx.fillStyle = "#e4aa3d";
        ctx.fillRect(o.x,o.y,o.w,9);

        ctx.strokeStyle = "#17191f";
        ctx.lineWidth = 4;

        ctx.beginPath();
        ctx.moveTo(o.x,o.y+20);
        ctx.lineTo(o.x+o.w,o.y+o.h-10);
        ctx.stroke();
    });
}

function drawCoins() {
    pickups.forEach(c => {
        ctx.beginPath();
        ctx.fillStyle = "#f7bd42";
        ctx.arc(c.x,c.y,c.r,0,Math.PI*2);
        ctx.fill();

        ctx.strokeStyle = "#fff0a3";
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = "#9b6612";
        ctx.font = "bold 20px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("$",c.x,c.y+1);
    });
}

function drawParticles() {
    particles.forEach(p => {
        ctx.globalAlpha = Math.max(0,p.life*2);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x,p.y,6,6);
    });

    ctx.globalAlpha = 1;
}

function draw() {
    drawBackground();
    drawObstacles();
    drawCoins();
    drawChicken();
    drawParticles();

    ctx.fillStyle = "#f3c15a";
    ctx.font = "bold 24px Arial";
    ctx.textAlign = "left";
    ctx.fillText("LEVEL " + (1 + Math.floor(score / 500)),25,40);
}

function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, .035);
    lastTime = now;

    update(dt);
    draw();

    requestAnimationFrame(loop);
}

// أزرار التحكم
$("start").addEventListener("click", startGame);
$("restart").addEventListener("click", restartGame);
$("pause").addEventListener("click", pauseGame);

$("sound").addEventListener("click", function() {
    soundOn = !soundOn;
    this.textContent = soundOn ? "♫ SOUND ON" : "♫ SOUND OFF";

    if (soundOn) {
        audioReady();
        tone(600,.1,"sine",.05);
    }
});

canvas.addEventListener("pointerdown", function(e) {
    if (state === "running") {
        e.preventDefault();
        jump();
    }
});

document.addEventListener("keydown", function(e) {
    if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        jump();
    }

    if (e.code === "Escape") {
        pauseGame();
    }
});

resetGame();
draw();
lastTime = performance.now();
requestAnimationFrame(loop);

});