// solver.js의 큐브 검증과 풀이 결과를 확인하는 회귀 테스트
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const Cube = require('cubejs');
const cfopSolver = require('rubiks-cube-solver');

const context = vm.createContext({ Cube, console: { log() {}, error() {} } });
context.window = context;
vm.runInContext(fs.readFileSync(`${__dirname}/solver.js`, 'utf8'), context);
context.loadCfopSolver = async () => cfopSolver.default || cfopSolver;

const SOLVED = new Cube().asString();
const toColors = (str) => Object.fromEntries(
    [...'URFDLB'].map((face, i) => [face, [...str.slice(i * 9, i * 9 + 9)]])
);
const solve = (str, mode) => context.solveCube(toColors(str), mode);

for (const mode of ['fast', 'edu']) {
    test(`${mode}: 무작위 큐브를 바깥 면 회전만으로 맞춘다`, async () => {
        for (let i = 0; i < 100; i++) {
            const cube = Cube.random();
            const str = cube.asString();
            const { moves, error } = await solve(str, mode);
            assert.ok(!error, `${str}: ${error}`);
            for (const move of moves) assert.match(move, /^[URFDLB]['2]?$/);
            cube.move(moves.join(' '));
            assert.strictEqual(cube.asString(), SOLVED, str);
        }
    });

    test(`${mode}: 이미 맞춰진 큐브는 회전이 없다`, async () => {
        assert.strictEqual((await solve(SOLVED, mode)).moves.length, 0);
    });

    test(`${mode}: 불가능한 큐브는 오류를 반환한다`, async () => {
        const breakers = {
            '코너 비틀림': (c) => { c.co[0] = (c.co[0] + 1) % 3; },
            '모서리 뒤집힘': (c) => { c.eo[0] ^= 1; },
            '두 조각 교환': (c) => { [c.ep[0], c.ep[1]] = [c.ep[1], c.ep[0]]; },
            '중복 조각': (c) => { c.ep[0] = c.ep[1]; c.ep[2] = c.ep[3]; }
        };
        for (const [name, breakCube] of Object.entries(breakers)) {
            const cube = Cube.random();
            breakCube(cube);
            assert.ok((await solve(cube.asString(), mode)).error, name);
        }
        // 색은 9개씩이지만 존재하지 않는 조각이 생긴 경우
        const s = [...SOLVED];
        [s[1], s[10]] = [s[10], s[1]];
        [s[0], s[20]] = [s[20], s[0]];
        assert.ok((await solve(s.join(''), mode)).error, '존재하지 않는 조각');
    });
}

test('두 줄/가운데 회전 변환은 원래 회전과 같은 결과를 낸다', () => {
    const wide = [...'rludfbMES'].flatMap((m) => [m, `${m}'`, `${m}2`]);
    for (const move of wide) {
        const alg = `R ${move} U F' L2 D B`;
        const { convert } = context.createOuterMoveConverter();
        const outer = alg.split(' ').flatMap(convert).join(' ');
        const expected = new Cube().move(alg);
        expected.move(expected.upright());
        assert.strictEqual(new Cube().move(outer).asString(), expected.asString(), move);
    }
});
