const canvas = document.getElementById('tetris');
const context = canvas.getContext('2d');
const nextCanvas = document.getElementById('next');
const nextContext = nextCanvas.getContext('2d');
const scoreElement = document.getElementById('score');
const levelElement = document.getElementById('level');
const linesElement = document.getElementById('lines');
const gameOverElement = document.getElementById('game-over');
const restartBtn = document.getElementById('restart-btn');

// 游戏配置
const ROWS = 20;
const COLS = 10;
const BLOCK_SIZE = calculateBlockSize();

canvas.width = COLS * BLOCK_SIZE;
canvas.height = ROWS * BLOCK_SIZE;
context.scale(BLOCK_SIZE, BLOCK_SIZE);

nextCanvas.width = 4 * 15; // 固定大小
nextCanvas.height = 4 * 15;
nextContext.scale(15, 15);

function calculateBlockSize() {
    const availableHeight = window.innerHeight - 300; // 减去头部和控制区的高度
    const sizeByHeight = Math.floor(availableHeight / ROWS);
    const sizeByWidth = Math.floor((window.innerWidth - 100) / COLS);
    return Math.min(sizeByHeight, sizeByWidth, 25);
}

// 方块形状定义
const SHAPES = {
    'I': [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]],
    'L': [[0, 2, 0], [0, 2, 0], [0, 2, 2]],
    'J': [[0, 3, 0], [0, 3, 0], [3, 3, 0]],
    'O': [[4, 4], [4, 4]],
    'Z': [[5, 5, 0], [0, 5, 5], [0, 0, 0]],
    'S': [[0, 6, 6], [6, 6, 0], [0, 0, 0]],
    'T': [[0, 7, 0], [7, 7, 7], [0, 0, 0]]
};

const COLORS = [
    null,
    '#FF0D72',
    '#0DC2FF',
    '#0DFF72',
    '#F538FF',
    '#FF8E0D',
    '#FFE138',
    '#3877FF',
    '#555555', // 8: 垃圾块颜色
];

// 游戏状态
let arena = createMatrix(COLS, ROWS);
let player = {
    pos: {x: 0, y: 0},
    matrix: null,
    next: null,
    score: 0,
    level: 1,
    lines: 0,
};

function createMatrix(w, h) {
    const matrix = [];
    while (h--) {
        matrix.push(new Array(w).fill(0));
    }
    return matrix;
}

function createPiece(type) {
    return SHAPES[type];
}

function getRandomPiece() {
    const pieces = 'ILJOTSZ';
    return createPiece(pieces[pieces.length * Math.random() | 0]);
}

function draw() {
    context.fillStyle = '#000';
    context.fillRect(0, 0, canvas.width, canvas.height);

    drawMatrix(arena, {x: 0, y: 0}, context);
    drawMatrix(player.matrix, player.pos, context);

    // 绘制下一个方块
    nextContext.fillStyle = '#000';
    nextContext.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    
    // 等级 7 以上隐藏下一个方块，增加难度
    if (player.level < 7) {
        drawMatrix(player.next, {x: 1, y: 1}, nextContext);
    } else {
        nextContext.fillStyle = '#fff';
        nextContext.font = '2px Arial';
        nextContext.fillText('?', 1.5, 2.5);
    }
}

function drawMatrix(matrix, offset, ctx) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                ctx.fillStyle = COLORS[value];
                ctx.fillRect(x + offset.x, y + offset.y, 1, 1);
                
                // 添加方块边框效果
                ctx.lineWidth = 0.05;
                ctx.strokeStyle = 'rgba(255,255,255,0.5)';
                ctx.strokeRect(x + offset.x, y + offset.y, 1, 1);
            }
        });
    });
}

function merge(arena, player) {
    player.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                arena[y + player.pos.y][x + player.pos.x] = value;
            }
        });
    });
}

function rotate(matrix, dir) {
    for (let y = 0; y < matrix.length; ++y) {
        for (let x = 0; x < y; ++x) {
            [
                matrix[x][y],
                matrix[y][x],
            ] = [
                matrix[y][x],
                matrix[x][y],
            ];
        }
    }
    if (dir > 0) {
        matrix.forEach(row => row.reverse());
    } else {
        matrix.reverse();
    }
}

function playerDrop() {
    player.pos.y++;
    if (collide(arena, player)) {
        player.pos.y--;
        merge(arena, player);
        playerReset();
        arenaSweep();
        updateScore();
    }
    dropCounter = 0;
}

