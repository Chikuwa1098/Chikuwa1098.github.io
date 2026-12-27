
const originalCanvas = document.getElementById("originalCanvas");
const originalCtx = originalCanvas.getContext("2d");

const epicycleCanvas = document.getElementById("epicycleCanvas");
const epicycleCtx = epicycleCanvas.getContext("2d");

// 星形の頂点を作る
function createStar() {
    const points = [];

    const centerX = 150;
    const centerY = 150;
    const outerRadius = 110;
    const innerRadius = 50;

    for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + i * Math.PI / 5;

        const radius = i % 2 === 0
            ? outerRadius
            : innerRadius;

        const x = centerX + radius * Math.cos(angle);
        const y = centerY + radius * Math.sin(angle);

        // 複素数として保存
        points.push({
            re: x - centerX,
            im: -(y - centerY)
        });
    }

    return points;
}

// ハート形の頂点を作る
function createHeart() {
    const points = [];

    for (let i = 0; i < 100; i++) {
        const t = 2 * Math.PI * i / 100;

        const x = 16 * Math.pow(Math.sin(t), 3);
        const y = 13 * Math.cos(t)
            - 5 * Math.cos(2 * t)
            - 2 * Math.cos(3 * t)
            - Math.cos(4 * t);

        points.push({
            re: x * 7,
            im: y * 7
        });
    }

    return points;
}

// 楕円の頂点を作る
function createEllipse() {
    const points = [];

    for (let i = 0; i < 100; i++) {
        const t = 2 * Math.PI * i / 100;

        points.push({
            re: 120 * Math.cos(t),
            im: 75 * Math.sin(t)
        });
    }

    return points;
}

function sampleStar(count = 400) {
    const vertices = createStar();
    const samples = [];

    const vertexCount = vertices.length;

    for (let j = 0; j < count; j++) {
        const position = j * vertexCount / count;

        const index = Math.floor(position);
        const ratio = position - index;

        const p1 = vertices[index];
        const p2 = vertices[(index + 1) % vertexCount];

        const re = p1.re * (1 - ratio) + p2.re * ratio;
        const im = p1.im * (1 - ratio) + p2.im * ratio;

        samples.push({ re, im });
    }

    return samples;
}


function convertToComplex(points) {
    const centerX = originalCanvas.width / 2;
    const centerY = originalCanvas.height / 2;

    return points.map(point => ({
        re: point.x - centerX,
        im: centerY - point.y
    }));
}


function resampleClosedPath(points, count = 400) {
    if (points.length < 2) return [];

    const lengths = [];
    let totalLength = 0;

    // 各点の間の距離を計算
    for (let i = 0; i < points.length; i++) {
        const p1 = points[i];
        const p2 = points[(i + 1) % points.length];

        const length = Math.hypot(
            p2.x - p1.x,
            p2.y - p1.y
        );

        lengths.push(length);
        totalLength += length;
    }

    const samples = [];

    // 図形の周囲から等間隔に点を取り出す
    for (let j = 0; j < count; j++) {
        let distance = j * totalLength / count;
        let index = 0;

        while (distance > lengths[index]) {
            distance -= lengths[index];
            index++;
        }

        const p1 = points[index];
        const p2 = points[(index + 1) % points.length];

        const ratio = lengths[index] === 0
            ? 0
            : distance / lengths[index];

        samples.push({
            x: p1.x * (1 - ratio) + p2.x * ratio,
            y: p1.y * (1 - ratio) + p2.y * ratio
        });
    }

    return samples;
}


function calculateFourier(samples, maxFrequency = 30) {
    const M = samples.length;
    const coefficients = [];

    for (let k = -maxFrequency; k <= maxFrequency; k++) {
        let re = 0;
        let im = 0;

        for (let j = 0; j < M; j++) {
            const angle = -2 * Math.PI * k * j / M;

            const cos = Math.cos(angle);
            const sin = Math.sin(angle);

            re += samples[j].re * cos - samples[j].im * sin;
            im += samples[j].re * sin + samples[j].im * cos;
        }

        coefficients.push({
            k: k,
            re: re / M,
            im: im / M
        });
    }

    return coefficients;
}


function reconstructShape(coefficients, order, count = 400) {
    const points = [];

    for (let j = 0; j < count; j++) {
        const t = j / count;

        let re = 0;
        let im = 0;

        for (const c of coefficients) {
            if (Math.abs(c.k) > order) {
                continue;
            }

            const angle = 2 * Math.PI * c.k * t;

            const cos = Math.cos(angle);
            const sin = Math.sin(angle);

            re += c.re * cos - c.im * sin;
            im += c.re * sin + c.im * cos;
        }

        points.push({ re, im });
    }

    return points;
}


