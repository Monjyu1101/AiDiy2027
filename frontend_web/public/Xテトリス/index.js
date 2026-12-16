// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
// Xテトリス.js - サイバーテーマのテトリスゲーム

const byId = (id) => document.getElementById(id);

function makeCells(container, count, className) {
    const cells = Array.from({ length: count }, () => {
        const cell = document.createElement('div');
        cell.className = className;
        cell.setAttribute('aria-hidden', 'true');
        return cell;
    });
    container.replaceChildren(...cells);
    return cells;
}

class CyberTetris {
    constructor() {
        // ボード設定
        this.BOARD_WIDTH = 10;
        this.BOARD_HEIGHT = 20;
        this.board = [];
        
        // ゲーム状態
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.gameRunning = false;
        this.gamePaused = false;
        this.gameOver = false;
        
        // 現在のピースと次のピース
        this.currentPiece = null;
        this.nextPiece = null;
        this.currentX = 0;
        this.currentY = 0;
        this.pieceLocked = false;
        
        // タイマー
        this.gameLoop = null;
        this.pendingTimers = [];
        this.dropSpeed = 1000; // 1秒
        
        // テトリスピースの定義（I, O, T, S, Z, J, L）
        this.pieces = {
            I: {
                shape: [
                    [[1, 1, 1, 1]],
                    [[1],
                     [1],
                     [1],
                     [1]]
                ],
                color: 'cyan'
            },
            O: {
                shape: [
                    [[1, 1],
                     [1, 1]]
                ],
                color: 'yellow'
            },
            T: {
                shape: [
                    [[0, 1, 0],
                     [1, 1, 1]],
                    [[1, 0],
                     [1, 1],
                     [1, 0]],
                    [[1, 1, 1],
                     [0, 1, 0]],
                    [[0, 1],
                     [1, 1],
                     [0, 1]]
                ],
                color: 'purple'
            },
            S: {
                shape: [
                    [[0, 1, 1],
                     [1, 1, 0]],
                    [[1, 0],
                     [1, 1],
                     [0, 1]]
                ],
                color: 'green'
            },
            Z: {
                shape: [
                    [[1, 1, 0],
                     [0, 1, 1]],
                    [[0, 1],
                     [1, 1],
                     [1, 0]]
                ],
                color: 'red'
            },
            J: {
                shape: [
                    [[1, 0, 0],
                     [1, 1, 1]],
                    [[1, 1],
                     [1, 0],
                     [1, 0]],
                    [[1, 1, 1],
                     [0, 0, 1]],
                    [[0, 1],
                     [0, 1],
                     [1, 1]]
                ],
                color: 'blue'
            },
            L: {
                shape: [
                    [[0, 0, 1],
                     [1, 1, 1]],
                    [[1, 0],
                     [1, 0],
                     [1, 1]],
                    [[1, 1, 1],
                     [1, 0, 0]],
                    [[1, 1],
                     [0, 1],
                     [0, 1]]
                ],
                color: 'orange'
            }
        };
        
        this.pieceTypes = Object.keys(this.pieces);
        this.pieceBag = []; // 7種1巡のバッグ方式用

        this.initializeGame();
        this.setupEventListeners();
    }
    
    initializeGame() {
        // ボードを初期化
        this.board = Array(this.BOARD_HEIGHT).fill().map(() => Array(this.BOARD_WIDTH).fill(null));
        
        // スコア等をリセット
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.gameRunning = false;
        this.gamePaused = false;
        this.gameOver = false;
        this.currentPiece = null;
        this.currentX = 0;
        this.currentY = 0;
        this.pieceLocked = false;
        this.dropSpeed = 1000;
        this.pieceBag = [];

        // 次のピースを生成
        this.nextPiece = this.generateRandomPiece();
        
        // ボードを描画
        this.renderBoard();
        this.renderNextPiece();
        this.updateUI();
        this.updateControls();
    }
    
    setupEventListeners() {
        byId('start-btn').addEventListener('click', () => this.startGame());
        byId('pause-btn').addEventListener('click', () => this.pauseGame());
        byId('reset-btn').addEventListener('click', () => this.resetGame());
        for (const button of document.querySelectorAll('[data-action]')) {
            button.addEventListener('click', () => this.useControl(button.dataset.action));
        }
        document.addEventListener('keydown', (e) => this.handleKeyPress(e));
    }

    updateControls() {
        const start = byId('start-btn');
        start.disabled = this.gameRunning;
        start.textContent = this.gameRunning ? 'プレイ中' : this.gameOver ? 'もう一度' : 'ゲーム開始';
        const pause = byId('pause-btn');
        pause.disabled = !this.gameRunning;
        pause.textContent = this.gamePaused ? '再開' : '一時停止';
        pause.setAttribute('aria-pressed', String(this.gamePaused));
        for (const button of document.querySelectorAll('[data-action]')) {
            button.disabled = !this.gameRunning || this.gamePaused;
        }
    }