function playerMove(dir) {
    player.pos.x += dir;
    if (collide(arena, player)) {
        player.pos.x -= dir;
    }
}

function playerReset() {
    if (player.next === null) {
        player.next = getRandomPiece();
    }
    player.matrix = player.next;
    player.next = getRandomPiece();
    player.pos.y = 0;
    player.pos.x = (arena[0].length / 2 | 0) -
                   (player.matrix[0].length / 2 | 0);
    if (collide(arena, player)) {
        gameOver();
    }
}

function playerRotate(dir) {
    const pos = player.pos.x;
    let offset = 1;
    rotate(player.matrix, dir);
    while (collide(arena, player)) {
        player.pos.x += offset;
        offset = -(offset + (offset > 0 ? 1 : -1));
        if (offset > player.matrix[0].length) {
            rotate(player.matrix, -dir);
            player.pos.x = pos;
            return;
        }
    }
}

function collide(arena, player) {
    const [m, o] = [player.matrix, player.pos];
    for (let y = 0; y < m.length; ++y) {
        for (let x = 0; x < m[y].length; ++x) {
            if (m[y][x] !== 0 &&
               (arena[y + o.y] && arena[y + o.y][x + o.x]) !== 0) {
                return true;
            }
        }
    }
    return false;
}

function arenaSweep() {
    let rowCount = 0;
    outer: for (let y = arena.length - 1; y > 0; --y) {
        for (let x = 0; x < arena[y].length; ++x) {
            if (arena[y][x] === 0) {
                continue outer;
            }
        }
        const row = arena.splice(y, 1)[0].fill(0);
        arena.unshift(row);
        ++y;

        rowCount++;
        player.lines++;
    }

    if (rowCount > 0) {
        // 计算得分：1行100，2行300，3行500，4行800 (乘以等级)
        const linePoints = [0, 100, 300, 500, 800];
        player.score += linePoints[rowCount] * player.level;
        
        // 每消除10行升一级
        const newLevel = Math.floor(player.lines / 10) + 1;
        if (newLevel > player.level) {
            player.level = newLevel;
            updateDropInterval();
            showLevelUpMessage();
        }
    }
}

function updateDropInterval() {
    // 初始速度1000ms，每级减少100ms，最低100ms
    dropInterval = Math.max(100, 1000 - (player.level - 1) * 100);
}

function showLevelUpMessage() {
    const msg = document.createElement('div');
    msg.innerText = `LEVEL UP! ${player.level}`;
    msg.style.position = 'absolute';
    msg.style.top = '50%';
    msg.style.left = '50%';
    msg.style.transform = 'translate(-50%, -50%)';
    msg.style.fontSize = '2rem';
    msg.style.color = '#ffd700';
    msg.style.fontWeight = 'bold';
    msg.style.pointerEvents = 'none';
    msg.style.transition = 'all 1s ease-out';
    msg.style.zIndex = '100';
    document.querySelector('.game-board-wrapper').appendChild(msg);
    
    setTimeout(() => {
        msg.style.top = '40%';
        msg.style.opacity = '0';
        setTimeout(() => msg.remove(), 1000);
    }, 100);
}

function updateScore() {
    scoreElement.innerText = player.score;
    levelElement.innerText = player.level;
    linesElement.innerText = player.lines;
}

function gameOver() {
    paused = true;
    gameOverElement.classList.remove('hidden');
}

function resetGame() {
    arena = createMatrix(COLS, ROWS);
    player.score = 0;
    player.lines = 0;
    player.level = 1;
    garbageCounter = 0;
    updateDropInterval();
    updateScore();
    playerReset();
    gameOverElement.classList.add('hidden');
    paused = false;
    update();
}

let dropCounter = 0;
let dropInterval = 1000;
let garbageCounter = 0;
let lastTime = 0;
let paused = false;

function update(time = 0) {
    if (paused) return;

    const deltaTime = time - lastTime;
    lastTime = time;

    dropCounter += deltaTime;
    if (dropCounter > dropInterval) {
        playerDrop();
    }

    // 垃圾行上升逻辑
    if (player.level >= 3) {
        garbageCounter += deltaTime;
        const garbageInterval = Math.max(5000, 30000 - (player.level - 3) * 5000);
        if (garbageCounter > garbageInterval) {
            addGarbageRow();
            garbageCounter = 0;
        }
    }

    draw();
    requestAnimationFrame(update);
}

