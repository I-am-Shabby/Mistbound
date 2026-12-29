export class GameLogic {
    constructor(size = 4) {
        this.size = size;
        this.grid = [];
        this.score = 0;
        this.won = false;
        this.over = false;
        this.init();
    }

    init() {
        this.grid = Array(this.size).fill(null).map(() => Array(this.size).fill(0));
        this.score = 0;
        this.won = false;
        this.over = false;
        this.addRandomTile();
        this.addRandomTile();
    }

    getEmptyCells() {
        const emptyCells = [];
        for (let y = 0; y < this.size; y++) {
            for (let x = 0; x < this.size; x++) {
                if (this.grid[y][x] === 0) {
                    emptyCells.push({ x, y });
                }
            }
        }
        return emptyCells;
    }

    addRandomTile() {
        const emptyCells = this.getEmptyCells();
        if (emptyCells.length > 0) {
            const randomCell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
            const value = Math.random() < 0.9 ? 2 : 4;
            this.grid[randomCell.y][randomCell.x] = value;
            return { x: randomCell.x, y: randomCell.y, value };
        }
        return null;
    }

    /**
     * Direction:
     * 0: Up, 1: Right, 2: Down, 3: Left
     */
    move(direction) {
        let moved = false;
        const movements = [];

        const isVertical = direction === 0 || direction === 2;
        const isForward = direction === 3 || direction === 0;

        for (let i = 0; i < this.size; i++) {
            const line = [];
            for (let j = 0; j < this.size; j++) {
                const realJ = isForward ? j : (this.size - 1 - j);
                const x = isVertical ? i : realJ;
                const y = isVertical ? realJ : i;
                if (this.grid[y][x] !== 0) {
                    line.push({ value: this.grid[y][x], x, y });
                }
            }

            if (line.length === 0) continue;

            const newLine = [];
            for (let k = 0; k < line.length; k++) {
                const current = line[k];
                if (newLine.length > 0) {
                    const last = newLine[newLine.length - 1];
                    if (!last.merged && last.value === current.value) {
                        last.value *= 2;
                        last.merged = true;
                        this.score += last.value;
                        if (last.value === 2048) this.won = true;

                        movements.push({
                            fromX: current.x, fromY: current.y,
                            toX: last.toX, toY: last.toY,
                            merged: true,
                            value: last.value
                        });
                        moved = true;
                        continue;
                    }
                }

                const newPosIndex = newLine.length;
                const newRealJ = isForward ? newPosIndex : (this.size - 1 - newPosIndex);
                const newX = isVertical ? i : newRealJ;
                const newY = isVertical ? newRealJ : i;

                newLine.push({ value: current.value, merged: false, toX: newX, toY: newY });

                if (current.x !== newX || current.y !== newY) {
                    moved = true;
                    movements.push({
                        fromX: current.x, fromY: current.y,
                        toX: newX, toY: newY,
                        merged: false,
                        value: current.value
                    });
                }
            }

            for (let j = 0; j < this.size; j++) {
                const realJ = isForward ? j : (this.size - 1 - j);
                const x = isVertical ? i : realJ;
                const y = isVertical ? realJ : i;
                this.grid[y][x] = 0;
            }
            for (const item of newLine) {
                this.grid[item.toY][item.toX] = item.value;
            }
        }

        let newTile = null;
        if (moved) {
            newTile = this.addRandomTile();
            if (!this.movesAvailable()) {
                this.over = true;
            }
        }

        return { moved, movements, newTile, score: this.score, over: this.over, won: this.won };
    }

    movesAvailable() {
        if (this.getEmptyCells().length > 0) return true;
        for (let y = 0; y < this.size; y++) {
            for (let x = 0; x < this.size; x++) {
                const val = this.grid[y][x];
                if ((x < this.size - 1 && this.grid[y][x + 1] === val) ||
                    (y < this.size - 1 && this.grid[y + 1][x] === val)) {
                    return true;
                }
            }
        }
        return false;
    }
}