    generateRandomPiece() {
        // 7種1巡のバッグ方式（同じピースばかり続く偏りを防ぐ）
        if (this.pieceBag.length === 0) {
            this.pieceBag = [...this.pieceTypes];
            for (let i = this.pieceBag.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [this.pieceBag[i], this.pieceBag[j]] = [this.pieceBag[j], this.pieceBag[i]];
            }
        }
        const randomType = this.pieceBag.pop();
        return {
            type: randomType,
            rotation: 0,
            shape: this.pieces[randomType].shape[0],
            color: this.pieces[randomType].color
        };
    }
    
    startGame() {
        if (this.gameOver) {
            this.resetGame();
        }
        
        if (!this.gameRunning) {
            this.gameRunning = true;
            this.gamePaused = false;
            this.spawnNewPiece();
            this.startGameLoop();
            this.updateControls();
            byId('tetris-board').focus({ preventScroll: true });
        }
    }
    
    pauseGame() {
        if (!this.gameRunning) return;
        
        this.gamePaused = !this.gamePaused;
        
        if (this.gamePaused) {
            this.stopGameLoop();
            this.showMessage('一時停止中');
        } else {
            this.startGameLoop();
            this.hideMessage();
        }
        this.updateControls();
    }
    
    resetGame() {
        this.stopGameLoop();
        this.clearPendingTimers();
        this.initializeGame();
        byId('tetris-board').classList.remove('board-pulse');
        this.hideMessage();
    }

    setManagedTimeout(callback, delay) {
        const timerId = setTimeout(() => {
            this.pendingTimers = this.pendingTimers.filter((id) => id !== timerId);
            callback();
        }, delay);
        this.pendingTimers.push(timerId);
        return timerId;
    }

    clearPendingTimers() {
        this.pendingTimers.forEach((timerId) => clearTimeout(timerId));
        this.pendingTimers = [];
    }
    
    spawnNewPiece() {
        if (!this.gameRunning || this.gameOver) return;
        this.pieceLocked = false;
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.generateRandomPiece();
        this.currentX = Math.floor(this.BOARD_WIDTH / 2) - Math.floor(this.currentPiece.shape[0].length / 2);
        this.currentY = 0;
        
        // ゲームオーバーチェック
        if (!this.canPlacePiece(this.currentX, this.currentY, this.currentPiece)) {
            this.endGame();
            return;
        }
        
        this.renderNextPiece();
        this.renderBoard();
    }
    
    startGameLoop() {
        this.stopGameLoop();
        this.gameLoop = setInterval(() => {
            if (!this.gamePaused && this.gameRunning) {
                this.movePieceDown();
            }
        }, this.dropSpeed);
    }
    
    stopGameLoop() {
        if (this.gameLoop) {
            clearInterval(this.gameLoop);
            this.gameLoop = null;
        }
    }
    
