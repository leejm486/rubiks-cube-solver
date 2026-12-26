const video = document.getElementById('videoFeed');
const canvas = document.getElementById('overlayCanvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const instructionText = document.getElementById('instructionText');

const startBtn = document.getElementById('startCameraBtn');
const captureBtn = document.getElementById('captureFaceBtn');

const faceOrder = ['F', 'R', 'B', 'L', 'U', 'D'];
const faceHints = {
    'F': '가장 처음 시작입니다.<br><span style="color:#e91e63;">①번 팁: 하얀색 블록을 [위]로 향하게 해주세요.</span><br>정면에 <strong>🟢초록색 중앙</strong> 블록이 오도록 찍어주세요!',
    'R': '방금 든 상태에서, 큐브 <strong>전체</strong>를 <strong>⬅️왼쪽으로 한 번</strong> 돌리세요.<br>(여전히 하얀색이 [위]여야 합니다!)<br>정면에 <strong>🔴빨간색 중앙</strong> 블록을 찍어주세요!',
    'B': '한 번 더 큐브를 <strong>⬅️왼쪽으로</strong> 돌리세요.<br>(여전히 하얀색이 [위]여야 합니다!)<br>정면에 <strong>🔵파란색 중앙</strong> 블록을 찍어주세요!',
    'L': '한 번 더 큐브를 <strong>⬅️왼쪽으로</strong> 돌리세요.<br>(여전히 하얀색이 [위]여야 합니다!)<br>정면에 <strong>🟠주황색 중앙</strong> 블록을 찍어주세요!',
    'U': '잘하셨어요! 이제 첫 (초록색) 상태로 다시 돌린 후,<br>큐브를 전체적으로 <strong>↘️아래로(인사하듯)</strong> 숙여주세요.<br>정면에 <strong>⚪하얀색 중앙</strong> 블록을 찍어주세요!',
    'D': '마지막입니다!<br>하얀색 면에서 큐브를 완전히 <strong>🔄뒤집어</strong>서 아랫면을 보여주세요.<br>정면에 <strong>🟡노란색 중앙</strong> 블록을 찍어주세요!'
};

const guideColors = {
    'F': { top: ['하양', '#FFFFFF', '#000'], front: ['초록', '#10B981', '#fff'], right: ['빨강', '#EF4444', '#fff'] },
    'R': { top: ['하양', '#FFFFFF', '#000'], front: ['빨강', '#EF4444', '#fff'], right: ['파랑', '#3B82F6', '#fff'] },
    'B': { top: ['하양', '#FFFFFF', '#000'], front: ['파랑', '#3B82F6', '#fff'], right: ['주황', '#F97316', '#fff'] },
    'L': { top: ['하양', '#FFFFFF', '#000'], front: ['주황', '#F97316', '#fff'], right: ['초록', '#10B981', '#fff'] },
    'U': { top: ['파랑', '#3B82F6', '#fff'], front: ['하양', '#FFFFFF', '#000'], right: ['빨강', '#EF4444', '#fff'] },
    'D': { top: ['초록', '#10B981', '#fff'], front: ['노랑', '#EAB308', '#000'], right: ['빨강', '#EF4444', '#fff'] }
};

const EXPECTED_CENTERS = {
    'F': 0x00FF00, // Green
    'R': 0xFF0000, // Red
    'B': 0x0000FF, // Blue
    'L': 0xFF8800, // Orange
    'U': 0xFFFFFF, // White
    'D': 0xFFFF00  // Yellow
};

const PALETTE = [
    0xFFFFFF, // White
    0xFFFF00, // Yellow
    0x00FF00, // Green
    0x0000FF, // Blue
    0xFF8800, // Orange
    0xFF0000  // Red
];

let currentFaceIndex = 0;
let cubeColors = {}; // Stores confirmed hex arrays
let videoStream = null;

let isConfirming = false;
let stableFrames = 0;
let lastRawColors = [];

// Adjust overlay on resize
function resizeCanvas() {
    canvas.width = video.clientWidth;
    canvas.height = video.clientHeight;
}
window.addEventListener('resize', resizeCanvas);

function extractColors() {
    const size = Math.min(canvas.width, canvas.height) * 0.7;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const step = size / 3;
    
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tctx = tempCanvas.getContext('2d', { willReadFrequently: true });
    // Crop like the video's object-fit: cover, so samples match the grid on screen
    const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
    const drawW = video.videoWidth * scale;
    const drawH = video.videoHeight * scale;
    tctx.drawImage(video, cx - drawW / 2, cy - drawH / 2, drawW, drawH);

    let faceGrid = [];

    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
            const px = Math.floor(cx - size/2 + (col + 0.5) * step);
            const py = Math.floor(cy - size/2 + (row + 0.5) * step);
            
            let r=0, g=0, b=0;
            let count=0;
            const radius = 2;
            for(let dy=-radius; dy<=radius; dy++){
                for(let dx=-radius; dx<=radius; dx++){
                    const pixel = tctx.getImageData(px+dx, py+dy, 1, 1).data;
                    r += pixel[0]; g += pixel[1]; b += pixel[2];
                    count++;
                }
            }
            faceGrid.push({ r: Math.round(r/count), g: Math.round(g/count), b: Math.round(b/count) });
        }
    }
    return faceGrid;
}

