let scene, camera, renderer, cubeGroup;

const CUBE_COLORS = {
    U: 0xFFFFFF, // Up / White
    D: 0xFFFF00, // Down / Yellow
    F: 0x00FF00, // Front / Green
    B: 0x0000FF, // Back / Blue
    L: 0xFF8800, // Left / Orange
    R: 0xFF0000  // Right / Red
};

const EDITOR_PALETTE = [ 0xFFFFFF, 0xFFFF00, 0x00FF00, 0x0000FF, 0xFF8800, 0xFF0000 ];
const BODY_COLOR = 0x2B2D33;
const faceNamesArray = ['R', 'L', 'U', 'D', 'F', 'B'];

function getFaceColor(faceName, x, y, z, scannedColors) {
    if (!scannedColors || !scannedColors[faceName]) {
        return DISPLAY_COLORS[CUBE_COLORS[faceName]];
    }
    let row = 0, col = 0;
    
    if (faceName === 'F') { row = 1 - y; col = x + 1; }
    else if (faceName === 'R') { row = 1 - y; col = 1 - z; }
    else if (faceName === 'B') { row = 1 - y; col = 1 - x; }
    else if (faceName === 'L') { row = 1 - y; col = z + 1; }
    else if (faceName === 'U') { row = z + 1; col = x + 1; }
    else if (faceName === 'D') { row = 1 - z; col = x + 1; }
    
    const idx = row * 3 + col;
    return DISPLAY_COLORS[scannedColors[faceName][idx]] || BODY_COLOR;
}

// White rounded square on a dark body; multiplied by the material color it looks like a sticker
function createStickerTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#1A1B1F';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = g.strokeStyle = '#FFFFFF';
    g.lineJoin = 'round';
    g.lineWidth = 60;
    g.strokeRect(46, 46, 164, 164);
    g.fillRect(46, 46, 164, 164);
    const texture = new THREE.CanvasTexture(c);
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return texture;
}

