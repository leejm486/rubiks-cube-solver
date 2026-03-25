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

async function solveCube(scannedColors, mode = 'fast') {
    const cubeString = parseColorsToCubeString(scannedColors);
    
    const countErrors = validateColorCounts(cubeString);
    if(countErrors) {
        return { error: `🚨 색상 개수가 9개씩 맞지 않습니다!<br><br>[입력된 개수 오류]<br>${countErrors.join('<br>')}<br><br>각 색깔은 정확히 9개씩이어야 합니다. 스캔 과정을 처음부터 다시 꼼꼼히 진행해주세요.` };
    }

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
            return { error: `🚨 큐브 조각의 배치가 존재할 수 없는 상태입니다.<br><br>👉 <b>조치 방법:</b><br>1. 스캔 방향이 통째로 90도 틀어졌을 수 있습니다. 아래의 <b>[면 회전 버튼]</b>을 통해 교정해 보세요.<br>2. 큐브 자체의 조각이 강제로 돌아갔거나(코너가 꺾임) 잘못 조립되었을 가능성이 높습니다.<br><br><b>수동 확인용 디버그 코드 (복사해서 알려주세요!):</b><br><div style="font-family:monospace; background:#eee; padding:5px; margin-top:5px; border-radius:3px; word-break: break-all;">String: ${cubeString}<br>Error: ${err.message}</div>` };
        }
    } else {
        // Educational CFOP mode
        try {
            const module = await import('https://esm.sh/rubiks-cube-solver@1.2.0');
            const cfopSolver = module.default;
            const cfopStr = getCFOPString(cubeString);
            const movesObj = cfopSolver(cfopStr, { partitioned: true });
            
            let finalMoves = [];
            
            const parseMoves = (algArrayOrStr, phaseName, phaseDesc, subDescFunc) => {
                if (!algArrayOrStr) return;
                const algs = Array.isArray(algArrayOrStr) ? algArrayOrStr : [algArrayOrStr];
                algs.forEach((alg, index) => {
                    if(!alg) return;
                    const movesInAlg = alg.split(' ').filter(x => x.length > 0);
                    const subDesc = subDescFunc ? subDescFunc(index, algs.length) : '';
                    
                    movesInAlg.forEach((m, mIdx) => {
                        const stdMove = m.replace(/prime/g, "'");
                        finalMoves.push({ 
                            move: stdMove, 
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
            parseMoves(movesObj.oll, 'OLL', '🎨 3단계: 윗면(노란색) 전체 색칠하기(OLL)', (i, total) => `이 공식은 조각의 위치 상관없이 <b>윗면(뚜껑) 전체를 무조건 노란색으로 뒤집는 OLL 공식</b>입니다.`);
            parseMoves(movesObj.pll, 'PLL', '🎉 4단계: 마지막 3층까지 완벽하게 완성!(PLL)', (i, total) => `모든 색상을 완벽하게 맞추기 위해 <b>테두리 조각들의 위치를 서로 교환하는 마무리 PLL 공식</b>입니다.`);

            return { moves: finalMoves.map(m => m.move), moveMetadata: finalMoves };
        } catch(err) {
            console.error("Education solver error:", err);
            return { error: `교육용 해법을 계산하는 중 에러가 발생했습니다.<br>오류: ${err.message}` };
        }
    }
}
