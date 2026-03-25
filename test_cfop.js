const solver = require('rubiks-cube-solver');

let cubeState = [
  'flulfbddr', // front
  'rudrruddl', // right
  'dbbburrfb', // up
  'llffdrubf', // down
  'rludlubrf', // left
  'lubfbfudl' // back
].join('');

let solveMoves = solver(cubeState, { partitioned: true });
console.log("Cross:", solveMoves.cross);
console.log("F2L:", solveMoves.f2l);
console.log("OLL:", solveMoves.oll);
console.log("PLL:", solveMoves.pll);

let allMoves = [];
[...solveMoves.cross, ...solveMoves.f2l, solveMoves.oll, solveMoves.pll].forEach(alg => {
    allMoves.push(...alg.split(' '));
});
const uniqueMoves = [...new Set(allMoves)];
console.log("\nUnique moves used:", uniqueMoves);