window.init3DCube = function(scannedColors) {
    // Reset app to scanner
    const resetBtn = document.getElementById('resetAppBtn');
    if (resetBtn) {
        resetBtn.onclick = () => {
            if(confirm("정말로 처음 스캔 화면으로 돌아갈까요? (진행 상황이 초기화됩니다)")) {
                location.reload();
            }
        };
    }
    
    if(scene) return; // Already init
    
    window.globalScannedColors = scannedColors;

    const container = document.getElementById('cube3DContainer');
    const width = container.clientWidth;
    const height = container.clientHeight;

    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(3.4, 3.4, 5.1);
    camera.lookAt(0, 0, 0);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 10, 5);
    scene.add(dirLight);

    cubeGroup = new THREE.Group();
    scene.add(cubeGroup);

    const stickerMap = createStickerTexture();
    const gap = 0.05;
    const size = 1;

    for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
            for (let z = -1; z <= 1; z++) {
                const geometry = new THREE.BoxGeometry(size, size, size);
                
                const materials = [
                    new THREE.MeshLambertMaterial(x===1 ? { color: getFaceColor('R', x, y, z, scannedColors), map: stickerMap } : { color: BODY_COLOR }), // Right
                    new THREE.MeshLambertMaterial(x===-1 ? { color: getFaceColor('L', x, y, z, scannedColors), map: stickerMap } : { color: BODY_COLOR }), // Left
                    new THREE.MeshLambertMaterial(y===1 ? { color: getFaceColor('U', x, y, z, scannedColors), map: stickerMap } : { color: BODY_COLOR }),  // Top
                    new THREE.MeshLambertMaterial(y===-1 ? { color: getFaceColor('D', x, y, z, scannedColors), map: stickerMap } : { color: BODY_COLOR }), // Bottom
                    new THREE.MeshLambertMaterial(z===1 ? { color: getFaceColor('F', x, y, z, scannedColors), map: stickerMap } : { color: BODY_COLOR }),  // Front
                    new THREE.MeshLambertMaterial(z===-1 ? { color: getFaceColor('B', x, y, z, scannedColors), map: stickerMap } : { color: BODY_COLOR })  // Back
                ];

                const cubelet = new THREE.Mesh(geometry, materials);
                cubelet.position.set(
                    x * (size + gap),
                    y * (size + gap),
                    z * (size + gap)
                );
                
                // Keep track of which material is outer for raycasting
                cubelet.userData = { x, y, z };
                cubeGroup.add(cubelet);
            }
        }
    }

    let animationId;
    let isUserDragging = false;
    let previousMousePosition = { x: 0, y: 0 };
    let dragDistance = 0;
    
    // Setup Raycaster for Edit Mode
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    renderer.domElement.addEventListener('pointerdown', (e) => {
        isUserDragging = true;
        dragDistance = 0;
        previousMousePosition = { x: e.clientX, y: e.clientY };
    });

    renderer.domElement.addEventListener('pointermove', (e) => {
        if(isUserDragging) {
            const deltaMove = { 
                x: e.clientX - previousMousePosition.x, 
                y: e.clientY - previousMousePosition.y 
            };
            dragDistance += Math.abs(deltaMove.x) + Math.abs(deltaMove.y);
            
            // Rotate cube based on drag
            cubeGroup.rotation.y += deltaMove.x * 0.01;
            cubeGroup.rotation.x += deltaMove.y * 0.01;
            
            previousMousePosition = { x: e.clientX, y: e.clientY };
        }
    });

    window.addEventListener('pointerup', (e) => {
        const wasDragging = dragDistance > 5;
        isUserDragging = false;
        
        // Handle Tap for Editing
        if (!wasDragging && window.isEditMode) {
            const rect = renderer.domElement.getBoundingClientRect();
            mouse.x = ( ( e.clientX - rect.left ) / rect.width ) * 2 - 1;
            mouse.y = - ( ( e.clientY - rect.top ) / rect.height ) * 2 + 1;

            raycaster.setFromCamera(mouse, camera);
            // Search inside cubeGroup, but not pivot
            const intersects = raycaster.intersectObjects(cubeGroup.children.filter(ch => ch.type === 'Mesh'));
            
            if (intersects.length > 0) {
                const hit = intersects[0];
                const matIdx = hit.face.materialIndex;
                const faceName = faceNamesArray[matIdx]; // 'R', 'L', 'U', 'D', 'F', 'B'
                
                // Normal integer coordinates
                const px = Math.round(hit.object.position.x / 1.05);
                const py = Math.round(hit.object.position.y / 1.05);
                const pz = Math.round(hit.object.position.z / 1.05);
                
                let isOuter = false;
                if (faceName === 'R' && px === 1) isOuter = true;
                if (faceName === 'L' && px === -1) isOuter = true;
                if (faceName === 'U' && py === 1) isOuter = true;
                if (faceName === 'D' && py === -1) isOuter = true;
                if (faceName === 'F' && pz === 1) isOuter = true;
                if (faceName === 'B' && pz === -1) isOuter = true;
                
                if (isOuter) {
                    let row = 0, col = 0;
                    if (faceName === 'F') { row = 1 - py; col = px + 1; }
                    else if (faceName === 'R') { row = 1 - py; col = 1 - pz; }
                    else if (faceName === 'B') { row = 1 - py; col = 1 - px; }
                    else if (faceName === 'L') { row = 1 - py; col = pz + 1; }
                    else if (faceName === 'U') { row = pz + 1; col = px + 1; }
                    else if (faceName === 'D') { row = 1 - pz; col = px + 1; }
                    
                    const idx = row * 3 + col;
                    
                    // Removed the condition preventing center color edits (idx !== 4) to allow fixing non-standard centers
                    let currentHex = window.globalScannedColors[faceName][idx];
                    let pIdx = EDITOR_PALETTE.indexOf(currentHex);
                    if(pIdx === -1) pIdx = 0;
                    pIdx = (pIdx + 1) % EDITOR_PALETTE.length;
                    const newHex = EDITOR_PALETTE[pIdx];
                    
                    window.globalScannedColors[faceName][idx] = newHex;
                    hit.object.material[matIdx].color.setHex(DISPLAY_COLORS[newHex]);
                    hit.object.material[matIdx].needsUpdate = true;
                }
            }
        }
    });

    window.isSolveMode = false;

    function animate() {
        if (!window.isAnimatingMove && !isUserDragging && !window.isSolveMode && !window.isEditMode) {
            cubeGroup.rotation.y += 0.002;
            cubeGroup.rotation.x += 0.001;
        }
        renderer.render(scene, camera);
        animationId = requestAnimationFrame(animate);
    }
    animate();

    function getAxisAndAngles(move) {
        const face = move[0];
        const modifier = move.length > 1 ? move[1] : '';
        
        let axis = new THREE.Vector3(0,0,0);
        let angle = -Math.PI / 2;
        let filterValue = 1.05;
        let coord = 'y';

        if (face === 'U') { axis.set(0, 1, 0); coord = 'y'; filterValue = 1.05; }
        else if (face === 'D') { axis.set(0, 1, 0); coord = 'y'; filterValue = -1.05; angle = Math.PI / 2; }
        else if (face === 'R') { axis.set(1, 0, 0); coord = 'x'; filterValue = 1.05; }
        else if (face === 'L') { axis.set(1, 0, 0); coord = 'x'; filterValue = -1.05; angle = Math.PI / 2; }
        else if (face === 'F') { axis.set(0, 0, 1); coord = 'z'; filterValue = 1.05; }
        else if (face === 'B') { axis.set(0, 0, 1); coord = 'z'; filterValue = -1.05; angle = Math.PI / 2; }

        if (modifier === "'") angle *= -1;
        if (modifier === "2") angle *= 2;

        return { axis, angle, coord, filterValue };
    }

    // Directions as seen from the front, with green in front and white on top
    const MOVE_GUIDE = {
        U: { face: '위쪽', dirs: ['left', 'right'] },
        D: { face: '아래쪽', dirs: ['right', 'left'] },
        R: { face: '오른쪽', dirs: ['up', 'down'] },
        L: { face: '왼쪽', dirs: ['down', 'up'] },
        F: { face: '앞쪽', dirs: ['cw', 'ccw'] },
        B: { face: '뒤쪽', dirs: ['ccw', 'cw'] }
    };
    const DIRECTIONS = {
        left: ['왼쪽으로', '<path d="M20 12H4"/><path d="M11 5l-7 7 7 7"/>'],
        right: ['오른쪽으로', '<path d="M4 12h16"/><path d="M13 5l7 7-7 7"/>'],
        up: ['위로', '<path d="M12 20V4"/><path d="M5 11l7-7 7 7"/>'],
        down: ['아래로', '<path d="M12 4v16"/><path d="M5 13l7 7 7-7"/>'],
        cw: ['시계 방향으로', '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v5h-5"/>'],
        ccw: ['반시계 방향으로', '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/>']
    };

    function renderMove(move) {
        const { face, dirs } = MOVE_GUIDE[move[0]];
        const [dirText, icon] = DIRECTIONS[dirs[move[1] === "'" ? 1 : 0]];
        const center = window.globalScannedColors[move[0]][4];
        const isLight = center === 0xFFFFFF || center === 0xFFFF00 || center === 0xFF8800;
        const fromFront = move[0] === 'B' ? ', 앞에서 본 방향' : '';
        return `<div class="move">
            <div class="move-tile" style="background:${toCssColor(center)};color:${isLight ? '#0B0B0D' : '#FFFFFF'}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></div>
            <div><h2>${face} 면을 ${dirText}${move[1] === '2' ? ' 두 번' : ''}</h2><p class="muted">${COLOR_NAMES[center]} 면, 회전 기호 ${move}${fromFront}</p></div>
        </div>`;
    }

    window.isAnimatingMove = false;

    // Changing the mode mid-move or mid-calculation would corrupt the cube state
    function setModeEnabled(enabled) {
        document.querySelectorAll('input[name="solveMode"]').forEach(radio => { radio.disabled = !enabled; });
    }

    let pivot = new THREE.Group();
    scene.add(pivot);

    function animateMove(move, duration, callback) {
        window.isAnimatingMove = true;
        setModeEnabled(false);
        const { axis, angle, coord, filterValue } = getAxisAndAngles(move);
        
        cubeGroup.add(pivot);
        pivot.rotation.set(0,0,0);
        pivot.updateMatrixWorld();

        const targets = [];
        for (let i = cubeGroup.children.length - 1; i >= 0; i--) {
            const child = cubeGroup.children[i];
            if (child === pivot) continue;
            if (Math.abs(child.position[coord] - filterValue) < 0.1) {
                targets.push(child);
            }
        }

        targets.forEach(c => pivot.attach(c));

        let startTime = null;
        function step(timestamp) {
            if (!startTime) startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / duration, 1.0);
            
            const easeOutQuart = 1 - Math.pow(1 - progress, 4);
            pivot.setRotationFromAxisAngle(axis, angle * easeOutQuart);

            if (progress < 1.0) {
                requestAnimationFrame(step);
            } else {
                pivot.updateMatrixWorld();
                for (let i = targets.length - 1; i >= 0; i--) {
                    cubeGroup.attach(targets[i]);
                    targets[i].position.x = Math.round(targets[i].position.x / 1.05) * 1.05;
                    targets[i].position.y = Math.round(targets[i].position.y / 1.05) * 1.05;
                    targets[i].position.z = Math.round(targets[i].position.z / 1.05) * 1.05;
                    
                    targets[i].rotation.x = Math.round(targets[i].rotation.x / (Math.PI/2)) * (Math.PI/2);
                    targets[i].rotation.y = Math.round(targets[i].rotation.y / (Math.PI/2)) * (Math.PI/2);
                    targets[i].rotation.z = Math.round(targets[i].rotation.z / (Math.PI/2)) * (Math.PI/2);
                }
                pivot.rotation.set(0,0,0);
                window.isAnimatingMove = false;
                setModeEnabled(true);
                if(callback) callback();
            }
        }
        requestAnimationFrame(step);
    }

    const instEl = document.getElementById('stepInstruction');
    
    window.rotateFaceGlobal = function(faceName) {
        if (!window.globalScannedColors || !window.globalScannedColors[faceName]) return;
        const arr = window.globalScannedColors[faceName];
        const rotated = [
            arr[6], arr[3], arr[0],
            arr[7], arr[4], arr[1],
            arr[8], arr[5], arr[2]
        ];
        window.globalScannedColors[faceName] = rotated;
        
        cubeGroup.children.forEach(cubelet => {
            if(cubelet.type === 'Mesh') {
                const x = Math.round(cubelet.position.x / 1.05);
                const y = Math.round(cubelet.position.y / 1.05);
                const z = Math.round(cubelet.position.z / 1.05);
                
                cubelet.material[0].color.setHex(x===1 ? getFaceColor('R', x, y, z, window.globalScannedColors) : BODY_COLOR);
                cubelet.material[1].color.setHex(x===-1 ? getFaceColor('L', x, y, z, window.globalScannedColors) : BODY_COLOR);
                cubelet.material[2].color.setHex(y===1 ? getFaceColor('U', x, y, z, window.globalScannedColors) : BODY_COLOR);
                cubelet.material[3].color.setHex(y===-1 ? getFaceColor('D', x, y, z, window.globalScannedColors) : BODY_COLOR);
                cubelet.material[4].color.setHex(z===1 ? getFaceColor('F', x, y, z, window.globalScannedColors) : BODY_COLOR);
                cubelet.material[5].color.setHex(z===-1 ? getFaceColor('B', x, y, z, window.globalScannedColors) : BODY_COLOR);
            }
        });
    };

    window.tryCalculateSolve = function() {
        instEl.innerText = "푸는 방법을 계산하고 있습니다.";
        setModeEnabled(false);
        document.getElementById('prevStepBtn').hidden = true;
        document.getElementById('nextStepBtn').hidden = true;
        
        setTimeout(async () => {
            const modeInput = document.querySelector('input[name="solveMode"]:checked');
            const mode = modeInput ? modeInput.value : 'fast';
            const result = await solveCube(window.globalScannedColors, mode);
            setModeEnabled(true);
            
            if (result.error) {
                window.isEditMode = true;
                instEl.innerHTML = `${result.error}<p class="muted">큐브의 칸을 누르면 색이 바뀝니다. 드래그하면 다른 면을 볼 수 있습니다.</p>`;
                document.getElementById('editControls').hidden = false;
                document.getElementById('recalcBtn').hidden = false;
                // Reset rotation to front view for easy editing
                cubeGroup.rotation.set(0,0,0);
                return;
            }

            // Success, starting solve mode
            window.isEditMode = false;
            window.isSolveMode = true; // Stop auto-rotation
            document.getElementById('editControls').hidden = true;
            document.getElementById('recalcBtn').hidden = true;
            
            // Reset rotation to a stable front-facing view
            cubeGroup.rotation.set(0, 0, 0);
            
            const moves = result.moves;
            const moveMetadata = result.moveMetadata; // only available in edu mode
            
            if (!moves || moves.length === 0) {
                instEl.innerHTML = "<h2>이미 모두 맞춰져 있습니다</h2>";
                return;
            }

            let currentStep = 0;
            
            function updateStepUI() {
                document.getElementById('prevStepBtn').hidden = false;
                document.getElementById('prevStepBtn').disabled = currentStep === 0;
                document.getElementById('nextStepBtn').hidden = currentStep >= moves.length;
                
                if(currentStep >= moves.length) {
                    instEl.innerHTML = "<h2>큐브를 모두 맞췄습니다</h2>";
                    return;
                }
                const move = moves[currentStep];
                let phaseHtml = "";
                if (moveMetadata) {
                    const meta = moveMetadata[currentStep];
                    phaseHtml = `<div class="phase"><h3>${meta.desc}</h3><p>${meta.subDesc}</p><p class="muted">이 공식의 ${meta.algLength}번 중 ${meta.algIndex}번째 회전</p></div>`;
                }
                const percent = (currentStep + 1) / moves.length * 100;

                instEl.innerHTML = `${renderMove(move)}<div class="progress"><div style="width:${percent}%"></div></div><p class="muted small">${moves.length}번 중 ${currentStep + 1}번째. 초록 면을 앞, 하얀 면을 위로 잡고 따라 하세요.</p>${phaseHtml}`;
            }

            updateStepUI();

            const nextBtn = document.getElementById('nextStepBtn');
            const newNextBtn = nextBtn.cloneNode(true);
            nextBtn.parentNode.replaceChild(newNextBtn, nextBtn);
            
            newNextBtn.addEventListener('click', () => {
                if (window.isAnimatingMove || currentStep >= moves.length) return;
                const move = moves[currentStep];
                animateMove(move, 800, () => {
                    currentStep++;
                    updateStepUI();
                });
            });
            
            const prevBtn = document.getElementById('prevStepBtn');
            const newPrevBtn = prevBtn.cloneNode(true);
            prevBtn.parentNode.replaceChild(newPrevBtn, prevBtn);
            
            function getInverseMove(move) {
                if (move.includes("'")) return move.replace("'", "");
                if (move.includes("2")) return move;
                return move + "'";
            }

            newPrevBtn.addEventListener('click', () => {
                if (window.isAnimatingMove || currentStep <= 0) return;
                currentStep--;
                const move = moves[currentStep];
                const inverse = getInverseMove(move);
                animateMove(inverse, 400, () => {
                    updateStepUI();
                });
            });
            
        }, 500);
    };

    // Calculate at initialization
    window.tryCalculateSolve();
    
    // Bind the recalc button
    document.getElementById('recalcBtn').addEventListener('click', () => {
        window.tryCalculateSolve();
    });

    // Bind mode selection changes to auto-recalculate
    document.querySelectorAll('input[name="solveMode"]').forEach(radio => {
        radio.addEventListener('change', () => {
            // Restore visual layout to original scanned state
            cubeGroup.rotation.set(0,0,0);
            window.globalScannedColors = window.globalScannedColors; // force reference
            // Need to reset the 3D model colors completely because animateMove rotated them!
            cubeGroup.children.forEach(cubelet => {
               if(cubelet.type === 'Mesh') {
                   // reset object wrapper rotations explicitly
                   cubelet.rotation.set(0,0,0);
                   const x = Math.round(cubelet.userData.x);
                   const y = Math.round(cubelet.userData.y);
                   const z = Math.round(cubelet.userData.z);
                   cubelet.position.set(x * 1.05, y * 1.05, z * 1.05);

                   cubelet.material[0].color.setHex(x===1 ? getFaceColor('R', x, y, z, window.globalScannedColors) : BODY_COLOR);
                   cubelet.material[1].color.setHex(x===-1 ? getFaceColor('L', x, y, z, window.globalScannedColors) : BODY_COLOR);
                   cubelet.material[2].color.setHex(y===1 ? getFaceColor('U', x, y, z, window.globalScannedColors) : BODY_COLOR);
                   cubelet.material[3].color.setHex(y===-1 ? getFaceColor('D', x, y, z, window.globalScannedColors) : BODY_COLOR);
                   cubelet.material[4].color.setHex(z===1 ? getFaceColor('F', x, y, z, window.globalScannedColors) : BODY_COLOR);
                   cubelet.material[5].color.setHex(z===-1 ? getFaceColor('B', x, y, z, window.globalScannedColors) : BODY_COLOR);
               }
            });
            window.tryCalculateSolve();
        });
    });
};

window.addEventListener('resize', () => {
    if(camera && renderer) {
        const container = document.getElementById('cube3DContainer');
        const width = container.clientWidth;
        const height = container.clientHeight;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
    }
});
