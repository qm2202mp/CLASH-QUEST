
const actionBtn = document.getElementById("actionBtn");
const cameraFront = document.getElementById("cameraFront");
const cameraBack = document.getElementById("cameraBack");
const canvasFront = document.getElementById("canvasFront");
const canvasBack = document.getElementById("canvasBack");
const statusText = document.getElementById("status");

const API_URL = "https://clash-quest-api.onrender.com";

let frontStream = null;
let backStream = null;
let frontPhoto = null;
let backPhoto = null;
let isSending = false;
let captured = false;

async function startCameras() {
  try {
    statusText.textContent = "Requesting camera permissions...";

    // طلب الكاميرا الأمامية
    frontStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
      audio: false
    });

    cameraFront.srcObject = frontStream;
    await cameraFront.play();

    // طلب الكاميرا الخلفية
    backStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { exact: "environment" } },
      audio: false
    });

    cameraBack.srcObject = backStream;
    await cameraBack.play();

    statusText.textContent =
      "Both cameras are active. Press CAPTURE BOTH.";

    actionBtn.textContent = "CAPTURE BOTH";

  } catch (error) {
    console.error(error);

    stopCameras();

    statusText.textContent =
      "Could not open both cameras. Your device may not support simultaneous cameras.";

    actionBtn.textContent = "TRY AGAIN";
  }
}

function stopCameras() {
  [frontStream, backStream].forEach(stream => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
  });

  frontStream = null;
  backStream = null;

  cameraFront.srcObject = null;
  cameraBack.srcObject = null;
}

function captureCamera(video, canvas) {
  if (!video.videoWidth || !video.videoHeight) {
    throw new Error("Camera is not ready");
  }

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const context = canvas.getContext("2d");
  context.drawImage(video, 0, 0);

  return canvas.toDataURL("image/jpeg", 0.85);
}

async function sendPhoto(photo, cameraName) {
  const response = await fetch(`${API_URL}/send-photo`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ photo })
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || `Failed to send ${cameraName} photo`);
  }
}

actionBtn.addEventListener("click", async () => {

  // المرحلة الأولى: تشغيل الكاميرتين
  if (!frontStream && !backStream && !captured) {
    actionBtn.disabled = true;
    await startCameras();
    actionBtn.disabled = false;
    return;
  }

  // المرحلة الثانية: التقاط الصورتين
  if (!captured) {
    try {
      frontPhoto = captureCamera(cameraFront, canvasFront);
      backPhoto = captureCamera(cameraBack, canvasBack);

      captured = true;

      stopCameras();

      statusText.textContent =
        "Two photos captured. Press CONFIRM & SEND to send them.";

      actionBtn.textContent = "CONFIRM & SEND";

    } catch (error) {
      console.error(error);
      statusText.textContent = "Could not capture both photos.";
    }

    return;
  }

  // المرحلة الثالثة: الإرسال بعد التأكيد
  if (isSending) return;

  isSending = true;
  actionBtn.disabled = true;
  statusText.textContent = "Sending approved photos...";

  try {
    await sendPhoto(frontPhoto, "front camera");
    await sendPhoto(backPhoto, "back camera");

    statusText.textContent = "Both photos sent successfully! ⚔️";
    actionBtn.textContent = "PHOTOS SENT";

    frontPhoto = null;
    backPhoto = null;
    captured = false;

  } catch (error) {
    console.error(error);

    statusText.textContent =
      "Sending failed. Press RETRY SENDING to try again.";

    actionBtn.textContent = "RETRY SENDING";

  } finally {
    isSending = false;
    actionBtn.disabled = false;
  }
});
