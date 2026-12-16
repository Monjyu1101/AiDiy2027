// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
// Xリバーシ：8×8の対局盤

const byId = (id) => document.getElementById(id);

class ReversiGame {
    constructor() {
        this.board = [];
        this.currentPlayer = 'black'; // 'black' または 'white'
        this.gameOver = false;

        // ボードサイズ
        this.BOARD_SIZE = 8;

        // 方向ベクトル（8方向）
        this.directions = [
            [-1, -1], [-1, 0], [-1, 1],
            [0, -1],           [0, 1],
            [1, -1],  [1, 0],  [1, 1]
        ];

        this.timers = new Set();
        this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.setupEventListeners();
        this.resetGame();
    }

    initializeBoard() {
        // 8x8のボードを初期化
        this.board = Array(this.BOARD_SIZE).fill().map(() => Array(this.BOARD_SIZE).fill(null));

        // 初期配置
        const center = this.BOARD_SIZE / 2;
        this.board[center - 1][center - 1] = 'white';
        this.board[center - 1][center] = 'black';
        this.board[center][center - 1] = 'black';
        this.board[center][center] = 'white';

        this.currentPlayer = 'black';
        this.gameOver = false;
    }

    setupEventListeners() {
        byId('reset-btn').addEventListener('click', () => this.resetGame());
        byId('hint-btn').addEventListener('click', () => this.showHint());
    }

    renderBoard(animated = false) {
        if (!this.cells) {
            this.cells = this.board.flatMap((row, r) => row.map((_, c) => {
                const cell = document.createElement('button');
                cell.type = 'button';
                cell.dataset.row = r;
                cell.dataset.col = c;
                cell.addEventListener('click', () => this.makeMove(r, c));
                cell.addEventListener('focus', () => this.setBoardFocus(r * this.BOARD_SIZE + c));
                cell.addEventListener('keydown', (e) => this.moveBoardFocus(e, r, c));
                return cell;
            }));
            byId('game-board').replaceChildren(...this.cells);
            this.setBoardFocus(0);
        }
        for (const cell of this.cells) {
            const r = Number(cell.dataset.row), c = Number(cell.dataset.col);
            const previous = cell.dataset.piece, color = this.board[r][c];
            const last = this.lastMove?.[0] === r && this.lastMove?.[1] === c;
            cell.className = `cell${(r + c) % 2 ? ' alt' : ''}${last ? ' last' : ''}`;
            cell.dataset.piece = color ?? '';
            cell.setAttribute('aria-disabled', 'true');
            cell.setAttribute('aria-label', `${String.fromCharCode(65 + c)}${r + 1} ${color === 'black' ? '黒' : color === 'white' ? '白' : '空き'}${last ? ' 直前の手' : ''}`);
            const piece = document.createElement('span');
            if (color) {
                piece.className = `piece ${color}${animated && previous !== color ? previous ? ' flip' : ' new' : ''}`;
                if (animated && previous && previous !== color && !this.reduceMotion.matches) {
                    piece.classList.replace(color, previous);
                    this.later(() => piece.classList.replace(previous, color), 200);
                }
            }
            cell.replaceChildren(...(color ? [piece] : []));
        }
    }

    setBoardFocus(index) {
        this.cells.forEach((cell, i) => { cell.tabIndex = i === index ? 0 : -1; });
    }

    moveBoardFocus(event, r, c) {
        switch (event.key) {
            case 'ArrowUp': r--; break;
            case 'ArrowDown': r++; break;
            case 'ArrowLeft': c--; break;
            case 'ArrowRight': c++; break;
            default: return;
        }
        event.preventDefault();
        if (r >= 0 && r < this.BOARD_SIZE && c >= 0 && c < this.BOARD_SIZE) this.cellAt(r, c).focus();
    }

    cellAt(r, c) { return this.cells[r * this.BOARD_SIZE + c]; }

