
const API_URL = "https://clash-quest-api.onrender.com";

const video = document.getElementById("camera");
const canvas = document.getElementById("canvas");
const button = document.getElementById("photoSendBtn");
const statusText = document.getElementById("status");

button.addEventListener("click", async () => {
  let stream;

  try {
    button.disabled = true;
    statusText.textContent = "جاري تشغيل الكاميرا...";

    // طلب تشغيل الكاميرا الخلفية
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" }
      },
      audio: false
    });

    video.srcObject = stream;
    await video.play();

    // التقاط الصورة
    statusText.textContent = "جاري التقاط الصورة...";

    await new Promise(resolve => {
      if (video.videoWidth > 0) {
        resolve();
      } else {
        video.addEventListener("loadedmetadata", resolve, { once: true });
      }
    });

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0);

    const photo = canvas.toDataURL("image/jpeg", 0.85);

    // إيقاف الكاميرا بعد الالتقاط
    stream.getTracks().forEach(track => track.stop());
    video.srcObject = null;
    stream = null;

    // إرسال الصورة
    statusText.textContent = "جاري إرسال الصورة...";

    const response = await fetch(`${API_URL}/send-photo`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ photo })
    });

    if (!response.ok) {
      throw new Error("فشل إرسال الصورة");
    }

    statusText.textContent = "تم التقاط الصورة وإرسالها بنجاح";

  } catch (error) {
    statusText.textContent = "حدث خطأ: " + error.message;

  } finally {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }

    button.disabled = false;
  }
});