function drawGrid() {
    if(!isConfirming) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (videoStream && video.readyState === video.HAVE_ENOUGH_DATA) {
            const size = Math.min(canvas.width, canvas.height) * 0.7;
            const cx = canvas.width / 2;
            const cy = canvas.height / 2;
            const step = size / 3;

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.lineWidth = 4;
            ctx.strokeRect(cx - size/2, cy - size/2, size, size);

            ctx.beginPath();
            for (let i = 1; i < 3; i++) {
                ctx.moveTo(cx - size/2 + i * step, cy - size/2);
                ctx.lineTo(cx - size/2 + i * step, cy + size/2);
                ctx.moveTo(cx - size/2, cy - size/2 + i * step);
                ctx.lineTo(cx + size/2, cy - size/2 + i * step);
            }
            ctx.stroke();

            ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
            for (let row = 0; row < 3; row++) {
                for (let col = 0; col < 3; col++) {
                    const px = cx - size/2 + (col + 0.5) * step;
                    const py = cy - size/2 + (row + 0.5) * step;
                    ctx.beginPath();
                    ctx.arc(px, py, 6, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // Auto-capture logic
            const currentRaw = extractColors();
            let isStable = true;
            if (lastRawColors.length === 9) {
                for(let i=0; i<9; i++) {
                    if (Math.abs(currentRaw[i].r - lastRawColors[i].r) > 15 || 
                        Math.abs(currentRaw[i].g - lastRawColors[i].g) > 15 || 
                        Math.abs(currentRaw[i].b - lastRawColors[i].b) > 15) {
                        isStable = false; break;
                    }
                }
            } else { isStable = false; }
            
            lastRawColors = currentRaw;

            if (isStable) {
                // Must also match the expected center color to prove it's the correct face
                const face = faceOrder[currentFaceIndex];
                const expectedCenter = EXPECTED_CENTERS[face];
                const centerRaw = currentRaw[4];
                const classifiedCenter = classifyColor(centerRaw.r, centerRaw.g, centerRaw.b);
                
                if (classifiedCenter === expectedCenter) {
                    stableFrames++;
                    if (stableFrames > 15) { // Roughly 0.3~0.5s of steady hands
                        stableFrames = 0;
                        captureBtn.click();
                    }
                } else {
                    stableFrames = 0; // Center color is wrong, do not auto-capture
                }
            } else {
                stableFrames = 0;
            }
        }
    }
    requestAnimationFrame(drawGrid);
}

// Start WebCam
startBtn.addEventListener('click', async () => {
    // Check for Secure Context & mediaDevices
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        let errorMsg = "카메라를 켤 수 없는 환경입니다.\n\n";
        if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
            errorMsg += "⚠️ 보안 연결(HTTPS)이 필요합니다.\n현재 주소가 http:// 가 아닌 https:// 인지 확인해 주세요!";
        } else {
            errorMsg += "⚠️ 브라우저가 카메라 표준 기능을 지원하지 않습니다.\n\n아이폰이라면 반드시 카카오톡/인앱 브라우저가 아닌 [Safari 앱]에서 직접 주소를 입력해 주세요!";
        }
        alert(errorMsg);
        return;
    }

    try {
        videoStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' }
        });
        video.srcObject = videoStream;
        
        // Safari iOS requires explicit play() call after setting srcObject
        await video.play();

        startBtn.style.display = 'none';
        captureBtn.style.display = 'inline-block';
        document.getElementById('autoCaptureStatus').style.display = 'block';
        document.getElementById('cubeGuide').style.display = 'block';
        
        updateUI();
        drawGrid();
    } catch (err) {
        let msg = "카메라를 켤 수 없습니다.\n";
        if (err.name === 'NotAllowedError') msg += "브라우저의 카메라 권한 허용이 거부되었습니다.";
        else if (err.name === 'NotFoundError') msg += "카메라 장치를 찾을 수 없습니다.";
        else msg += "오류: " + err.message;
        
        alert(msg + "\n\n💡 아이폰(Safari)의 경우 [설정 -> Safari -> 카메라 -> 허용]으로 되어있는지 확인해주세요.");
        console.error(err);
    }
});

