const video = document.getElementById('videoFeed');
const canvas = document.getElementById('overlayCanvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const instructionText = document.getElementById('instructionText');

const startBtn = document.getElementById('startCameraBtn');
const captureBtn = document.getElementById('captureFaceBtn');

const faceOrder = ['F', 'R', 'B', 'L', 'U', 'D'];
const faceHints = {
    'F': ['초록 면을 맞추세요', '하얀 면이 위로 오게 잡으면 자동으로 찍힙니다.'],
    'R': ['빨간 면을 맞추세요', '하얀 면을 위로 둔 채 큐브를 왼쪽으로 한 번 돌리세요.'],
    'B': ['파란 면을 맞추세요', '하얀 면을 위로 둔 채 왼쪽으로 한 번 더 돌리세요.'],
    'L': ['주황 면을 맞추세요', '하얀 면을 위로 둔 채 왼쪽으로 한 번 더 돌리세요.'],
    'U': ['하얀 면을 맞추세요', '초록 면으로 돌아온 뒤 앞으로 숙이세요. 파란 면이 위로 옵니다.'],
    'D': ['노란 면을 맞추세요', '큐브를 위아래로 뒤집으세요. 초록 면이 위로 옵니다.']
};
const faceLabels = { 'F': '앞면', 'R': '오른쪽 면', 'B': '뒷면', 'L': '왼쪽 면', 'U': '윗면', 'D': '아랫면' };

// Face that must point up while each face is scanned
const guideTops = { 'F': 'U', 'R': 'U', 'B': 'U', 'L': 'U', 'U': 'B', 'D': 'F' };

// Scanned hex values are identifiers; these are the colors shown on screen
const DISPLAY_COLORS = {
    0xFFFFFF: 0xFFFFFF,
    0xFFFF00: 0xFFD21A,
    0x00FF00: 0x00964A,
    0x0000FF: 0x1258D6,
    0xFF8800: 0xFF7A1A,
    0xFF0000: 0xD21F3C
};
const COLOR_NAMES = {
    0xFFFFFF: '하얀',
    0xFFFF00: '노란',
    0x00FF00: '초록',
    0x0000FF: '파란',
    0xFF8800: '주황',
    0xFF0000: '빨간'
};
const toCssColor = hex => '#' + DISPLAY_COLORS[hex].toString(16).padStart(6, '0');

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
new ResizeObserver(resizeCanvas).observe(video);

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

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (let i = 1; i < 3; i++) {
                ctx.moveTo(cx - size/2 + i * step, cy - size/2);
                ctx.lineTo(cx - size/2 + i * step, cy + size/2);
                ctx.moveTo(cx - size/2, cy - size/2 + i * step);
                ctx.lineTo(cx + size/2, cy - size/2 + i * step);
            }
            ctx.stroke();

            // Corner brackets
            const half = size / 2, arm = size * 0.12, radius = 14;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 4;
            ctx.beginPath();
            for (const sx of [-1, 1]) {
                for (const sy of [-1, 1]) {
                    const x = cx + sx * half, y = cy + sy * half;
                    ctx.moveTo(x, y - sy * arm);
                    ctx.arcTo(x, y, x - sx * arm, y, radius);
                    ctx.lineTo(x - sx * arm, y);
                }
            }
            ctx.stroke();

            ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            for (let row = 0; row < 3; row++) {
                for (let col = 0; col < 3; col++) {
                    const px = cx - size/2 + (col + 0.5) * step;
                    const py = cy - size/2 + (row + 0.5) * step;
                    ctx.beginPath();
                    ctx.arc(px, py, 3, 0, Math.PI * 2);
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

        startBtn.hidden = true;
        captureBtn.hidden = false;
        document.getElementById('heroCube').hidden = true;
        document.getElementById('faceStatus').hidden = false;
        document.getElementById('cubeGuide').hidden = false;
        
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
    document.getElementById('cameraSection').hidden = false;
    document.getElementById('confirmSection').hidden = true;
    document.getElementById('prevFaceBtn').hidden = currentFaceIndex === 0;
    
    const face = faceOrder[currentFaceIndex];
    document.getElementById('faceTitle').innerText = faceHints[face][0];
    instructionText.innerText = faceHints[face][1];
    document.getElementById('faceCount').innerText = `${faceLabels[face]}, ${currentFaceIndex + 1}/${faceOrder.length}`;
    
    document.getElementById('guideTop').style.backgroundColor = toCssColor(EXPECTED_CENTERS[guideTops[face]]);
    document.getElementById('guideFront').style.backgroundColor = toCssColor(EXPECTED_CENTERS[face]);
    
    // Update indicators
    faceOrder.forEach((f, idx) => {
        const ind = document.getElementById(`ind-${f}`);
        if (idx < currentFaceIndex) ind.className = 'face-indicator done';
        else if (idx === currentFaceIndex) ind.className = 'face-indicator active';
        else ind.className = 'face-indicator';
    });
    
    resizeCanvas(); // Size is 0 if the window was resized while the camera was hidden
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
    document.getElementById('cameraSection').hidden = true;
    document.getElementById('confirmSection').hidden = false;
    
    const grid = document.getElementById('confirmGrid');
    grid.innerHTML = '';
    
    document.getElementById('confirmPrevBtn').hidden = currentFaceIndex === 0;
    
    // We no longer force center colors here so non-standard layouts work.
    
    // Store localized copy for editing
    window.currentEditingColors = [...classifiedColors];
    
    window.currentEditingColors.forEach((hex, idx) => {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = idx === 4 ? 'confirm-cell center' : 'confirm-cell';
        const paint = (color) => {
            cell.style.backgroundColor = toCssColor(color);
            cell.setAttribute('aria-label', `${idx + 1}번 칸 ${COLOR_NAMES[color]}색`);
        };
        paint(hex);
        
        // Tap to cycle color
        cell.onclick = () => {
            let pIdx = PALETTE.indexOf(window.currentEditingColors[idx]);
            pIdx = (pIdx + 1) % PALETTE.length;
            window.currentEditingColors[idx] = PALETTE[pIdx];
            paint(PALETTE[pIdx]);
        };
        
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
    document.getElementById('cameraSection').hidden = false;
    document.getElementById('confirmSection').hidden = true;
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
    document.getElementById('cameraSection').hidden = true;
    document.getElementById('confirmSection').hidden = true;
    document.getElementById('resultSection').hidden = false;
    
    requestAnimationFrame(() => {
        if(window.init3DCube) {
            window.init3DCube(cubeColors); // now returning the confirmed discrete colors directly!
        }
    });
}