function addGarbageRow() {
    const row = new Array(COLS).fill(8); // 8 是灰色/垃圾方块的颜色索引
    const hole = Math.floor(Math.random() * COLS);
    row[hole] = 0;
    
    arena.shift(); // 移除顶部一行
    arena.push(row); // 底部增加一行垃圾
    
    // 如果玩家位置被顶上去了，检查碰撞
    if (collide(arena, player)) {
        player.pos.y--;
        if (player.pos.y < 0) {
            gameOver();
        }
    }
    
    showGarbageWarning();
}

function showGarbageWarning() {
    const warning = document.createElement('div');
    warning.innerText = "地面上升！";
    warning.className = "garbage-warning";
    document.querySelector('.game-board-wrapper').appendChild(warning);
    setTimeout(() => warning.remove(), 1000);
}

// 按钮控制
const leftBtn = document.getElementById('left-btn');
const rightBtn = document.getElementById('right-btn');
const rotateBtn = document.getElementById('rotate-btn');
const downBtn = document.getElementById('down-btn');
const dropBtn = document.getElementById('drop-btn');

function handleLeft() { playerMove(-1); }
function handleRight() { playerMove(1); }
function handleRotate() { playerRotate(1); }
function handleDownStart() { dropInterval = 50; }
function handleDownEnd() { 
    updateDropInterval();
}
function handleDrop() {
    while (!collide(arena, player)) {
        player.pos.y++;
    }
    player.pos.y--;
    merge(arena, player);
    playerReset();
    arenaSweep();
    updateScore();
    dropCounter = 0;
}

leftBtn.addEventListener('click', handleLeft);
rightBtn.addEventListener('click', handleRight);
rotateBtn.addEventListener('click', handleRotate);
dropBtn.addEventListener('click', handleDrop);

downBtn.addEventListener('mousedown', handleDownStart);
downBtn.addEventListener('mouseup', handleDownEnd);
downBtn.addEventListener('touchstart', (e) => { e.preventDefault(); handleDownStart(); });
downBtn.addEventListener('touchend', (e) => { e.preventDefault(); handleDownEnd(); });

// 为其他按钮添加 touchstart 以提高响应速度
leftBtn.addEventListener('touchstart', (e) => { e.preventDefault(); handleLeft(); });
rightBtn.addEventListener('touchstart', (e) => { e.preventDefault(); handleRight(); });
rotateBtn.addEventListener('touchstart', (e) => { e.preventDefault(); handleRotate(); });
dropBtn.addEventListener('touchstart', (e) => { e.preventDefault(); handleDrop(); });

const pauseBtn = document.getElementById('pause-btn');

function togglePause() {
    paused = !paused;
    pauseBtn.innerText = paused ? '继续' : '暂停';
    if (!paused) {
        lastTime = performance.now();
        update();
    }
}

pauseBtn.addEventListener('click', togglePause);
pauseBtn.addEventListener('touchstart', (e) => { e.preventDefault(); togglePause(); });

restartBtn.addEventListener('click', () => {
    resetGame();
    pauseBtn.innerText = '暂停';
});

// 键盘控制
document.addEventListener('keydown', event => {
    if (event.keyCode === 37) {
        playerMove(-1);
    } else if (event.keyCode === 39) {
        playerMove(1);
    } else if (event.keyCode === 40) {
        dropInterval = 50;
    } else if (event.keyCode === 81) {
        playerRotate(-1);
    } else if (event.keyCode === 87 || event.keyCode === 38) {
        playerRotate(1);
    } else if (event.keyCode === 80) {
        // P for Pause
        togglePause();
    } else if (event.keyCode === 32) {
        // Space for hard drop
        while (!collide(arena, player)) {
            player.pos.y++;
        }
        player.pos.y--;
        merge(arena, player);
        playerReset();
        arenaSweep();
        updateScore();
    }
});

document.addEventListener('keyup', event => {
    if (event.keyCode === 40) {
        updateDropInterval();
    }
});

window.addEventListener('resize', () => {
    const newBlockSize = calculateBlockSize();
    canvas.width = COLS * newBlockSize;
    canvas.height = ROWS * newBlockSize;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.scale(newBlockSize, newBlockSize);
    draw();
});

// 初始化游戏
playerReset();
updateScore();
update();
