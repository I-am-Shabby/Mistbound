import { GameLogic } from "./logic.js";

const PALETTE = {
    0: 0x11111a,
    2: 0x2b2d42,
    4: 0x3a506b,
    8: 0x5bc0be,
    16: 0x00b4d8,
    32: 0x0077b6,
    64: 0x4cc9f0,
    128: 0x4361ee,
    256: 0x7209b7,
    512: 0xf72585,
    1024: 0xff006e,
    2048: 0xffe066,
    4096: 0xffffff
};

const TEXT_COLORS = {
    2: "#a0a0c0",
    4: "#ffffff",
    8: "#ffffff",
    16: "#ffffff",
    32: "#ffffff",
    64: "#001f3f",
    128: "#ffffff",
    256: "#ffffff",
    512: "#ffffff",
    1024: "#ffffff",
    2048: "#000000",
    4096: "#000000"
};

export default class PlayScene extends Phaser.Scene {
    constructor() {
        super("play");
        this.tileSize = 100;
        this.spacing = 15;
        this.gridOffsetX = 0;
        this.gridOffsetY = 0;
        this.tiles = {};
    }

    preload() {
        const graphics = this.add.graphics();
        graphics.fillStyle(0xffffff, 1);
        graphics.fillCircle(16, 16, 16);
        graphics.generateTexture("particle", 32, 32);
        graphics.clear();

        graphics.fillStyle(0xffffff, 1);
        graphics.fillRoundedRect(0, 0, this.tileSize, this.tileSize, 8);
        graphics.generateTexture("tile_bg", this.tileSize, this.tileSize);
        graphics.destroy();
    }

