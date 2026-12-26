// Real solver using cube.js

function parseColorsToCubeString(scannedColors) {
    if (!scannedColors || !scannedColors['F']) return "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
    
    // Dynamically build the reverse color map based on the actual 6 center colors scanned!
    // This allows any valid non-standard color layout (like Japanese layout) to be solved.
    const dynamicReverseMap = {};
    if (scannedColors['U'] && scannedColors['U'][4] !== undefined) dynamicReverseMap[scannedColors['U'][4]] = 'U';
    if (scannedColors['R'] && scannedColors['R'][4] !== undefined) dynamicReverseMap[scannedColors['R'][4]] = 'R';
    if (scannedColors['F'] && scannedColors['F'][4] !== undefined) dynamicReverseMap[scannedColors['F'][4]] = 'F';
    if (scannedColors['D'] && scannedColors['D'][4] !== undefined) dynamicReverseMap[scannedColors['D'][4]] = 'D';
    if (scannedColors['L'] && scannedColors['L'][4] !== undefined) dynamicReverseMap[scannedColors['L'][4]] = 'L';
    if (scannedColors['B'] && scannedColors['B'][4] !== undefined) dynamicReverseMap[scannedColors['B'][4]] = 'B';
    
    let cubeString = "";
    const getFaceChars = (face) => scannedColors[face].map(hex => dynamicReverseMap[hex]).join('');

    cubeString += getFaceChars('U');
    cubeString += getFaceChars('R');
    cubeString += getFaceChars('F');
    cubeString += getFaceChars('D');
    cubeString += getFaceChars('L');
    cubeString += getFaceChars('B');
    
    return cubeString;
}

function validateColorCounts(cubeString) {
    const counts = { 'U':0, 'D':0, 'F':0, 'B':0, 'L':0, 'R':0 };
    for(let i=0; i<cubeString.length; i++){
        if(counts[cubeString[i]] !== undefined) counts[cubeString[i]]++;
    }
    const errors = [];
    const colorNames = { 'U': '⚪하얀색', 'D': '🟡노란색', 'F': '🟢초록색', 'B': '🔵파란색', 'L': '🟠주황색', 'R': '🔴빨간색' };
    for(const face in counts) {
        if(counts[face] !== 9) {
            errors.push(`${colorNames[face]}: ${counts[face]}개 (정상치 9개와 다름)`);
        }
    }
    return errors.length ? errors : null;
}

window.cubeJsInitialized = false;

function getCFOPString(kStr) {
    const u = kStr.substring(0, 9);
    const r = kStr.substring(9, 18);
    const f = kStr.substring(18, 27);
    const d = kStr.substring(27, 36);
    const l = kStr.substring(36, 45);
    const b = kStr.substring(45, 54);
    return (f + r + u + d + l + b).toLowerCase();
}

// Returns a reason string if the pieces cannot come from a real cube, otherwise null.
// cubejs does not check this itself: it returns wrong moves or never finishes.
function findImpossibleReason(cubeString) {
    const cube = Cube.fromString(cubeString);
    const { cp, co, ep, eo } = cube.toJSON();
    if (new Set(cp).size !== 8 || new Set(ep).size !== 12 || cube.asString() !== cubeString) {
        return '존재할 수 없는 색 조합의 조각이 있습니다';
    }
    const sum = arr => arr.reduce((a, b) => a + b, 0);
    if (sum(co) % 3 !== 0) return '코너 조각이 비틀려 있습니다';
    if (sum(eo) % 2 !== 0) return '모서리 조각이 뒤집혀 있습니다';
    const isOdd = perm => perm.reduce((n, p, i) => n + perm.slice(i + 1).filter(q => q < p).length, 0) % 2;
    if (isOdd(cp) !== isOdd(ep)) return '두 조각의 위치가 서로 바뀌어 있습니다';
    return null;
}

// Wide/slice moves = outer-layer moves + a rotation of the whole cube.
const WIDE_MOVES = {
    r: ['L', 'x'], l: ['R', "x'"], u: ['D', 'y'], d: ['U', "y'"], f: ['B', 'z'], b: ['F', "z'"],
    M: ["L'", 'R', "x'"], E: ["D'", 'U', "y'"], S: ["F'", 'B', 'z']
};
// Each center moves to the next position in the cycle.
const ROTATION_CYCLES = { x: 'FUBD', y: 'FLBR', z: 'URDL' };

// Rewrites moves so the centers stay put (green front, white up) for the whole solution.
function createOuterMoveConverter() {
    let faceAt = { U: 'U', R: 'R', F: 'F', D: 'D', L: 'L', B: 'B' };

    function rotate(axis, turns) {
        const cycle = ROTATION_CYCLES[axis];
        const next = { ...faceAt };
        for (let i = 0; i < 4; i++) next[cycle[(i + turns) % 4]] = faceAt[cycle[i]];
        faceAt = next;
    }

    function convert(move) {
        const suffix = move.slice(1);
        const parts = WIDE_MOVES[move[0]];
        if (!parts) return [faceAt[move[0]] + suffix];

        const applySuffix = part => {
            if (suffix === '2') return part[0] + '2';
            if (suffix === "'") return part.length > 1 ? part[0] : part + "'";
            return part;
        };
        const applied = parts.map(applySuffix);
        const rotation = applied.pop();
        const outer = applied.map(m => faceAt[m[0]] + m.slice(1));
        rotate(rotation[0], rotation[1] === '2' ? 2 : rotation[1] === "'" ? 3 : 1);
        return outer;
    }

    return { convert };
}

