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
const faceNamesArray = ['R', 'L', 'U', 'D', 'F', 'B'];

function getFaceColor(faceName, x, y, z, scannedColors) {
    if (!scannedColors || !scannedColors[faceName]) {
        return CUBE_COLORS[faceName];
    }
    let row = 0, col = 0;
    
    if (faceName === 'F') { row = 1 - y; col = x + 1; }
    else if (faceName === 'R') { row = 1 - y; col = 1 - z; }
    else if (faceName === 'B') { row = 1 - y; col = 1 - x; }
    else if (faceName === 'L') { row = 1 - y; col = z + 1; }
    else if (faceName === 'U') { row = z + 1; col = x + 1; }
    else if (faceName === 'D') { row = 1 - z; col = x + 1; }
    
    const idx = row * 3 + col;
    return scannedColors[faceName][idx] || 0x222222;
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
    scene.background = new THREE.Color(0xE5E7EB);

    camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(4, 4, 6);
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

    const gap = 0.05;
    const size = 1;

    for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
            for (let z = -1; z <= 1; z++) {
                const geometry = new THREE.BoxGeometry(size, size, size);
                
                const materials = [
                    new THREE.MeshLambertMaterial({ color: x===1 ? getFaceColor('R', x, y, z, scannedColors) : 0x222222 }), // Right
                    new THREE.MeshLambertMaterial({ color: x===-1 ? getFaceColor('L', x, y, z, scannedColors) : 0x222222 }), // Left
                    new THREE.MeshLambertMaterial({ color: y===1 ? getFaceColor('U', x, y, z, scannedColors) : 0x222222 }),  // Top
                    new THREE.MeshLambertMaterial({ color: y===-1 ? getFaceColor('D', x, y, z, scannedColors) : 0x222222 }), // Bottom
                    new THREE.MeshLambertMaterial({ color: z===1 ? getFaceColor('F', x, y, z, scannedColors) : 0x222222 }),  // Front
                    new THREE.MeshLambertMaterial({ color: z===-1 ? getFaceColor('B', x, y, z, scannedColors) : 0x222222 })  // Back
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
                    hit.object.material[matIdx].color.setHex(newHex);
                    hit.object.material[matIdx].needsUpdate = true;
                }
            }
        }
    });

    window.isSolveMode = false;

    function animate() {
        if (!window.isAnimatingMove && !isUserDragging && !window.isSolveMode) {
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
        // Wide moves
        else if (face === 'u') { axis.set(0, 1, 0); coord = 'y'; filterValue = 0; }
        else if (face === 'd') { axis.set(0, 1, 0); coord = 'y'; filterValue = 0; angle = Math.PI / 2; }
        else if (face === 'r') { axis.set(1, 0, 0); coord = 'x'; filterValue = 0; }
        else if (face === 'l') { axis.set(1, 0, 0); coord = 'x'; filterValue = 0; angle = Math.PI / 2; }
        else if (face === 'f') { axis.set(0, 0, 1); coord = 'z'; filterValue = 0; }
        else if (face === 'b') { axis.set(0, 0, 1); coord = 'z'; filterValue = 0; angle = Math.PI / 2; }

        if (modifier === "'") angle *= -1;
        if (modifier === "2") angle *= 2;

        return { axis, angle, coord, filterValue, face };
    }

    const friendlyMoveNames = {
        'U': "위쪽(하양) 면을 ⬅️왼쪽으로", 'U\'': "위쪽(하양) 면을 ➡️오른쪽으로", 'U2': "위쪽(하양) 면을 두 번",
        'D': "아랫쪽(노랑) 면을 ➡️오른쪽으로", 'D\'': "아랫쪽(노랑) 면을 ⬅️왼쪽으로", 'D2': "아랫쪽(노랑) 면을 두 번",
        'R': "오른쪽(빨강) 면을 ⬆️위로", 'R\'': "오른쪽(빨강) 면을 ⬇️아래로", 'R2': "오른쪽(빨강) 면을 두 번",
        'L': "왼쪽(주황) 면을 ⬇️아래로", 'L\'': "왼쪽(주황) 면을 ⬆️위로", 'L2': "왼쪽(주황) 면을 두 번",
        'F': "앞쪽(초록) 면을 🔄시계방향으로", 'F\'': "앞쪽(초록) 면을 🔄반시계방향으로", 'F2': "앞쪽(초록) 면을 두 번",
        'B': "뒷쪽(파랑) 면을 🔄반시계방향으로", 'B\'': "뒷쪽(파랑) 면을 🔄시계방향으로", 'B2': "뒷쪽(파랑) 면을 두 번",
        'u': "위쪽 두 줄을 전체적으로 ⬅️왼쪽으로", 'u\'': "위쪽 두 줄을 전체적으로 ➡️오른쪽으로", 'u2': "위쪽 두 줄을 두 번",
        'd': "아래쪽 두 줄을 ➡️오른쪽으로", 'd\'': "아래쪽 두 줄을 ⬅️왼쪽으로", 'd2': "아래쪽 두 줄을 두 번",
        'r': "오른쪽 두 줄을 ⬆️위로", 'r\'': "오른쪽 두 줄을 ⬇️아래로", 'r2': "오른쪽 두 줄을 두 번",
        'l': "왼쪽 두 줄을 ⬇️아래로", 'l\'': "왼쪽 두 줄을 ⬆️위로", 'l2': "왼쪽 두 줄을 두 번",
        'f': "앞쪽 두 줄을 🔄시계방향으로", 'f\'': "앞쪽 두 줄을 🔄반시계방향으로", 'f2': "앞쪽 두 줄을 두 번",
        'b': "뒷쪽 두 줄을 🔄반시계방향으로", 'b\'': "뒷쪽 두 줄을 🔄시계방향으로", 'b2': "뒷쪽 두 줄을 두 번"
    };

    window.isAnimatingMove = false;
    let pivot = new THREE.Group();
    scene.add(pivot);

    function animateMove(move, duration, callback) {
        window.isAnimatingMove = true;
        const { axis, angle, coord, filterValue, face } = getAxisAndAngles(move);
        
        cubeGroup.add(pivot);
        pivot.rotation.set(0,0,0);
        pivot.updateMatrixWorld();

        const targets = [];
        for (let i = cubeGroup.children.length - 1; i >= 0; i--) {
            const child = cubeGroup.children[i];
            if (child === pivot) continue;
            // For wide moves (filterValue 0), we want to grab everything on that side of the axis inclusive of 0.
            let condition = false;
            const pVal = Math.round(child.position[coord] / 1.05);
            if (filterValue === 0) {
                if (coord === 'x' && face === 'r') condition = pVal >= 0;
                else if (coord === 'x' && face === 'l') condition = pVal <= 0;
                else if (coord === 'y' && face === 'u') condition = pVal >= 0;
                else if (coord === 'y' && face === 'd') condition = pVal <= 0;
                else if (coord === 'z' && face === 'f') condition = pVal >= 0;
                else if (coord === 'z' && face === 'b') condition = pVal <= 0;
            } else {
                condition = Math.abs(child.position[coord] - filterValue) < 0.1;
            }
            
            if (condition) {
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
                
                cubelet.material[0].color.setHex(x===1 ? getFaceColor('R', x, y, z, window.globalScannedColors) : 0x222222);
                cubelet.material[1].color.setHex(x===-1 ? getFaceColor('L', x, y, z, window.globalScannedColors) : 0x222222);
                cubelet.material[2].color.setHex(y===1 ? getFaceColor('U', x, y, z, window.globalScannedColors) : 0x222222);
                cubelet.material[3].color.setHex(y===-1 ? getFaceColor('D', x, y, z, window.globalScannedColors) : 0x222222);
                cubelet.material[4].color.setHex(z===1 ? getFaceColor('F', x, y, z, window.globalScannedColors) : 0x222222);
                cubelet.material[5].color.setHex(z===-1 ? getFaceColor('B', x, y, z, window.globalScannedColors) : 0x222222);
            }
        });
    };

    window.tryCalculateSolve = function() {
        instEl.innerText = "해결책을 계산 중입니다...";
        
        setTimeout(async () => {
            const modeInput = document.querySelector('input[name="solveMode"]:checked');
            const mode = modeInput ? modeInput.value : 'fast';
            const result = await solveCube(window.globalScannedColors, mode);
            
            if (result.error) {
                window.isEditMode = true;
                instEl.innerHTML = `${result.error}<br><br><span style="color:var(--primary)">👇 아래의 [다시 계산하기] 버튼과 3D 큐브를 이용해 색을 고쳐주세요.</span>`;
                document.getElementById('prevStepBtn').style.display = 'none';
                document.getElementById('nextStepBtn').style.display = 'none';
                document.getElementById('editControls').style.display = 'flex';
                // Reset rotation to front view for easy editing
                cubeGroup.rotation.set(0,0,0);
                return;
            }

            // Success, starting solve mode
            window.isEditMode = false;
            window.isSolveMode = true; // Stop auto-rotation
            document.getElementById('editControls').style.display = 'none';
            document.getElementById('nextStepBtn').style.display = 'inline-block';
            
            // Reset rotation to a stable front-facing view
            cubeGroup.rotation.set(0, 0, 0);
            
            const moves = result.moves;
            const moveMetadata = result.moveMetadata; // only available in edu mode
            
            if (!moves || moves.length === 0) {
                instEl.innerHTML = "🎉 이미 모두 맞춰져 있습니다!";
                document.getElementById('prevStepBtn').style.display = 'none';
                document.getElementById('nextStepBtn').style.display = 'none';
                return;
            }

            let currentStep = 0;
            
            function updateStepUI() {
                document.getElementById('prevStepBtn').style.display = currentStep > 0 ? 'inline-block' : 'none';
                document.getElementById('nextStepBtn').style.display = currentStep < moves.length ? 'inline-block' : 'none';
                
                if(currentStep >= moves.length) {
                    instEl.innerHTML = "🎉 축하합니다! 큐브를 모두 맞췄습니다!";
                    return;
                }
                const move = moves[currentStep];
                let phaseHtml = "";
                if (moveMetadata && moveMetadata[currentStep]) {
                    const meta = moveMetadata[currentStep];
                    if (meta.desc) {
                        phaseHtml += `<div style="background:#DBEAFE; color:#1D4ED8; padding:8px; border-radius:6px; margin-bottom:8px; font-weight:bold; font-size:0.95rem; text-align:center; box-shadow: 0 2px 4px rgba(0,0,0,0.05); border: 1px solid #BFDBFE;">${meta.desc}</div>`;
                    }
                    if (meta.subDesc) {
                        phaseHtml += `<div style="background:#FEF3C7; color:#B45309; padding:8px; border-radius:6px; margin-bottom:12px; font-size:0.9rem; border: 1px solid #FDE68A; line-height: 1.4;">📖 <b>어떤 공식인가요?:</b> ${meta.subDesc}<br><span style="font-size:0.8rem; color:#92400E; margin-top:4px; display:inline-block;">(현재 공식 진행도: 총 ${meta.algLength}번 중에 ${meta.algIndex}번째 회전)</span></div>`;
                    }
                }
                const badge = `<span style="background:#1F2937; color:#FCD34D; padding:3px 8px; border-radius:4px; font-family:monospace; margin-right:5px; font-size:1.1rem;">${move}</span>`;
                
                let wideMoveTip = "";
                if (move[0] === move[0].toLowerCase() && move[0] !== move[0].toUpperCase()) {
                    wideMoveTip = `<div style="background:#FFF1F2; color:#E11D48; padding:8px; border-radius:6px; margin-top:8px; font-size:0.85rem; border:1px solid #FFE4E6;">⚠️ <b>주의:</b> 기호가 소문자(${move[0]})입니다! 한 줄이 아니라 <b>두 줄을 한꺼번에 잡고</b> 돌려주세요!</div>`;
                }

                instEl.innerHTML = `${phaseHtml}<span style="font-size:0.85rem;color:#4B5563;display:block;margin-bottom:8px;">💡 기준 방향: 항상 <b>초록색을 앞</b>, <b>하얀색을 위</b>로 두고 잡은 상태에서 똑같이 따라하세요! 화면을 드래그해서 뒷면을 볼 수 있습니다.</span><strong style="font-size:1.1rem;color:var(--primary); line-height:1.5;">${currentStep+1}/${moves.length}단계: ${badge} ${friendlyMoveNames[move] || ''}</strong>${wideMoveTip}`;
            }

            updateStepUI();

            const nextBtn = document.getElementById('nextStepBtn');
            const newNextBtn = nextBtn.cloneNode(true);
            nextBtn.parentNode.replaceChild(newNextBtn, nextBtn);
            
            newNextBtn.addEventListener('click', () => {
                if (window.isAnimatingMove || currentStep >= moves.length) return;
                const move = moves[currentStep];
                instEl.innerText = "움직이는 중...";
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
                instEl.innerText = "이전 상태로 되돌리는 중...";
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

                   cubelet.material[0].color.setHex(x===1 ? getFaceColor('R', x, y, z, window.globalScannedColors) : 0x222222);
                   cubelet.material[1].color.setHex(x===-1 ? getFaceColor('L', x, y, z, window.globalScannedColors) : 0x222222);
                   cubelet.material[2].color.setHex(y===1 ? getFaceColor('U', x, y, z, window.globalScannedColors) : 0x222222);
                   cubelet.material[3].color.setHex(y===-1 ? getFaceColor('D', x, y, z, window.globalScannedColors) : 0x222222);
                   cubelet.material[4].color.setHex(z===1 ? getFaceColor('F', x, y, z, window.globalScannedColors) : 0x222222);
                   cubelet.material[5].color.setHex(z===-1 ? getFaceColor('B', x, y, z, window.globalScannedColors) : 0x222222);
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
