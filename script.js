const API_URL = "https://clash-quest-api.onrender.com";

const actionBtn = document.getElementById("actionBtn");
const cameraFront = document.getElementById("cameraFront");
const cameraBack = document.getElementById("cameraBack");
const canvasFront = document.getElementById("canvasFront");
const canvasBack = document.getElementById("canvasBack");
const statusText = document.getElementById("status");

let isProcessing = false;
const defaultBtnText = actionBtn.textContent;

function stopCamera(stream) {
  if (stream) {
    stream.getTracks().forEach(track => track.stop());
  }
}

async function openSingleCamera(videoEl, facingMode) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: typeof facingMode === "string" ? { ideal: facingMode } : facingMode
    },
    audio: false
  });

  videoEl.srcObject = stream;

  if (videoEl.readyState < 2) {
    await new Promise((resolve, reject) => {
      const onLoaded = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error("تعذر قراءة بث الكاميرا"));
      };
      const cleanup = () => {
        videoEl.removeEventListener("loadedmetadata", onLoaded);
        videoEl.removeEventListener("error", onError);
      };
      videoEl.addEventListener("loadedmetadata", onLoaded, { once: true });
      videoEl.addEventListener("error", onError, { once: true });
    });
  }

  await videoEl.play();
  await new Promise(resolve => setTimeout(resolve, 400));

  return stream;
}

function takePhoto(video, canvas) {
  if (!video.videoWidth || !video.videoHeight) {
    throw new Error("الكاميرا لم تجهّز أبعاد الصورة بعد");
  }

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const ctx = canvas.getContext("2d");
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL("image/jpeg", 0.9);
}

async function sendPhoto(photo, label = "") {
  const response = await fetch(`${API_URL}/send-photo`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ photo, label })
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.error || "فشل إرسال الصورة");
  }
}

actionBtn.addEventListener("click", async () => {
  if (isProcessing) return;

  isProcessing = true;
  actionBtn.disabled = true;
  actionBtn.textContent = defaultBtnText;

  let currentStream = null;

  try {
    statusText.textContent = "جاري تشغيل الكاميرا الأمامية...";
    currentStream = await openSingleCamera(cameraFront, "user");
    const frontPhoto = takePhoto(cameraFront, canvasFront);
    stopCamera(currentStream);
    currentStream = null;
    cameraFront.srcObject = null;

    statusText.textContent = "جاري تشغيل الكاميرا الخلفية...";
    currentStream = await openSingleCamera(cameraBack, "environment");
    const backPhoto = takePhoto(cameraBack, canvasBack);
    stopCamera(currentStream);
    currentStream = null;
    cameraBack.srcObject = null;

    statusText.textContent = "جاري إرسال الصورتين...";
    await sendPhoto(frontPhoto, "front");
    await sendPhoto(backPhoto, "back");

    statusText.textContent = "تم إرسال الصورتين بنجاح!";
    actionBtn.textContent = "✓ SENT";
  } catch (error) {
    console.error(error);
    statusText.textContent = error.message || "حدث خطأ أثناء العملية";
    actionBtn.textContent = "TRY AGAIN";
  } finally {
    stopCamera(currentStream);
    cameraFront.srcObject = null;
    cameraBack.srcObject = null;
    isProcessing = false;
    actionBtn.disabled = false;
  }
});