    showValidMoves() {
        if (this.gameOver || this.busy || this.currentPlayer !== 'black') return;
        for (const [r, c] of this.getValidMoves('black')) {
            const cell = this.cellAt(r, c);
            const count = this.evaluateMove(r, c, 'black');
            const badge = document.createElement('span');
            badge.className = 'flip-count';
            badge.textContent = count;
            badge.setAttribute('aria-hidden', 'true');
            cell.replaceChildren(badge);
            cell.setAttribute('aria-label', `${String.fromCharCode(65 + c)}${r + 1} 着手可能、${count}枚反転`);
            cell.classList.add('valid-move');
            cell.setAttribute('aria-disabled', 'false');
        }
    }

    getValidMoves(player) {
        const validMoves = [];

        for (let row = 0; row < this.BOARD_SIZE; row++) {
            for (let col = 0; col < this.BOARD_SIZE; col++) {
                if (this.isValidMove(row, col, player)) {
                    validMoves.push([row, col]);
                }
            }
        }

        return validMoves;
    }

    isValidMove(row, col, player) {
        if (this.board[row][col] !== null) return false;

        const opponent = player === 'black' ? 'white' : 'black';

        for (const [dr, dc] of this.directions) {
            let r = row + dr;
            let c = col + dc;
            let hasOpponent = false;

            while (r >= 0 && r < this.BOARD_SIZE && c >= 0 && c < this.BOARD_SIZE) {
                if (this.board[r][c] === opponent) {
                    hasOpponent = true;
                } else if (this.board[r][c] === player && hasOpponent) {
                    return true;
                } else {
                    break;
                }
                r += dr;
                c += dc;
            }
        }

        return false;
    }

    makeMove(row, col, player = 'black') {
        if (this.gameOver || this.busy || this.currentPlayer !== player || !this.isValidMove(row, col, player)) return;
        this.busy = true;
        this.lastMove = [row, col];
        this.placePiece(row, col, player);
        this.flipPieces(row, col, player);
        this.renderBoard(true);
        this.updateScore();
        this.updateTurnDisplay();
        this.showMessage('');
        this.later(() => {
            this.busy = false;
            this.currentPlayer = player === 'black' ? 'white' : 'black';
            this.startTurn();
        }, this.reduceMotion.matches ? 0 : 450);
    }

    startTurn() {
        if (this.checkGameOver()) {
            this.endGame();
            return;
        }
        const player = this.currentPlayer;
        const moves = this.getValidMoves(player);
        if (moves.length === 0) {
            this.busy = true;
            this.updateTurnDisplay();
            this.showMessage(player === 'black' ? '黒はパス' : '白はパス');
            this.later(() => {
                this.currentPlayer = player === 'black' ? 'white' : 'black';
                this.busy = false;
                this.showMessage('');
                this.startTurn();
            }, 900);
        } else if (player === 'white') {
            this.busy = true;
            this.updateTurnDisplay();
            this.later(() => {
                const [row, col] = this.getBestMove(moves);
                this.busy = false;
                this.makeMove(row, col, 'white');
            }, 1050);
        } else {
            this.updateTurnDisplay();
            this.showValidMoves();
        }
    }

    later(fn, delay) {
        const ticket = setTimeout(() => {
            this.timers.delete(ticket);
            fn();
        }, delay);
        this.timers.add(ticket);
        return ticket;
    }

    placePiece(row, col, player) {
        this.board[row][col] = player;
    }

    flipPieces(row, col, player) {
        const opponent = player === 'black' ? 'white' : 'black';
        const toFlip = [];

        for (const [dr, dc] of this.directions) {
            const line = [];
            let r = row + dr;
            let c = col + dc;

            while (r >= 0 && r < this.BOARD_SIZE && c >= 0 && c < this.BOARD_SIZE) {
                if (this.board[r][c] === opponent) {
                    line.push([r, c]);
                } else if (this.board[r][c] === player) {
                    toFlip.push(...line);
                    break;
                } else {
                    break;
                }
                r += dr;
                c += dc;
            }
        }

        // 盤面データは即時更新（スコア計算・合法手判定・CPU思考を正しくするため）
        toFlip.forEach(([r, c]) => {
            this.board[r][c] = player;
        });

    }

    isBoardFull() { return this.board.every((row) => row.every(Boolean)); }

