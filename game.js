// 棋盘常量配置
const BOARD_SIZE = 15;       // 15x15 棋盘
const CANVAS_SIZE = 600;     // canvas 像素尺寸
const PADDING = 30;          // 棋盘边距
const CELL_SIZE = (CANVAS_SIZE - PADDING * 2) / (BOARD_SIZE - 1); // 格子大小

// 棋子颜色标识
const BLACK = 1;
const WHITE = 2;

// --- 棋盘绘制 ---

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');

/** 将棋盘坐标转换为 canvas 像素坐标 */
const toPixel = (index) => PADDING + index * CELL_SIZE;

/** 绘制棋盘背景与网格线 */
const drawBoard = () => {
  // 棋盘底色（木色）
  ctx.fillStyle = '#dcb070';
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

  ctx.strokeStyle = '#8b6914';
  ctx.lineWidth = 1;

  // 绘制横竖网格线
  for (let i = 0; i < BOARD_SIZE; i++) {
    const pos = toPixel(i);

    ctx.beginPath();
    ctx.moveTo(PADDING, pos);
    ctx.lineTo(CANVAS_SIZE - PADDING, pos);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(pos, PADDING);
    ctx.lineTo(pos, CANVAS_SIZE - PADDING);
    ctx.stroke();
  }

  // 绘制天元和星位（标准五子棋位置）
  const starPoints = [3, 7, 11];
  for (const row of starPoints) {
    for (const col of starPoints) {
      ctx.beginPath();
      ctx.arc(toPixel(col), toPixel(row), 4, 0, Math.PI * 2);
      ctx.fillStyle = '#8b6914';
      ctx.fill();
    }
  }
};

/** 绘制单个棋子 */
const drawStone = (row, col, color) => {
  const x = toPixel(col);
  const y = toPixel(row);
  const radius = CELL_SIZE * 0.46;

  // 径向渐变模拟立体光泽
  const gradient = ctx.createRadialGradient(
    x - radius * 0.3, y - radius * 0.3, radius * 0.1,
    x, y, radius,
  );

  if (color === BLACK) {
    gradient.addColorStop(0, '#888');
    gradient.addColorStop(1, '#111');
  } else {
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(1, '#bbb');
  }

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = gradient;
  ctx.fill();

  // 棋子描边增加清晰度
  ctx.strokeStyle = color === BLACK ? '#000' : '#999';
  ctx.lineWidth = 0.5;
  ctx.stroke();
};

/** 高亮显示获胜的五个棋子 */
const highlightWinStones = (stones) => {
  for (const { row, col } of stones) {
    const x = toPixel(col);
    const y = toPixel(row);
    const radius = CELL_SIZE * 0.46;

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff4444';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
};

/** 重绘整个棋盘（棋盘 + 所有已落子） */
const redraw = (grid) => {
  drawBoard();
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (grid[r][c]) drawStone(r, c, grid[r][c]);
    }
  }
};

// --- 胜负判断 ---

// 四个方向：横、竖、左斜、右斜
const DIRECTIONS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

/**
 * 检查指定位置落子后是否获胜
 * @returns {{ isWin: boolean, stones: Array }} 获胜结果及连线棋子坐标
 */
const checkWin = (grid, row, col, color) => {
  for (const [dr, dc] of DIRECTIONS) {
    const stones = [{ row, col }];

    // 沿正方向延伸
    for (let step = 1; step < 5; step++) {
      const r = row + dr * step;
      const c = col + dc * step;
      if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) break;
      if (grid[r][c] !== color) break;
      stones.push({ row: r, col: c });
    }

    // 沿反方向延伸
    for (let step = 1; step < 5; step++) {
      const r = row - dr * step;
      const c = col - dc * step;
      if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) break;
      if (grid[r][c] !== color) break;
      stones.push({ row: r, col: c });
    }

    if (stones.length >= 5) return { isWin: true, stones };
  }

  return { isWin: false, stones: [] };
};

// --- 游戏状态 ---