// Canvasに星形を描く
// サンプル図形をCanvasに描く
function drawSampleShape(points) {
    originalCtx.clearRect(
        0, 0,
        originalCanvas.width,
        originalCanvas.height
    );

    originalCtx.beginPath();

    originalCtx.moveTo(
        150 + points[0].re,
        150 - points[0].im
    );

    for (let i = 1; i < points.length; i++) {
        originalCtx.lineTo(
            150 + points[i].re,
            150 - points[i].im
        );
    }

    originalCtx.closePath();

    originalCtx.strokeStyle = "#333";
    originalCtx.lineWidth = 3;
    originalCtx.stroke();
}

// 図形の種類に応じて座標を取得
function getSampleShape(shape) {
    if (shape === "star") {
        return createStar();
    }

    if (shape === "heart") {
        return createHeart();
    }

    if (shape === "ellipse") {
        return createEllipse();
    }
}

// お絵かき機能
let isDrawing = false;
let drawnPoints = [];

originalCanvas.addEventListener("mousedown", (event) => {
    isDrawing = true;

    const drawingHint = document.getElementById("drawingHint");
    drawingHint.style.display = "none";

    // 前に描いた線を消す
    originalCtx.clearRect(0, 0, originalCanvas.width, originalCanvas.height);
    drawnPoints = [];

    const rect = originalCanvas.getBoundingClientRect();

    const x = (event.clientX - rect.left)
        * originalCanvas.width / rect.width;

    const y = (event.clientY - rect.top)
        * originalCanvas.height / rect.height;

    // 最初の点を保存
    drawnPoints.push({ x, y });

    originalCtx.beginPath();
    originalCtx.moveTo(x, y);
});

originalCanvas.addEventListener("mousemove", (event) => {
    if (!isDrawing) return;
    console.log("マウスを動かしています");

    const rect = originalCanvas.getBoundingClientRect();

    const x = (event.clientX - rect.left)
        * originalCanvas.width / rect.width;

    const y = (event.clientY - rect.top)
        * originalCanvas.height / rect.height;

    drawnPoints.push({ x, y });

    originalCtx.lineTo(x, y);

    originalCtx.strokeStyle = "#333";
    originalCtx.lineWidth = 3;
    originalCtx.lineCap = "round";
    originalCtx.lineJoin = "round";

    originalCtx.stroke();
});

originalCanvas.addEventListener("mouseup", () => {
    isDrawing = false;

    if (drawnPoints.length < 2) return;

    // 点を等間隔に並べ直す
    const resampledPoints = resampleClosedPath(drawnPoints, 400);

    // 複素数に変換
    const samples = convertToComplex(resampledPoints);

    // フーリエ係数を計算
    coefficients = calculateFourier(samples, 30);

    // 軌跡をリセット
    tracePoints = [];
    resetComparisonTraces();
    animationTime = 0;

    console.log("フーリエ係数:", coefficients);
});

originalCanvas.addEventListener("mouseleave", () => {
    isDrawing = false;
});


function drawEpicycles(order,time,clearCanvas = true,color = null,trace = tracePoints) {
    // 指定した次数までの係数を取り出す
    // 半径の大きい円から順番に並べる
    const terms = coefficients
        .filter(c => Math.abs(c.k) <= order)
        .sort((a, b) => {
            const ampA = Math.hypot(a.re, a.im);
            const ampB = Math.hypot(b.re, b.im);
            return ampB - ampA;
        });

    const scale = 1.5;
    let x = epicycleCanvas.width / 2;
    let y = epicycleCanvas.height / 2;

    if (clearCanvas) {
        epicycleCtx.clearRect(
            0, 0,
            epicycleCanvas.width,
            epicycleCanvas.height
        );
    }
    if (coefficients.length === 0) return;

    for (const c of terms) {
        const radius = Math.hypot(c.re, c.im) * scale;
        const angle = Math.atan2(c.im, c.re)
            + 2 * Math.PI * c.k * time;

        // 円を描く
        epicycleCtx.beginPath();
        epicycleCtx.arc(x, y, radius, 0, 2 * Math.PI);
        epicycleCtx.strokeStyle = "#bbbbbb";
        epicycleCtx.lineWidth = 1;
        epicycleCtx.globalAlpha = color ? 0.35 : 1;
        epicycleCtx.stroke();
        epicycleCtx.globalAlpha = 1;

        // 円の先端までのベクトルを描く
        const nextX = x + radius * Math.cos(angle);
        const nextY = y - radius * Math.sin(angle);

        epicycleCtx.beginPath();
        epicycleCtx.moveTo(x, y);
        epicycleCtx.lineTo(nextX, nextY);
        epicycleCtx.strokeStyle = color ?? "#2563eb";
        epicycleCtx.lineWidth = 2;
        epicycleCtx.stroke();

        x = nextX;
        y = nextY;
    }

    // 最後の円の先端
    
    // 軌跡を保存
    trace.push({ x, y });

    if (trace.length > 1000) {
        trace.shift();
    }

    // 軌跡を描画
    if (trace.length > 1) {
        epicycleCtx.beginPath();
        epicycleCtx.moveTo(trace[0].x, trace[0].y);

        for (let i = 1; i < trace.length; i++) {
            epicycleCtx.lineTo(trace[i].x, trace[i].y);
        }

        epicycleCtx.fillStyle = color ?? "#e34b4b";
        epicycleCtx.lineWidth = 2;
        epicycleCtx.stroke();
    }

    // 最後の円の先端
    epicycleCtx.beginPath();
    epicycleCtx.arc(x, y, 4, 0, 2 * Math.PI);
    epicycleCtx.fillStyle = "#e34b4b";
    epicycleCtx.fill();

}