    handleKeyPress(e) {
        if (e.ctrlKey || e.altKey || e.metaKey || !this.gameRunning) return;
        if (e.key.toLowerCase() === 'p' && !e.repeat) {
            this.pauseGame();
            return;
        }
        if (e.key === ' ' && e.target instanceof Element && e.target.closest('button')) return;
        const actions = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'rotate', ' ': 'drop' };
        if (!Object.hasOwn(actions, e.key)) return;
        e.preventDefault();
        this.useControl(actions[e.key]);
    }

    useControl(action) {
        if (!this.gameRunning || this.gamePaused || this.gameOver || !this.currentPiece || this.pieceLocked) return;
        switch (action) {
            case 'left': this.movePieceLeft(); break;
            case 'right': this.movePieceRight(); break;
            case 'down': this.movePieceDown(true); break;
            case 'rotate': this.rotatePiece(); break;
            case 'drop': this.hardDrop(); break;
        }
    }

    canPlacePiece(x, y, piece) {
        if (!piece) return false;
        const shape = piece.shape;
        
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col] === 1) {
                    const newX = x + col;
                    const newY = y + row;
                    
                    // 境界チェック
                    if (newX < 0 || newX >= this.BOARD_WIDTH || newY >= this.BOARD_HEIGHT) {
                        return false;
                    }
                    
                    // 上部の範囲外は許可（スポーン位置）
                    if (newY < 0) {
                        continue;
                    }
                    
                    // 既に配置されているブロックとの衝突チェック
                    if (this.board[newY][newX] !== null) {
                        return false;
                    }
                }
            }
        }
        
        return true;
    }
    
    movePieceLeft() {
        if (!this.currentPiece || this.pieceLocked) return;
        if (this.canPlacePiece(this.currentX - 1, this.currentY, this.currentPiece)) {
            this.currentX--;
            this.renderBoard();
        }
    }
    
    movePieceRight() {
        if (!this.currentPiece || this.pieceLocked) return;
        if (this.canPlacePiece(this.currentX + 1, this.currentY, this.currentPiece)) {
            this.currentX++;
            this.renderBoard();
        }
    }
    
    movePieceDown(isSoftDrop = false) {
        if (!this.currentPiece || this.pieceLocked) return;
        if (this.canPlacePiece(this.currentX, this.currentY + 1, this.currentPiece)) {
            this.currentY++;
            if (isSoftDrop) {
                this.score += 1; // ソフトドロップボーナス（1点/マス）
                this.updateUI();
            }
            this.renderBoard();
        } else {
            this.placePiece();
        }
    }

    hardDrop() {
        if (!this.currentPiece || this.pieceLocked) return;
        let dropCells = 0;
        while (this.canPlacePiece(this.currentX, this.currentY + 1, this.currentPiece)) {
            this.currentY++;
            dropCells++;
        }
        if (dropCells > 0) {
            this.score += dropCells * 2; // ハードドロップボーナス（2点/マス）
            this.updateUI();
        }
        this.renderBoard();
        this.placePiece();
    }
    
    rotatePiece() {
        if (!this.currentPiece || this.pieceLocked) return;
        const currentRotation = this.currentPiece.rotation;
        const pieceType = this.currentPiece.type;
        const rotations = this.pieces[pieceType].shape;
        const nextRotation = (currentRotation + 1) % rotations.length;
        
        const rotatedPiece = {
            ...this.currentPiece,
            rotation: nextRotation,
            shape: rotations[nextRotation]
        };
        
        // 回転後の位置チェック（壁蹴り処理を含む）
        let newX = this.currentX;
        let newY = this.currentY;
        
        // 基本位置で配置可能かチェック
        if (this.canPlacePiece(newX, newY, rotatedPiece)) {
            this.currentPiece = rotatedPiece;
            this.renderBoard();
            return;
        }
        
        // 左右に調整してみる（壁蹴り）
        const adjustments = [-1, 1, -2, 2];
        for (const adj of adjustments) {
            if (this.canPlacePiece(newX + adj, newY, rotatedPiece)) {
                this.currentPiece = rotatedPiece;
                this.currentX = newX + adj;
                this.renderBoard();
                return;
            }
        }
        
        // 上に調整してみる
        if (this.canPlacePiece(newX, newY - 1, rotatedPiece)) {
            this.currentPiece = rotatedPiece;
            this.currentY = newY - 1;
            this.renderBoard();
        }
    }
    
    placePiece() {
        if (!this.currentPiece || this.pieceLocked) return;
        this.pieceLocked = true;
        const shape = this.currentPiece.shape;
        const color = this.currentPiece.color;
        
        // ボードにピースを固定
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col] === 1) {
                    const boardX = this.currentX + col;
                    const boardY = this.currentY + row;
                    
                    if (boardY >= 0 && boardX >= 0 && boardX < this.BOARD_WIDTH && boardY < this.BOARD_HEIGHT) {
                        this.board[boardY][boardX] = color;
                    }
                }
            }
        }
        
        const linesToClear = this.findCompletedLines();
        const clearedLines = linesToClear.length;
        
        // スコア更新
        this.updateScore(clearedLines);

        this.currentPiece = null;
        this.renderBoard();

        if (clearedLines > 0) {
            this.animateLineClear(linesToClear);
            this.setManagedTimeout(() => {
                if (!this.gameRunning || this.gameOver) return;
                this.removeCompletedLines(linesToClear);
                this.renderBoard();
                this.createClearEffect();
                this.setManagedTimeout(() => this.spawnNewPiece(), 100);
            }, 500);
        } else {
            this.setManagedTimeout(() => this.spawnNewPiece(), 100);
        }
    }
    
    findCompletedLines() {
        let linesToClear = [];
        
        // 完成した行を特定
        for (let row = this.BOARD_HEIGHT - 1; row >= 0; row--) {
            if (this.board[row].every(cell => cell !== null)) {
                linesToClear.push(row);
            }
        }
        return linesToClear;
    }

    removeCompletedLines(linesToClear) {
        const clearSet = new Set(linesToClear);
        const remainingRows = this.board.filter((_, rowIndex) => !clearSet.has(rowIndex));
        const emptyRows = Array.from(
            { length: linesToClear.length },
            () => Array(this.BOARD_WIDTH).fill(null)
        );
        this.board = [...emptyRows, ...remainingRows];
    }
    
    animateLineClear(lines) {
        lines.forEach(row => {
            for (let col = 0; col < this.BOARD_WIDTH; col++) {
                const cell = this.cells[row * this.BOARD_WIDTH + col];
                cell.classList.add('clearing');
            }
        });
    }
    
    updateScore(clearedLines) {
        if (clearedLines > 0) {
            // スコア計算（テトリスの標準的な計算）
            const linePoints = [0, 100, 300, 500, 800];
            const points = linePoints[clearedLines] * this.level;
            this.score += points;
            this.lines += clearedLines;
            
            // レベルアップ（10行ごと）
            const newLevel = Math.floor(this.lines / 10) + 1;
            if (newLevel > this.level) {
                this.level = newLevel;
                this.dropSpeed = Math.max(100, 1000 - (this.level - 1) * 50);
                this.startGameLoop(); // 新しいスピードでループを再開
            }
            
            this.updateUI();
        }
    }
    
    createClearEffect() {
        const board = byId('tetris-board');
        board.classList.remove('board-pulse');
        void board.offsetWidth;
        board.classList.add('board-pulse');
    }

    renderBoard() {
        this.cells ??= makeCells(byId('tetris-board'), this.BOARD_WIDTH * this.BOARD_HEIGHT, 'tetris-cell');
        for (let row = 0; row < this.BOARD_HEIGHT; row++) {
            for (let col = 0; col < this.BOARD_WIDTH; col++) {
                const color = this.board[row][col];
                this.cells[row * this.BOARD_WIDTH + col].className = color ? `tetris-cell filled ${color}` : 'tetris-cell';
            }
        }
        if (this.currentPiece) {
            this.renderGhostPiece();
            this.renderCurrentPiece();
        }
    }

    renderGhostPiece() {
        // 落下予測位置（ゴーストピース）を描画
        let ghostY = this.currentY;
        while (this.canPlacePiece(this.currentX, ghostY + 1, this.currentPiece)) {
            ghostY++;
        }
        if (ghostY === this.currentY) return;

        const shape = this.currentPiece.shape;
        const color = this.currentPiece.color;

        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col] === 1) {
                    const boardX = this.currentX + col;
                    const boardY = ghostY + row;

                    if (boardY >= 0 && boardX >= 0 && boardX < this.BOARD_WIDTH && boardY < this.BOARD_HEIGHT) {
                        const cellIndex = boardY * this.BOARD_WIDTH + boardX;
                        this.cells[cellIndex].classList.add('ghost', color);
                    }
                }
            }
        }
    }

    renderCurrentPiece() {
        const shape = this.currentPiece.shape;
        const color = this.currentPiece.color;
        
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col] === 1) {
                    const boardX = this.currentX + col;
                    const boardY = this.currentY + row;
                    
                    if (boardY >= 0 && boardX >= 0 && boardX < this.BOARD_WIDTH && boardY < this.BOARD_HEIGHT) {
                        const cellIndex = boardY * this.BOARD_WIDTH + boardX;
                        this.cells[cellIndex].className = `tetris-cell filled active ${color}`;
                    }
                }
            }
        }
    }
    
    renderNextPiece() {
        this.nextCells ??= makeCells(byId('next-piece'), 16, 'next-cell');
        for (const cell of this.nextCells) cell.className = 'next-cell';

        if (this.nextPiece) {
            const shape = this.nextPiece.shape;
            const color = this.nextPiece.color;
            
            // 中央寄せのためのオフセット計算
            const offsetX = Math.floor((4 - shape[0].length) / 2);
            const offsetY = Math.floor((4 - shape.length) / 2);
            
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col] === 1) {
                        const cellIndex = (offsetY + row) * 4 + (offsetX + col);
                        this.nextCells[cellIndex].classList.add('filled', color);
                    }
                }
            }
        }
    }
    
    updateUI() {
        byId('score').textContent = this.score.toLocaleString();
        byId('level').textContent = this.level;
        byId('lines').textContent = this.lines;
    }

    showMessage(text, isGameOver = false) {
        const message = byId('game-message');
        message.textContent = text;
        message.classList.toggle('game-over', isGameOver);
        message.hidden = false;
    }

    hideMessage() {
        byId('game-message').hidden = true;
    }

    endGame() {
        this.gameRunning = false;
        this.gameOver = true;
        this.stopGameLoop();
        this.clearPendingTimers();
        this.currentPiece = null;
        this.pieceLocked = false;
        this.renderBoard();
        this.updateControls();
        this.showMessage(`ゲーム終了\nスコア：${this.score.toLocaleString()}`, true);
    }
}

new CyberTetris();
