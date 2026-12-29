import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameLogic } from './logic.js';

test('each tile merges just once and only a valid move spawns a tile', () => {
  const game = new GameLogic();
  game.grid = [
    [2, 2, 2, 2],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  assert.equal(game.move(0).newTile, null);
  const result = game.move(3);
  assert.equal(result.score, 8);
  assert.deepEqual(game.grid[0].slice(0, 2), [4, 4]);
  assert.equal(game.getEmptyCells().length, 13);
});

test('vertical merge reaches 2048', () => {
  const game = new GameLogic(2);
  game.grid = [
    [1024, 0],
    [1024, 0],
  ];
  assert.equal(game.move(2).won, true);
  assert.equal(game.grid[1][0], 2048);
});