/** 创建空棋盘（二维数组） */
const createGrid = () =>
  Array.from({ length: BOARD_SIZE }, () => new Array(BOARD_SIZE).fill(0));

// 全局游戏状态
let grid = createGrid();
let currentColor = BLACK;   // 当前落子方
let isGameOver = false;
let history = [];            // 落子历史，用于悔棋

// --- UI 更新 ---

const statusText = document.getElementById('statusText');
const stonePreview = document.getElementById('stonePreview');

/** 同步状态栏显示 */
const updateStatus = (text) => {
  const colorName = currentColor === BLACK ? '黑棋' : '白棋';
  statusText.textContent = text ?? `${colorName}落子`;
  stonePreview.className = `stone-preview ${currentColor === BLACK ? 'black' : 'white'}`;
};

// --- 遮罩弹窗 ---

/** 显示游戏结束弹窗 */
const showOverlay = (winnerName) => {
  // 动态创建遮罩，避免 HTML 中硬编码
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `
    <div class="overlay-card">
      <h2>${winnerName}获胜！</h2>
      <p>恭喜取得胜利</p>
      <button class="btn" id="overlayRestartBtn">再来一局</button>
    </div>
  `;
  document.body.appendChild(overlay);

  document.getElementById('overlayRestartBtn').addEventListener('click', () => {
    overlay.remove();
    restartGame();
  });
};

// --- 落子逻辑 ---

/**
 * 将 canvas 像素坐标换算为最近的棋盘格交叉点
 * 超出有效范围返回 null
 */
const pixelToGrid = (x, y) => {
  const col = Math.round((x - PADDING) / CELL_SIZE);
  const row = Math.round((y - PADDING) / CELL_SIZE);

  const isInBounds =
    col >= 0 && col < BOARD_SIZE &&
    row >= 0 && row < BOARD_SIZE;

  // 点击位置需在格子吸附范围内（半格以内）
  const snapX = toPixel(col);
  const snapY = toPixel(row);
  const isCloseEnough =
    Math.abs(x - snapX) < CELL_SIZE * 0.5 &&
    Math.abs(y - snapY) < CELL_SIZE * 0.5;

  return isInBounds && isCloseEnough ? { row, col } : null;
};

/** 处理落子 */
const handleClick = (event) => {
  if (isGameOver) return;

  const rect = canvas.getBoundingClientRect();
  // 适配 canvas 实际渲染尺寸与 CSS 尺寸的缩放比
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;

  const pos = pixelToGrid(x, y);
  if (!pos) return;

  const { row, col } = pos;
  // 已有棋子，忽略
  if (grid[row][col]) return;

  // 落子
  grid[row][col] = currentColor;
  history.push({ row, col, color: currentColor });
  drawStone(row, col, currentColor);

  // 胜负判断
  const { isWin, stones } = checkWin(grid, row, col, currentColor);
  if (isWin) {
    isGameOver = true;
    highlightWinStones(stones);
    const winnerName = currentColor === BLACK ? '黑棋' : '白棋';
    updateStatus(`${winnerName}获胜！`);
    setTimeout(() => showOverlay(winnerName), 400);
    return;
  }

  // 切换落子方
  currentColor = currentColor === BLACK ? WHITE : BLACK;
  updateStatus();
};

// --- 悔棋 ---

const undoMove = () => {
  if (isGameOver || history.length === 0) return;

  const last = history.pop();
  grid[last.row][last.col] = 0;

  // 退回到上一方
  currentColor = last.color;
  redraw(grid);
  updateStatus();
};

// --- 重新开始 ---

const restartGame = () => {
  grid = createGrid();
  history = [];
  currentColor = BLACK;
  isGameOver = false;
  redraw(grid);
  updateStatus();
};

// --- 事件绑定 ---

canvas.addEventListener('click', handleClick);
document.getElementById('restartBtn').addEventListener('click', restartGame);
document.getElementById('undoBtn').addEventListener('click', undoMove);

// --- 初始化 ---
drawBoard();
updateStatus();
