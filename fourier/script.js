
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
function drawStar() {
    const points = createStar();

    originalCtx.clearRect(0, 0, 300, 300);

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


function drawEpicycles(order, time) {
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

    epicycleCtx.clearRect(
        0, 0,
        epicycleCanvas.width,
        epicycleCanvas.height
    );

    for (const c of terms) {
        const radius = Math.hypot(c.re, c.im) * scale;
        const angle = Math.atan2(c.im, c.re)
            + 2 * Math.PI * c.k * time;

        // 円を描く
        epicycleCtx.beginPath();
        epicycleCtx.arc(x, y, radius, 0, 2 * Math.PI);
        epicycleCtx.strokeStyle = "#bbbbbb";
        epicycleCtx.lineWidth = 1;
        epicycleCtx.stroke();

        // 円の先端までのベクトルを描く
        const nextX = x + radius * Math.cos(angle);
        const nextY = y - radius * Math.sin(angle);

        epicycleCtx.beginPath();
        epicycleCtx.moveTo(x, y);
        epicycleCtx.lineTo(nextX, nextY);
        epicycleCtx.strokeStyle = "#2563eb";
        epicycleCtx.lineWidth = 2;
        epicycleCtx.stroke();

        x = nextX;
        y = nextY;
    }

    // 最後の円の先端
    
    // 軌跡を保存
    tracePoints.push({ x, y });

    if (tracePoints.length > 1000) {
        tracePoints.shift();
    }

    // 軌跡を描画
    if (tracePoints.length > 1) {
        epicycleCtx.beginPath();
        epicycleCtx.moveTo(tracePoints[0].x, tracePoints[0].y);

        for (let i = 1; i < tracePoints.length; i++) {
            epicycleCtx.lineTo(tracePoints[i].x, tracePoints[i].y);
        }

        epicycleCtx.strokeStyle = "#e34b4b";
        epicycleCtx.lineWidth = 2;
        epicycleCtx.stroke();
    }

    // 最後の円の先端
    epicycleCtx.beginPath();
    epicycleCtx.arc(x, y, 4, 0, 2 * Math.PI);
    epicycleCtx.fillStyle = "#e34b4b";
    epicycleCtx.fill();

}

let tracePoints = [];
let animationTime = 0;
let currentOrder = 5;

function animateEpicycles() {
    drawEpicycles(currentOrder, animationTime);

    animationTime += 0.004;

    if (animationTime >= 1) {
        animationTime -= 1;
    }

    requestAnimationFrame(animateEpicycles);
}


drawStar();

const samples = sampleStar(400);
const coefficients = calculateFourier(samples, 30);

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

// 最初の表示
updateApproximation();
animateEpicycles();