window.loadCfopSolver = async () => (await import('https://esm.sh/rubiks-cube-solver@1.2.0/es2022/rubiks-cube-solver.bundle.mjs')).default;

function impossibleCubeError(cubeString, reason) {
    return { error: `🚨 큐브 조각의 배치가 존재할 수 없는 상태입니다.<br><br>👉 <b>조치 방법:</b><br>1. 스캔 방향이 통째로 90도 틀어졌을 수 있습니다. 아래의 <b>[면 회전 버튼]</b>을 통해 교정해 보세요.<br>2. 큐브 자체의 조각이 강제로 돌아갔거나(코너가 꺾임) 잘못 조립되었을 가능성이 높습니다.<br><br><b>수동 확인용 디버그 코드 (복사해서 알려주세요!):</b><br><div style="font-family:monospace; background:#eee; padding:5px; margin-top:5px; border-radius:3px; word-break: break-all;">String: ${cubeString}<br>Error: ${reason}</div>` };
}

async function solveCube(scannedColors, mode = 'fast') {
    const cubeString = parseColorsToCubeString(scannedColors);
    
    const countErrors = validateColorCounts(cubeString);
    if(countErrors) {
        return { error: `🚨 색상 개수가 9개씩 맞지 않습니다!<br><br>[입력된 개수 오류]<br>${countErrors.join('<br>')}<br><br>각 색깔은 정확히 9개씩이어야 합니다. 스캔 과정을 처음부터 다시 꼼꼼히 진행해주세요.` };
    }

    const impossibleReason = findImpossibleReason(cubeString);
    if (impossibleReason) return impossibleCubeError(cubeString, impossibleReason);
    if (cubeString === new Cube().asString()) return { moves: [] };

    if (mode === 'fast') {
        if (!window.cubeJsInitialized) {
            try {
                Cube.initSolver();
                window.cubeJsInitialized = true;
            } catch(e) {
                console.error("Cube init failed", e);
            }
        }

        try {
            const cube = Cube.fromString(cubeString);
            const solveMoves = cube.solve(); // e.g. "R U' L2"
            console.log("Solution:", solveMoves);
            if(!solveMoves) return { moves: [] };
            return { moves: solveMoves.split(' ').filter(x => x.length > 0) };
        } catch (err) {
            console.error("Solver error:", err);
            return impossibleCubeError(cubeString, err.message);
        }
    } else {
        // Educational CFOP mode
        try {
            const cfopSolver = await window.loadCfopSolver();
            const cfopStr = getCFOPString(cubeString);
            const movesObj = cfopSolver(cfopStr, { partitioned: true });
            
            let finalMoves = [];
            const { convert } = createOuterMoveConverter();
            
            const parseMoves = (algArrayOrStr, phaseName, phaseDesc, subDescFunc) => {
                if (!algArrayOrStr) return;
                const algs = Array.isArray(algArrayOrStr) ? algArrayOrStr : [algArrayOrStr];
                algs.forEach((alg, index) => {
                    if(!alg) return;
                    const movesInAlg = alg.split(' ').filter(x => x.length > 0)
                        .map(m => m.replace(/prime/gi, "'").replace("'2", '2'))
                        .flatMap(convert);
                    const subDesc = subDescFunc ? subDescFunc(index, algs.length) : '';
                    
                    movesInAlg.forEach((m, mIdx) => {
                        finalMoves.push({ 
                            move: m, 
                            phase: phaseName, 
                            desc: phaseDesc,
                            subDesc: subDesc,
                            algIndex: mIdx + 1,
                            algLength: movesInAlg.length
                        });
                    });
                });
            };

            parseMoves(movesObj.cross, 'Cross', '🌟 1단계: 하얀색 십자가(Cross) 맞추기', (i, total) => `이 공식은 하얀색 십자가의 <b>${i+1}번째 모서리 조각</b>을 제자리에 넣는 과정입니다.`);
            parseMoves(movesObj.f2l, 'F2L', '🏢 2단계: 1층과 2층(F2L) 동시에 맞추기', (i, total) => `이 공식은 1층 코너와 2층 엣지를 하나로 묶어 <b>${i+1}번째 기둥</b>을 완성하여 꽂아넣는 과정입니다.`);
            parseMoves(movesObj.oll, 'OLL', '🎨 3단계: 아랫면(노란색) 전체 색칠하기(OLL)', (i, total) => `이 공식은 조각의 위치 상관없이 <b>아랫면 전체를 무조건 노란색으로 뒤집는 OLL 공식</b>입니다.`);
            parseMoves(movesObj.pll, 'PLL', '🎉 4단계: 마지막 3층까지 완벽하게 완성!(PLL)', (i, total) => `모든 색상을 완벽하게 맞추기 위해 <b>테두리 조각들의 위치를 서로 교환하는 마무리 PLL 공식</b>입니다.`);

            return { moves: finalMoves.map(m => m.move), moveMetadata: finalMoves };
        } catch(err) {
            console.error("Education solver error:", err);
            return { error: `교육용 해법을 계산하는 중 에러가 발생했습니다.<br>오류: ${err.message}` };
        }
    }
}