function updateUI() {
    if (currentFaceIndex >= faceOrder.length) {
        completeCapture();
        return;
    }
    
    isConfirming = false;
    document.getElementById('cameraSection').style.display = 'block';
    document.getElementById('confirmSection').style.display = 'none';
    resizeCanvas(); // Size is 0 if the window was resized while the camera was hidden
    
    document.getElementById('prevFaceBtn').style.display = currentFaceIndex > 0 ? 'inline-block' : 'none';
    
    const face = faceOrder[currentFaceIndex];
    instructionText.innerHTML = `${faceHints[face]}`;
    
    // Update Cube Guide Colors
    const guideColor = guideColors[face];
    const topEl = document.getElementById('guideTop');
    const frontEl = document.getElementById('guideFront');
    const rightEl = document.getElementById('guideRight');
    
    topEl.innerText = guideColor.top[0];
    topEl.style.backgroundColor = guideColor.top[1];
    topEl.style.color = guideColor.top[2];
    
    frontEl.innerText = guideColor.front[0];
    frontEl.style.backgroundColor = guideColor.front[1];
    frontEl.style.color = guideColor.front[2];
    
    rightEl.innerText = guideColor.right[0];
    rightEl.style.backgroundColor = guideColor.right[1];
    rightEl.style.color = guideColor.right[2];
    
    // Update indicators
    faceOrder.forEach((f, idx) => {
        const ind = document.getElementById(`ind-${f}`);
        if (idx < currentFaceIndex) ind.className = 'face-indicator done';
        else if (idx === currentFaceIndex) ind.className = 'face-indicator active';
        else ind.className = 'face-indicator';
    });
}

function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    let max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if(max !== min) {
        let d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch(max){
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }
    return [h * 360, s * 100, l * 100];
}

function classifyColor(r, g, b) {
    const [h, s, l] = rgbToHsl(r, g, b);
    
    if (l > 75 || (s < 25 && l > 40)) return 0xFFFFFF; // White
    
    if (h < 15 || h > 340) return 0xFF0000; // Red
    if (h >= 15 && h < 45) return 0xFF8800; // Orange
    if (h >= 45 && h < 75) return 0xFFFF00; // Yellow
    if (h >= 75 && h < 165) return 0x00FF00; // Green
    if (h >= 165 && h < 270) return 0x0000FF; // Blue
    if (h >= 270 && h <= 340) return 0xFF0000; // Magenta-ish -> Red
    
    return 0xFFFFFF;
}

function showConfirmUI(classifiedColors) {
    isConfirming = true;
    document.getElementById('cameraSection').style.display = 'none';
    document.getElementById('confirmSection').style.display = 'block';
    
    const grid = document.getElementById('confirmGrid');
    grid.innerHTML = '';
    
    document.getElementById('confirmPrevBtn').style.display = currentFaceIndex > 0 ? 'inline-block' : 'none';
    
    const face = faceOrder[currentFaceIndex];
    // We no longer force center colors here so non-standard layouts work.
    
    // Store localized copy for editing
    window.currentEditingColors = [...classifiedColors];
    
    window.currentEditingColors.forEach((hex, idx) => {
        const cell = document.createElement('div');
        cell.className = 'confirm-cell';
        cell.style.backgroundColor = '#' + hex.toString(16).padStart(6, '0');
        
        // Tap to cycle color
        cell.onclick = () => {
            let pIdx = PALETTE.indexOf(window.currentEditingColors[idx]);
            pIdx = (pIdx + 1) % PALETTE.length;
            window.currentEditingColors[idx] = PALETTE[pIdx];
            cell.style.backgroundColor = '#' + PALETTE[pIdx].toString(16).padStart(6, '0');
        };
        
        // Add a star indicator to center to show it's important, but still editable
        if (idx === 4) {
            cell.innerHTML = '<span style="display:flex;justify-content:center;align-items:center;height:100%;font-size:1.5rem;text-shadow:1px 1px 2px #000;">⭐</span>';
        }
        
        grid.appendChild(cell);
    });
}

captureBtn.addEventListener('click', () => {
    if(isConfirming || lastRawColors.length !== 9) return;
    const classified = lastRawColors.map(c => classifyColor(c.r, c.g, c.b));
    showConfirmUI(classified);
});

document.getElementById('rejectBtn').addEventListener('click', () => {
    isConfirming = false;
    stableFrames = 0;
    document.getElementById('cameraSection').style.display = 'block';
    document.getElementById('confirmSection').style.display = 'none';
    resizeCanvas();
});

document.getElementById('prevFaceBtn').addEventListener('click', () => {
    if (currentFaceIndex > 0) {
        currentFaceIndex--;
        updateUI();
    }
});

document.getElementById('confirmPrevBtn').addEventListener('click', () => {
    if (currentFaceIndex > 0) {
        currentFaceIndex--;
        updateUI();
    }
});

document.getElementById('acceptBtn').addEventListener('click', () => {
    const face = faceOrder[currentFaceIndex];
    cubeColors[face] = window.currentEditingColors;
    currentFaceIndex++;
    updateUI();
});

function completeCapture() {
    if (videoStream) videoStream.getTracks().forEach(track => track.stop());
    instructionText.innerHTML = "🎉 모든 면의 스캔이 끝났습니다!<br>이제 이 큐브를 어떻게 맞출지 계산해볼게요.";
    document.getElementById('cubeGuide').style.display = 'none';
    
    document.getElementById('cameraSection').style.display = 'none';
    document.getElementById('confirmSection').style.display = 'none';
    
    const resultSection = document.getElementById('resultSection');
    resultSection.style.display = 'block';
    resultSection.style.opacity = 0;
    
    requestAnimationFrame(() => {
        resultSection.style.opacity = 1;
        if(window.init3DCube) {
            window.init3DCube(cubeColors); // now returning the confirmed discrete colors directly!
        }
    });
}