    updateTurnDisplay() {
        const black = this.currentPlayer === 'black';
        byId('black-panel').classList.toggle('active', !this.gameOver && black);
        byId('white-panel').classList.toggle('active', !this.gameOver && !black);
        byId('hint-btn').disabled = this.gameOver || this.busy || !black;
        byId('current-turn').textContent = this.gameOver ? '対局終了' : black ? (this.busy ? '反転中…' : '黒の手番') : 'CPUの手番';
    }

    updateScore() {
        const pieces = this.board.flat();
        byId('black-score').textContent = pieces.filter((piece) => piece === 'black').length;
        byId('white-score').textContent = pieces.filter((piece) => piece === 'white').length;
    }

    getBestMove(validMoves, player = 'white') {
        // 簡単な評価関数を使用
        let bestScore = -Infinity;
        let bestMove = validMoves[0];

        for (const [row, col] of validMoves) {
            let score = this.evaluateMove(row, col, player);

            const isCorner = (row === 0 || row === 7) && (col === 0 || col === 7);
            if (isCorner) {
                // 角の重み付け
                score += 100;
            } else {
                // 辺の重み付け
                if (row === 0 || row === 7 || col === 0 || col === 7) {
                    score += 10;
                }
                // 空いている角の周囲（X打ち・C打ち）は角を献上しやすいので減点
                for (const [cr, cc] of [[0, 0], [0, 7], [7, 0], [7, 7]]) {
                    if (Math.abs(row - cr) <= 1 && Math.abs(col - cc) <= 1 && this.board[cr][cc] === null) {
                        score -= (row !== cr && col !== cc) ? 60 : 30; // X打ちは特に重く減点
                        break;
                    }
                }
            }

            if (score > bestScore) {
                bestScore = score;
                bestMove = [row, col];
            }
        }

        return bestMove;
    }

    evaluateMove(row, col, player) {
        // この手で裏返せるピースの数を計算
        const opponent = player === 'black' ? 'white' : 'black';
        let score = 0;

        for (const [dr, dc] of this.directions) {
            let r = row + dr;
            let c = col + dc;
            let count = 0;

            while (r >= 0 && r < this.BOARD_SIZE && c >= 0 && c < this.BOARD_SIZE) {
                if (this.board[r][c] === opponent) {
                    count++;
                } else if (this.board[r][c] === player) {
                    score += count;
                    break;
                } else {
                    break;
                }
                r += dr;
                c += dc;
            }
        }

        return score;
    }


    checkGameOver() {
        // 64手完了（盤面埋まり）が最優先
        if (this.isBoardFull()) {
            return true;
        }

        const blackMoves = this.getValidMoves('black');
        const whiteMoves = this.getValidMoves('white');

        return blackMoves.length === 0 && whiteMoves.length === 0;
    }

    endGame() {
        if (this.gameOver) return;
        this.gameOver = true;
        this.busy = false;
        this.renderBoard();
        this.updateScore();
        this.updateTurnDisplay();
        const black = Number(byId('black-score').textContent);
        const white = Number(byId('white-score').textContent);
        const result = black === white ? '引き分け' : black > white ? 'あなたの勝ち' : 'CPUの勝ち';
        this.showMessage(`${result}（黒 ${black} : 白 ${white}）`);
    }

    showHint() {
        if (this.gameOver || this.busy || this.currentPlayer !== 'black') return;
        const moves = this.getValidMoves('black');
        if (!moves.length) return;
        const [row, col] = this.getBestMove(moves, 'black');
        for (const cell of this.cells) cell.classList.remove('hint');
        this.cellAt(row, col).classList.add('hint');
        this.showMessage(`おすすめ：${String.fromCharCode(65 + col)}${row + 1}`);
    }

    showMessage(text) { byId('game-message').textContent = text; }

    resetGame() {
        for (const timer of this.timers) clearTimeout(timer);
        this.timers.clear();
        this.busy = false;
        this.lastMove = null;
        this.showMessage('');
        this.initializeBoard();
        this.renderBoard();
        this.updateScore();
        this.updateTurnDisplay();
        this.showValidMoves();
    }
}

new ReversiGame();