function drawComparison(time) {
    const orders = [1, 5, 10, 20, 30];

    const startColor = [37, 99, 235];   // 青
    const endColor = [249, 115, 22];    // オレンジ

    const parulaColors = [
        [53, 42, 135],
        [15, 92, 221],
        [18, 160, 180],
        [90, 200, 100],
        [249, 230, 35]
    ];

    const colors = parulaColors.map(color => {
        return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
    });

    // Canvasを一度だけ消去
    epicycleCtx.clearRect(
        0, 0,
        epicycleCanvas.width,
        epicycleCanvas.height
    );

    // 4種類の円をそれぞれ描画
    orders.forEach((order, index) => {
        drawEpicycles(
            order,
            time,
            false,
            colors[index],
            comparisonTraces[index]
        );
    });
}

let tracePoints = [];
let comparisonTraces = [
    [],
    [],
    [],
    [],
    []
];
let animationTime = 0;
let currentOrder = 5;

let animationSpeed = 0.004;
let isPaused = false;
let currentMode = "normal";

function animateEpicycles() {
    if (currentMode === "normal") {
        drawEpicycles(currentOrder, animationTime);
    } else {
        drawComparison(animationTime);
    }

    if (!isPaused) {
        animationTime += animationSpeed;
    }

    if (animationTime >= 1) {
        animationTime -= 1;
    }

    requestAnimationFrame(animateEpicycles);
}

function resetComparisonTraces() {
    comparisonTraces = [
        [],
        [],
        [],
        [],
        []
    ];
}

// drawSampleShape(createStar());

let coefficients = calculateFourier(sampleStar(400), 30);;

// スライダーと数字を取得
const orderSlider = document.getElementById("order");
const orderValue = document.getElementById("orderValue");

// スライダーの値に合わせて近似図形を更新
function updateApproximation() {
    const order = Number(orderSlider.value);

    currentOrder = order;
    orderValue.textContent = order;

    // 以前の次数で描いた軌跡を消す
    tracePoints = [];
}

// スライダーが動いたときに実行
orderSlider.addEventListener("input", updateApproximation);

// Clearボタン
const clearButton = document.getElementById("clearButton");

clearButton.addEventListener("click", () => {
    const drawingHint = document.getElementById("drawingHint");
    drawingHint.style.display = "block";
    
    // 描画データをリセット
    drawnPoints = [];
    isDrawing = false;

    // フーリエ係数をリセット
    coefficients = [];

    // 軌跡と時間をリセット
    tracePoints = [];
    resetComparisonTraces();
    animationTime = 0;

    // Canvasを消去
    originalCtx.clearRect(
        0, 0,
        originalCanvas.width,
        originalCanvas.height
    );

    epicycleCtx.clearRect(
        0, 0,
        epicycleCanvas.width,
        epicycleCanvas.height
    );
});

// 最初の表示
updateApproximation();
animateEpicycles();

// サンプル図形のボタン
const sampleButtons = document.querySelectorAll(".sample-button");

sampleButtons.forEach(button => {
    button.addEventListener("click", () => {
        const shape = button.dataset.shape;

        // 図形の座標を取得
        const points = getSampleShape(shape);

        // 左側に図形を表示
        drawSampleShape(points);

        // フーリエ係数を計算
        let samples;

        if (shape === "star") {
            samples = sampleStar(400);
        } else {
            samples = points;
        }

        coefficients = calculateFourier(samples, 30);

        // 案内文を非表示
        document.getElementById("drawingHint").style.display = "none";

        // 軌跡と時間をリセット
        tracePoints = [];
        resetComparisonTraces();
        animationTime = 0;
    });
});

// 再生速度の変更
const speedSlider = document.getElementById("speedSlider");

speedSlider.addEventListener("input", () => {
    animationSpeed = Number(speedSlider.value) * 0.001;
});

// 一時停止・再開
const pauseButton = document.getElementById("pauseButton");

pauseButton.addEventListener("click", () => {
    isPaused = !isPaused;

    if (isPaused) {
        pauseButton.textContent = "再開";
    } else {
        pauseButton.textContent = "一時停止";
    }
});

// モード切り替え
const normalModeButton = document.getElementById("normalModeButton");
const compareModeButton = document.getElementById("compareModeButton");

normalModeButton.addEventListener("click", () => {
    currentMode = "normal";
});

compareModeButton.addEventListener("click", () => {
    currentMode = "compare";
});