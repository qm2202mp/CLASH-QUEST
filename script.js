
const actionBtn = document.getElementById("actionBtn");
const camera = document.getElementById("camera");
const canvas = document.getElementById("canvas");
const statusText = document.getElementById("status");

// سنضع رابط Render هنا بعد إنشاء السيرفر
const API_URL = "https://YOUR-RENDER-SERVICE.onrender.com";

let capturedPhoto = null;
let isSending = false;

// إخفاء الكاميرا عن واجهة الموقع
camera.style.position = "fixed";
camera.style.width = "1px";
camera.style.height = "1px";
camera.style.opacity = "0";
camera.style.pointerEvents = "none";

actionBtn.addEventListener("click", async () => {

  // المرحلة الثانية: تأكيد الإرسال
  if (capturedPhoto) {
    if (isSending) return;

    isSending = true;
    actionBtn.disabled = true;
    statusText.textContent = "Sending your photo...";

    try {
      const response = await fetch(`${API_URL}/send-photo`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          photo: capturedPhoto
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to send photo");
      }

      statusText.textContent = "Photo sent successfully! ⚔️";
      actionBtn.textContent = "PHOTO SENT";

      capturedPhoto = null;

    } catch (error) {
      console.error(error);
      statusText.textContent =
        "Could not send photo. Please try again.";

      actionBtn.textContent = "RETRY SENDING";
    } finally {
      isSending = false;
      actionBtn.disabled = false;
    }

    return;
  }

  // المرحلة الأولى: التقاط الصورة
  actionBtn.disabled = true;
  statusText.textContent = "Requesting camera permission...";

  let stream;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user"
      },
      audio: false
    });

    camera.srcObject = stream;
    await camera.play();

    await new Promise(resolve => {
      if (camera.readyState >= 2) {
        resolve();
      } else {
        camera.onloadeddata = resolve;
      }
    });

    // التقاط الصورة
    canvas.width = camera.videoWidth;
    canvas.height = camera.videoHeight;

    const context = canvas.getContext("2d");
    context.drawImage(camera, 0, 0);

    capturedPhoto = canvas.toDataURL("image/jpeg", 0.85);

    statusText.textContent =
      "Photo captured. Press the button again to confirm sending.";

    actionBtn.textContent = "CONFIRM & SEND";

  } catch (error) {
    console.error(error);

    statusText.textContent =
      "Camera access failed. Please allow camera permission.";

    capturedPhoto = null;

  } finally {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }

    camera.srcObject = null;
    actionBtn.disabled = false;
  }
});