    create() {
        this.logic = new GameLogic(4);

        const boardSize = 4 * this.tileSize + 5 * this.spacing;
        this.gridOffsetX = (this.scale.width - boardSize) / 2;
        this.gridOffsetY = (this.scale.height - boardSize) / 2 + 50;

        this.depths = {
            bg: 0,
            board: 10,
            slots: 20,
            tiles: 30,
            particles: 40,
            floatingText: 50,
            ui: 100
        };

        this.drawCyberpunkBackground();
        this.drawBackground();

        this.scoreText = this.add.text(this.scale.width / 2, 80, "0", {
            fontFamily: "Arial Black, Impact, sans-serif",
            fontSize: "64px",
            color: "#ffffff",
            fontStyle: "italic"
        }).setOrigin(0.5).setDepth(this.depths.ui);
        this.scoreText.setStroke("#f72585", 4);
        this.scoreText.setShadow(0, 0, "#f72585", 20, false, true);

        this.tweens.add({
            targets: this.scoreText,
            scale: 1.05,
            duration: 1000,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });

        this.input.keyboard.on("keydown-UP", () => this.handleMove(0));
        this.input.keyboard.on("keydown-RIGHT", () => this.handleMove(1));
        this.input.keyboard.on("keydown-DOWN", () => this.handleMove(2));
        this.input.keyboard.on("keydown-LEFT", () => this.handleMove(3));
        this.input.keyboard.on("keydown-W", () => this.handleMove(0));
        this.input.keyboard.on("keydown-D", () => this.handleMove(1));
        this.input.keyboard.on("keydown-S", () => this.handleMove(2));
        this.input.keyboard.on("keydown-A", () => this.handleMove(3));

        this.input.on("pointerup", (pointer) => {
            const swipeTime = pointer.upTime - pointer.downTime;
            const swipeX = pointer.upX - pointer.downX;
            const swipeY = pointer.upY - pointer.downY;
            if (swipeTime < 1000) {
                if (Math.abs(swipeX) > Math.abs(swipeY)) {
                    if (swipeX > 50) this.handleMove(1);
                    else if (swipeX < -50) this.handleMove(3);
                } else {
                    if (swipeY > 50) this.handleMove(2);
                    else if (swipeY < -50) this.handleMove(0);
                }
            }
        });

        this.logic.grid.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value > 0) this.spawnTile(x, y, value, false);
            });
        });

        this.isMoving = false;

        this.ambientGlow = this.add.graphics();
        this.ambientGlow.setBlendMode(Phaser.BlendModes.ADD);
        this.ambientGlow.fillStyle(0xf72585, 0.15);
        this.ambientGlow.fillCircle(this.scale.width / 2, this.scale.height / 2, 400);
        this.ambientGlow.setDepth(this.depths.bg + 1);
    }

    drawCyberpunkBackground() {
        const bgGrid = this.add.graphics();
        bgGrid.setDepth(this.depths.bg);
        bgGrid.lineStyle(2, 0x7209b7, 0.2);

        for (let i = 0; i < this.scale.width; i += 40) {
            bgGrid.moveTo(i, 0);
            bgGrid.lineTo(i, this.scale.height);
        }
        for (let j = 0; j < this.scale.height; j += 40) {
            bgGrid.moveTo(0, j);
            bgGrid.lineTo(this.scale.width, j);
        }
        bgGrid.strokePath();

        const scrollingLines = this.add.graphics();
        scrollingLines.setDepth(this.depths.bg);
        scrollingLines.lineStyle(4, 0x4cc9f0, 0.3);

        let yPos = 0;
        this.events.on("update", () => {
            scrollingLines.clear();
            scrollingLines.lineStyle(4, 0x4cc9f0, 0.3);
            scrollingLines.moveTo(0, yPos);
            scrollingLines.lineTo(this.scale.width, yPos);
            scrollingLines.strokePath();
            yPos = (yPos + 2) % this.scale.height;
        });
    }

    drawBackground() {
        const bg = this.add.graphics();
        bg.fillStyle(0x0d0d14, 0.9);
        bg.fillRoundedRect(
            this.gridOffsetX, this.gridOffsetY,
            4 * this.tileSize + 5 * this.spacing,
            4 * this.tileSize + 5 * this.spacing,
            16
        );
        bg.setDepth(this.depths.board);

        for (let y = 0; y < 4; y++) {
            for (let x = 0; x < 4; x++) {
                const px = this.gridOffsetX + this.spacing + x * (this.tileSize + this.spacing);
                const py = this.gridOffsetY + this.spacing + y * (this.tileSize + this.spacing);

                const slot = this.add.graphics();
                slot.fillStyle(PALETTE[0], 1);
                slot.fillRoundedRect(px, py, this.tileSize, this.tileSize, 8);
                slot.setDepth(this.depths.slots);
            }
        }
    }

    getCoord(x, y) {
        return {
            x: this.gridOffsetX + this.spacing + x * (this.tileSize + this.spacing) + this.tileSize / 2,
            y: this.gridOffsetY + this.spacing + y * (this.tileSize + this.spacing) + this.tileSize / 2
        };
    }

    spawnTile(x, y, value, animate = true) {
        const coord = this.getCoord(x, y);
        const container = this.add.container(coord.x, coord.y);
        container.setDepth(this.depths.tiles);

        const bg = this.add.image(0, 0, "tile_bg");
        bg.setTint(PALETTE[value] || PALETTE[2048]);

        const text = this.add.text(0, 0, value.toString(), {
            fontFamily: "Arial Black",
            fontSize: value > 512 ? "32px" : "40px",
            color: TEXT_COLORS[value] || "#ffffff",
            shadow: { offsetX: 0, offsetY: 0, color: "#ffffff", blur: value >= 128 ? 10 : 0, fill: true }
        }).setOrigin(0.5);

        container.add([bg, text]);
        container.value = value;
        container.tileX = x;
        container.tileY = y;

        this.tiles[`${x},${y}`] = container;

        if (animate) {
            container.setScale(0);
            this.tweens.add({
                targets: container,
                scale: 1,
                duration: 250,
                ease: "Back.easeOut"
            });
        }
    }

    async handleMove(direction) {
        if (this.isMoving) return;
        const result = this.logic.move(direction);
        if (!result.moved) return;

        this.isMoving = true;
        const promises = [];
        const newTilesMap = {};

        const isHorizontal = direction === 1 || direction === 3;
        const stretchX = isHorizontal ? 1.15 : 0.85;
        const stretchY = isHorizontal ? 0.85 : 1.15;

        let maxMergedValue = 0;

        result.movements.forEach(m => {
            const tile = this.tiles[`${m.fromX},${m.fromY}`];
            delete this.tiles[`${m.fromX},${m.fromY}`];
            const dest = this.getCoord(m.toX, m.toY);

            if (m.merged) {
                if (m.value > maxMergedValue) maxMergedValue = m.value;
            }

            const p = new Promise(resolve => {
                this.tweens.add({
                    targets: tile,
                    scaleX: stretchX,
                    scaleY: stretchY,
                    duration: 75,
                    yoyo: true,
                    ease: "Sine.easeInOut"
                });

                this.tweens.add({
                    targets: tile,
                    x: dest.x,
                    y: dest.y,
                    duration: 120,
                    ease: "Sine.easeIn",
                    onComplete: () => {
                        if (m.merged) {
                            tile.destroy();
                        } else {
                            tile.tileX = m.toX;
                            tile.tileY = m.toY;
                            this.tiles[`${m.toX},${m.toY}`] = tile;
                            tile.setScale(1);
                        }
                        resolve();
                    }
                });
            });
            promises.push(p);

            if (m.merged) {
                newTilesMap[`${m.toX},${m.toY}`] = m.value;
            }
        });

        await Promise.all(promises);

        Object.keys(newTilesMap).forEach(key => {
            const [x, y] = key.split(",").map(Number);
            const value = newTilesMap[key];

            if (this.tiles[key]) this.tiles[key].destroy();
            this.spawnTile(x, y, value, false);

            const mergedTile = this.tiles[key];
            mergedTile.setScale(1.4);
            this.tweens.add({
                targets: mergedTile,
                scale: 1,
                duration: 200,
                ease: "Back.easeOut"
            });

            this.emitParticles(this.getCoord(x, y), value);
            this.showFloatingText(this.getCoord(x, y), value);
        });

        if (maxMergedValue >= 16) {
            const intensity = Math.min(maxMergedValue / 2048 * 0.02, 0.02);
            this.cameras.main.shake(100, intensity);

            if (maxMergedValue >= 256) {
                this.hitStop(0.08);
            }

            const hexColor = PALETTE[maxMergedValue] || 0xffffff;
            this.ambientGlow.clear();
            this.ambientGlow.fillStyle(hexColor, 0.2);
            this.ambientGlow.fillCircle(this.scale.width / 2, this.scale.height / 2, 400);
            this.scoreText.setStroke(hexColor.toString(16).replace("0x", "#"), 4);
        }

        if (result.newTile) {
            this.spawnTile(result.newTile.x, result.newTile.y, result.newTile.value, true);
        }

        this.updateScore(result.score);

        if (result.over) {
            this.add.text(this.scale.width / 2, this.scale.height / 2, "GAME OVER", {
                fontFamily: "Arial Black", fontSize: "72px", color: "#ff006e"
            }).setOrigin(0.5).setDepth(this.depths.ui + 10).setShadow(0, 0, "#ff006e", 30, false, true);
        }

        this.isMoving = false;
    }

    emitParticles(coord, value) {
        const color = PALETTE[value] || 0xffffff;
        const emitter = this.add.particles(coord.x, coord.y, "particle", {
            speed: { min: 100, max: 300 },
            scale: { start: 0.8, end: 0 },
            alpha: { start: 1, end: 0 },
            tint: color,
            lifespan: 800,
            blendMode: "ADD",
            quantity: Math.min(15 + value / 16, 60),
            emitting: false
        });
        emitter.setDepth(this.depths.particles);
        emitter.explode();
        this.time.delayedCall(1500, () => emitter.destroy());
    }

    showFloatingText(coord, value) {
        const text = this.add.text(coord.x, coord.y - 30, "+" + value, {
            fontFamily: "Arial Black",
            fontSize: "32px",
            color: "#ffffff"
        }).setOrigin(0.5).setDepth(this.depths.floatingText);

        text.setShadow(0, 0, PALETTE[value].toString(16).replace("0x", "#"), 10, false, true);

        this.tweens.add({
            targets: text,
            y: coord.y - 100,
            alpha: 0,
            duration: 1000,
            ease: "Power2",
            onComplete: () => text.destroy()
        });
    }

    updateScore(newScore) {
        this.scoreText.setText(newScore);
    }

    hitStop(durationSeconds) {
        this.time.timeScale = 0;
        setTimeout(() => {
            this.time.timeScale = 1;
        }, durationSeconds * 1000);
    }
}
